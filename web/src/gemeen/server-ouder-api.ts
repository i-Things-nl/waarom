// De echte server-aansluiting van de ouder-app (M4): OuderApi over HTTP, plus inloggen met passkeys,
// pushmeldingen (service worker) en de terugkeer van OpenRouter na "AI koppelen".
//
// - De sessie is een HttpOnly-cookie (SameSite=Strict); deze code ziet hem nooit. Elke wijziging gaat
//   met `Origin` (de browser zet die zelf) en JSON.
// - Fouten van de server zijn al Nederlandse zinnen (`{fout}`); die gooien we door als Error.
// - Een verlopen sessie (401) geeft `NietIngelogd`, zodat de app het inlogscherm kan tonen.
import { startAuthentication, startRegistration } from '@simplewebauthn/browser';
import type {
  BewaarUitkomst,
  Dashboard,
  Gezin,
  Gezinslaag,
  Herstelkaart,
  GesprekUitkomst,
  Instructie,
  AiInstellingen,
  SpraakInstelling,
  KindKort,
  Melding,
  NieuwKind,
  OuderApi,
  OuderInstellingen,
  Rol,
  StemOptie,
} from './ouder-api.ts';

export class NietIngelogd extends Error {
  constructor() {
    super('Log opnieuw in.');
    this.name = 'NietIngelogd';
  }
}

export type MeldingenStatus = 'aan' | 'uit' | 'geweigerd' | 'niet-mogelijk';

/** Wat de ouder-app naast OuderApi van de server nodig heeft (afgesproken met dev-design). */
export interface OuderServerExtra {
  sessie(): Promise<'ingelogd' | 'uit' | 'installatie'>;
  installeer(o: { installatiecode: string; gezinsnaam: string; naam: string }): Promise<{ herstelcode: string }>;
  login(): Promise<void>;
  herstel(herstelcode: string): Promise<{ herstelcode: string; gezinsnaam: string }>;
  accepteerUitnodiging(token: string, naam: string): Promise<{ rol: Rol; herstelcode: string; gezinsnaam: string }>;
  uitloggen(): Promise<void>;
  meldingenStatus(): Promise<MeldingenStatus>;
  /** Pas aanroepen na de uitleg in de app: het browserverzoek komt meteen. */
  zetMeldingenAan(apparaatNaam: string): Promise<MeldingenStatus>;
  testMeldingen(): Promise<{ apparaten: number; gelukt: number }>;
  zetEmail(email: string | null): Promise<void>;
}

export interface ServerOuderOpties {
  fetch?: typeof fetch;
  /** Voor de AI-koppeling: naar OpenRouter gaan (standaard location.assign). */
  ga?: (url: string) => void;
}

const AFGEBROKEN = 'Je hebt het inloggen afgebroken. Probeer het nog eens.';
const SW_PAD = '/ouder/sw.js';
const KOPPEL_POLL_MS = 1500;
const KOPPEL_MAX_MS = 5 * 60_000;

type Json = Record<string, unknown>;

export function maakServerOuderApi(o: ServerOuderOpties = {}): OuderApi & OuderServerExtra {
  const doeFetch = o.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  const ga = o.ga ?? ((url: string) => location.assign(url));
  /** Wanneer de koppelcode per kind is gemaakt (voor koppelstatus?sinds=). */
  const koppelSinds = new Map<string, string>();

  async function vraag(methode: string, pad: string, body?: unknown, basis = '/api/ouder'): Promise<Response> {
    const res = await doeFetch(`${basis}${pad}`, {
      method: methode,
      credentials: 'same-origin',
      headers: body === undefined ? {} : { 'content-type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (res.status === 401) throw new NietIngelogd();
    return res;
  }
  async function json<T = Json>(methode: string, pad: string, body?: unknown, basis?: string): Promise<T> {
    const res = await vraag(methode, pad, body, basis);
    const data = (await res.json().catch(() => ({}))) as Json;
    if (!res.ok) throw new Error(typeof data['fout'] === 'string' ? data['fout'] : `Er ging iets mis (${res.status}).`);
    return data as T;
  }
  const leeg = async (methode: string, pad: string, body?: unknown, basis?: string) => {
    await json(methode, pad, body, basis);
  };

  /** Passkey-prompt: afbreken wordt een gewone zin. */
  async function passkey<T>(f: () => Promise<T>): Promise<T> {
    try {
      return await f();
    } catch (e) {
      if (e instanceof Error && (e.name === 'NotAllowedError' || e.name === 'AbortError')) throw new Error(AFGEBROKEN, { cause: e });
      throw e;
    }
  }
  const gezinsnaam = async () => (await json<{ naam: string }>('GET', '/gezin')).naam;

  async function swRegistratie(): Promise<ServiceWorkerRegistration | undefined> {
    if (!('serviceWorker' in navigator)) return undefined;
    return (await navigator.serviceWorker.getRegistration('/ouder/')) ?? undefined;
  }
  const pushMogelijk = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

  async function meldingenStatus(): Promise<MeldingenStatus> {
    if (!pushMogelijk()) return 'niet-mogelijk';
    if (Notification.permission === 'denied') return 'geweigerd';
    const reg = await swRegistratie();
    const abo = await reg?.pushManager.getSubscription();
    return abo && Notification.permission === 'granted' ? 'aan' : 'uit';
  }

  return {
    // --- Gezin en onboarding -------------------------------------------------------------------
    gezin: () => json<Gezin>('GET', '/gezin'),
    geefToestemming: (versie) => leeg('PUT', '/toestemming', { versie }),
    // Alleen in de partnermodus (M7); de partner-server en zijn routes komen later. Tot dan eerlijk weigeren.
    zetNaam: (naam) => leeg('PUT', '/partner/naam', { naam }, '/api'),
    // Alleen in Partner (de server kent deze routes in Thuis niet: 404)
    toestemmingKind: (kindId, versie) => leeg('PUT', `/kinderen/${encodeURIComponent(kindId)}/toestemming`, { versie }),
    trekToestemmingIn: (kindId) => leeg('DELETE', `/kinderen/${encodeURIComponent(kindId)}/toestemming`),
    // M5-wizard: de server-routes volgen (dev-build); tot dan geeft dit een nette fout
    herstelkaart: () => json<Herstelkaart>('GET', '/herstelkaart'),
    bevestigHerstelkaart: () => leeg('POST', '/herstelkaart/bevestig', {}),
    stemmen: () => json<StemOptie[]>('GET', '/stemmen'),
    async stemVoorbeeld(stem) {
      const res = await vraag('POST', '/stem-voorbeeld', { stem });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as Json;
        throw new Error(typeof data['fout'] === 'string' ? data['fout'] : 'De stem lukt nu niet.');
      }
      return res.blob();
    },
    async koppelAi(opties) {
      // M5: vanuit de wizard komt OpenRouter terug op /wizard/, anders op /ouder/.
      const terug = typeof location !== 'undefined' && location.pathname.startsWith('/wizard') ? 'wizard' : 'ouder';
      const { url } = await json<{ url: string }>('POST', '/ai/start', { ...opties, terug });
      // Naar OpenRouter; de app komt terug op …?code=…&state=… (zie verwerkAiTerugkeer).
      ga(url);
      return new Promise<Gezin['ai']>(() => {});
    },
    trekAiSleutelIn: () => leeg('DELETE', '/ai'),
    beveiligingGezien: () => leeg('POST', '/beveiliging/gezien', {}),
    zetInloglink: (aan) => leeg('PUT', '/inloglink', { aan }),
    maakKind: (kind: NieuwKind) => json<KindKort>('POST', '/kinderen', kind),
    async koppelCode(kindId) {
      const r = await json<{ link: string; verlooptOpMs: number; sinds: string }>('POST', `/kinderen/${encodeURIComponent(kindId)}/koppelcode`, {});
      koppelSinds.set(kindId, r.sinds);
      // De QR bevat de koppellink; de code staat in het #fragment en gaat nooit naar een server.
      return { code: r.link, verlooptOpMs: r.verlooptOpMs };
    },
    async wachtOpTablet(kindId) {
      const sinds = koppelSinds.get(kindId);
      if (!sinds) throw new Error('Maak eerst een koppelcode.');
      const eind = Date.now() + KOPPEL_MAX_MS;
      while (Date.now() < eind) {
        const r = await json<{ apparaat: string | null; apparaatId?: string | null }>('GET', `/kinderen/${encodeURIComponent(kindId)}/koppelstatus?sinds=${encodeURIComponent(sinds)}`);
        if (r.apparaat) return { apparaat: r.apparaat, ...(r.apparaatId ? { apparaatId: r.apparaatId } : {}) };
        await new Promise((ok) => setTimeout(ok, KOPPEL_POLL_MS));
      }
      throw new Error('De code is verlopen. Maak een nieuwe code.');
    },

    // --- Dashboard ---------------------------------------------------------------------------------
    dashboard: (kindId) => json<Dashboard>('GET', `/kinderen/${encodeURIComponent(kindId)}/dashboard`),
    geefExtraVraag: (kindId, aantal = 1) => json<{ gebruikt: number; totaal: number | null }>('POST', `/kinderen/${encodeURIComponent(kindId)}/extra-vraag`, { aantal }),
    bewaarRegels: async (kindId, regel) => { await json('PUT', `/kinderen/${encodeURIComponent(kindId)}/regels`, regel); },
    async gesprek(kindId, gesprekId): Promise<GesprekUitkomst> {
      const res = await vraag('GET', `/kinderen/${encodeURIComponent(kindId)}/gesprekken/${encodeURIComponent(gesprekId)}`);
      const data = (await res.json().catch(() => ({}))) as Json;
      if (res.status === 403) return { soort: 'niet-gedeeld', tekst: typeof data['fout'] === 'string' ? data['fout'] : 'Dit gesprek is niet gedeeld.' };
      if (!res.ok) throw new Error(typeof data['fout'] === 'string' ? data['fout'] : 'Er ging iets mis.');
      return { soort: 'inhoud', beurten: data['beurten'] as Extract<GesprekUitkomst, { soort: 'inhoud' }>['beurten'], kindZietDit: data['kindZietDit'] === true };
    },
    async trekApparaatIn(kindId, apparaatId) {
      // Tablet van een kind; anders een ouderapparaat (pushmeldingen).
      const res = await vraag('DELETE', `/kinderen/${encodeURIComponent(kindId)}/apparaten/${encodeURIComponent(apparaatId)}`);
      if (res.ok) return;
      if (res.status !== 404) throw new Error(((await res.json().catch(() => ({}))) as Json)['fout'] as string ?? 'Er ging iets mis.');
      await leeg('DELETE', `/ouder-apparaten/${encodeURIComponent(apparaatId)}`);
    },
    verwijderApparaat: (kindId, apparaatId) =>
      leeg('DELETE', `/kinderen/${encodeURIComponent(kindId)}/apparaten/${encodeURIComponent(apparaatId)}/verwijderen`),
    melding: (id) => json<Melding>('GET', `/meldingen/${encodeURIComponent(id)}`),
    beoordeelMelding: (id, nuttig) => leeg('POST', `/meldingen/${encodeURIComponent(id)}/beoordeling`, { nuttig }),

    // --- Gezinslaag --------------------------------------------------------------------------------
    gezinslaag: (kindId) => json<Gezinslaag>('GET', `/kinderen/${encodeURIComponent(kindId)}/gezinslaag`),
    kindStem: (kindId) => json<{ stem: string; stemmen: StemOptie[] }>('GET', `/kinderen/${encodeURIComponent(kindId)}/stem`),
    zetKindStem: (kindId, stem) => leeg('PUT', `/kinderen/${encodeURIComponent(kindId)}/stem`, { stem }),
    bewaarGezinslaag: (kindId, laag) => json<BewaarUitkomst>('PUT', `/kinderen/${encodeURIComponent(kindId)}/gezinslaag`, laag),
    async *proefgesprek(kindId, tekst) {
      const res = await vraag('POST', `/kinderen/${encodeURIComponent(kindId)}/proefgesprek`, { vraag: tekst });
      if (!res.ok || !res.body) {
        const data = (await res.json().catch(() => ({}))) as Json;
        throw new Error(typeof data['fout'] === 'string' ? data['fout'] : 'Het proefgesprek lukte niet.');
      }
      for await (const regel of ndjson(res.body)) if (typeof regel['zin'] === 'string') yield regel['zin'];
    },
    volledigeInstructie: (kindId) => json<Instructie>('GET', `/kinderen/${encodeURIComponent(kindId)}/instructie`),
    bewaarLeeftijdsprofiel: (kindId, tekst) => json<{ ok: true } | { ok: false; uitleg: string }>('PUT', `/kinderen/${encodeURIComponent(kindId)}/leeftijdsprofiel`, { tekst }),
    spraak: (kindId) => json<SpraakInstelling>('GET', `/kinderen/${encodeURIComponent(kindId)}/spraak`),
    zetSpraak: (kindId, wachtMs) => leeg('PUT', `/kinderen/${encodeURIComponent(kindId)}/spraak`, { wachtMs }),
    aiInstellingen: () => json<AiInstellingen>('GET', '/ai'),
    bewaarAi: (v) => leeg('PUT', '/ai', v),

    // --- Instellingen ------------------------------------------------------------------------------
    instellingen: () => json<OuderInstellingen>('GET', '/instellingen'),
    bewaarBewaartermijn: (t) => leeg('PUT', '/bewaartermijn', t),
    zetRol: (ouderId, rol) => leeg('PUT', `/ouders/${encodeURIComponent(ouderId)}/rol`, { rol }),
    nodigUit: (rol) => json<{ link: string; verlooptOpMs: number }>('POST', '/uitnodigingen', { rol }),
    async exporteer() {
      let bestand = '';
      for (const formaat of ['json', 'html'] as const) {
        const res = await vraag('GET', `/export?formaat=${formaat}`);
        if (!res.ok) throw new Error('Exporteren lukte niet.');
        const naam = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ?? `waarom-export.${formaat}`;
        download(await res.blob(), naam);
        bestand = bestand ? `${bestand} en ${naam}` : naam;
      }
      return { bestand };
    },
    verwijderGezin: (bevestiging) => json<{ ok: boolean }>('POST', '/verwijder', { bevestiging }),

    // --- Inloggen (passkeys) -----------------------------------------------------------------------
    async sessie() {
      const res = await doeFetch('/api/auth/ik', { credentials: 'same-origin' });
      if (res.ok) return 'ingelogd';
      const s = (await (await doeFetch('/api/installatie/status')).json().catch(() => ({}))) as Json;
      return s['nodig'] === true ? 'installatie' : 'uit';
    },
    async installeer(f) {
      const start = await json<{ uitdagingId: string; opties: Parameters<typeof startRegistration>[0]['optionsJSON'] }>('POST', '/installatie/start', f, '/api');
      const antwoord = await passkey(() => startRegistration({ optionsJSON: start.opties }));
      return json<{ herstelcode: string }>('POST', '/installatie/voltooi', { uitdagingId: start.uitdagingId, antwoord }, '/api');
    },
    async login() {
      const start = await json<{ uitdagingId: string; opties: Parameters<typeof startAuthentication>[0]['optionsJSON'] }>('POST', '/auth/inloggen/start', {}, '/api');
      const antwoord = await passkey(() => startAuthentication({ optionsJSON: start.opties }));
      await leeg('POST', '/auth/inloggen/voltooi', { uitdagingId: start.uitdagingId, antwoord }, '/api');
    },
    async herstel(code) {
      await leeg('POST', '/auth/herstel', { herstelcode: code.trim() }, '/api');
      // De herstelsessie mag alleen een nieuwe passkey maken; daarna een nieuwe herstelcode.
      const start = await json<{ uitdagingId: string; opties: Parameters<typeof startRegistration>[0]['optionsJSON'] }>('POST', '/auth/passkey/start', {}, '/api');
      const antwoord = await passkey(() => startRegistration({ optionsJSON: start.opties }));
      const { herstelcode } = await json<{ herstelcode: string }>('POST', '/auth/passkey/voltooi', { uitdagingId: start.uitdagingId, antwoord }, '/api');
      return { herstelcode, gezinsnaam: await gezinsnaam() };
    },
    async accepteerUitnodiging(token, naam) {
      const start = await json<{ uitdagingId: string; opties: Parameters<typeof startRegistration>[0]['optionsJSON'] }>('POST', '/auth/uitnodiging/start', { token, naam }, '/api');
      const antwoord = await passkey(() => startRegistration({ optionsJSON: start.opties }));
      const r = await json<{ rol: Rol; herstelcode: string }>('POST', '/auth/uitnodiging/voltooi', { uitdagingId: start.uitdagingId, antwoord }, '/api');
      return { ...r, gezinsnaam: await gezinsnaam() };
    },
    uitloggen: () => leeg('POST', '/auth/uitloggen', {}, '/api'),

    // --- Meldingen -----------------------------------------------------------------------------------
    meldingenStatus,
    async zetMeldingenAan(apparaatNaam) {
      if (!pushMogelijk()) return 'niet-mogelijk';
      const { publiekeSleutel } = await json<{ publiekeSleutel: string }>('GET', '/push/sleutel');
      const reg = await navigator.serviceWorker.register(SW_PAD, { scope: '/ouder/' });
      await navigator.serviceWorker.ready;
      const toestemming = await Notification.requestPermission();
      if (toestemming !== 'granted') return toestemming === 'denied' ? 'geweigerd' : 'uit';
      const abo = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64url(publiekeSleutel) }));
      const j = abo.toJSON();
      await leeg('POST', '/push/abonnement', { endpoint: j.endpoint, keys: j.keys, naam: apparaatNaam });
      return 'aan';
    },
    testMeldingen: () => json<{ apparaten: number; gelukt: number }>('POST', '/push/test', {}),
    zetEmail: (email) => leeg('PUT', '/email', { email }),
  };
}

/**
 * Terugkeer van OpenRouter na "AI koppelen" (vóór de app rendert): ?code=… (soms &state=…) → server.
 * Haalt de query altijd uit de adresbalk. Geeft `true` als koppelen mislukte (afgebroken,
 * verlopen of geweigerd), voor OuderApp.koppelFout.
 */
export async function verwerkAiTerugkeer(f: typeof fetch = (...a) => fetch(...a)): Promise<boolean> {
  const q = new URLSearchParams(location.search);
  if (!q.has('code') && !q.has('state') && !q.has('error')) return false;
  history.replaceState(null, '', location.pathname + location.hash);
  const code = q.get('code');
  const state = q.get('state');
  // OpenRouter geeft alleen ?code= terug; de server zoekt de poging dan zelf (state is optioneel).
  if (!code) return true;
  try {
    const res = await f('/api/ouder/ai/voltooi', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(state ? { code, state } : { code }) });
    return !res.ok;
  } catch {
    return true;
  }
}

async function* ndjson(body: ReadableStream<Uint8Array>): AsyncGenerator<Json> {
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
        if (regel) yield JSON.parse(regel) as Json;
      }
    }
    if (buffer.trim()) yield JSON.parse(buffer) as Json;
  } finally {
    lezer.releaseLock();
  }
}

function download(blob: Blob, naam: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = naam;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function base64url(s: string): Uint8Array<ArrayBuffer> {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '='));
  const uit = new Uint8Array(new ArrayBuffer(b.length));
  for (let i = 0; i < b.length; i++) uit[i] = b.charCodeAt(i);
  return uit;
}
