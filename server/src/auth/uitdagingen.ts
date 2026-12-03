/**
 * Kortlevende toestand tussen "start" en "voltooi" van een passkey-ceremonie, in het geheugen.
 * Elke uitdaging is eenmalig en verloopt na 5 minuten. Na een herstart moet de ouder opnieuw
 * beginnen; dat is bewust (geen uitdagingen in de database).
 */
import { randomBytes } from 'node:crypto';

const GELDIG_MS = 5 * 60_000;
const MAX_OPEN = 1000;

export interface Uitdagingen<T> {
  maak(gegevens: T): { uitdagingId: string; uitdaging: string };
  /** Haalt de uitdaging op en verwijdert hem meteen: een tweede poging met hetzelfde id mislukt. */
  neem(uitdagingId: unknown): { uitdaging: string; gegevens: T } | undefined;
}

export function maakUitdagingen<T>(nu: () => number = Date.now): Uitdagingen<T> {
  const open = new Map<string, { uitdaging: string; gegevens: T; verloopt: number }>();
  const ruimOp = (): void => {
    const t = nu();
    for (const [id, u] of open) if (u.verloopt <= t) open.delete(id);
    // Begrensd: bij een vloed aan starts gaan de oudste eruit, niet het geheugen.
    while (open.size >= MAX_OPEN) {
      const oudste = open.keys().next().value;
      if (oudste === undefined) break;
      open.delete(oudste);
    }
  };
  return {
    maak(gegevens) {
      ruimOp();
      const uitdagingId = randomBytes(16).toString('base64url');
      const uitdaging = randomBytes(32).toString('base64url');
      open.set(uitdagingId, { uitdaging, gegevens, verloopt: nu() + GELDIG_MS });
      return { uitdagingId, uitdaging };
    },
    neem(uitdagingId) {
      if (typeof uitdagingId !== 'string') return undefined;
      const u = open.get(uitdagingId);
      open.delete(uitdagingId);
      if (!u || u.verloopt <= nu()) return undefined;
      return { uitdaging: u.uitdaging, gegevens: u.gegevens };
    },
  };
}

/** Eenvoudige teller per sleutel en tijdvenster (inloggen, herstel, koppelen). */
export function maakRemmer(max: number, vensterMs: number, nu: () => number = Date.now) {
  const pogingen = new Map<string, number[]>();
  return {
    /** true = mag; telt de poging meteen mee. */
    probeer(sleutel: string): boolean {
      const t = nu();
      const lijst = (pogingen.get(sleutel) ?? []).filter((x) => x > t - vensterMs);
      if (lijst.length >= max) {
        pogingen.set(sleutel, lijst);
        return false;
      }
      lijst.push(t);
      pogingen.set(sleutel, lijst);
      if (pogingen.size > 10_000) pogingen.clear();
      return true;
    },
  };
}
