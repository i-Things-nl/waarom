/**
 * M7 punt 4 (Partner), ontwerp hfst 2: het relais van telefoon naar apparaat. De server ziet alleen `id`
 * en de ciphertekst; R staat in de QR of het #fragment en komt nooit bij de server.
 *
 * - 5 minuten geldig, één keer leesbaar, hooguit 256 bytes.
 * - Alleen in het geheugen (na een herstart opnieuw scannen); niets in de database of in een log.
 * - Ophalen alleen door hetzelfde gezin, en alleen door het soort apparaat waarvoor het bedoeld is.
 * - Hooguit één open relais per doel: een nieuw relais vervangt het vorige.
 */
export const RELAIS_MS = 5 * 60_000;
export const RELAIS_MAX_BYTES = 256;
const MAX_TOTAAL = 10_000;
const MAX_PER_GEZIN = 20;
const ID = /^[A-Za-z0-9_-]{16,64}$/;

/**
 * `telefoon`: S naar een tweede telefoon; één open per ouder die het maakt (review-r2 S2: twee ouders verdringen
 * elkaar niet). `tablet`: G_t/B_t naar een (nieuwe) tablet; met apparaatId voor een bestaande.
 */
export type RelaisDoel = { soort: 'telefoon'; ouderId: string } | { soort: 'tablet'; apparaatId: string | null };

interface Rij {
  gezinId: string;
  doel: RelaisDoel;
  c: Uint8Array;
  verlooptOp: number;
}

export interface Relais {
  zet(gezinId: string, id: unknown, c: unknown, doel: RelaisDoel, nu: number): 'ok' | 'ongeldig' | 'te-veel';
  /** Haalt het relais op en wist het. `wie`: de telefoon (ouder) of tablet die vraagt. */
  haal(gezinId: string, id: unknown, wie: { soort: 'telefoon' } | { soort: 'tablet'; apparaatId: string }, nu: number): Uint8Array | undefined;
  aantal(): number;
}

const doelSleutel = (gezinId: string, d: RelaisDoel) => `${gezinId}|${d.soort}|${d.soort === 'tablet' ? (d.apparaatId ?? 'nieuw') : d.ouderId}`;

export function maakRelais(): Relais {
  const rijen = new Map<string, Rij>();
  const perDoel = new Map<string, string>();
  const ruim = (nu: number) => {
    for (const [id, r] of rijen) if (r.verlooptOp <= nu) weg(id);
  };
  const weg = (id: string) => {
    const r = rijen.get(id);
    if (!r) return;
    rijen.delete(id);
    const d = doelSleutel(r.gezinId, r.doel);
    if (perDoel.get(d) === id) perDoel.delete(d);
  };
  return {
    zet(gezinId, id, c, doel, nu) {
      if (typeof id !== 'string' || !ID.test(id) || typeof c !== 'string') return 'ongeldig';
      const bytes = Buffer.from(c, 'base64');
      if (!/^[A-Za-z0-9+/]+={0,2}$/.test(c) || bytes.length === 0 || bytes.length > RELAIS_MAX_BYTES) return 'ongeldig';
      ruim(nu);
      const d = doelSleutel(gezinId, doel);
      const vorige = perDoel.get(d);
      if (vorige) weg(vorige);
      if (rijen.has(id)) return 'ongeldig';
      if ([...rijen.values()].filter((r) => r.gezinId === gezinId).length >= MAX_PER_GEZIN || rijen.size >= MAX_TOTAAL) return 'te-veel';
      rijen.set(id, { gezinId, doel, c: new Uint8Array(bytes), verlooptOp: nu + RELAIS_MS });
      perDoel.set(d, id);
      return 'ok';
    },
    haal(gezinId, id, wie, nu) {
      if (typeof id !== 'string') return undefined;
      const r = rijen.get(id);
      if (!r) return undefined;
      if (r.verlooptOp <= nu) {
        weg(id);
        return undefined;
      }
      // Ander gezin of ander soort apparaat: niets, en het relais blijft voor wie het wel mag.
      if (r.gezinId !== gezinId || r.doel.soort !== wie.soort) return undefined;
      if (r.doel.soort === 'tablet' && wie.soort === 'tablet' && r.doel.apparaatId !== null && r.doel.apparaatId !== wie.apparaatId) return undefined;
      weg(id);
      return r.c;
    },
    aantal: () => rijen.size,
  };
}
