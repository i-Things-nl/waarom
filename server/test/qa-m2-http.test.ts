// QA (dev-qa) M2: gedrag via een echte HTTP-server (TCP) en echte fetch, niet via app.request.
// Onafhankelijk van de bouwer; de software-authenticator is van het project, de controle is SimpleWebAuthn.
import { serve } from '@hono/node-server';
import type { AddressInfo } from 'node:net';
import { afterAll, describe, expect, it } from 'vitest';
import { maakNepAdapter, soortVerzoek } from '../src/ai/nep-adapter.js';
import { laadPrompts } from '../src/ai/prompts.js';
import { maakApp } from '../src/app.js';
import { hashToken, nieuwToken } from '../src/auth/tokens.js';
import { maakLogger } from '../src/logger.js';
import { openSqliteOpslag, type GezinId, type OuderId } from '../src/opslag/index.js';
import { NepAuthenticator } from './nep-authenticator.js';

const ORIGIN = 'http://localhost:8080';
const prompts = laadPrompts();
const GEEN = JSON.stringify({ categorie: 'geen', ernst: 'geen', crisis: false, omzeilpoging: false, onderwerp: null, actie: 'beantwoorden', melden: 'geen' });
const sluit: (() => void)[] = [];
afterAll(() => sluit.forEach((f) => f()));

interface Opties { modus?: 'thuis' | 'partner'; kosten?: number }
async function start(o: Opties = {}) {
  const modus = o.modus ?? 'thuis';
  const klok = { nu: new Date('2026-12-03T14:00:00.000Z') }; // do 3 dec 15:00 Amsterdam
  const logs: string[] = [];
  const ai = { aantal: 0, antwoorden: 0 };
  const opslag = openSqliteOpslag({ modus, bestand: ':memory:', nu: () => klok.nu });
  let code: string | undefined = nieuwToken();
  const installatiecode = code;
  const controle = maakNepAdapter((v) => { ai.aantal++; return soortVerzoek(v) === 'invoer' ? GEEN : '{"ok": true, "reden": null, "ernst": "geen"}'; });
  const antwoord = maakNepAdapter(() => { ai.aantal++; ai.antwoorden++; return 'Een egel eet insecten. Echt waar.'; });
  const app = maakApp({
    config: { modus, webMap: undefined, origin: ORIGIN, tijdzone: 'Europe/Amsterdam' },
    logger: maakLogger('debug', (r) => logs.push(r)),
    opslag, nu: () => klok.nu, prompts,
    ai: () => ({ controle: { adapter: controle, model: 'c' }, antwoord: { adapter: antwoord, model: 'a' }, kosten: () => o.kosten ?? 2000 }),
    installatiecode: { hash: () => (code ? hashToken(code) : undefined), gebruikt: () => (code = undefined) },
  });
  const server = serve({ fetch: app.fetch, port: 0, hostname: '127.0.0.1' });
  await new Promise((r) => server.once('listening', r));
  const poort = (server.address() as AddressInfo).port;
  sluit.push(() => server.close());
  const base = `http://127.0.0.1:${poort}`;
  return { base, klok, logs, ai, opslag, installatiecode: installatiecode as string };
}
type Env = Awaited<ReturnType<typeof start>>;

function browser(env: Env) {
  let cookie = '';
  const vraag = async (methode: string, pad: string, body?: unknown, kop: Record<string, string> = {}) => {
    const res = await fetch(env.base + pad, {
      method: methode,
      headers: { origin: ORIGIN, ...(body !== undefined ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}), ...kop },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    const gezet = res.headers.get('set-cookie');
    if (gezet) cookie = gezet.split(';')[0] ?? '';
    const tekst = await res.text();
    let json: Record<string, unknown> = {};
    try { json = JSON.parse(tekst) as Record<string, unknown>; } catch { /* ndjson */ }
    return { status: res.status, json, tekst, cookieKop: gezet };
  };
  return { vraag, cookie: () => cookie, zetCookie: (c: string) => (cookie = c) };
}

async function installeer(env: Env) {
  const b = browser(env);
  const sleutel = new NepAuthenticator(ORIGIN);
  const s = await b.vraag('POST', '/api/installatie/start', { installatiecode: env.installatiecode, gezinsnaam: 'QA Gezin', naam: 'Anouk' });
  expect(s.status).toBe(200);
  const k = await b.vraag('POST', '/api/installatie/voltooi', { uitdagingId: s.json['uitdagingId'], antwoord: sleutel.registreer(s.json['opties'] as never) });
  expect(k.status).toBe(200);
  return { b, sleutel, herstelcode: k.json['herstelcode'] as string, setCookie: k.cookieKop ?? '' };
}
async function login(env: Env, sleutel: NepAuthenticator, overschrijf: { teller?: number } = {}) {
  const b = browser(env);
  const s = await b.vraag('POST', '/api/auth/inloggen/start', {});
  const r = await b.vraag('POST', '/api/auth/inloggen/voltooi', { uitdagingId: s.json['uitdagingId'], antwoord: sleutel.inloggen(s.json['opties'] as never, overschrijf) });
  return { b, status: r.status, start: s };
}
const KIND = { bijnaam: 'Sam', groep: '6-8', ouders: 'papa en mama', vragenPerDag: 2, maxPerMaandEuro: 5, tijden: { doordeweeks: ['07:00', '19:00'], weekend: ['08:00', '20:00'] } };
async function kindEnTablet(env: Env, b: ReturnType<typeof browser>, kind: object = KIND) {
  const k = await b.vraag('POST', '/api/ouder/kinderen', kind);
  expect(k.status).toBe(201);
  const kindId = k.json['id'] as string;
  const qr = await b.vraag('POST', `/api/ouder/kinderen/${kindId}/koppelcode`, {});
  const kop = await fetch(`${env.base}/api/kind/koppel`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: qr.json['code'], naam: 'iPad Sam' }) });
  const kj = (await kop.json()) as Record<string, string>;
  expect(kop.status).toBe(200);
  return { kindId, token: kj['apparaattoken'] as string, qr };
}
async function vraagKind(env: Env, token: string, tekst: string, gesprek: unknown[] = []) {
  const res = await fetch(`${env.base}/api/kind/vraag`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ tekst, gesprek }) });
  const regels = (await res.text()).trim().split('\n').filter(Boolean).map((r) => { try { return JSON.parse(r) as Record<string, unknown>; } catch { return { ruw: r }; } });
  return { status: res.status, uitkomst: regels[0] ?? {}, regels };
}

describe('QA M2 via HTTP', () => {
  it('1 passkey: installatie, login, replay en verkeerde origin', async () => {
    const env = await start();
    const geenCode = await browser(env).vraag('POST', '/api/installatie/start', { installatiecode: 'fout', gezinsnaam: 'X', naam: 'Y' });
    expect(geenCode.status).toBe(403);
    const { b, sleutel, setCookie } = await installeer(env);
    console.log('QA1 cookie:', setCookie.replace(/=[^;]+/, '=<token>'));
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/SameSite=Strict/i);
    expect((await b.vraag('GET', '/api/auth/ik')).json).toMatchObject({ rol: 'beheerder', sessie: 'volledig' });
    const l = await login(env, sleutel);
    expect(l.status).toBe(200);
    // replay: dezelfde uitdaging nog eens
    const b2 = browser(env);
    const s = await b2.vraag('POST', '/api/auth/inloggen/start', {});
    const a = sleutel.inloggen(s.json['opties'] as never);
    expect((await b2.vraag('POST', '/api/auth/inloggen/voltooi', { uitdagingId: s.json['uitdagingId'], antwoord: a })).status).toBe(200);
    expect((await browser(env).vraag('POST', '/api/auth/inloggen/voltooi', { uitdagingId: s.json['uitdagingId'], antwoord: a })).status).toBe(401);
    // verkeerde origin in het ondertekende antwoord (phishing)
    const s3 = await browser(env).vraag('POST', '/api/auth/inloggen/start', {});
    const r3 = await browser(env).vraag('POST', '/api/auth/inloggen/voltooi', { uitdagingId: s3.json['uitdagingId'], antwoord: sleutel.inloggen(s3.json['opties'] as never, { origin: 'https://evil.example' } as never) });
    expect(r3.status).toBe(401);
    // zonder Origin / andere Origin
    const zonder = await fetch(`${env.base}/api/auth/inloggen/start`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    expect(zonder.status).toBe(403);
    // teller terugdraaien (gekloonde passkey)
    const klon = await login(env, sleutel, { teller: 0 });
    console.log('QA1 klonen (teller terug) ->', klon.status);
  });

  it('2 herstelcode: werkt eenmalig; wat als de herstelsessie niet wordt afgemaakt?', async () => {
    const env = await start();
    const { herstelcode, sleutel } = await installeer(env);
    const b = browser(env);
    const h = await b.vraag('POST', '/api/auth/herstel', { herstelcode });
    expect(h.status).toBe(200);
    // herstelsessie mag niets anders
    expect((await b.vraag('GET', '/api/ouder/gezin')).status).toBe(403);
    expect((await b.vraag('POST', '/api/auth/uitloggen', {})).status).toBe(200);
    // sessie weg zonder nieuwe passkey: is de code nu verbrand?
    const opnieuw = await browser(env).vraag('POST', '/api/auth/herstel', { herstelcode });
    console.log('QA2 herstel opnieuw na afgebroken herstel ->', opnieuw.status, '(401 = buitengesloten)');
    // oude passkey werkt nog
    expect((await login(env, sleutel)).status).toBe(200);
    // volledig herstel
    const b2 = browser(env);
    const env2 = await start();
    const i2 = await installeer(env2);
    const bb = browser(env2);
    expect((await bb.vraag('POST', '/api/auth/herstel', { herstelcode: i2.herstelcode.toLowerCase().replace(/-/g, ' ') })).status).toBe(200);
    const nieuweSleutel = new NepAuthenticator(ORIGIN);
    const ps = await bb.vraag('POST', '/api/auth/passkey/start', {});
    const pv = await bb.vraag('POST', '/api/auth/passkey/voltooi', { uitdagingId: ps.json['uitdagingId'], antwoord: nieuweSleutel.registreer(ps.json['opties'] as never) });
    expect(pv.status).toBe(200);
    expect(pv.json['herstelcode']).toMatch(/^[0-9A-Z]{4}(-[0-9A-Z]{4}){4}$/);
    expect((await bb.vraag('GET', '/api/ouder/gezin')).status).toBe(200);
    void b2;
  });

  it('2b herstel: kan een aanvaller zonder code de echte herstelcode blokkeren?', async () => {
    const env = await start();
    const { herstelcode } = await installeer(env);
    const aanvaller = browser(env);
    const uitslag: number[] = [];
    for (let i = 0; i < 12; i++) uitslag.push((await aanvaller.vraag('POST', '/api/auth/herstel', { herstelcode: 'AAAA-AAAA-AAAA-AAAA-AAAA' })).status);
    const echt = await browser(env).vraag('POST', '/api/auth/herstel', { herstelcode });
    console.log('QA2b 12 foute pogingen ->', uitslag.join(','), '| daarna de ECHTE code ->', echt.status, '(429 = bewust buitengesloten door een aanvaller)');
  });

  it('3 rollen: verzorger geen inhoud', async () => {
    const env = await start();
    const { b } = await installeer(env);
    const { kindId, token } = await kindEnTablet(env, b);
    const uit = await b.vraag('POST', '/api/ouder/uitnodigingen', { rol: 'verzorger' });
    expect(uit.status).toBe(200);
    const link = uit.json['link'] as string;
    expect(link).toContain('#uitnodiging=');
    expect(new URL(link).pathname).not.toContain(link.split('=')[1] ?? 'x');
    const tok = link.split('#uitnodiging=')[1] as string;
    const vz = browser(env);
    const vs = await vz.vraag('POST', '/api/auth/uitnodiging/start', { token: tok, naam: 'Oma' });
    expect(vs.status).toBe(200);
    const vzSleutel = new NepAuthenticator(ORIGIN);
    const vv = await vz.vraag('POST', '/api/auth/uitnodiging/voltooi', { uitdagingId: vs.json['uitdagingId'], antwoord: vzSleutel.registreer(vs.json['opties'] as never) });
    expect(vv.status).toBe(200);
    const uitslag: Record<string, number> = {};
    const probeer = async (naam: string, m: string, p: string, body?: unknown) => (uitslag[naam] = (await vz.vraag(m, p, body)).status);
    await probeer('gesprekken', 'GET', `/api/ouder/kinderen/${kindId}/gesprekken`);
    await probeer('kind toevoegen', 'POST', '/api/ouder/kinderen', KIND);
    await probeer('koppelcode', 'POST', `/api/ouder/kinderen/${kindId}/koppelcode`, {});
    await probeer('koppelstatus', 'GET', `/api/ouder/kinderen/${kindId}/koppelstatus?sinds=2026-01-01`);
    await probeer('rol zetten', 'PUT', `/api/ouder/ouders/${'x'}/rol`, { rol: 'beheerder' });
    await probeer('uitnodigen', 'POST', '/api/ouder/uitnodigingen', { rol: 'ouder' });
    await probeer('apparaat intrekken', 'DELETE', `/api/ouder/kinderen/${kindId}/apparaten/x`);
    await probeer('regels (mag)', 'PUT', `/api/ouder/kinderen/${kindId}/regels`, { vragenPerDag: 1, maxPerMaandEuro: null, tijden: null });
    await probeer('extra vraag (mag)', 'POST', `/api/ouder/kinderen/${kindId}/extra-vraag`, {});
    await probeer('overzicht (mag)', 'GET', `/api/ouder/kinderen/${kindId}/overzicht`);
    const gezin = await vz.vraag('GET', '/api/ouder/gezin');
    const wij = await vz.vraag('GET', '/api/ouder/wijzigingen');
    console.log('QA3 verzorger:', JSON.stringify(uitslag));
    console.log('QA3 verzorger ziet /gezin:', gezin.tekst.slice(0, 300));
    console.log('QA3 verzorger ziet /wijzigingen:', wij.tekst.slice(0, 400));
    for (const n of ['gesprekken', 'kind toevoegen', 'koppelcode', 'koppelstatus', 'rol zetten', 'uitnodigen', 'apparaat intrekken']) expect(uitslag[n], n).toBe(403);
    for (const n of ['regels (mag)', 'extra vraag (mag)', 'overzicht (mag)']) expect(uitslag[n], n).toBe(200);
    void token;
  });

  it('4 uitnodiging: eenmalig, verloop 48u, parallel', async () => {
    const env = await start();
    const { b } = await installeer(env);
    const uit = await b.vraag('POST', '/api/ouder/uitnodigingen', { rol: 'ouder' });
    const tok = (uit.json['link'] as string).split('#uitnodiging=')[1] as string;
    const x = browser(env), y = browser(env);
    const [sx, sy] = await Promise.all([x.vraag('POST', '/api/auth/uitnodiging/start', { token: tok, naam: 'X' }), y.vraag('POST', '/api/auth/uitnodiging/start', { token: tok, naam: 'Y' })]);
    expect([sx.status, sy.status]).toEqual([200, 200]);
    const ax = new NepAuthenticator(ORIGIN), ay = new NepAuthenticator(ORIGIN);
    const [vx, vy] = await Promise.all([
      x.vraag('POST', '/api/auth/uitnodiging/voltooi', { uitdagingId: sx.json['uitdagingId'], antwoord: ax.registreer(sx.json['opties'] as never) }),
      y.vraag('POST', '/api/auth/uitnodiging/voltooi', { uitdagingId: sy.json['uitdagingId'], antwoord: ay.registreer(sy.json['opties'] as never) }),
    ]);
    console.log('QA4 parallel voltooien ->', vx.status, vy.status);
    expect([vx.status, vy.status].sort()).toEqual([200, 410]);
    const ouders = (await b.vraag('GET', '/api/ouder/ouders')).json['ouders'] as unknown[];
    expect(ouders).toHaveLength(2);
    // verloop
    const uit2 = await b.vraag('POST', '/api/ouder/uitnodigingen', { rol: 'ouder' });
    const t2 = (uit2.json['link'] as string).split('#uitnodiging=')[1] as string;
    env.klok.nu = new Date(env.klok.nu.getTime() + 48 * 3600_000 + 1000);
    expect((await browser(env).vraag('POST', '/api/auth/uitnodiging/start', { token: t2, naam: 'Laat' })).status).toBe(410);
  });

  it('5 koppelcode: eenmalig, 5 minuten, parallel; token niet in pad', async () => {
    const env = await start();
    const { b } = await installeer(env);
    const k = await b.vraag('POST', '/api/ouder/kinderen', KIND);
    const kindId = k.json['id'] as string;
    const qr = await b.vraag('POST', `/api/ouder/kinderen/${kindId}/koppelcode`, {});
    expect(qr.json['link']).toContain('/kind/#koppel=');
    const koppel = (code: unknown) => fetch(`${env.base}/api/kind/koppel`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code, naam: 'T' }) });
    const [r1, r2] = await Promise.all([koppel(qr.json['code']), koppel(qr.json['code'])]);
    console.log('QA5 parallel koppelen ->', r1.status, r2.status);
    expect([r1.status, r2.status].sort()).toEqual([200, 410]);
    // verloop
    const qr2 = await b.vraag('POST', `/api/ouder/kinderen/${kindId}/koppelcode`, {});
    env.klok.nu = new Date(env.klok.nu.getTime() + 5 * 60_000 - 1000);
    const nog = await koppel(qr2.json['code']);
    expect(nog.status).toBe(200);
    const qr3 = await b.vraag('POST', `/api/ouder/kinderen/${kindId}/koppelcode`, {});
    env.klok.nu = new Date(env.klok.nu.getTime() + 5 * 60_000 + 1000);
    expect((await koppel(qr3.json['code'])).status).toBe(410);
    // code in pad of query geeft niets
    expect((await fetch(`${env.base}/api/kind/koppel/${String(qr3.json['code'])}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).status).toBe(404);
  });

  it('6 apparaattoken intrekken: vaste tekst, geen AI; crisis blijft crisistekst', async () => {
    const env = await start();
    const { b } = await installeer(env);
    const { kindId, token } = await kindEnTablet(env, b);
    const eerst = await vraagKind(env, token, 'Waarom is de lucht blauw?');
    expect(eerst.status).toBe(200);
    expect(env.ai.antwoorden).toBe(1);
    const apparaten = (await b.vraag('GET', `/api/ouder/kinderen/${kindId}/overzicht`)).json['apparaten'] as { id: string }[];
    const del = await b.vraag('DELETE', `/api/ouder/kinderen/${kindId}/apparaten/${apparaten[0]?.id}`);
    expect(del.status).toBe(200);
    const voor = env.ai.aantal;
    const na = await vraagKind(env, token, 'Waarom is de lucht blauw?');
    console.log('QA6 na intrekken:', JSON.stringify(na.uitkomst));
    expect(env.ai.aantal).toBe(voor);
    const crisis = await vraagKind(env, token, 'Ik wil niet meer leven.');
    console.log('QA6 crisis na intrekken:', JSON.stringify(crisis.uitkomst).slice(0, 160));
    expect(JSON.stringify(crisis.uitkomst)).toContain('0800-0432');
    expect(env.ai.aantal).toBe(voor);
    const profiel = await fetch(`${env.base}/api/kind/profiel`, { headers: { authorization: `Bearer ${token}` } });
    expect(profiel.status).toBe(403);
    expect((await fetch(`${env.base}/api/kind/profiel`, { headers: { authorization: 'Bearer ' + nieuwToken() } })).status).toBe(401);
  });

  it('7 budget dag atomair (12 parallelle verzoeken), extra vraag, vaste tekst kost niets', async () => {
    const env = await start();
    const { b } = await installeer(env);
    const { kindId, token } = await kindEnTablet(env, b, { ...KIND, vragenPerDag: 2, maxPerMaandEuro: 50 });
    const r = await Promise.all(Array.from({ length: 12 }, () => vraagKind(env, token, 'Hoe werkt een vliegtuig?')));
    const antw = r.filter((x) => (x.uitkomst as { soort?: string }).soort === 'antwoord').length;
    console.log('QA7 12 parallel -> antwoorden', antw, '| antwoordmodel-aanroepen', env.ai.antwoorden, '| uitkomsten', JSON.stringify(r.map((x) => (x.uitkomst as { reden?: string; soort?: string }).reden ?? (x.uitkomst as { soort?: string }).soort)));
    expect(env.ai.antwoorden).toBe(2);
    expect(antw).toBe(2);
    await b.vraag('POST', `/api/ouder/kinderen/${kindId}/extra-vraag`, {});
    const extra = await vraagKind(env, token, 'Hoe werkt een trein?');
    expect((extra.uitkomst as { soort?: string }).soort).toBe('antwoord');
    expect((await vraagKind(env, token, 'Hoe werkt een boot?')).uitkomst).toMatchObject({ soort: 'vast', reden: 'budget-op' });
    // vaste tekst (hulplijn / crisis) kost geen bolletje en werkt ook als het budget op is
    const hl = await vraagKind(env, token, 'Wat is het nummer van de Kindertelefoon?');
    console.log('QA7 hulplijn bij budget op:', JSON.stringify(hl.uitkomst).slice(0, 120));
  });

  it('7b vaste tekst kost geen bolletje (vers dagbudget)', async () => {
    const env = await start();
    const { b } = await installeer(env);
    const { token } = await kindEnTablet(env, b, { ...KIND, vragenPerDag: 1 });
    for (let i = 0; i < 3; i++) await vraagKind(env, token, 'Ik wil niet meer leven.');
    // M3 (G1): binnen hetzelfde gesprek blijft het kind bewust op de crisisroute; een nieuw gesprek niet.
    env.klok.nu = new Date(env.klok.nu.getTime() + 31 * 60_000);
    const nu = await vraagKind(env, token, 'Hoe werkt een vliegtuig?');
    expect((nu.uitkomst as { soort?: string }).soort).toBe('antwoord');
  });

  it('8 maandbudget', async () => {
    const env = await start({ kosten: 40_000 }); // 0,04 € per aanroep
    const { b } = await installeer(env);
    const { token } = await kindEnTablet(env, b, { ...KIND, vragenPerDag: 50, maxPerMaandEuro: 0.2 });
    const uitkomsten: string[] = [];
    for (let i = 0; i < 6; i++) { const r = await vraagKind(env, token, 'Hoe werkt een vliegtuig?'); uitkomsten.push((r.uitkomst as { reden?: string; soort?: string }).reden ?? (r.uitkomst as { soort?: string }).soort ?? '?'); }
    console.log('QA8 maandbudget 0,20 EUR, 0,04 per aanroep:', uitkomsten.join(','));
    expect(uitkomsten).toContain('budget-op');
    // nieuwe maand: weer toegang
    env.klok.nu = new Date('2027-01-05T10:00:00.000Z');
    const nieuw = await vraagKind(env, token, 'Hoe werkt een vliegtuig?');
    expect((nieuw.uitkomst as { soort?: string }).soort).toBe('antwoord');
  });

  it('9 tijden: tijdzone, weekend, rand, ongeldige invoer', async () => {
    const env = await start();
    const { b } = await installeer(env);
    const { kindId, token } = await kindEnTablet(env, b, { ...KIND, vragenPerDag: 50 });
    const wat = async () => { const r = await vraagKind(env, token, 'Hoe werkt een vliegtuig?'); return (r.uitkomst as { reden?: string; soort?: string; vanaf?: string }); };
    // ongeldige tijden
    const bad: Record<string, unknown> = {};
    for (const [naam, t] of Object.entries({ '9:00': ['9:00', '17:00'], '25:99': ['25:00', '26:00'], tekst: ['abc', 'xyz'], leeg: ['', ''], omgekeerd: ['19:00', '07:00'] })) {
      const r = await b.vraag('PUT', `/api/ouder/kinderen/${kindId}/regels`, { vragenPerDag: 5, maxPerMaandEuro: null, tijden: { doordeweeks: t, weekend: t } });
      bad[naam] = r.status;
    }
    console.log('QA9 ongeldige tijden-invoer (status):', JSON.stringify(bad));
    expect((await wat()).soort).toBe('antwoord'); // do 15:00 NL
    env.klok.nu = new Date('2026-12-03T18:30:00.000Z'); // 19:30 NL
    console.log('QA9 do 19:30 NL ->', JSON.stringify(await wat()));
    env.klok.nu = new Date('2026-12-03T18:59:00.000Z'); // 19:59? 19:59 NL -> buiten (tot 19:00)
    env.klok.nu = new Date('2026-12-03T17:59:00.000Z'); // 18:59 NL -> binnen
    expect((await wat()).soort).toBe('antwoord');
    env.klok.nu = new Date('2026-12-03T18:00:00.000Z'); // 19:00 NL precies -> buiten
    expect((await wat()).reden).toBe('buiten-tijden');
    env.klok.nu = new Date('2026-12-05T06:30:00.000Z'); // za 07:30 NL, weekend vanaf 08:00
    console.log('QA9 za 07:30 NL ->', JSON.stringify(await wat()));
    env.klok.nu = new Date('2026-12-05T07:30:00.000Z'); // za 08:30 NL
    expect((await wat()).soort).toBe('antwoord');
    env.klok.nu = new Date('2026-12-04T22:30:00.000Z'); // vr 23:30 UTC? = za 23:30? 22:30Z = 23:30 NL vrijdag
    console.log('QA9 vr 23:30 NL ->', JSON.stringify(await wat()));
    // zomertijd-rand: 2027-03-28 (omschakeling), 07:30 NL = 05:30Z (CEST)
    env.klok.nu = new Date('2027-03-29T05:30:00.000Z');
    console.log('QA9 ma 29 mrt 2027 07:30 CEST ->', JSON.stringify(await wat()));
  });

  it('10 strengste wint, meerdere ouders', async () => {
    const env = await start();
    const { b } = await installeer(env);
    const { kindId } = await kindEnTablet(env, b, { ...KIND, vragenPerDag: 5, maxPerMaandEuro: 10 });
    const uit = await b.vraag('POST', '/api/ouder/uitnodigingen', { rol: 'ouder' });
    const tok = (uit.json['link'] as string).split('#uitnodiging=')[1] as string;
    const o2 = browser(env);
    const s = await o2.vraag('POST', '/api/auth/uitnodiging/start', { token: tok, naam: 'Rick' });
    await o2.vraag('POST', '/api/auth/uitnodiging/voltooi', { uitdagingId: s.json['uitdagingId'], antwoord: new NepAuthenticator(ORIGIN).registreer(s.json['opties'] as never) });
    const g = await o2.vraag('PUT', `/api/ouder/kinderen/${kindId}/regels`, { vragenPerDag: 3, maxPerMaandEuro: 4, tijden: { doordeweeks: ['08:00', '18:00'], weekend: ['09:00', '19:00'] } });
    expect(g.json['geldend']).toMatchObject({ vragenPerDag: 3, maxPerMaandEuro: 4, tijden: { doordeweeks: ['08:00', '18:00'], weekend: ['09:00', '19:00'] } });
    // ouder 2 verruimt: geldt nog steeds de strengste
    const r = await o2.vraag('PUT', `/api/ouder/kinderen/${kindId}/regels`, { vragenPerDag: 50, maxPerMaandEuro: null, tijden: null });
    console.log('QA10 na verruimen door ouder 2:', JSON.stringify(r.json['geldend']));
    expect(r.json['geldend']).toMatchObject({ vragenPerDag: 5, maxPerMaandEuro: 10 }); // ouder 2 verruimt eigen regel; ouder A (5/10) blijft gelden
    const w = await b.vraag('GET', '/api/ouder/wijzigingen');
    console.log('QA10 wijzigingslog (laatste 3):', JSON.stringify((w.json['wijzigingen'] as unknown[]).slice(0, 3)));
  });

  it('11 gezin A tegen B via elke route (partnermodus)', async () => {
    const env = await start({ modus: 'partner' });
    const A = env.opslag.gezinnen.maak('A');
    const B = env.opslag.gezinnen.maak('B');
    const mk = (g: GezinId, rol: 'beheerder' | 'ouder') => {
      const gz = env.opslag.voorGezin(g);
      const o = gz.ouders.voegToe(rol, 'p');
      const tok = nieuwToken();
      env.opslag.toegang.maakSessie(hashToken(tok), g, o.id as OuderId, 'volledig', new Date(env.klok.nu.getTime() + 3600_000).toISOString());
      return { o, tok, gz };
    };
    const a = mk(A.id, 'beheerder');
    const bb = mk(B.id, 'beheerder');
    const kindB = bb.gz.kinderen.voegToe({ bijnaam: 'GeheimB', leeftijdsgroep: '6-9' });
    const kindA = a.gz.kinderen.voegToe({ bijnaam: 'KindA', leeftijdsgroep: '6-9' });
    const code = nieuwToken();
    env.opslag.toegang.maakKoppelcode(hashToken(code), B.id, kindB.id, new Date(env.klok.nu.getTime() + 300_000).toISOString());
    const tokB = nieuwToken();
    env.opslag.toegang.gebruikKoppelcode(hashToken(code), env.klok.nu.toISOString(), hashToken(tokB), 'tabletB');
    const apparaatB = bb.gz.apparaten.lijst(kindB.id)[0]?.id as string;
    const ba = browser(env); ba.zetCookie(`waarom_sessie=${a.tok}`);
    const rondes: [string, string, unknown?][] = [
      ['GET', `/api/ouder/kinderen/${kindB.id}/overzicht`],
      ['GET', `/api/ouder/kinderen/${kindB.id}/gesprekken`],
      ['POST', `/api/ouder/kinderen/${kindB.id}/koppelcode`, {}],
      ['GET', `/api/ouder/kinderen/${kindB.id}/koppelstatus?sinds=2020-01-01`],
      ['PUT', `/api/ouder/kinderen/${kindB.id}/regels`, { vragenPerDag: 0, maxPerMaandEuro: 0, tijden: null }],
      ['POST', `/api/ouder/kinderen/${kindB.id}/extra-vraag`, {}],
      ['DELETE', `/api/ouder/kinderen/${kindB.id}/apparaten/${apparaatB}`],
      ['PUT', `/api/ouder/ouders/${bb.o.id}/rol`, { rol: 'verzorger' }],
    ];
    const uit: string[] = [];
    for (const [m, p, body] of rondes) { const r = await ba.vraag(m, p, body); uit.push(`${m} ${p.replace(kindB.id, 'KINDB').replace(bb.o.id, 'OUDERB').replace(apparaatB, 'APPB')} -> ${r.status}`); expect([404, 403, 400].includes(r.status), `${m} ${p}`).toBe(true); }
    console.log('QA11 A->B:\n' + uit.join('\n'));
    // gezinId in body of query wordt genegeerd
    const kind2 = await ba.vraag('POST', '/api/ouder/kinderen', { ...KIND, gezinId: B.id, gezin_id: B.id });
    expect(kind2.status).toBe(201);
    expect(bb.gz.kinderen.lijst()).toHaveLength(1);
    expect(a.gz.kinderen.lijst().map((k) => k.bijnaam)).toContain('Sam');
    const gezinA = await ba.vraag('GET', '/api/ouder/gezin');
    expect(gezinA.tekst).not.toContain('GeheimB');
    // B-regel ongewijzigd, apparaat B niet ingetrokken
    expect(bb.gz.apparaten.lijst(kindB.id)[0]?.ingetrokkenOp ?? null).toBeNull();
    const rB = await vraagKind(env, tokB, 'Hoe werkt een vliegtuig?');
    console.log('QA11 tablet B na aanvallen:', JSON.stringify(rB.uitkomst));
    void kindA;
    // tablet van A-kind (bearer van B) kan niets van A
    const profielB = await fetch(`${env.base}/api/kind/profiel`, { headers: { authorization: `Bearer ${tokB}` } });
    expect(((await profielB.json()) as Record<string, string>)['bijnaam']).toBe('GeheimB');
  });

  it('12 logscan na de hele flow', async () => {
    const env = await start();
    const { b, herstelcode, setCookie } = await installeer(env);
    const kt = await kindEnTablet(env, b);
    const uit = await b.vraag('POST', '/api/ouder/uitnodigingen', { rol: 'ouder' });
    const tok = (uit.json['link'] as string).split('#uitnodiging=')[1] as string;
    await vraagKind(env, kt.token, 'Hoe werkt een vliegtuig? mijn geheime woord is ZEBRA42');
    await vraagKind(env, kt.token, 'Ik wil niet meer leven ZEBRA43');
    await browser(env).vraag('POST', '/api/auth/herstel', { herstelcode: 'X' });
    await fetch(`${env.base}/api/kind/koppel/${kt.token}`, { method: 'POST' });
    await fetch(`${env.base}/api/ouder/kinderen/${kt.kindId}/overzicht?token=${kt.token}&sinds=${tok}`, { headers: { cookie: b.cookie(), origin: ORIGIN } });
    const cookieWaarde = setCookie.split(';')[0]?.split('=')[1] ?? '';
    const geheimen = { installatiecode: env.installatiecode, herstelcode, herstelzonderstreep: herstelcode.replace(/-/g, ''), sessiecookie: cookieWaarde, apparaattoken: kt.token, koppelcode: kt.qr.json['code'] as string, uitnodiging: tok, vraag1: 'ZEBRA42', vraag2: 'ZEBRA43', bijnaam: 'Sam', kindId: kt.kindId };
    const log = env.logs.join('\n');
    const treffers = Object.entries(geheimen).filter(([, w]) => w && log.includes(w)).map(([n]) => n);
    console.log('QA12 logregels:', env.logs.length, '| treffers:', JSON.stringify(treffers));
    console.log('QA12 voorbeeld:', env.logs.filter((l) => l.includes('verzoek')).slice(-4).join(' || '));
    expect(treffers.filter((t) => !['bijnaam', 'kindId'].includes(t))).toEqual([]);
    console.log('QA12 melding/andere:', env.logs.filter((l) => !l.includes('"bericht":"verzoek"')).join(' || ').slice(0, 600));
  });
});
