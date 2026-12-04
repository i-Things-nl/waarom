/**
 * M5: installatiewizard Thuis tegen de echte server. Tailscale is nagebootst (status + de route via
 * tailscaled: socket 127.0.0.1 en de X-Forwarded-headers die tailscaled zet); de rest is echt.
 */
import { createServer } from 'node:http';
import { chmodSync, existsSync, mkdtempSync, renameSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Context } from 'hono';
import { afterEach, describe, expect, it } from 'vitest';
import { maakApp } from '../src/app.js';
import { backupGezondheid, leesStand, lijstBackups, serversleutelMetHerstelcode, zetTerug, type BackupStand } from '../src/backup/backup.js';
import type { Bezorger } from '../src/meldingen/bezorging.js';
import { leesConfig } from '../src/config.js';
import { hashToken, nieuwToken } from '../src/auth/tokens.js';
import { ontsleutelTekst, versleutelTekst } from '../src/kluis.js';
import { maakLogger } from '../src/logger.js';
import { openSqliteOpslag } from '../src/opslag/index.js';
import { gezinssleutel } from '../src/opslag/gezinssleutel.js';
import { BACKUP_MELDING, backupTik, backupWacht } from '../src/thuis/backup-taak.js';
import { isLokaleHost, isPrive } from '../src/thuis/herkomst.js';
import { bewaakNetwerk, heeftNetwerk } from '../src/thuis/netwerk.js';
import { bewaarHerstelkaart } from '../src/thuis/herstelkaart.js';
import { terugzetten } from '../src/terugzetten.js';
import { CERTIFICAAT_WACHT_MS, leesInstallatie, maakHttps } from '../src/thuis/installatie.js';
import { leesStatus, maakTailscale, serveConfig, type Tailscale, type TailscaleStatus } from '../src/thuis/tailscale.js';
import { NepAuthenticator } from './nep-authenticator.js';

const DNS = 'waarom-test.tail1234.ts.net';
const ADRES = `https://${DNS}`;
const CODE = 'K7QM-2ZXB';
const logger = maakLogger('fout', () => {});
const mappen: string[] = [];
const map = () => {
  const m = mkdtempSync(join(tmpdir(), 'waarom-m5-'));
  mappen.push(m);
  return m;
};
afterEach(() => {
  for (const m of mappen.splice(0)) rmSync(m, { recursive: true, force: true });
});

const DRAAIT: TailscaleStatus = { staat: 'draait', dnsNaam: DNS, httpsToegestaan: true, funnelToegestaan: true };

/** Waar komt een verzoek vandaan: tests zetten x-test-socket (anders: het LAN). */
const socket = (c: Context) => c.req.header('x-test-socket') ?? '192.168.1.20';
const LAN = { 'x-test-socket': '192.168.1.20' };
const VEILIG = { 'x-test-socket': '127.0.0.1', 'x-forwarded-host': DNS, 'x-forwarded-proto': 'https', 'x-forwarded-for': '203.0.113.7', 'tailscale-funnel-request': '?1' };
const EXTERN = { 'x-test-socket': '203.0.113.9' };

function omgeving(o: { status?: TailscaleStatus; proef?: 'echt' | 'lan' | 'faalt'; klok?: { nu: Date }; dataMap?: string } = {}) {
  const dataMap = o.dataMap ?? map();
  const backupMap = map();
  const klok = o.klok ?? { nu: new Date('2026-12-04T10:00:00.000Z') };
  const opslag = openSqliteOpslag({ modus: 'thuis', bestand: join(dataMap, 'waarom.db'), nu: () => klok.nu });
  const serversleutel = new Uint8Array(32).fill(7);
  let code: string | undefined = CODE;
  let status = o.status ?? DRAAIT;
  let geschreven = false;
  const tailscale: Tailscale = { status: async () => status, zetFunnel: () => void (geschreven = true), funnelGeschreven: () => geschreven };
  let origin = 'http://localhost:8080';
  const env = {
    dataMap,
    backupMap,
    opslag,
    serversleutel,
    klok,
    app: undefined as unknown as ReturnType<typeof maakApp>,
    zetStatus: (s: TailscaleStatus) => (status = s),
    origin: () => origin,
  };
  const https = maakHttps({
    tailscale,
    dataMap,
    logger,
    nu: () => klok.nu,
    // De proef: het verzoek komt binnen zoals tailscaled het doorgeeft (of, bij 'lan', rechtstreeks).
    haal: async (url, getal) => {
      if (o.proef === 'faalt') throw new TypeError('fetch failed');
      const kop = o.proef === 'lan' ? LAN : VEILIG;
      const r = await env.app.request(new URL(url).pathname, { headers: { ...kop, 'x-waarom-proef': getal } });
      return r.status === 204;
    },
    opAdres: (adres) => {
      origin = adres;
      env.app = bouw();
    },
  });
  const bouw = () =>
    maakApp({
      config: { modus: 'thuis', webMap: undefined, origin, tijdzone: 'Europe/Amsterdam', vertrouwdeProxies: ['127.0.0.1', '::1'] },
      logger,
      opslag,
      nu: () => klok.nu,
      serversleutel,
      installatiecode: { hash: () => (code ? hashToken(code) : undefined), gebruikt: () => (code = undefined) },
      thuis: { dataMap, https, backupPaden: [backupMap], installatiecodeTekst: () => code, socket },
    });
  env.app = bouw();
  return env;
}
type Env = ReturnType<typeof omgeving>;

/** Een browser op het LAN of het veilige adres: Origin hoort bij die plek; cookies worden bewaard. */
function browser(env: Env, plek: 'lan' | 'veilig' | 'extern') {
  let cookie = '';
  const kop = plek === 'lan' ? LAN : plek === 'veilig' ? VEILIG : EXTERN;
  const origin = plek === 'lan' ? 'http://192.168.1.5:8080' : ADRES;
  return async (methode: string, pad: string, body?: unknown, extra: Record<string, string> = {}) => {
    const res = await env.app.request(pad, {
      method: methode,
      headers: { host: plek === 'lan' ? '192.168.1.5:8080' : DNS, origin, ...kop, ...(body !== undefined ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}), ...extra },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      redirect: 'manual',
    });
    const gezet = res.headers.get('set-cookie');
    if (gezet) cookie = gezet.split(';')[0] ?? '';
    const tekst = await res.text();
    let json: Record<string, unknown> = {};
    try {
      json = JSON.parse(tekst) as Record<string, unknown>;
    } catch {
      /* leeg */
    }
    return { status: res.status, json, tekst, locatie: res.headers.get('location') };
  };
}

async function totBeheerder(env: Env) {
  const lan = browser(env, 'lan');
  expect((await lan('POST', '/api/wizard/https/start', {})).json).toEqual({ status: 'werkt', adres: ADRES });
  const veilig = browser(env, 'veilig');
  const r = await veilig('POST', '/api/installatie/herstelcode', { installatiecode: 'k7qm 2zxb', naam: 'Sanne', gezinsnaam: 'Gezin de Vries' });
  expect(r.status).toBe(200);
  return veilig;
}

describe('Tailscale: status lezen', () => {
  it('NeedsLogin geeft alleen een inlog-URL van Tailscale zelf door', () => {
    expect(leesStatus({ BackendState: 'NeedsLogin', AuthURL: 'https://login.tailscale.com/a/abc123' })).toEqual({ staat: 'niet-ingelogd', inlogUrl: 'https://login.tailscale.com/a/abc123', httpsToegestaan: false, funnelToegestaan: false });
    expect(leesStatus({ BackendState: 'NeedsLogin', AuthURL: 'https://kwaadaardig.example/a/abc' }).inlogUrl).toBeUndefined();
  });
  it('Running met https en funnel; zonder funnel-recht: niet toegestaan', () => {
    const s = { BackendState: 'Running', Self: { DNSName: `${DNS}.`, CapMap: { https: null, funnel: null } }, CertDomains: [DNS] };
    expect(leesStatus(s)).toEqual(DRAAIT);
    expect(leesStatus({ ...s, Self: { ...s.Self, CapMap: { https: null } } }).funnelToegestaan).toBe(false);
    expect(leesStatus({ ...s, CertDomains: [] }).httpsToegestaan).toBe(false);
    expect(leesStatus('onzin').staat).toBe('onbereikbaar');
    expect(leesStatus({ BackendState: 'NeedsMachineAuth', AuthURL: 'https://login.tailscale.com/a/x' })).toEqual({ staat: 'goedkeuring-nodig', httpsToegestaan: false, funnelToegestaan: false });
  });
  it('LocalAPI via de Unix-socket, en het serve-bestand atomair met ${TS_CERT_DOMAIN} en Funnel aan', async () => {
    const m = map();
    const sock = join(m, 'tailscaled.sock');
    const koppen: string[] = [];
    const srv = createServer((req, res) => {
      koppen.push(String(req.headers['sec-tailscale']));
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ BackendState: 'Running', Self: { DNSName: `${DNS}.`, CapMap: { https: null, funnel: null } }, CertDomains: [DNS] }));
    });
    await new Promise<void>((k) => srv.listen(sock, k));
    try {
      const ts = maakTailscale({ socket: sock, serveMap: join(m, 'config'), poort: 8080 });
      expect(await ts.status()).toEqual(DRAAIT);
      expect(koppen).toEqual(['localapi']);
      expect(ts.funnelGeschreven()).toBe(false);
      ts.zetFunnel();
      expect(ts.funnelGeschreven()).toBe(true);
      const sc = JSON.parse(readFileSync(join(m, 'config', 'serve.json'), 'utf8')) as Record<string, Record<string, unknown>>;
      expect(sc['AllowFunnel']).toEqual({ '${TS_CERT_DOMAIN}:443': true });
      expect(JSON.stringify(sc['Web'])).toContain('http://127.0.0.1:8080');
      expect(readdirSync(join(m, 'config'))).toEqual(['serve.json']);
      expect(serveConfig(8080)).toBe(readFileSync(join(m, 'config', 'serve.json'), 'utf8'));
    } finally {
      srv.close();
    }
    expect((await maakTailscale({ socket: join(m, 'weg.sock'), serveMap: m, poort: 8080 }).status()).staat).toBe('onbereikbaar');
  });
});

describe('HTTPS-stap: Funnel aanzetten en de route bewijzen', () => {
  it('werkt: adres vastgelegd, origin wordt het veilige adres, de proef kwam als veilig binnen', async () => {
    const env = omgeving();
    const lan = browser(env, 'lan');
    expect((await lan('GET', '/api/wizard/stand')).json['https']).toEqual({ status: 'niet-gestart' });
    const r = await lan('POST', '/api/wizard/https/start', {});
    expect(r.json).toEqual({ status: 'werkt', adres: ADRES });
    expect(leesInstallatie(env.dataMap).adres).toBe(ADRES);
    expect(env.origin()).toBe(ADRES);
    expect((await lan('GET', '/api/wizard/stand')).json['https']).toEqual({ status: 'werkt', adres: ADRES });
  });

  it('niet ingelogd → inlog-URL; geen funnel-recht → funnel-niet-toegestaan; container weg → niet-bereikbaar', async () => {
    const env = omgeving({ status: { staat: 'niet-ingelogd', inlogUrl: 'https://login.tailscale.com/a/x', httpsToegestaan: false, funnelToegestaan: false } });
    const lan = browser(env, 'lan');
    expect((await lan('POST', '/api/wizard/https/start', {})).json).toEqual({ status: 'fout', fout: 'tailscale-niet-ingelogd', inlogUrl: 'https://login.tailscale.com/a/x' });
    env.zetStatus({ ...DRAAIT, funnelToegestaan: false });
    expect((await lan('POST', '/api/wizard/https/controleer', {})).json).toEqual({ status: 'fout', fout: 'funnel-niet-toegestaan' });
    // Ontwerpreview B: HTTPS-certificaten uit is een andere fout dan Funnel uit.
    env.zetStatus({ ...DRAAIT, httpsToegestaan: false });
    expect((await lan('POST', '/api/wizard/https/controleer', {})).json).toEqual({ status: 'fout', fout: 'https-niet-toegestaan' });
    // Ontwerpreview A: ingelogd, maar de computer moet nog worden goedgekeurd.
    env.zetStatus({ staat: 'goedkeuring-nodig', httpsToegestaan: false, funnelToegestaan: false });
    expect((await lan('POST', '/api/wizard/https/controleer', {})).json).toEqual({ status: 'fout', fout: 'apparaat-goedkeuren' });
    env.zetStatus({ staat: 'onbereikbaar', httpsToegestaan: false, funnelToegestaan: false });
    expect((await lan('POST', '/api/wizard/https/controleer', {})).json).toEqual({ status: 'fout', fout: 'niet-bereikbaar' });
    expect(leesInstallatie(env.dataMap).adres).toBeNull();
  });

  it('proef faalt: eerst certificaat-wacht, na 10 minuten niet-bereikbaar', async () => {
    const env = omgeving({ proef: 'faalt' });
    const lan = browser(env, 'lan');
    expect((await lan('POST', '/api/wizard/https/start', {})).json).toEqual({ status: 'fout', fout: 'certificaat-wacht' });
    env.klok.nu = new Date(env.klok.nu.getTime() + CERTIFICAAT_WACHT_MS + 1000);
    expect((await lan('POST', '/api/wizard/https/controleer', {})).json).toEqual({ status: 'fout', fout: 'niet-bereikbaar' });
  });

  it('proef komt niet via de vertrouwde proxy binnen (verkeerde WAAROM_VERTROUWDE_PROXIES) → niet-bereikbaar, geen adres', async () => {
    const env = omgeving({ proef: 'lan' });
    expect((await browser(env, 'lan')('POST', '/api/wizard/https/start', {})).json).toEqual({ status: 'fout', fout: 'niet-bereikbaar' });
    expect(leesInstallatie(env.dataMap).adres).toBeNull();
  });

  it('de proefroute antwoordt alleen op een verwacht getal', async () => {
    const env = omgeving();
    expect((await env.app.request('/api/wizard/proef', { headers: { ...VEILIG, 'x-waarom-proef': 'a'.repeat(32) } })).status).toBe(404);
  });
});

describe('Poort en slot: het LAN alleen tijdens de installatie, de beheerder alleen op het veilige adres met de code', () => {
  it('de installatiecode staat alleen in de stand op het LAN, nooit op het veilige adres of van buiten', async () => {
    const env = omgeving();
    const lan = browser(env, 'lan');
    expect((await lan('GET', '/api/wizard/stand')).json['installatiecode']).toBe(CODE);
    await lan('POST', '/api/wizard/https/start', {});
    const veilig = browser(env, 'veilig');
    const s = await veilig('GET', '/api/wizard/stand');
    expect(s.json['installatiecode']).toBeUndefined();
    expect(s.json['opVeiligAdres']).toBe(true);
    expect((await browser(env, 'extern')('GET', '/api/wizard/stand')).status).toBe(403);
  });

  it('review-r2 B1: DNS-rebinding (vreemde Host vanaf het LAN) en de proxy zonder X-Forwarded-Host krijgen geen code en geen wizard', async () => {
    const env = omgeving();
    const vraag = (headers: Record<string, string>, methode = 'GET', pad = '/api/wizard/stand') =>
      env.app.request(pad, { method: methode, headers: { ...headers, ...(methode === 'POST' ? { 'content-type': 'application/json' } : {}) }, ...(methode === 'POST' ? { body: '{}' } : {}) });
    // (a) Een webpagina die naar het IP van de Pi rebindt: socket op het LAN, Host = haar eigen domein.
    const rebind = { ...LAN, host: 'evil.example:8080', origin: 'http://evil.example:8080' };
    const r1 = await vraag(rebind);
    expect(r1.status).toBe(403);
    expect(await r1.text()).not.toContain(CODE);
    expect((await vraag(rebind, 'POST', '/api/wizard/https/start')).status).toBe(403);
    expect((await vraag({ ...LAN, host: 'waarom.evil.example' }, 'GET', '/wizard/')).status).toBe(403);
    // (c) Van tailscaled (127.0.0.1) zonder X-Forwarded-Host: nooit 'lan'.
    const r2 = await vraag({ 'x-test-socket': '127.0.0.1', host: '127.0.0.1:8080' });
    expect(r2.status).toBe(403);
    expect(await r2.text()).not.toContain(CODE);
    // Wat thuis wel werkt: IP-adres, één label, .local, .lan, .home.arpa, .internal.
    for (const host of ['192.168.1.20:8080', 'raspberrypi:8080', 'raspberrypi.local:8080', 'nas.lan', 'pi.home.arpa:8080', 'pi.internal', '[fd12::5]:8080']) {
      expect((await (await vraag({ ...LAN, host })).json() as Record<string, unknown>)['installatiecode'], host).toBe(CODE);
    }
  });

  it('beheerder maken kan niet vanaf het LAN, ook niet met de code; op het veilige adres alleen met de juiste code', async () => {
    const env = omgeving();
    const lan = browser(env, 'lan');
    await lan('POST', '/api/wizard/https/start', {});
    expect((await lan('POST', '/api/installatie/herstelcode', { installatiecode: CODE, naam: 'X', gezinsnaam: 'Y' })).status).toBe(403);
    expect((await lan('POST', '/api/installatie/start', { installatiecode: CODE, naam: 'X', gezinsnaam: 'Y' })).status).toBe(403);
    // Ook met een vervalste Origin (curl op het LAN): de poort weigert, niet alleen CSRF.
    expect((await lan('POST', '/api/installatie/herstelcode', { installatiecode: CODE, naam: 'X', gezinsnaam: 'Y' }, { origin: ADRES })).status).toBe(403);
    expect(env.opslag.gezinnen.aantal()).toBe(0);
    const veilig = browser(env, 'veilig');
    expect((await veilig('POST', '/api/installatie/herstelcode', { installatiecode: 'AAAA-AAAA', naam: 'X', gezinsnaam: 'Y' })).status).toBe(403);
    expect(env.opslag.gezinnen.aantal()).toBe(0);
    expect((await veilig('POST', '/api/installatie/herstelcode', { installatiecode: 'k7qm2zxb', naam: 'Sanne', gezinsnaam: 'Gezin de Vries' })).status).toBe(200);
    expect(env.opslag.gezinnen.aantal()).toBe(1);
    expect((await veilig('GET', '/api/wizard/stand')).json['beheerder']).toBe('herstelcode');
    // De code is op: een tweede poging maakt niets.
    expect((await browser(env, 'veilig')('POST', '/api/installatie/herstelcode', { installatiecode: CODE, naam: 'Z', gezinsnaam: 'Z' })).status).toBe(409);
  });

  it('beheerder met een passkey op het veilige adres (echte WebAuthn-controle, software-passkey)', async () => {
    const env = omgeving();
    await browser(env, 'lan')('POST', '/api/wizard/https/start', {});
    const veilig = browser(env, 'veilig');
    const start = await veilig('POST', '/api/installatie/start', { installatiecode: CODE, naam: 'Sanne', gezinsnaam: 'Gezin de Vries' });
    expect(start.status).toBe(200);
    const sleutel = new NepAuthenticator(ADRES);
    const klaar = await veilig('POST', '/api/installatie/voltooi', { uitdagingId: start.json['uitdagingId'], antwoord: sleutel.registreer(start.json['opties'] as never) });
    expect(klaar.status).toBe(200);
    expect((await veilig('GET', '/api/wizard/stand')).json['beheerder']).toBe('passkey');
  });

  it('vóór de beheerder: het LAN krijgt geen ouder- of kind-API; CSRF van een andere site wordt geweigerd', async () => {
    const env = omgeving();
    const lan = browser(env, 'lan');
    expect((await lan('GET', '/api/ouder/gezin')).status).toBe(403);
    expect((await lan('GET', '/api/installatie/status')).status).toBe(403);
    expect((await lan('POST', '/api/wizard/https/start', {}, { origin: 'http://kwaadaardig.example' })).status).toBe(403);
    expect((await lan('GET', '/')).locatie).toBe('/wizard/');
    expect((await lan('GET', '/api/gezondheid')).status).toBe(200);
  });

  it('na de beheerder: https en back-up alleen voor de beheerder; na afronden is het LAN dicht en / gaat naar /ouder/', async () => {
    const env = omgeving();
    const veilig = await totBeheerder(env);
    const vreemde = browser(env, 'veilig');
    expect((await vreemde('POST', '/api/wizard/https/start', {})).status).toBe(401);
    expect((await vreemde('GET', '/api/wizard/backup')).status).toBe(401);
    expect((await vreemde('POST', '/api/wizard/rondaf', {})).status).toBe(401);
    expect((await veilig('POST', '/api/wizard/rondaf', {})).status).toBe(204);
    expect(leesInstallatie(env.dataMap).klaar).toBe(true);
    const lan = browser(env, 'lan');
    expect((await lan('GET', '/api/wizard/stand')).status).toBe(403);
    expect((await lan('GET', '/')).locatie).toBe(`${ADRES}/ouder/`);
    expect((await lan('GET', '/wizard/?alleenbackup=1')).locatie).toBe(`${ADRES}/wizard/?alleenbackup=1`); // QA-F3
    expect((await lan('GET', '/api/gezondheid')).status).toBe(200);
    expect((await veilig('GET', '/')).locatie).toBe('/ouder/');
    expect((await veilig('GET', '/api/wizard/stand')).json['klaar']).toBe(true);
  });
});

describe('Herstelkaart', () => {
  it('8 groepen, één keer tonen tot hij is bevestigd; /gezin zegt of hij bevestigd is', async () => {
    const env = omgeving();
    const veilig = await totBeheerder(env);
    expect((await veilig('GET', '/api/ouder/gezin')).json['herstelkaartBevestigd']).toBe(false);
    const k = await veilig('GET', '/api/ouder/herstelkaart');
    expect(k.status).toBe(200);
    const sleutel = k.json['sleutel'] as string[];
    expect(sleutel).toHaveLength(8);
    for (const g of sleutel) expect(g).toMatch(/^[0-9A-Z]{4}$/);
    expect(k.json['gezinsnaam']).toBe('Gezin de Vries');
    expect((await veilig('POST', '/api/ouder/herstelkaart/bevestig', {})).status).toBe(204);
    expect((await veilig('GET', '/api/ouder/gezin')).json['herstelkaartBevestigd']).toBe(true);
    expect((await veilig('GET', '/api/ouder/herstelkaart')).status).toBe(404);
  });
});

describe('Back-up: dagelijks, versleuteld, en terugzetten met de herstelkaart', () => {
  async function metGesprek(env: Env) {
    const veilig = await totBeheerder(env);
    const code = ((await veilig('GET', '/api/ouder/herstelkaart')).json['sleutel'] as string[]).join('-');
    const gezinId = env.opslag.gezinnen.enige()!;
    const g = env.opslag.voorGezin(gezinId);
    const kind = g.kinderen.voegToe({ bijnaam: 'Noor', leeftijdsgroep: '6-9' } as never);
    const gs = g.gesprekken!;
    const gesprek = { id: gs.start(kind.id) };
    const sleutel = gezinssleutel(g, env.serversleutel)!;
    gs.voegToe(gesprek.id, 'kind', versleutelTekst(sleutel, 'Waarom is de lucht blauw?', `${gezinId}|${gesprek.id}|kind`));
    return { veilig, code, gezinId, gesprekId: gesprek.id };
  }

  it('back-up → lege datamap → terugzetten met de herstelcode → het gesprek is leesbaar', async () => {
    const env = omgeving();
    const { veilig, code, gezinId, gesprekId } = await metGesprek(env);
    expect((await veilig('PUT', '/api/wizard/backup', { pad: env.backupMap, uur: '03:00', bewaar: 7 })).json).toEqual({ ok: true });
    // Review-r1 W2: een gesprek met alleen een verborgen (crisis)beurt telt niet mee in de terugzettest.
    const g = env.opslag.voorGezin(gezinId);
    const verborgen = g.gesprekken!.start(g.kinderen.lijst()[0]!.id);
    g.gesprekken!.voegToe(verborgen, 'kind', versleutelTekst(gezinssleutel(g, env.serversleutel)!, 'crisis', `${gezinId}|${verborgen}|kind`), true);
    const nu = await veilig('POST', '/api/wizard/backup/nu', {});
    expect(nu.json['ok']).toBe(true);
    const test = await veilig('POST', '/api/wizard/backup/test', {});
    expect(test.json).toMatchObject({ ok: true, kinderen: 1, gesprekken: 1, gemaakt: env.klok.nu.toISOString() });

    const [bestand] = lijstBackups(env.backupMap);
    const bytes = readFileSync(join(env.backupMap, bestand!));
    // De serversleutel staat niet leesbaar in de back-up.
    expect(bytes.includes(Buffer.from(env.serversleutel))).toBe(false);
    expect(serversleutelMetHerstelcode(bytes, 'AAAA-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA')).toBeNull();
    const sleutel = serversleutelMetHerstelcode(bytes, code.toLowerCase().replace(/-/g, ' '));
    expect(sleutel && Buffer.from(sleutel).equals(Buffer.from(env.serversleutel))).toBe(true);

    const nieuw = map();
    zetTerug({ bestand: join(env.backupMap, bestand!), dataMap: nieuw, serversleutel: sleutel! });
    const terug = openSqliteOpslag({ modus: 'thuis', bestand: join(nieuw, 'waarom.db') });
    try {
      const secret = new Uint8Array(readFileSync(join(nieuw, 'secret')));
      const g = terug.voorGezin(gezinId);
      const gs = gezinssleutel(g, secret, false)!;
      const [b] = g.gesprekken!.berichten(gesprekId);
      expect(ontsleutelTekst(gs, b!.inhoud, `${gezinId}|${gesprekId}|kind`)).toBe('Waarom is de lucht blauw?');
    } finally {
      terug.sluit();
    }
  });

  it('terugzetten-commando: een verse installatie gaat opzij (niet weg), een bestaand gezin of een verkeerde code weigert', async () => {
    const env = omgeving();
    const { veilig, code, gezinId } = await metGesprek(env);
    await veilig('PUT', '/api/wizard/backup', { pad: env.backupMap, uur: '03:00', bewaar: 7 });
    await veilig('POST', '/api/wizard/backup/nu', {});

    // Nieuwe computer: de server startte al eens (lege database, eigen secret, installatiecode).
    const nieuw = map();
    openSqliteOpslag({ modus: 'thuis', bestand: join(nieuw, 'waarom.db') }).sluit();
    writeFileSync(join(nieuw, 'secret'), Buffer.alloc(32, 9), { mode: 0o600 });
    writeFileSync(join(nieuw, 'installatiecode'), 'ABCD-EFGH\n');
    expect(() => terugzetten({ dataMap: nieuw, backupMap: env.backupMap, herstelcode: 'AAAA-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA' })).toThrow(/opent deze back-up niet/);
    terugzetten({ dataMap: nieuw, backupMap: env.backupMap, herstelcode: code });
    expect(Buffer.from(readFileSync(join(nieuw, 'secret'))).equals(Buffer.from(env.serversleutel))).toBe(true);
    expect(existsSync(join(nieuw, 'installatiecode'))).toBe(false);
    const opzij = readdirSync(nieuw).find((n) => n.startsWith('voor-terugzetten-'))!;
    expect(readdirSync(join(nieuw, opzij)).sort()).toEqual(['installatiecode', 'secret', 'waarom.db']);
    expect(leesInstallatie(nieuw)).toEqual({ adres: null, funnelSinds: null, klaar: false });
    const terug = openSqliteOpslag({ modus: 'thuis', bestand: join(nieuw, 'waarom.db') });
    expect(terug.gezinnen.enige()).toBe(gezinId);
    terug.sluit();
    // Nog een keer: er staat nu een gezin.
    expect(() => terugzetten({ dataMap: nieuw, backupMap: env.backupMap, herstelcode: code })).toThrow(/al een gezin/);
    expect(() => terugzetten({ dataMap: nieuw, backupMap: env.backupMap, herstelcode: code, bestand: '../x' })).toThrow(/zonder map/);
  });

  it('gezondheid: uit, ok, mislukt, en uitgebleven na 36 uur (een nieuw pad krijgt eerst zijn dag)', () => {
    const basis: BackupStand = { pad: null, uur: '03:00', bewaar: 14, overgeslagen: false, laatste: null, laatsteDag: null, laatsteOk: null, ingesteldOp: null, gemeldOp: null };
    const t = (u: number) => new Date(Date.parse('2026-12-04T00:00:00.000Z') + u * 3_600_000);
    expect(backupGezondheid(basis, t(0)).status).toBe('uit');
    const ingesteld = { ...basis, pad: '/backup', ingesteldOp: t(0).toISOString() };
    expect(backupGezondheid(ingesteld, t(35)).status).toBe('ok');
    expect(backupGezondheid(ingesteld, t(37)).status).toBe('uitgebleven');
    const gelukt = { ...ingesteld, laatste: { tijdstip: t(30).toISOString(), ok: true, grootteMb: 1, fout: null }, laatsteOk: t(30).toISOString() };
    expect(backupGezondheid(gelukt, t(60)).status).toBe('ok');
    expect(backupGezondheid(gelukt, t(67)).status).toBe('uitgebleven');
    const mislukt = { ...gelukt, laatste: { tijdstip: t(40).toISOString(), ok: false, grootteMb: null, fout: 'geen-ruimte' as const } };
    expect(backupGezondheid(mislukt, t(41))).toEqual({ status: 'mislukt', laatsteOk: t(30).toISOString(), fout: 'geen-ruimte' });
    // Oude stand zonder ijkpunt: streng.
    expect(backupGezondheid({ ...basis, pad: '/backup' }, t(0)).status).toBe('uitgebleven');
  });

  it('honest errors: alleen-lezen back-uppad → mislukt → melding aan beheerder en ouders (niet verzorger), rood in /gezin en gezondheid, één keer per dag; weer gelukt → groen', async () => {
    const env = omgeving();
    const veilig = await totBeheerder(env);
    expect((await veilig('PUT', '/api/wizard/backup', { pad: env.backupMap, uur: '03:00', bewaar: 7 })).json).toEqual({ ok: true });
    const gezinId = env.opslag.gezinnen.enige()!;
    const g = env.opslag.voorGezin(gezinId);
    const verzorger = g.ouders.voegToe('verzorger', 'Oma');
    const token = nieuwToken();
    env.opslag.toegang.maakSessie(hashToken(token), gezinId, verzorger.id, 'volledig', '2099-01-01T00:00:00.000Z');
    const alsVerzorger = async () => (await env.app.request('/api/ouder/gezin', { headers: { host: DNS, origin: ADRES, ...VEILIG, cookie: `__Host-waarom_sessie=${token}` } })).json() as Promise<Record<string, unknown>>;
    const gezondheid = async () => ((await (await env.app.request('/api/gezondheid')).json()) as Record<string, unknown>)['backup'];
    const verstuurd: { gezinId: string; tekst: string }[] = [];
    const bezorger = { systeem: async (id: string, tekst: string) => void verstuurd.push({ gezinId: id, tekst }) } as unknown as Bezorger;
    const wacht = () => backupWacht({ opslag: env.opslag, dataMap: env.dataMap, bezorger, nu: () => env.klok.nu, logger });

    // Pas ingesteld: nog niets aan de hand.
    expect(await wacht()).toBeNull();
    expect((await veilig('GET', '/api/ouder/gezin')).json['backup']).toEqual({ status: 'ok', laatsteOk: null, fout: null });
    expect(await gezondheid()).toBe('ok');

    // De map wordt alleen-lezen (USB-stick read-only gemount, of rechten kwijt).
    chmodSync(env.backupMap, 0o500);
    try {
      env.klok.nu = new Date('2026-12-05T03:30:00.000Z');
      expect(backupTik({ opslag: env.opslag, dataMap: env.dataMap, serversleutel: env.serversleutel, nu: () => env.klok.nu, tijdzone: 'Europe/Amsterdam', logger })).toBe(true);
      expect(leesStand(env.dataMap).laatste).toMatchObject({ ok: false, fout: 'niet-beschrijfbaar' });
      expect(await wacht()).toBe('gemeld');
      expect(verstuurd).toEqual([{ gezinId, tekst: BACKUP_MELDING.mislukt }]);
      expect((await veilig('GET', '/api/ouder/gezin')).json['backup']).toEqual({ status: 'mislukt', laatsteOk: null, fout: 'niet-beschrijfbaar' });
      expect((await alsVerzorger())['backup']).toBeNull();
      expect(await gezondheid()).toBe('probleem');
      // Geen melding per tik: pas na een dag opnieuw.
      env.klok.nu = new Date('2026-12-05T20:00:00.000Z');
      expect(await wacht()).toBeNull();
      env.klok.nu = new Date('2026-12-06T03:31:00.000Z');
      expect(await wacht()).toBe('gemeld');
      expect(verstuurd).toHaveLength(2);
    } finally {
      chmodSync(env.backupMap, 0o700);
    }
    // Weer beschrijfbaar: de volgende back-up lukt, de stand wordt groen en de melding gaat uit.
    expect((await veilig('POST', '/api/wizard/backup/nu', {})).json['ok']).toBe(true);
    expect(await wacht()).toBe('hersteld');
    expect((await veilig('GET', '/api/ouder/gezin')).json['backup']).toMatchObject({ status: 'ok', fout: null });
    expect(await gezondheid()).toBe('ok');
    expect(await wacht()).toBeNull();
    expect(verstuurd).toHaveLength(2);
    // Geen tekst met inhoud: geen namen van kinderen, geen gezinsnaam.
    for (const v of verstuurd) expect(v.tekst).not.toMatch(/Gezin de Vries|Noor/);
  });

  it('USB-stick eruit (pad weg) en een uitgebleven back-up (server lag stil) geven ook een melding', async () => {
    const env = omgeving();
    const veilig = await totBeheerder(env);
    await veilig('PUT', '/api/wizard/backup', { pad: env.backupMap, uur: '03:00', bewaar: 7 });
    expect((await veilig('POST', '/api/wizard/backup/nu', {})).json['ok']).toBe(true);
    const verstuurd: string[] = [];
    const bezorger = { systeem: async (_: string, tekst: string) => void verstuurd.push(tekst) } as unknown as Bezorger;
    const wacht = () => backupWacht({ opslag: env.opslag, dataMap: env.dataMap, bezorger, nu: () => env.klok.nu, logger });

    // Twee dagen geen tik (server uit): uitgebleven.
    env.klok.nu = new Date('2026-12-06T04:00:00.000Z'); // 42 uur later, na het back-upuur
    expect(await wacht()).toBe('gemeld');
    expect(verstuurd).toEqual([BACKUP_MELDING.uitgebleven]);

    // Stick eruit: de geplande back-up mislukt met pad-weg.
    const weg = `${env.backupMap}-weg`;
    renameSync(env.backupMap, weg);
    try {
      backupTik({ opslag: env.opslag, dataMap: env.dataMap, serversleutel: env.serversleutel, nu: () => env.klok.nu, tijdzone: 'Europe/Amsterdam', logger });
      expect(leesStand(env.dataMap).laatste).toMatchObject({ ok: false, fout: 'pad-weg' });
      expect((await veilig('GET', '/api/ouder/gezin')).json['backup']).toMatchObject({ status: 'mislukt', fout: 'pad-weg' });
    } finally {
      renameSync(weg, env.backupMap);
    }
  });

  it('review-r2 L1: de herstelkaart van een verzorger opent de back-up niet, ook niet na een rolwijziging', async () => {
    const env = omgeving();
    const { veilig, code, gezinId } = await metGesprek(env);
    const g = env.opslag.voorGezin(gezinId);
    const oma = g.ouders.voegToe('verzorger', 'Oma');
    bewaarHerstelkaart(g, oma.id, 'OMAA-OMAA-OMAA-OMAA-OMAA-OMAA-OMAA-OMAA', env.serversleutel);
    const bo = g.ouders.voegToe('ouder', 'Bo');
    bewaarHerstelkaart(g, bo.id, 'BOBO-BOBO-BOBO-BOBO-BOBO-BOBO-BOBO-BOBO', env.serversleutel);
    await veilig('PUT', '/api/wizard/backup', { pad: env.backupMap, uur: '03:00', bewaar: 7 });
    const opent = async (c: string) => {
      expect((await veilig('POST', '/api/wizard/backup/nu', {})).json['ok']).toBe(true);
      env.klok.nu = new Date(env.klok.nu.getTime() + 1000);
      return serversleutelMetHerstelcode(readFileSync(join(env.backupMap, lijstBackups(env.backupMap).at(-1)!)), c) !== null;
    };
    expect(await opent(code)).toBe(true);
    expect(await opent('OMAA-OMAA-OMAA-OMAA-OMAA-OMAA-OMAA-OMAA')).toBe(false);
    expect(await opent('BOBO-BOBO-BOBO-BOBO-BOBO-BOBO-BOBO-BOBO')).toBe(true);
    g.ouders.zetRol(bo.id, 'verzorger');
    expect(await opent('BOBO-BOBO-BOBO-BOBO-BOBO-BOBO-BOBO-BOBO')).toBe(false);
  });

  it('review-r2 L2: gezin verwijderen wist ook de back-ups in het pad en de back-upinstelling', async () => {
    const env = omgeving();
    const { veilig } = await metGesprek(env);
    await veilig('PUT', '/api/wizard/backup', { pad: env.backupMap, uur: '03:00', bewaar: 7 });
    expect((await veilig('POST', '/api/wizard/backup/nu', {})).json['ok']).toBe(true);
    writeFileSync(join(env.backupMap, 'waarom-2026-01-01T00-00-00-000Z.waarom-backup.tmp'), 'half');
    writeFileSync(join(env.backupMap, 'eigen-bestand.txt'), 'van de ouder');
    expect((await veilig('POST', '/api/ouder/verwijder', { bevestiging: 'Gezin de Vries' })).json).toEqual({ ok: true });
    expect(readdirSync(env.backupMap)).toEqual(['eigen-bestand.txt']);
    expect(existsSync(join(env.dataMap, 'backup.json'))).toBe(false);
  });

  it('QA-B2: terugzetten → wizard maakt het veilige adres vanaf het LAN → inloggen met de herstelkaart → gesprekken terug, verborgen beurten nog verborgen', async () => {
    const oud = omgeving();
    const { veilig, code, gezinId } = await metGesprek(oud);
    const g = oud.opslag.voorGezin(gezinId);
    const kind = g.kinderen.lijst()[0]!;
    const gs = g.gesprekken!;
    const s = gezinssleutel(g, oud.serversleutel)!;
    const gesprekId = gs.start(kind.id);
    gs.voegToe(gesprekId, 'kind', versleutelTekst(s, 'Hoe groot is de zon?', `${gezinId}|${gesprekId}|kind`));
    gs.voegToe(gesprekId, 'waarom', versleutelTekst(s, 'Heel groot.', `${gezinId}|${gesprekId}|waarom`));
    gs.voegToe(gesprekId, 'kind', versleutelTekst(s, 'GEHEIM-crisisbeurt', `${gezinId}|${gesprekId}|kind`), true);
    await veilig('PUT', '/api/wizard/backup', { pad: oud.backupMap, uur: '03:00', bewaar: 7 });
    expect((await veilig('POST', '/api/wizard/backup/nu', {})).json['ok']).toBe(true);

    // Nieuwe computer: terugzetten (commando), dan de server opnieuw (zelfde back-upmap).
    const nieuw = map();
    terugzetten({ dataMap: nieuw, backupMap: oud.backupMap, herstelcode: code });
    const env = omgeving({ dataMap: nieuw });
    const lan = browser(env, 'lan');
    const stand = (await lan('GET', '/api/wizard/stand')).json;
    expect(stand['installatiecode']).toBeUndefined(); // er is een gezin: geen installatiecode
    expect(stand['klaar']).toBe(false);
    // Vroeger 401: niemand kon beheerder zijn op een adres dat nog niet bestond.
    expect((await lan('POST', '/api/wizard/https/start', {})).json).toEqual({ status: 'werkt', adres: ADRES });
    // Daarna is het LAN voor het gezin niets waard: geen ouder-API, geen tweede beheerder.
    expect((await lan('GET', '/api/ouder/gezin')).status).toBe(403);

    // Op het veilige adres: herstelkaart → nieuwe passkey → volledige sessie.
    const v = browser(env, 'veilig');
    expect((await v('POST', '/api/auth/herstel', { herstelcode: 'AAAA-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA-AAAA' })).status).toBe(401);
    expect((await v('POST', '/api/auth/herstel', { herstelcode: code })).json).toEqual({ ok: true, volgende: 'nieuwe-passkey' });
    const st = await v('POST', '/api/auth/passkey/start', {});
    const klaar = await v('POST', '/api/auth/passkey/voltooi', { uitdagingId: st.json['uitdagingId'], antwoord: new NepAuthenticator(ADRES).registreer(st.json['opties'] as never) });
    expect(klaar.status).toBe(200);
    expect(klaar.json['herstelcode']).toMatch(/^[0-9A-Z]{4}(-[0-9A-Z]{4}){7}$/);
    const lijst = await v('GET', `/api/ouder/kinderen/${kind.id}/gesprekken`);
    expect(lijst.status).toBe(200);
    const heel = await v('GET', `/api/ouder/kinderen/${kind.id}/gesprekken/${gesprekId}`);
    const tekst = JSON.stringify(heel.json);
    expect(tekst).toContain('Hoe groot is de zon?');
    expect(tekst).not.toContain('GEHEIM-crisisbeurt');
    // En de wizard afronden kan nu (back-up opnieuw kiezen staat in de docs).
    expect((await v('POST', '/api/wizard/rondaf', {})).status).toBe(204);
  });

  it('alleen kiesbare paden; een ander pad wordt geweigerd', async () => {
    const env = omgeving();
    const veilig = await totBeheerder(env);
    expect((await veilig('PUT', '/api/wizard/backup', { pad: '/etc', uur: '03:00', bewaar: 7 })).json).toEqual({ ok: false, fout: 'bestaat-niet' });
    expect((await veilig('POST', '/api/wizard/backup/pad', { pad: '/' })).json).toEqual({ ok: false, fout: 'bestaat-niet' });
    expect(((await veilig('GET', '/api/wizard/backup')).json['kiesbarePaden'] as string[])).toEqual([env.backupMap]);
  });

  it('de dagelijkse taak: na het tijdstip één keer per dag, niet ervoor', async () => {
    const klok = { nu: new Date('2026-12-04T01:30:00.000Z') }; // 02:30 in Amsterdam
    const env = omgeving({ klok });
    const veilig = await totBeheerder(env);
    await veilig('PUT', '/api/wizard/backup', { pad: env.backupMap, uur: '03:00', bewaar: 2 });
    const tik = () => backupTik({ opslag: env.opslag, dataMap: env.dataMap, serversleutel: env.serversleutel, nu: () => klok.nu, tijdzone: 'Europe/Amsterdam', logger });
    expect(tik()).toBe(false);
    klok.nu = new Date('2026-12-04T02:10:00.000Z');
    expect(tik()).toBe(true);
    expect(tik()).toBe(false);
    for (const dag of ['05', '06', '07']) {
      klok.nu = new Date(`2026-12-${dag}T02:10:00.000Z`);
      expect(tik()).toBe(true);
    }
    expect(lijstBackups(env.backupMap)).toHaveLength(2);
  });
});

describe('Config en herkomst', () => {
  it('Tailscale-modus: 127.0.0.1 is standaard de vertrouwde proxy; WAAROM_ORIGIN mag dan niet', () => {
    const basis = { WAAROM_MODUS: 'thuis', WAAROM_DATA_MAP: '/data', WAAROM_TAILSCALE_SOCKET: '/var/run/tailscale/tailscaled.sock', WAAROM_TAILSCALE_SERVE_MAP: '/tailscale-config' };
    const c = leesConfig(basis);
    expect(c.tailscale).toEqual({ socket: '/var/run/tailscale/tailscaled.sock', serveMap: '/tailscale-config' });
    expect(c.vertrouwdeProxies).toContain('127.0.0.1');
    expect(() => leesConfig({ ...basis, WAAROM_ORIGIN: 'https://x.example' })).toThrow(/WAAROM_ORIGIN/);
    expect(() => leesConfig({ ...basis, WAAROM_VERTROUWDE_PROXIES: '10.0.0.1' })).toThrow(/127\.0\.0\.1/);
    expect(() => leesConfig({ ...basis, WAAROM_TAILSCALE_SERVE_MAP: '' })).toThrow(/horen samen/);
  });
  it('QA-B1: zonder netwerkkaart behalve lo (tailscale herstart) stopt de server na twee keer kijken', () => {
    expect(heeftNetwerk(() => ({ lo: [{}], eth0: [{}] }))).toBe(true);
    expect(heeftNetwerk(() => ({ lo: [{}] }))).toBe(false);
    expect(heeftNetwerk(() => ({ lo: [{}], eth0: [] }))).toBe(false);
    let kaarten: Record<string, unknown[]> = { lo: [{}], eth0: [{}] };
    const stops: number[] = [];
    const w = bewaakNetwerk({ logger, stop: (c) => stops.push(c), kaarten: () => kaarten, intervalMs: 3_600_000 });
    w.tik();
    kaarten = { lo: [{}] };
    w.tik();
    expect(stops).toEqual([]); // één keer kan een hapering zijn
    w.tik();
    expect(stops).toEqual([1]);
    w.stop();
  });

  it('lokale Host-namen (review-r2 B1)', () => {
    for (const h of ['192.168.1.5', '192.168.1.5:8080', 'raspberrypi', 'RaspberryPi:8080', 'pi.local', 'pi.local.', 'nas.lan', 'pi.home.arpa', 'pi.internal:8080', '[::1]:8080', 'localhost']) expect(isLokaleHost(h), h).toBe(true);
    for (const h of [undefined, '', 'evil.example', 'evil.example:8080', 'pi.local.evil.example', 'waarom.tail1234.ts.net', 'a..lan', '.lan', 'x_y', 'pi.lan:99999999', 'pi local']) expect(isLokaleHost(h), String(h)).toBe(false);
  });
  it('privé-adressen', () => {
    for (const a of ['10.1.2.3', '172.20.0.1', '192.168.1.5', '127.0.0.1', '::1', '::ffff:192.168.0.2', 'fd12::1', 'fe80::1']) expect(isPrive(a)).toBe(true);
    for (const a of ['8.8.8.8', '172.32.0.1', '100.64.0.1', '2001:db8::1', '']) expect(isPrive(a)).toBe(false);
  });
});

