/**
 * M7 punt 4 (Partner), ontwerp hfst 3: wat de tablet bij een vraag meestuurt.
 *
 * Body: `{ tekst, gesprekId, volgnummer, gesprek: [{ rol, tekst, volgnummer, verborgen?, handtekening? }] }`.
 * - Eén gesprekId, strikt oplopende volgnummers; anders telt het hele meegestuurde gesprek niet.
 * - Een Waarom-beurt telt alleen met een geldige handtekening (anders valt hij weg, nooit als kindtekst).
 * - Hooguit 10 beurten en 4.000 tekens (de oudste vallen eerst af).
 * Zonder gesprekId (oudere app): alleen kindbeurten, zoals vóór M7; dan geeft de server ook geen handtekening.
 */
import type { GesprekBeurt } from '../veiligheid/controle.js';
import type { GezinOpslag, KindId } from '../opslag/types.js';
import { CRISIS_TTL_MS, kloptBeurt, type Niveau } from './crisis.js';

export const MAX_CONTEXT_BEURTEN = 10;
export const MAX_CONTEXT_TEKENS = 4000;
const GESPREK_ID = /^[A-Za-z0-9_-]{8,64}$/;

export interface PartnerGesprek {
  readonly gesprekId: string | null;
  /** Volgnummer van de vraag; het antwoord krijgt dit + 1. */
  readonly volgnummer: number | null;
  readonly beurten: GesprekBeurt[];
  /** Een geldige, ondertekende Waarom-beurt in de context was verborgen. */
  readonly besmet: boolean;
}

const isVolgnummer = (x: unknown): x is number => typeof x === 'number' && Number.isSafeInteger(x) && x >= 0;

function inkorten(beurten: GesprekBeurt[]): GesprekBeurt[] {
  const uit = beurten.slice(-MAX_CONTEXT_BEURTEN);
  let totaal = uit.reduce((som, b) => som + b.tekst.length, 0);
  while (uit.length > 0 && totaal > MAX_CONTEXT_TEKENS) totaal -= uit.shift()!.tekst.length;
  return uit;
}

export function leesPartnerGesprek(body: Record<string, unknown> | null | undefined, sleutel: Uint8Array, gezinId: string, kindId: string): PartnerGesprek {
  const ruw = Array.isArray(body?.['gesprek']) ? (body['gesprek'] as unknown[]).slice(-50) : [];
  const gesprekId = typeof body?.['gesprekId'] === 'string' && GESPREK_ID.test(body['gesprekId']) ? body['gesprekId'] : null;
  const volgnummer = isVolgnummer(body?.['volgnummer']) ? body['volgnummer'] : null;

  if (gesprekId === null || volgnummer === null) {
    const kind = ruw
      .filter((b): b is { rol: 'kind'; tekst: string } => {
        const x = b as Record<string, unknown> | null;
        return !!x && x['rol'] === 'kind' && typeof x['tekst'] === 'string';
      })
      .map((b) => ({ rol: 'kind' as const, tekst: b.tekst.slice(0, MAX_CONTEXT_TEKENS) }));
    return { gesprekId: null, volgnummer: null, beurten: inkorten(kind), besmet: false };
  }

  const beurten: GesprekBeurt[] = [];
  let besmet = false;
  let vorige = -1;
  for (const b of ruw) {
    const x = b as Record<string, unknown> | null;
    const rol = x?.['rol'];
    const tekst = x?.['tekst'];
    const nr = x?.['volgnummer'];
    // Eén fout in de vorm of de volgorde: het hele meegestuurde gesprek telt niet.
    if (!x || (rol !== 'kind' && rol !== 'waarom') || typeof tekst !== 'string' || !isVolgnummer(nr) || nr <= vorige) {
      return { gesprekId, volgnummer, beurten: [], besmet: false };
    }
    vorige = nr;
    if (rol === 'kind') {
      beurten.push({ rol, tekst: tekst.slice(0, MAX_CONTEXT_TEKENS) });
      continue;
    }
    const verborgen = x['verborgen'] === true;
    if (!kloptBeurt(sleutel, { gezinId, kindId, gesprekId, volgnummer: nr, verborgen, tekst }, x['handtekening'])) continue;
    if (verborgen) besmet = true;
    beurten.push({ rol, tekst });
  }
  if (volgnummer <= vorige) return { gesprekId, volgnummer, beurten: [], besmet: false };
  return { gesprekId, volgnummer, beurten: inkorten(beurten), besmet };
}

/**
 * Na een herstart van de server: was er in de laatste 30 minuten een zorgsignaal (hoog) voor dit kind?
 * Alleen "hoog" komt terug: van een middelzware melding weet de server in Partner niet of het een zorgsignaal
 * was (de categorie zit in de sealed box). Dan liever een middel dubbel dan een gemiste escalatie.
 */
export function herstelNiveau(g: GezinOpslag, kindId: KindId, nu: Date): Niveau {
  const sinds = new Date(nu.getTime() - CRISIS_TTL_MS).toISOString();
  return g.meldingen.lijst({ kindId, sinds }).some((m) => m.ernst === 'hoog' && (m.categorie === 'zorgsignaal' || m.categorie === 'verzegeld')) ? 'hoog' : null;
}
