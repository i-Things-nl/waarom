// De kluis op de tablet (M7 punt 4, deel B): de sleutels G_t en B_t (uit het relais van de telefoon) en de lokale,
// versleutelde beurten. Een beurt gaat alleen naar de kluis als de server hem als zichtbaar voor de ouders markeerde
// (`verborgen === false`); verborgen beurten (crisis, hulplijn en alles erna in dat gesprek) komen hier nooit.
// Dat is de poortwachter `magBewaren` hieronder: ontbreekt het vlaggetje, dan wordt er niets bewaard (fail-closed).
import * as C from './partner-crypto.ts';

export interface TabletIds {
  gezinId: string;
  kindId: string;
  /** de tablet zelf: in de afleiding van G_t en B_t heet dit tabletId */
  apparaatId: string;
}

export interface OpgeslagenBeurt {
  /** `${kindId}|${gesprekId}|${volgnummer}` */
  sleutel: string;
  kindId: string;
  gesprekId: string;
  volgnummer: number;
  rol: 'kind' | 'waarom';
  tijd: string;
  /** nonce ‖ ciphertext van de tekst, AAD waarom-beurt-lokaal-v1|kindId|gesprekId|volgnummer */
  c: Uint8Array;
}

export interface KluisSleutels {
  ids: TabletIds;
  g: Uint8Array;
  b: Uint8Array;
}

/** Waar de kluis staat. In de browser IndexedDB; in tests het geheugen. */
export interface KluisOpslag {
  haalSleutels(): Promise<KluisSleutels | null>;
  zetSleutels(s: KluisSleutels): Promise<void>;
  zetBeurt(b: OpgeslagenBeurt): Promise<void>;
  lijstBeurten(kindId: string): Promise<OpgeslagenBeurt[]>;
  /** alle beurten weg (het kind wist zijn gesprekken); de sleutels blijven */
  wisBeurten(): Promise<void>;
  /** alles weg: ook de sleutels */
  wisAlles(): Promise<void>;
}

export function maakGeheugenKluis(): KluisOpslag {
  let sl: KluisSleutels | null = null;
  const beurten = new Map<string, OpgeslagenBeurt>();
  return {
    haalSleutels: async () => (sl ? { ids: { ...sl.ids }, g: new Uint8Array(sl.g), b: new Uint8Array(sl.b) } : null),
    zetSleutels: async (s) => void (sl = { ids: { ...s.ids }, g: new Uint8Array(s.g), b: new Uint8Array(s.b) }),
    zetBeurt: async (b) => void beurten.set(b.sleutel, { ...b, c: new Uint8Array(b.c) }),
    lijstBeurten: async (kindId) => [...beurten.values()].filter((b) => b.kindId === kindId),
    wisBeurten: async () => void beurten.clear(),
    wisAlles: async () => {
      sl = null;
      beurten.clear();
    },
  };
}

const DB = 'waarom-tablet';

export function maakIndexedDbKluis(): KluisOpslag {
  const open = () =>
    new Promise<IDBDatabase>((ok, mis) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => {
        r.result.createObjectStore('sleutels');
        r.result.createObjectStore('beurten', { keyPath: 'sleutel' });
      };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => mis(r.error ?? new Error('IndexedDB niet beschikbaar'));
    });
  const doe = async <T>(store: 'sleutels' | 'beurten', modus: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
    const db = await open();
    try {
      return await new Promise<T>((ok, mis) => {
        const t = db.transaction(store, modus);
        const r = f(t.objectStore(store));
        t.oncomplete = () => ok(r.result);
        t.onerror = () => mis(t.error ?? new Error('IndexedDB-fout'));
        t.onabort = () => mis(t.error ?? new Error('IndexedDB afgebroken'));
      });
    } finally {
      db.close();
    }
  };
  return {
    async haalSleutels() {
      const w = await doe('sleutels', 'readonly', (s) => s.get('g_b') as IDBRequest<unknown>);
      const k = w as Partial<KluisSleutels> | undefined;
      return k && k.g instanceof Uint8Array && k.b instanceof Uint8Array && k.ids ? (k as KluisSleutels) : null;
    },
    zetSleutels: async (s) => void (await doe('sleutels', 'readwrite', (st) => st.put(s, 'g_b'))),
    zetBeurt: async (b) => void (await doe('beurten', 'readwrite', (st) => st.put(b))),
    async lijstBeurten(kindId) {
      const alle = await doe('beurten', 'readonly', (s) => s.getAll() as IDBRequest<OpgeslagenBeurt[]>);
      return alle.filter((b) => b.kindId === kindId);
    },
    wisBeurten: async () => void (await doe('beurten', 'readwrite', (s) => s.clear())),
    async wisAlles() {
      await doe('beurten', 'readwrite', (s) => s.clear());
      await doe('sleutels', 'readwrite', (s) => s.clear());
    },
  };
}

/** De beurt zoals de server hem aan het einde van een antwoord meegeeft. */
export interface BeurtVlag {
  verborgen?: unknown;
}

/**
 * Poortwachter (review-r1 E1): alleen een beurt met `verborgen === false` mag naar de kluis. Een ontbrekend of
 * onbegrepen vlaggetje betekent niets bewaren.
 */
export const magBewaren = (beurt: BeurtVlag | null | undefined): boolean => beurt?.verborgen === false;

export interface Kluis {
  /** staan er sleutels? Zonder sleutels bewaart de tablet niets (en maakt hij geen back-up). */
  heeftSleutels(): Promise<boolean>;
  /** Opent het relais (bytes van POST /api/kind/relais) en bewaart G_t en B_t. false = niet te openen of niet van deze tablet. */
  ontvangRelais(ids: TabletIds, relaiscode: string, c: Uint8Array): Promise<boolean>;
  /** Bewaart één beurt versleuteld. Alleen aanroepen via `bewaarGesprekBeurt` hieronder. */
  bewaar(b: { kindId: string; gesprekId: string; volgnummer: number; rol: 'kind' | 'waarom'; tekst: string; tijd: string }): Promise<boolean>;
  /** Alle bewaarde beurten van een kind, ontsleuteld (voor de back-up). Beurten die niet openen worden overgeslagen. */
  leesBeurten(kindId: string): Promise<{ gesprekId: string; volgnummer: number; rol: 'kind' | 'waarom'; tijd: string; tekst: string }[]>;
  wisBeurten(): Promise<void>;
  wisAlles(): Promise<void>;
  /** de sleutels, voor de back-up (deel C) */
  sleutels(): Promise<KluisSleutels | null>;
}

export async function maakKluis(opslag: KluisOpslag): Promise<Kluis> {
  await C.startCrypto();
  return {
    heeftSleutels: async () => (await opslag.haalSleutels()) !== null,
    async ontvangRelais(ids, relaiscode, c) {
      const r = C.relaisSleutels(relaiscode);
      const x = C.ontsleutel(r.sleutel, c, C.aadRelais(ids.gezinId, 'tablet'));
      C.wis(r.sleutel);
      if (!x || x.length !== 64) return false;
      await opslag.zetSleutels({ ids: { ...ids }, g: x.slice(0, 32), b: x.slice(32) });
      C.wis(x);
      return true;
    },
    async bewaar(b) {
      const s = await opslag.haalSleutels();
      // De sleutels zijn voor één kind op deze tablet; een beurt van een ander kind hoort hier niet.
      if (!s || s.ids.kindId !== b.kindId) return false;
      const c = C.versleutel(s.g, new TextEncoder().encode(b.tekst), C.aadBeurtLokaal(b.kindId, b.gesprekId, b.volgnummer));
      await opslag.zetBeurt({ sleutel: `${b.kindId}|${b.gesprekId}|${b.volgnummer}`, kindId: b.kindId, gesprekId: b.gesprekId, volgnummer: b.volgnummer, rol: b.rol, tijd: b.tijd, c });
      return true;
    },
    async leesBeurten(kindId) {
      const s = await opslag.haalSleutels();
      if (!s) return [];
      const uit = [];
      for (const b of await opslag.lijstBeurten(kindId)) {
        const t = C.ontsleutel(s.g, b.c, C.aadBeurtLokaal(b.kindId, b.gesprekId, b.volgnummer));
        if (t) uit.push({ gesprekId: b.gesprekId, volgnummer: b.volgnummer, rol: b.rol, tijd: b.tijd, tekst: new TextDecoder().decode(t) });
      }
      return uit.sort((a, b) => (a.gesprekId === b.gesprekId ? a.volgnummer - b.volgnummer : a.tijd.localeCompare(b.tijd)));
    },
    wisBeurten: () => opslag.wisBeurten(),
    wisAlles: () => opslag.wisAlles(),
    sleutels: () => opslag.haalSleutels(),
  };
}

/**
 * Bewaart een vraag en het antwoord erop, als de server het antwoord zichtbaar markeerde. `gesloten` houdt per
 * gesprek bij dat er een verborgen beurt was: daarna bewaart de tablet in dat gesprek nooit meer iets, ook al zegt
 * een latere beurt `verborgen: false` (het gesprek is voor de ouders afgesloten, zie het ontwerp).
 */
export async function bewaarGesprekBeurt(
  kluis: Kluis,
  gesloten: Set<string>,
  x: { kindId: string; gesprekId: string; vraag: { volgnummer: number; tekst: string; tijd: string }; antwoord: { volgnummer: number; tekst: string; tijd: string }; beurt: BeurtVlag | null | undefined },
): Promise<boolean> {
  if (!magBewaren(x.beurt)) {
    // Een verborgen beurt (of een ontbrekend vlaggetje): niets bewaren en het gesprek sluiten.
    gesloten.add(x.gesprekId);
    return false;
  }
  if (gesloten.has(x.gesprekId)) return false;
  const a = await kluis.bewaar({ kindId: x.kindId, gesprekId: x.gesprekId, volgnummer: x.vraag.volgnummer, rol: 'kind', tekst: x.vraag.tekst, tijd: x.vraag.tijd });
  const b = await kluis.bewaar({ kindId: x.kindId, gesprekId: x.gesprekId, volgnummer: x.antwoord.volgnummer, rol: 'waarom', tekst: x.antwoord.tekst, tijd: x.antwoord.tijd });
  return a && b;
}
