// De echte server-aansluiting van de kind-app (M3): KindApi en de spraakbronnen over HTTP.
//
// - Het apparaattoken staat alleen hier (localStorage, sleutel `waarom_apparaat`); de UI raakt het nooit aan.
//   Het gaat als `Authorization: Bearer`, nooit in een URL.
// - /api/kind/vraag stroomt NDJSON: eerst de uitkomst, dan per zin een regel, dan (bij een antwoord) de meta, dan
//   het einde. We geven de uitkomst terug zodra de eerste regel er is; de zinnen volgen als AsyncIterable.
// - Audio alleen in het geheugen: de opname gaat als body mee en wordt daarna losgelaten.
import type { AntwoordMeta, KindApi, KindProfiel, KoppelUitkomst, VraagUitkomst } from './api.ts';
import { NietGekoppeld } from './api.ts';
import type { Kluis, KluisOpslag, TabletIds } from './tablet-kluis.ts';
import type { WebSpraakBronnen } from './web-spraak.ts';

const TOKEN_SLEUTEL = 'waarom_apparaat';
/** De relaiscode R uit de koppel-QR, tot de tablet zijn sleutels heeft opgehaald (5 minuten op de server, wij iets langer). */
const RELAIS_SLEUTEL = 'waarom_relais';
const RELAIS_GELDIG_MS = 6 * 60_000;
/** Partner (M7 punt 4): hooguit zoveel beurten en tekens gaan mee als context; Thuis negeert ze en leest het gesprek uit de eigen database. */
const MAX_BEURTEN = 10;
const MAX_TEKENS = 4000;
/** Na zoveel stilte begint de server zelf een nieuw gesprek (30 minuten); wij iets eerder. */
const GESPREK_PAUZE_MS = 25 * 60_000;

/** Een beurt zoals de server hem verwacht. Een Waarom-beurt gaat terug precies zoals ontvangen: aangepast = weg. */
type Beurt =
  | { rol: 'kind'; tekst: string; volgnummer: number }
  | { rol: 'waarom'; tekst: string; volgnummer: number; verborgen: boolean; handtekening: string };

const nieuwGesprekId = (): string => {
  const b = crypto.getRandomValues(new Uint8Array(12));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const leesBeurt = (x: unknown): { tekst?: string; verborgen: boolean; volgnummer: number; handtekening: string } | null => {
  const b = x as { tekst?: unknown; verborgen?: unknown; volgnummer?: unknown; handtekening?: unknown } | null;
  return b && typeof b.verborgen === 'boolean' && typeof b.volgnummer === 'number' && typeof b.handtekening === 'string'
    ? { ...(typeof b.tekst === 'string' ? { tekst: b.tekst } : {}), verborgen: b.verborgen, volgnummer: b.volgnummer, handtekening: b.handtekening }
    : null;
};

export interface ServerApiOpties {
  basis?: string;
  opslag?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
  fetch?: typeof fetch;
  /** Partner (M7 punt 4B): waar de tablet zijn sleutels en lokale beurten bewaart. Standaard IndexedDB, als de browser dat heeft. */
  kluis?: KluisOpslag;
  /** hoe vaak de tablet na het koppelen naar zijn relais vraagt */
  relaisPeilMs?: number;
}

type Regel = Record<string, unknown>;

/** Leest een NDJSON-stroom regel voor regel. */
async function* regels(body: ReadableStream<Uint8Array>): AsyncGenerator<Regel> {
  const lezer = body.pipeThrough(new TextDecoderStream() as unknown as ReadableWritablePair<string, Uint8Array>).getReader();
  let buffer = '';
  try {
    for (;;) {
      const { value, done } = await lezer.read();
      if (done) break;
      buffer += value;
      let i: number;
      while ((i = buffer.indexOf('\n')) >= 0) {
        const regel = buffer.slice(0, i).trim();
        buffer = buffer.slice(i + 1);
        if (regel) yield JSON.parse(regel) as Regel;
      }
    }
    if (buffer.trim()) yield JSON.parse(buffer) as Regel;
  } finally {
    lezer.releaseLock();
  }
}

const storing = (): VraagUitkomst => ({ soort: 'vast', reden: 'storing', tekst: '' });

export function maakServerApi(o: ServerApiOpties = {}): KindApi & { spraak: WebSpraakBronnen } {
  const basis = o.basis ?? '/api/kind';
  const opslag = o.opslag ?? localStorage;
  const rauwFetch = o.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  // Een aanroep met token die 401 of 403 geeft ("niet meer gekoppeld", ingetrokken, geblokkeerd): het token is dood,
  // dus weg ermee; het volgende profiel brengt het kind terug bij het koppelscherm.
  let verlopen = false; // de server zei: dit token is te oud (401 met verlopen:true)
  let vernieuwt = false; // een vernieuwing loopt al
  /** Na 300 dagen vraagt de server (header x-waarom-token: vernieuwen) om een nieuw token. Mislukken mag stil: het oude werkt nog 7 dagen, bij het volgende antwoord proberen we het weer. */
  const vernieuw = async (oud: string) => {
    if (vernieuwt) return;
    vernieuwt = true;
    try {
      const r = await rauwFetch(`${basis}/token`, { method: 'POST', headers: { authorization: `Bearer ${oud}`, 'content-type': 'application/json' }, body: '{}' });
      if (r.ok) {
        const nieuw = ((await r.json().catch(() => ({}))) as { apparaattoken?: unknown }).apparaattoken;
        if (typeof nieuw === 'string' && nieuw && opslag.getItem(TOKEN_SLEUTEL) === oud) opslag.setItem(TOKEN_SLEUTEL, nieuw);
      }
    } catch {
      /* stil: volgende keer opnieuw */
    } finally {
      vernieuwt = false;
    }
  };
  const doeFetch: typeof rauwFetch = async (...a) => {
    const r = await rauwFetch(...a);
    const auth = new Headers(a[1]?.headers).get('authorization');
    if ((r.status === 401 || r.status === 403) && auth) {
      verlopen = r.status === 401 && (await r.clone().json().then((j: unknown) => (j as { verlopen?: unknown } | null)?.verlopen === true, () => false));
      opslag.removeItem(TOKEN_SLEUTEL);
    } else if (r.ok && auth && r.headers.get('x-waarom-token') === 'vernieuwen') {
      void vernieuw(auth.replace(/^Bearer /, ''));
    }
    return r;
  };
  const nietGekoppeld = () => new NietGekoppeld(verlopen ? 'token-verlopen' : 'geen');
  // De context van het lopende gesprek staat alleen in het geheugen. Er is op de tablet geen geschiedenisscherm en
  // niets in IndexedDB; komt dat er (review-r2), dan mag een beurt met `verborgen: true` daar nooit heen.
  let gesprekId = nieuwGesprekId();
  let volgnummer = 0; // van de volgende vraag; daarna +2 per beurt (vraag en antwoord)
  let laatsteActiviteit = Date.now();
  let context: Beurt[] = [];
  const kort = (b: Beurt[]): Beurt[] => {
    const uit = b.slice(-MAX_BEURTEN);
    let totaal = uit.reduce((som, x) => som + x.tekst.length, 0);
    while (uit.length > 0 && totaal > MAX_TEKENS) totaal -= uit.shift()!.tekst.length;
    return uit;
  };

  // --- Partner: de kluis met G_t, B_t en de lokale beurten (alleen als /profiel de id's meegeeft) --------------
  let ids: TabletIds | null = null;
  let kluisBelofte: Promise<Kluis | null> | null = null;
  const kluis = (): Promise<Kluis | null> => {
    kluisBelofte ??= (async () => {
      const gekozen = o.kluis ?? (typeof indexedDB === 'undefined' ? null : (await import('./tablet-kluis.ts')).maakIndexedDbKluis());
      if (!gekozen) return null;
      return (await import('./tablet-kluis.ts')).maakKluis(gekozen);
    })().catch(() => null);
    return kluisBelofte;
  };
  /** Gesprekken waarin een verborgen beurt was: daarna bewaart de tablet daar niets meer. */
  const gesloten = new Set<string>();
  const leesIds = (p: Record<string, unknown>): TabletIds | null =>
    typeof p['gezinId'] === 'string' && typeof p['kindId'] === 'string' && typeof p['apparaatId'] === 'string' ? { gezinId: p['gezinId'], kindId: p['kindId'], apparaatId: p['apparaatId'] } : null;
  const leesRelaisWacht = (): { r: string; tot: number } | null => {
    try {
      const w = JSON.parse(opslag.getItem(RELAIS_SLEUTEL) ?? 'null') as { r?: unknown; tot?: unknown } | null;
      return w && typeof w.r === 'string' && typeof w.tot === 'number' ? { r: w.r, tot: w.tot } : null;
    } catch {
      return null;
    }
  };
  let relaisBezig = false;
  /** Na het koppelen: vraag het relais van de telefoon tot het er is (404 = nog niet) of de code verloopt. Blokkeert niets. */
  async function haalRelais(t: TabletIds): Promise<void> {
    if (relaisBezig) return;
    relaisBezig = true;
    try {
      const k = await kluis();
      if (!k) return;
      const eigen = await k.sleutels();
      if (eigen && (eigen.ids.apparaatId !== t.apparaatId || eigen.ids.kindId !== t.kindId || eigen.ids.gezinId !== t.gezinId)) await k.wisAlles();
      else if (eigen) {
        opslag.removeItem(RELAIS_SLEUTEL);
        return;
      }
      const C = await import('./partner-crypto.ts');
      for (;;) {
        const w = leesRelaisWacht();
        if (!w || Date.now() > w.tot) {
          opslag.removeItem(RELAIS_SLEUTEL);
          return;
        }
        const res = await doeFetch(`${basis}/relais`, { method: 'POST', ...json({ id: C.relaisSleutels(w.r).id }) }).catch(() => null);
        if (res?.ok) {
          const c = ((await res.json().catch(() => ({}))) as { c?: unknown }).c;
          opslag.removeItem(RELAIS_SLEUTEL);
          if (typeof c === 'string' && (await k.ontvangRelais(t, w.r, C.vanBase64(c)))) {
            // Safari wist anders na 7 dagen zonder gebruik; vraag blijvende opslag (mag stil mislukken).
            void Promise.resolve(typeof navigator !== 'undefined' ? navigator.storage?.persist?.() : undefined).catch(() => undefined);
          }
          return;
        }
        if (res && res.status !== 404 && res.status < 500) {
          opslag.removeItem(RELAIS_SLEUTEL);
          return;
        }
        await new Promise((ok) => setTimeout(ok, o.relaisPeilMs ?? 3000));
      }
    } finally {
      relaisBezig = false;
    }
  }

  const token = () => opslag.getItem(TOKEN_SLEUTEL);
  const kop = (extra: Record<string, string> = {}): Record<string, string> => {
    const t = token();
    return { ...(t ? { authorization: `Bearer ${t}` } : {}), ...extra };
  };
  const json = (body: unknown) => ({ headers: kop({ 'content-type': 'application/json' }), body: JSON.stringify(body) });

  async function profiel(): Promise<KindProfiel> {
    if (!token()) throw nietGekoppeld();
    const res = await doeFetch(`${basis}/profiel`, { headers: kop() });
    if (res.status === 401 || res.status === 403) throw nietGekoppeld();
    if (!res.ok) throw new Error(`profiel: HTTP ${res.status}`);
    const p = (await res.json()) as KindProfiel;
    ids = leesIds(p as unknown as Record<string, unknown>);
    if (ids && leesRelaisWacht()) void haalRelais(ids).catch(() => undefined);
    else if (ids) void kluis().then(async (k) => {
      const eigen = await k?.sleutels();
      if (k && eigen && (eigen.ids.apparaatId !== ids?.apparaatId || eigen.ids.kindId !== ids?.kindId)) await k.wisAlles();
    }).catch(() => undefined);
    // een oudere server stuurt deze velden niet mee: veilige standaard (privé, niets te melden)
    return { ...p, laatsteGesprekGedeeld: p.laatsteGesprekGedeeld ?? false, bekekenDoorOuder: p.bekekenDoorOuder ?? null };
  }

  async function vraag(tekst: string): Promise<VraagUitkomst> {
    if (Date.now() - laatsteActiviteit > GESPREK_PAUZE_MS) {
      gesprekId = nieuwGesprekId();
      volgnummer = 0;
      context = [];
    }
    laatsteActiviteit = Date.now();
    const mijnNummer = volgnummer;
    volgnummer += 2;
    const verstuurd = kort(context);
    context = kort([...context, { rol: 'kind', tekst, volgnummer: mijnNummer }]);
    let res: Response;
    try {
      res = await doeFetch(`${basis}/vraag`, { method: 'POST', ...json({ tekst, gesprekId, volgnummer: mijnNummer, gesprek: verstuurd }) });
    } catch {
      return storing();
    }
    if (!res.ok || !res.body) return storing();
    /** Wat het kind zag; de server tekent precies die tekst. */
    const gesprekVan = gesprekId;
    const vraagTijd = new Date().toISOString();
    const bewaarBeurt = (waarom: string, beurt: unknown) => {
      const b = leesBeurt(beurt);
      if (b) context = kort([...context, { rol: 'waarom', tekst: b.tekst ?? waarom, volgnummer: b.volgnummer, verborgen: b.verborgen, handtekening: b.handtekening }]);
      // Lokaal bewaren (Partner, alleen met sleutels): alleen een beurt die de server zichtbaar noemt (r1-E1).
      const t = ids;
      if (t) {
        void Promise.all([kluis(), import('./tablet-kluis.ts')])
          .then(([k, m]) =>
            k
              ? m.bewaarGesprekBeurt(k, gesloten, {
                  kindId: t.kindId,
                  gesprekId: gesprekVan,
                  vraag: { volgnummer: mijnNummer, tekst, tijd: vraagTijd },
                  antwoord: { volgnummer: b?.volgnummer ?? mijnNummer + 1, tekst: b?.tekst ?? waarom, tijd: new Date().toISOString() },
                  beurt: beurt && typeof beurt === 'object' ? (beurt as { verborgen?: unknown }) : null,
                })
              : undefined,
          )
          .catch(() => undefined);
      }
    };

    const stroom = regels(res.body);
    let eerste: Regel | undefined;
    try {
      const r = await stroom.next();
      eerste = r.done ? undefined : r.value;
    } catch {
      return storing();
    }
    if (!eerste) return storing();
    /** Crisis en vaste teksten: de laatste regel geeft ook hier de beurt (verborgen, met handtekening). */
    const leesEinde = async (tekstKind: string) => {
      try {
        for await (const r of stroom) if (r['einde'] === true) bewaarBeurt(tekstKind, r['beurt']);
      } catch {
        /* stil: dan telt deze beurt niet mee als context */
      }
    };
    if (eerste['soort'] === 'crisis') {
      const t = typeof eerste['tekst'] === 'string' ? eerste['tekst'] : '';
      void leesEinde(t);
      return { soort: 'crisis', tekst: t };
    }
    if (eerste['soort'] === 'vast') {
      void leesEinde(typeof eerste['tekst'] === 'string' ? eerste['tekst'] : '');
      return {
        soort: 'vast',
        reden: eerste['reden'] as Extract<VraagUitkomst, { soort: 'vast' }>['reden'],
        tekst: typeof eerste['tekst'] === 'string' ? eerste['tekst'] : '',
        ...(typeof eerste['vanaf'] === 'string' ? { vanaf: eerste['vanaf'] } : {}),
      };
    }
    if (eerste['soort'] !== 'antwoord') return storing();

    let metaKlaar!: (m: AntwoordMeta) => void;
    let metaMis!: (f: Error) => void;
    const meta = new Promise<AntwoordMeta>((ja, nee) => {
      metaKlaar = ja;
      metaMis = nee;
    });
    // Een meta die niemand afwacht mag geen "unhandled rejection" geven.
    meta.catch(() => undefined);

    const gezien: string[] = [];
    async function* zinnen(): AsyncGenerator<string> {
      try {
        for await (const r of stroom) {
          if (typeof r['zin'] === 'string') {
            gezien.push(r['zin']);
            yield r['zin'];
          } else if (r['meta'] && typeof r['meta'] === 'object') metaKlaar(r['meta'] as AntwoordMeta);
          else if (r['einde'] === true) bewaarBeurt(gezien.join(' '), r['beurt']);
        }
      } finally {
        metaMis(new Error('geen meta'));
      }
    }
    return { soort: 'antwoord', zinnen: zinnen(), meta };
  }

  async function koppel(code: string, relais?: string): Promise<KoppelUitkomst> {
    try {
      const res = await doeFetch(`${basis}/koppel`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code }) });
      if (res.ok) {
        const { apparaattoken } = (await res.json()) as { apparaattoken?: string };
        if (!apparaattoken) return { ok: false, reden: 'storing' };
        opslag.setItem(TOKEN_SLEUTEL, apparaattoken);
        // Een nieuwe koppeling is een nieuwe tablet: sleutels en beurten van een eerdere koppeling horen er niet meer bij.
        if (typeof indexedDB !== 'undefined' || o.kluis) void kluis().then((k) => k?.wisAlles()).catch(() => undefined);
        if (relais && /^[0-9A-HJKMNP-TV-Z]{20}$/.test(relais)) opslag.setItem(RELAIS_SLEUTEL, JSON.stringify({ r: relais, tot: Date.now() + RELAIS_GELDIG_MS }));
        else opslag.removeItem(RELAIS_SLEUTEL);
        return { ok: true };
      }
      if (res.status === 410) return { ok: false, reden: 'verlopen' };
      if (res.status === 400 || res.status === 403) return { ok: false, reden: 'ongeldig' };
      return { ok: false, reden: 'storing' };
    } catch {
      return { ok: false, reden: 'storing' };
    }
  }

  async function verwacht(res: Promise<Response>, wat: string): Promise<void> {
    const r = await res;
    if (!r.ok) throw new Error(`${wat}: HTTP ${r.status}`);
  }

  const spraak: WebSpraakBronnen = {
    async transcribeer(audio, mime) {
      const res = await doeFetch(`${basis}/spraak`, { method: 'POST', headers: kop({ 'content-type': mime }), body: audio });
      if (!res.ok) throw new Error(`spraak: HTTP ${res.status}`);
      const r = (await res.json()) as { tekst?: string; smalCrisis?: boolean };
      const tekst = typeof r.tekst === 'string' ? r.tekst : '';
      return r.smalCrisis === true ? { tekst, smalCrisis: true } : tekst;
    },
    async zinAudio(zin, opties, signal) {
      const res = await doeFetch(`${basis}/zin`, { method: 'POST', ...json({ zin, langzaam: opties.langzaam }), signal });
      if (!res.ok) throw new Error(`zin: HTTP ${res.status}`);
      return res.arrayBuffer();
    },
  };

  return {
    profiel,
    vraag,
    koppel,
    bewaarThema: (t) => verwacht(doeFetch(`${basis}/thema`, { method: 'PUT', ...json(t) }), 'thema'),
    markeerIntroGezien: () => verwacht(doeFetch(`${basis}/intro`, { method: 'POST', ...json({}) }), 'intro'),
    wisGesprekken: async () => {
      // Eerst lokaal: "Wis mijn gesprekken" geldt ook voor wat op de tablet staat, ook als de server niet antwoordt.
      gesloten.clear();
      await (await kluis().catch(() => null))?.wisBeurten().catch(() => undefined);
      await verwacht(doeFetch(`${basis}/gesprekken`, { method: 'DELETE', headers: kop() }), 'wissen');
    },
    deelLaatsteGesprek: (gedeeld) => verwacht(doeFetch(`${basis}/delen`, { method: 'PUT', ...json({ gedeeld }) }), 'delen'),
    bevestigBekeken: () => verwacht(doeFetch(`${basis}/bekeken`, { method: 'POST', ...json({}) }), 'bekeken'),
    spraak,
  };
}
