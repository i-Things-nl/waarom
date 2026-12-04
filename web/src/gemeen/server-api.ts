// De echte server-aansluiting van de kind-app (M3): KindApi en de spraakbronnen over HTTP.
//
// - Het apparaattoken staat alleen hier (localStorage, sleutel `waarom_apparaat`); de UI raakt het nooit aan.
//   Het gaat als `Authorization: Bearer`, nooit in een URL.
// - /api/kind/vraag stroomt NDJSON: eerst de uitkomst, dan per zin een regel, dan (bij een antwoord) de meta, dan
//   het einde. We geven de uitkomst terug zodra de eerste regel er is; de zinnen volgen als AsyncIterable.
// - Audio alleen in het geheugen: de opname gaat als body mee en wordt daarna losgelaten.
import type { AntwoordMeta, KindApi, KindProfiel, KoppelUitkomst, VraagUitkomst } from './api.ts';
import { NietGekoppeld } from './api.ts';
import type { WebSpraakBronnen } from './web-spraak.ts';

const TOKEN_SLEUTEL = 'waarom_apparaat';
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
    const bewaarBeurt = (waarom: string, beurt: unknown) => {
      const b = leesBeurt(beurt);
      if (b) context = kort([...context, { rol: 'waarom', tekst: b.tekst ?? waarom, volgnummer: b.volgnummer, verborgen: b.verborgen, handtekening: b.handtekening }]);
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

  async function koppel(code: string): Promise<KoppelUitkomst> {
    try {
      const res = await doeFetch(`${basis}/koppel`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code }) });
      if (res.ok) {
        const { apparaattoken } = (await res.json()) as { apparaattoken?: string };
        if (!apparaattoken) return { ok: false, reden: 'storing' };
        opslag.setItem(TOKEN_SLEUTEL, apparaattoken);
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
    wisGesprekken: () => verwacht(doeFetch(`${basis}/gesprekken`, { method: 'DELETE', headers: kop() }), 'wissen'),
    deelLaatsteGesprek: (gedeeld) => verwacht(doeFetch(`${basis}/delen`, { method: 'PUT', ...json({ gedeeld }) }), 'delen'),
    bevestigBekeken: () => verwacht(doeFetch(`${basis}/bekeken`, { method: 'POST', ...json({}) }), 'bekeken'),
    spraak,
  };
}
