/**
 * M7 punt 4 (Partner), ontwerp hfst 3 / review-r1 C1: de crisistoestand per kind, alleen in het geheugen.
 *
 * - Per kind, ongeacht het gesprekId (een herstarte tablet begint een nieuw gesprek).
 * - Zonder inhoud: gemeld niveau, hoeveel kindbeurten nog op de vervolgroute, en `besmet` (er was een
 *   verborgen crisis- of hulplijnbeurt).
 * - TTL 30 minuten (de gesprekspauze), glijdend: elke beurt van het kind verlengt hem.
 * - Niets wordt weggeschreven. Na een herstart komt alleen `gemeldNiveau` terug uit de meldingtabel.
 */
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { VERVOLG_BEURTEN } from '../veiligheid/pijplijn.js';

export const CRISIS_TTL_MS = 30 * 60_000;
const MAX_KINDEREN = 50_000;

export type Niveau = 'middel' | 'hoog' | null;

interface Staat {
  gemeldNiveau: Niveau;
  vervolgOver: number;
  besmet: boolean;
  gesprekHash: string;
  verlooptOp: number;
}

export interface CrisisBeurt {
  /** Voor de pijplijn: het al gemelde niveau (dedupe en escalatie). */
  readonly alGemeld: Niveau;
  /** Deze vraag valt nog binnen de vervolgroute na een smal signaal (ook na een herstart van de tablet). */
  readonly vervolg: boolean;
  /** Er was in de laatste 30 minuten een verborgen beurt: ook deze beurt is verborgen. */
  readonly besmet: boolean;
}

export interface CrisisGeheugen {
  /**
   * Bij het begin van een vraag. `herstel` geeft het niveau uit de meldingtabel als er geen staat in het
   * geheugen is (na een herstart van de server). `smalSignaal`: de vraag zelf heeft een persoonlijk signaal.
   */
  begin(kind: string, gesprekId: string, nu: number, smalSignaal: boolean, herstel: () => Niveau): CrisisBeurt;
  /** Na het antwoord: wat er gemeld is en of de beurt verborgen was. */
  einde(kind: string, nu: number, uit: { gemeld: Niveau; verborgen: boolean }): void;
  aantal(): number;
}

const hoogste = (a: Niveau, b: Niveau): Niveau => (a === 'hoog' || b === 'hoog' ? 'hoog' : a ?? b);

export function maakCrisisGeheugen(): CrisisGeheugen {
  const staten = new Map<string, Staat>();
  const haal = (kind: string, nu: number): Staat | undefined => {
    const s = staten.get(kind);
    if (s && s.verlooptOp <= nu) {
      staten.delete(kind);
      return undefined;
    }
    return s;
  };
  const zet = (kind: string, s: Staat) => {
    staten.delete(kind);
    staten.set(kind, s);
    if (staten.size > MAX_KINDEREN) {
      // De oudste eerst (Map houdt de volgorde van invoegen; zet() plaatst achteraan).
      const oudste = staten.keys().next().value;
      if (oudste !== undefined) staten.delete(oudste);
    }
  };
  return {
    begin(kind, gesprekId, nu, smalSignaal, herstel) {
      const s = haal(kind, nu);
      const gesprekHash = createHash('sha256').update(gesprekId).digest('base64url').slice(0, 16);
      const vorig = s ?? { gemeldNiveau: herstel(), vervolgOver: 0, besmet: false, gesprekHash, verlooptOp: 0 };
      const beurt: CrisisBeurt = { alGemeld: vorig.gemeldNiveau, vervolg: vorig.vervolgOver > 0, besmet: vorig.besmet };
      // Deze kindbeurt telt: vervolg loopt af, of begint opnieuw bij een nieuw smal signaal.
      const vervolgOver = smalSignaal ? VERVOLG_BEURTEN : Math.max(0, vorig.vervolgOver - 1);
      zet(kind, { ...vorig, vervolgOver, gesprekHash, verlooptOp: nu + CRISIS_TTL_MS });
      return beurt;
    },
    einde(kind, nu, uit) {
      const s = haal(kind, nu);
      if (!s) {
        if (!uit.gemeld && !uit.verborgen) return;
        zet(kind, { gemeldNiveau: uit.gemeld, vervolgOver: 0, besmet: uit.verborgen, gesprekHash: '', verlooptOp: nu + CRISIS_TTL_MS });
        return;
      }
      zet(kind, { ...s, gemeldNiveau: hoogste(s.gemeldNiveau, uit.gemeld), besmet: s.besmet || uit.verborgen, verlooptOp: nu + CRISIS_TTL_MS });
    },
    aantal: () => staten.size,
  };
}

/**
 * De handtekening op een Waarom-beurt (ontwerp hfst 3): bindt gezin, kind, gesprek, volgnummer, de vlag
 * `verborgen` en de tekst. Velden met een lengte ervoor, zodat geen grens verschuift.
 */
export function beurtHandtekening(sleutel: Uint8Array, b: { gezinId: string; kindId: string; gesprekId: string; volgnummer: number; verborgen: boolean; tekst: string }): string {
  const h = createHmac('sha256', sleutel).update('waarom-beurt-v1');
  for (const deel of [b.gezinId, b.kindId, b.gesprekId, String(b.volgnummer), b.verborgen ? '1' : '0', b.tekst]) {
    const bytes = Buffer.from(deel, 'utf8');
    const lengte = Buffer.alloc(4);
    lengte.writeUInt32BE(bytes.length);
    h.update(lengte).update(bytes);
  }
  return h.digest('base64url');
}

export function kloptBeurt(sleutel: Uint8Array, b: Parameters<typeof beurtHandtekening>[1], handtekening: unknown): boolean {
  if (typeof handtekening !== 'string') return false;
  const verwacht = Buffer.from(beurtHandtekening(sleutel, b), 'base64url');
  const gekregen = Buffer.from(handtekening, 'base64url');
  return gekregen.length === verwacht.length && timingSafeEqual(gekregen, verwacht);
}
