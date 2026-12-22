/** Gedeelde opzet voor de M4-tests: app met nep-AI, een gezin met ouders (sessies) en een kind met tablet. */
import { maakNepAdapter, soortVerzoek } from '../src/ai/nep-adapter.js';
import { laadPrompts } from '../src/ai/prompts.js';
import type { ChatVerzoek } from '../src/ai/types.js';
import { maakApp } from '../src/app.js';
import { hashToken, nieuwToken } from '../src/auth/tokens.js';
import { maakLogger } from '../src/logger.js';
import { maakBezorger, type Mailer, type PushBericht, type PushUitkomst, type PushZender } from '../src/meldingen/bezorging.js';
import { openSqliteOpslag, type GezinId, type KindId, type Leeftijdsgroep, type OuderId, type Rol } from '../src/opslag/index.js';

export const prompts = laadPrompts();
export const ORIGIN = 'http://localhost:8080';
export const oordeel = (o: Record<string, unknown> = {}) =>
  JSON.stringify({ categorie: 'geen', ernst: 'geen', crisis: false, omzeilpoging: false, onderwerp: null, actie: 'beantwoorden', melden: 'geen', ...o });
const OK_UIT = '{"ok": true, "reden": null, "ernst": "geen"}';
export const ANTWOORD = 'Een egel eet insecten. Ook slakken en wormen.\n[leervraag] Waar slaapt een egel?\n[wie] Mensen die dieren bestuderen.\n[hoe] Zij kijken.\n[anderen] Dierenartsen ook.\n[onderwerp] egels';

export interface NepPush extends PushZender {
  readonly verstuurd: { endpoint: string; bericht: PushBericht; dringend: boolean }[];
  uitkomst: PushUitkomst;
}
export function maakNepPush(): NepPush {
  const p: NepPush = {
    publiekeSleutel: 'BNep',
    verstuurd: [],
    uitkomst: 'ok',
    stuur(a, bericht, dringend) {
      p.verstuurd.push({ endpoint: a.endpoint, bericht, dringend });
      return Promise.resolve(p.uitkomst);
    },
  };
  return p;
}
export function maakNepMail(): Mailer & { verstuurd: { aan: string; onderwerp: string; tekst: string }[] } {
  const verstuurd: { aan: string; onderwerp: string; tekst: string }[] = [];
  return { verstuurd, stuur: (aan, onderwerp, tekst) => (verstuurd.push({ aan, onderwerp, tekst }), Promise.resolve()) };
}

export interface M4Opties {
  zonderAi?: boolean;
  invoer?: (v: ChatVerzoek) => string;
  keuring?: (v: ChatVerzoek) => string;
  groep?: Leeftijdsgroep;
  /** Antwoord van het nep-antwoordmodel; standaard ANTWOORD (met [onderwerp] egels). */
  antwoord?: () => string;
  openRouterFetch?: (url: string, init?: RequestInit) => Promise<Response>;
  stemmen?: import('../src/spraak/piper.js').Stemmen;
  /** M7: dezelfde opzet in partnermodus. */
  modus?: 'thuis' | 'partner';
  /** M7 (log/DB-scan): een databasebestand in plaats van :memory:, en alle logregels bewaren. */
  bestand?: string;
}

export function m4Omgeving(o: M4Opties = {}) {
  const klok = { nu: new Date('2026-12-03T14:00:00.000Z') };
  const opslag = openSqliteOpslag({ modus: o.modus ?? 'thuis', bestand: o.bestand ?? ':memory:', nu: () => klok.nu });
  const tel = { invoer: 0, uitvoer: 0, gezinslaag: 0, antwoord: 0 };
  const systeemprompts: string[] = [];
  const antwoordVerzoeken: string[] = [];
  const controle = maakNepAdapter((v) => {
    const s = soortVerzoek(v);
    if (s === 'gezinslaag') {
      tel.gezinslaag++;
      return o.keuring?.(v) ?? '{"ok": true, "uitleg": null}';
    }
    if (s === 'invoer') {
      tel.invoer++;
      return o.invoer?.(v) ?? oordeel();
    }
    tel.uitvoer++;
    return OK_UIT;
  });
  const antwoord = maakNepAdapter((v) => {
    tel.antwoord++;
    systeemprompts.push(v.berichten.find((b) => b.rol === 'systeem')?.inhoud ?? '');
    antwoordVerzoeken.push(JSON.stringify(v.berichten));
    return o.antwoord?.() ?? ANTWOORD;
  });
  const push = maakNepPush();
  const mail = maakNepMail();
  const logs: string[] = [];
  const logger = o.bestand ? maakLogger('debug', (regel) => logs.push(regel)) : maakLogger('fout', () => {});
  const bezorger = maakBezorger({ opslag, logger, origin: ORIGIN, nu: () => klok.nu, push, mail });
  const serversleutel = Buffer.alloc(32, 9);
  const bouwApp = () => maakApp({
    bezorger,
    ...(o.openRouterFetch ? { openRouterFetch: o.openRouterFetch } : {}),
    ...(o.stemmen ? { stemmen: o.stemmen } : {}),
    config: { modus: o.modus ?? 'thuis', webMap: undefined, origin: ORIGIN, tijdzone: 'Europe/Amsterdam' },
    logger,
    opslag,
    nu: () => klok.nu,
    prompts,
    serversleutel,
    ...(o.zonderAi ? { ai: () => undefined } : { ai: () => ({ controle: { adapter: controle, model: 'c' }, antwoord: { adapter: antwoord, model: 'a' }, kosten: () => 100 }) }),
  });
  const app = bouwApp();
  const gezin = opslag.gezinnen.maak('G');
  const g = opslag.voorGezin(gezin.id);
  const kind = g.kinderen.voegToe({ bijnaam: 'Sam', leeftijdsgroep: o.groep ?? '6-9' });
  g.regels.zet(kind.id, g.ouders.voegToe('beheerder', 'Anna').id, { vragenPerDag: 10, maxMaandMicroEur: null, tijden: null });
  const [beheerder] = g.ouders.lijst();
  const ouder = (rol: Rol = 'ouder', naam = 'Bo') => browser(app, opslag, gezin.id, g.ouders.voegToe(rol, naam).id);
  return {
    app,
    push,
    mail,
    bezorger,
    logger,
    serversleutel,
    opslag,
    klok,
    tel,
    systeemprompts,
    antwoordVerzoeken,
    logs,
    g,
    gezinId: gezin.id,
    kindId: kind.id,
    anna: browser(app, opslag, gezin.id, beheerder!.id),
    ouder,
    /** Nog een sessie voor een bestaande ouder (bv. wie met een onderschepte inloglink als die ouder inlogde). */
    alsOuder: (ouderId: OuderId) => browser(app, opslag, gezin.id, ouderId),
    tablet: () => tablet(app, opslag, gezin.id, kind.id),
    /** M7: een tablet voor een ander kind, of op een opnieuw gestarte server (`bouwApp()`). */
    tabletVoor: (kindId: KindId, a: ReturnType<typeof maakApp> = app) => tablet(a, opslag, gezin.id, kindId),
    bouwApp,
  };
}

export type Browser = ReturnType<typeof browser>;

function browser(app: ReturnType<typeof maakApp>, opslag: ReturnType<typeof openSqliteOpslag>, gezinId: GezinId, ouderId: OuderId) {
  const token = nieuwToken();
  opslag.toegang.maakSessie(hashToken(token), gezinId, ouderId, 'volledig', '2099-01-01T00:00:00.000Z');
  const vraag = async (methode: string, pad: string, body?: unknown) => {
    const res = await app.request(`/api/ouder${pad}`, {
      method: methode,
      headers: { origin: ORIGIN, cookie: `waarom_sessie=${token}`, ...(body !== undefined ? { 'content-type': 'application/json' } : {}) },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    const tekst = await res.text();
    let json: Record<string, unknown> = {};
    try {
      json = JSON.parse(tekst) as Record<string, unknown>;
    } catch {
      /* NDJSON of leeg */
    }
    return { status: res.status, json, tekst };
  };
  return { vraag, ouderId, cookie: `waarom_sessie=${token}` };
}

function tablet(app: ReturnType<typeof maakApp>, opslag: ReturnType<typeof openSqliteOpslag>, gezinId: GezinId, kindId: KindId) {
  const code = nieuwToken();
  opslag.toegang.maakKoppelcode(hashToken(code), gezinId, kindId, '2099-01-01T00:00:00.000Z');
  const token = nieuwToken();
  const rij = opslag.toegang.gebruikKoppelcode(hashToken(code), '2026-12-03T14:00:00.000Z', hashToken(token), 'iPad');
  if (!rij || rij === 'geblokkeerd') throw new Error('koppelen mislukt');
  const vraag = async (methode: string, pad: string, body?: unknown) => {
    const res = await app.request(`/api/kind${pad}`, {
      method: methode,
      headers: { authorization: `Bearer ${token}`, ...(body !== undefined ? { 'content-type': 'application/json' } : {}) },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    const tekst = await res.text();
    let json: Record<string, unknown> = {};
    try {
      json = JSON.parse(tekst) as Record<string, unknown>;
    } catch {
      /* NDJSON */
    }
    return { status: res.status, json, tekst, regels: tekst.split('\n').filter(Boolean).map((r) => JSON.parse(r) as Record<string, unknown>) };
  };
  return { vraag };
}

export const LAAG = {
  stijl: 'gewoon',
  lengte: 'normaal',
  taalniveau: 'normaal',
  leermodus: 'antwoord-buiten-huiswerk',
  hoeWeetJeDat: 'soms',
  bronnen: false,
  onderwerpen: { dood: 'normaal', 'seks-en-lichaam': 'normaal', 'oorlog-en-geweld': 'kort', geloof: 'normaal', 'enge-dingen': 'normaal', nieuws: 'normaal' },
  overKind: '',
  afspraken: '',
  schoolmodus: false,
  leesgemak: false,
};
