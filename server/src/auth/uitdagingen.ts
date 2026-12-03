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

const MAX_SLEUTELS = 10_000;

/**
 * Teller per sleutel en tijdvenster. Bij te veel sleutels gaan de oudste eruit (niet alles:
 * anders wist een aanvaller met veel adressen alle tellers, review-r2 H1).
 */
export function maakRemmer(max: number, vensterMs: number, nu: () => number = Date.now) {
  const pogingen = new Map<string, number[]>();
  return {
    /** true = mag; telt de poging meteen mee. */
    probeer(sleutel: string): boolean {
      const t = nu();
      const lijst = (pogingen.get(sleutel) ?? []).filter((x) => x > t - vensterMs);
      // Opnieuw invoegen: de Map houdt zo de laatst gebruikte sleutels achteraan.
      pogingen.delete(sleutel);
      const mag = lijst.length < max;
      if (mag) lijst.push(t);
      pogingen.set(sleutel, lijst);
      while (pogingen.size > MAX_SLEUTELS) {
        const oudste = pogingen.keys().next().value;
        if (oudste === undefined) break;
        pogingen.delete(oudste);
      }
      return mag;
    },
    aantalSleutels: () => pogingen.size,
  };
}

/**
 * Per client, en alleen waar het CPU spaart (Argon2) ook een globaal plafond. Een globaal plafond
 * op gewone routes is weer een knop waarmee één aanvaller iedereen buitensluit (review-r2).
 */
export function maakClientRem(perClient: { max: number; vensterMs: number }, globaal: { max: number; vensterMs: number } | null, nu: () => number = Date.now) {
  const client = maakRemmer(perClient.max, perClient.vensterMs, nu);
  const alles = globaal ? maakRemmer(globaal.max, globaal.vensterMs, nu) : null;
  return {
    probeer: (clientSleutel: string): boolean => client.probeer(clientSleutel) && (alles?.probeer('*') ?? true),
  };
}
