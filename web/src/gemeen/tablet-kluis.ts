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

/** Wat de tablet per gesprek onthoudt voor de back-up. Versleuteld met G_t (alleen lokaal; geen deel van de testvectoren). */
export interface GesprekMeta {
  start: string;
  /** 9–11 en 12+: het kind deelde dit gesprek met de ouders */
  gedeeld: boolean;
  onderwerpen: string[];
}

export interface OpgeslagenMeta {
  /** `${kindId}|${gesprekId}` */
  sleutel: string;
  kindId: string;
  gesprekId: string;
  c: Uint8Array;
}

export const aadGesprekMeta = (kindId: string, gesprekId: string): string => `waarom-gesprek-meta-v1|${kindId}|${gesprekId}`;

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
  zetMeta(m: OpgeslagenMeta): Promise<void>;
  haalMeta(sleutel: string): Promise<OpgeslagenMeta | null>;
  lijstMeta(kindId: string): Promise<OpgeslagenMeta[]>;
  /** alle beurten weg (het kind wist zijn gesprekken); de sleutels blijven */
  wisBeurten(): Promise<void>;
  /** alles weg: ook de sleutels */
  wisAlles(): Promise<void>;
}

export function maakGeheugenKluis(): KluisOpslag {
  let sl: KluisSleutels | null = null;
  const beurten = new Map<string, OpgeslagenBeurt>();
  const metas = new Map<string, OpgeslagenMeta>();
  return {
    haalSleutels: async () => (sl ? { ids: { ...sl.ids }, g: new Uint8Array(sl.g), b: new Uint8Array(sl.b) } : null),
    zetSleutels: async (s) => void (sl = { ids: { ...s.ids }, g: new Uint8Array(s.g), b: new Uint8Array(s.b) }),
    zetBeurt: async (b) => void beurten.set(b.sleutel, { ...b, c: new Uint8Array(b.c) }),
    lijstBeurten: async (kindId) => [...beurten.values()].filter((b) => b.kindId === kindId),
    zetMeta: async (m) => void metas.set(m.sleutel, { ...m, c: new Uint8Array(m.c) }),
    haalMeta: async (k) => metas.get(k) ?? null,
    lijstMeta: async (kindId) => [...metas.values()].filter((m) => m.kindId === kindId),
    wisBeurten: async () => {
      beurten.clear();
      metas.clear();
    },
    wisAlles: async () => {
      sl = null;
      beurten.clear();
      metas.clear();
    },
  };
}

const DB = 'waarom-tablet';
type StoreNaam = 'sleutels' | 'beurten' | 'gesprekken';

export function maakIndexedDbKluis(): KluisOpslag {
  const open = () =>
    new Promise<IDBDatabase>((ok, mis) => {
      const r = indexedDB.open(DB, 2);
      r.onupgradeneeded = () => {
        const db = r.result;
        if (!db.objectStoreNames.contains('sleutels')) db.createObjectStore('sleutels');
        if (!db.objectStoreNames.contains('beurten')) db.createObjectStore('beurten', { keyPath: 'sleutel' });
        if (!db.objectStoreNames.contains('gesprekken')) db.createObjectStore('gesprekken', { keyPath: 'sleutel' });
      };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => mis(r.error ?? new Error('IndexedDB niet beschikbaar'));
    });
  const doe = async <T>(store: StoreNaam, modus: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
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
    zetMeta: async (m) => void (await doe('gesprekken', 'readwrite', (st) => st.put(m))),
    haalMeta: async (k) => ((await doe('gesprekken', 'readonly', (s) => s.get(k) as IDBRequest<OpgeslagenMeta | undefined>)) ?? null),
    async lijstMeta(kindId) {
      const alle = await doe('gesprekken', 'readonly', (s) => s.getAll() as IDBRequest<OpgeslagenMeta[]>);
      return alle.filter((m) => m.kindId === kindId);
    },
    async wisBeurten() {
      await doe('beurten', 'readwrite', (s) => s.clear());
      await doe('gesprekken', 'readwrite', (s) => s.clear());
    },
    async wisAlles() {
      await doe('beurten', 'readwrite', (s) => s.clear());
      await doe('gesprekken', 'readwrite', (s) => s.clear());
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
  /** Werkt de gegevens van een gesprek bij (start, gedeeld, onderwerpen); maakt ze aan als ze er nog niet zijn. */
  werkGesprekBij(kindId: string, gesprekId: string, f: (m: GesprekMeta) => GesprekMeta, start: string): Promise<void>;
  /**
   * De back-up (deel C): de inhoud volgens de leeftijdsregel, met B_t versleuteld. null = geen sleutels voor dit kind.
   * 3–5 en 6–8: elk gesprek met alle beurten. 9–11 en 12+: de onderwerpen, en de beurten alleen van gesprekken die het
   * kind deelde (anders `null`). Verborgen beurten staan hier nooit: ze zijn nooit bewaard.
   */
  /** het gesprek met de laatste start (voor "deel het laatste gesprek" na een herstart van de tablet) */
  laatsteGesprek(kindId: string): Promise<string | null>;
  /** staat het laatste gesprek (de laatste start) op gedeeld? Partner: de server weet dit niet, de tablet wel. */
  laatsteGedeeld(kindId: string): Promise<boolean>;
  maakBackup(a: { kindId: string; groep: '3-5' | '6-8' | '9-11' | '12+'; tijdstip: string; maxBytes: number }): Promise<{ tijdstip: string; bytes: Uint8Array } | null>;
  wisBeurten(): Promise<void>;
  wisAlles(): Promise<void>;
  /** de sleutels, voor de back-up (deel C) */
  sleutels(): Promise<KluisSleutels | null>;
}

export async function maakKluis(opslag: KluisOpslag): Promise<Kluis> {
  await C.startCrypto();
  const kluis: Kluis = {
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
    async werkGesprekBij(kindId, gesprekId, f, start) {
      const s = await opslag.haalSleutels();
      if (!s || s.ids.kindId !== kindId) return;
      const sleutel = `${kindId}|${gesprekId}`;
      const aad = aadGesprekMeta(kindId, gesprekId);
      const bestaand = await opslag.haalMeta(sleutel);
      const open = bestaand ? C.ontsleutel(s.g, bestaand.c, aad) : null;
      const huidig: GesprekMeta = open ? (JSON.parse(new TextDecoder().decode(open)) as GesprekMeta) : { start, gedeeld: false, onderwerpen: [] };
      const nieuw = f(huidig);
      await opslag.zetMeta({ sleutel, kindId, gesprekId, c: C.versleutel(s.g, new TextEncoder().encode(JSON.stringify(nieuw)), aad) });
    },
    async laatsteGedeeld(kindId) {
      const s = await opslag.haalSleutels();
      if (!s) return false;
      let beste: { start: string; gedeeld: boolean } | null = null;
      for (const m of await opslag.lijstMeta(kindId)) {
        const open = C.ontsleutel(s.g, m.c, aadGesprekMeta(kindId, m.gesprekId));
        const meta = open ? (JSON.parse(new TextDecoder().decode(open)) as GesprekMeta) : null;
        if (meta && (!beste || meta.start > beste.start)) beste = { start: meta.start, gedeeld: meta.gedeeld === true };
      }
      return beste?.gedeeld ?? false;
    },
    async laatsteGesprek(kindId) {
      const s = await opslag.haalSleutels();
      if (!s) return null;
      let beste: { id: string; start: string } | null = null;
      for (const m of await opslag.lijstMeta(kindId)) {
        const open = C.ontsleutel(s.g, m.c, aadGesprekMeta(kindId, m.gesprekId));
        const meta = open ? (JSON.parse(new TextDecoder().decode(open)) as GesprekMeta) : null;
        if (meta && (!beste || meta.start > beste.start)) beste = { id: m.gesprekId, start: meta.start };
      }
      return beste?.id ?? null;
    },
    async maakBackup(a) {
      const s = await opslag.haalSleutels();
      if (!s || s.ids.kindId !== a.kindId) return null;
      const alleBeurten = await kluis.leesBeurten(a.kindId);
      const perGesprek = new Map<string, typeof alleBeurten>();
      for (const b of alleBeurten) perGesprek.set(b.gesprekId, [...(perGesprek.get(b.gesprekId) ?? []), b]);
      const gesprekken: { id: string; start: string; gedeeld: boolean; onderwerpen: string[]; beurten: { rol: 'kind' | 'waarom'; tekst: string; tijd: string }[] | null }[] = [];
      for (const m of await opslag.lijstMeta(a.kindId)) {
        const open = C.ontsleutel(s.g, m.c, aadGesprekMeta(a.kindId, m.gesprekId));
        if (!open) continue;
        const meta = JSON.parse(new TextDecoder().decode(open)) as GesprekMeta;
        const beurten = perGesprek.get(m.gesprekId) ?? [];
        if (beurten.length === 0) continue; // een gesprek zonder bewaarde beurt (bv. alleen crisis) bestaat voor de ouders niet
        const heel = a.groep === '3-5' || a.groep === '6-8' || meta.gedeeld;
        gesprekken.push({ id: m.gesprekId, start: meta.start, gedeeld: meta.gedeeld, onderwerpen: meta.onderwerpen, beurten: heel ? beurten.map((b) => ({ rol: b.rol, tekst: b.tekst, tijd: b.tijd })) : null });
      }
      gesprekken.sort((x, y) => x.start.localeCompare(y.start));
      const maak = (g: typeof gesprekken) => {
        const inhoud = { versie: 1, kindId: a.kindId, tijdstip: a.tijdstip, gesprekken: g };
        return C.versleutel(s.b, new TextEncoder().encode(JSON.stringify(inhoud)), C.aadBackup(s.ids.gezinId, s.ids.apparaatId, a.tijdstip));
      };
      // Te groot: de oudste gesprekken vallen af tot het past.
      let bytes = maak(gesprekken);
      while (bytes.length > a.maxBytes && gesprekken.length > 0) {
        gesprekken.shift();
        bytes = maak(gesprekken);
      }
      return { tijdstip: a.tijdstip, bytes };
    },
    wisBeurten: () => opslag.wisBeurten(),
    wisAlles: () => opslag.wisAlles(),
    sleutels: () => opslag.haalSleutels(),
  };
  return kluis;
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
