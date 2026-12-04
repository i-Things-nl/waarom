/* eslint-disable @typescript-eslint/no-explicit-any */
// QA (dev-qa), M7: opzet voor de onafhankelijke Partner-tests. Eigen opzet (niet van de bouwer): één
// Partner-server in het proces, meerdere gezinnen die via de echte routes worden aangemaakt (magic link,
// kinderen, tablet-koppeling, vraag, crisis, back-up, relais, push, uitnodiging), met herkenbare markers.
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { afterAll } from 'vitest';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { maakNepAdapter, soortVerzoek } from '../src/ai/nep-adapter.js';
import { versleutelAiSleutel } from '../src/ai/koppeling.js';
import { maakApp } from '../src/app.js';
import { hashToken, nieuwToken } from '../src/auth/tokens.js';
import { maakLogger } from '../src/logger.js';
import { maakBezorger } from '../src/meldingen/bezorging.js';
import { openSqliteOpslag, type GezinId } from '../src/opslag/index.js';
import { gezinsSleutelpaar, hoofdsleutel } from '../src/partner/sleutels.js';
import { TOESTEMMING_VERSIES } from '../src/routes/ouder-onboarding.js';
import { gezinCode } from '../src/routes/beheer.js';
import { ANTWOORD, maakNepMail, maakNepPush, oordeel, prompts } from './m4-hulp.js';

export const ORIGIN = 'http://localhost:8080';
export const BEHEER = 'beheer@partner.nl';
export const SERVERSLEUTEL = Buffer.alloc(32, 7);

export interface Antwoord {
  status: number;
  tekst: string;
  json: any;
}

export interface Gezin {
  letter: string;
  gezinId: GezinId;
  code: string;
  gezinsnaam: string;
  email: string;
  ouder: { id: string; cookie: string; token: string };
  ouder2: { id: string; cookie: string; token: string };
  verzorger: { id: string; cookie: string; token: string };
  kinderen: { id: string; bijnaam: string }[];
  tablet: { token: string; apparaatId: string; kindId: string };
  gesprekId: string;
  meldingId: string;
  uitnodigingToken: string;
  relaisId: string;
  pushEndpoint: string;
  koppelcode: string;
  aiSleutel: string;
  /** Tekst die in geen enkel antwoord aan een ander gezin mag staan. */
  markers: string[];
  pk: string;
  backupBytes: string;
}

export async function wereld() {
  // Eigen map (niet die van hulp.ts: die wordt na elke test gewist); opruimen na het hele bestand.
  const map = mkdtempSync(join(tmpdir(), 'waarom-qa-m7-'));
  afterAll(() => rmSync(map, { recursive: true, force: true }));
  const bestand = join(map, 'waarom.db');
  const klok = { nu: new Date('2026-12-04T10:00:00.000Z') };
  const opslag = openSqliteOpslag({ modus: 'partner', bestand, nu: () => klok.nu });
  const mail = maakNepMail();
  const push = maakNepPush();
  const logs: string[] = [];
  const logger = maakLogger('debug', (r) => logs.push(r));
  const bezorger = maakBezorger({ opslag, logger, origin: ORIGIN, nu: () => klok.nu, push, mail });
  const controle = maakNepAdapter((v) => (soortVerzoek(v) === 'invoer' ? ((v.berichten.at(-1)?.inhoud ?? '').includes('QACRISIS') ? oordeel({ categorie: 'pesten', ernst: 'middel', melden: 'middel' }) : oordeel()) : '{"ok": true, "reden": null, "ernst": "geen"}'));
  const antwoord = maakNepAdapter(() => ANTWOORD);
  const app = maakApp({
    config: { modus: 'partner', webMap: undefined, origin: ORIGIN, tijdzone: 'Europe/Amsterdam', beheerEmails: [BEHEER] },
    logger,
    opslag,
    nu: () => klok.nu,
    prompts,
    serversleutel: SERVERSLEUTEL,
    bezorger,
    mail,
    ai: () => ({ controle: { adapter: controle, model: 'c' }, antwoord: { adapter: antwoord, model: 'a' }, kosten: () => 100 }),
  });
  let ip = 1;
  const vraag = async (methode: string, pad: string, o: { cookie?: string; token?: string; body?: unknown; ip?: string } = {}): Promise<Antwoord> => {
    const res = await app.request(
      pad,
      {
        method: methode,
        headers: {
          origin: ORIGIN,
          ...(o.cookie ? { cookie: o.cookie } : {}),
          ...(o.token ? { authorization: `Bearer ${o.token}` } : {}),
          ...(o.body !== undefined ? { 'content-type': 'application/json' } : {}),
        },
        ...(o.body !== undefined ? { body: JSON.stringify(o.body) } : {}),
      },
      { incoming: { socket: { remoteAddress: o.ip ?? `10.${(ip >> 16) & 255}.${(ip >> 8) & 255}.${(ip++ & 255) || 1}` } } },
    );
    const tekst = await res.text();
    let json: any = {};
    try {
      json = JSON.parse(tekst);
    } catch {
      /* leeg of NDJSON */
    }
    return { status: res.status, tekst, json };
  };
  const tokenUit = (aan: string) => [...mail.verstuurd].reverse().find((x) => x.aan === aan)?.tekst.match(/#inlog=([A-Za-z0-9_-]+)/)?.[1];
  const beheerCookie = async () => {
    await vraag('POST', '/api/beheer/auth/link', { body: { email: BEHEER } });
    const r = await app.request('/api/beheer/auth/link/verifieer', { method: 'POST', headers: { origin: ORIGIN, 'content-type': 'application/json' }, body: JSON.stringify({ token: tokenUit(BEHEER) }) }, { incoming: { socket: { remoteAddress: '10.250.0.1' } } });
    return (r.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
  };
  const sessie = (gezinId: GezinId, ouderId: string) => {
    const token = nieuwToken();
    opslag.toegang.maakSessie(hashToken(token), gezinId, ouderId as never, 'volledig', '2099-01-01T00:00:00.000Z');
    return { id: ouderId, token, cookie: `waarom_sessie=${token}` };
  };

  async function maakGezin(letter: string): Promise<Gezin> {
    const email = `ouder-${letter.toLowerCase()}@voorbeeld.nl`;
    await vraag('POST', '/api/partner/link', { body: { email } });
    const r = await app.request('/api/partner/link/verifieer', { method: 'POST', headers: { origin: ORIGIN, 'content-type': 'application/json' }, body: JSON.stringify({ token: tokenUit(email) }) }, { incoming: { socket: { remoteAddress: `10.251.0.${letter.charCodeAt(0)}` } } });
    const cookie = (r.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
    const gezinId = opslag.partner!.ouderMetEmail(email)!.gezinId as GezinId;
    const g = opslag.voorGezin(gezinId);
    const beheerder = g.ouders.lijst()[0]!;
    const token = cookie.split('=')[1]!;
    const gezinsnaam = `Gezinsnaam${letter}Geheim`;
    await vraag('PUT', '/api/partner/naam', { cookie, body: { naam: `Voornaam${letter}Geheim` } });
    const ouder = { id: beheerder.id as string, token, cookie };
    const ouder2 = sessie(gezinId, g.ouders.voegToe('ouder', `Tweede${letter}Geheim`).id);
    const verzorger = sessie(gezinId, g.ouders.voegToe('verzorger', `Oppas${letter}Geheim`).id);

    const sp = gezinsSleutelpaar(hoofdsleutel(randomBytes(20)));
    const pk = Buffer.from(sp.pk).toString('base64');
    const s = await vraag('PUT', '/api/ouder/sleutel', { cookie, body: { pk } });
    if (s.status !== 200) throw new Error(`pk ${s.status} ${s.tekst}`);

    const kinderen: { id: string; bijnaam: string }[] = [];
    for (const n of [1, 2]) {
      const bijnaam = `Kind${letter}${n}Geheim`;
      const kd = await vraag('POST', '/api/ouder/kinderen', { cookie, body: { bijnaam, groep: '6-8', ouders: 'papa', vragenPerDag: 20, maxPerMaandEuro: 50, tijden: null } });
      if (kd.status !== 201) throw new Error(`kind ${kd.status} ${kd.tekst}`);
      const t = await vraag('PUT', `/api/ouder/kinderen/${kd.json.id}/toestemming`, { cookie, body: { versie: TOESTEMMING_VERSIES.at(-1) } });
      if (t.status !== 200) throw new Error(`toestemming ${t.status} ${t.tekst}`);
      kinderen.push({ id: kd.json.id, bijnaam });
    }
    const kc = await vraag('POST', `/api/ouder/kinderen/${kinderen[0]!.id}/koppelcode`, { cookie, body: {} });
    if (kc.status !== 200) throw new Error(`koppelcode ${kc.status} ${kc.tekst}`);
    const kop = await vraag('POST', '/api/kind/koppel', { body: { code: kc.json.code, naam: `Tablet${letter}Geheim` } });
    if (kop.status !== 200) throw new Error(`koppel ${kop.status} ${kop.tekst}`);
    const apparaat = g.apparaten.lijst(kinderen[0]!.id as never)[0];
    const tablet = { token: kop.json.apparaattoken as string, apparaatId: apparaat!.id as string, kindId: kinderen[0]!.id };
    // Een tweede, ongebruikte koppelcode voor een ander kind.
    const kc2 = await vraag('POST', `/api/ouder/kinderen/${kinderen[1]!.id}/koppelcode`, { cookie, body: {} });

    const gesprekId = `gesprek-${letter}-1`;
    const v1 = await vraag('POST', '/api/kind/vraag', { token: tablet.token, body: { tekst: `Wat eet de ZEBRA${letter}VRAAG?`, gesprekId, volgnummer: 0, gesprek: [] } });
    if (v1.status !== 200) throw new Error(`vraag ${v1.status} ${v1.tekst}`);
    const v2 = await vraag('POST', '/api/kind/vraag', { token: tablet.token, body: { tekst: `QACRISIS ${letter} ik wil niet meer`, gesprekId: `gesprek-${letter}-2`, volgnummer: 0, gesprek: [] } });
    if (v2.status !== 200) throw new Error(`crisis ${v2.status} ${v2.tekst}`);
    const meldingId = g.meldingen.lijst()[0]?.id as string;
    if (!meldingId) throw new Error('geen melding');

    const backupBytes = randomBytes(80).toString('base64');
    const b = await vraag('PUT', '/api/kind/backup', { token: tablet.token, body: { tijdstip: '2026-12-04T09:59:00.000Z', inhoud: backupBytes } });
    if (b.status !== 200) throw new Error(`backup ${b.status} ${b.tekst}`);

    const relaisId = `REL${letter}`.padEnd(24, 'x');
    const rl = await vraag('POST', '/api/ouder/relais', { cookie, body: { doel: 'telefoon', id: relaisId, c: randomBytes(48).toString('base64') } });
    if (rl.status !== 200) throw new Error(`relais ${rl.status} ${rl.tekst}`);

    const pushEndpoint = `https://fcm.googleapis.com/fcm/send/QA${letter}Geheim`;
    const pa = await vraag('POST', '/api/ouder/push/abonnement', { cookie, body: { endpoint: pushEndpoint, keys: { p256dh: 'B'.repeat(65).replace(/B/g, 'A'), auth: 'A'.repeat(22) }, naam: `Telefoon${letter}Geheim` } });
    if (pa.status !== 200) throw new Error(`push ${pa.status} ${pa.tekst}`);

    const un = await vraag('POST', '/api/ouder/uitnodigingen', { cookie, body: { rol: 'ouder' } });
    if (un.status !== 200) throw new Error(`uitnodiging ${un.status} ${un.tekst}`);
    const uitnodigingToken = String(un.json.link).split('#uitnodiging=')[1]!;

    const aiSleutel = `sk-or-v1-QAGEHEIM${letter}${randomBytes(6).toString('hex')}`;
    g.koppelingen.nieuw({ soort: 'openrouter', protocol: 'openai', basisUrl: null, sleutel: versleutelAiSleutel(SERVERSLEUTEL, gezinId, aiSleutel), modelAntwoord: 'openai/gpt-5-mini', modelControle: 'openai/gpt-5-mini', vervaltOp: null, limietMicroEur: null });
    await vraag('PUT', '/api/ouder/email', { cookie, body: { email } });

    return {
      letter, gezinId, code: gezinCode(gezinId), gezinsnaam, email, ouder, ouder2, verzorger, kinderen, tablet, gesprekId, meldingId, uitnodigingToken, relaisId, pushEndpoint,
      koppelcode: String(kc2.json.code ?? ''), aiSleutel, pk, backupBytes,
      markers: [],
    };
  }

  /** Alle rijen van een gezin, uit de ruwe database (WAL meegelezen), als vergelijkbare tekst. */
  const dump = (gezinId: string): string => {
    const raw = new DatabaseSync(bestand);
    try {
      const tabellen = raw.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map((x) => String(x['name']));
      const uit: Record<string, unknown> = {};
      for (const t of tabellen) {
        const kolommen = raw.prepare(`PRAGMA table_info(${t})`).all().map((x) => String(x['name']));
        if (!kolommen.includes('gezin_id')) continue;
        uit[t] = raw.prepare(`SELECT * FROM ${t} WHERE gezin_id = ? ORDER BY rowid`).all(gezinId).map((r) => JSON.stringify(r, (_k, v) => (v instanceof Uint8Array ? Buffer.from(v).toString('hex') : v)));
      }
      return JSON.stringify(uit);
    } finally {
      raw.close();
    }
  };

  return { app, opslag, mail, push, logs, klok, map, bestand, vraag, tokenUit, beheerCookie, sessie, maakGezin, dump };
}

export type Wereld = Awaited<ReturnType<typeof wereld>>;
