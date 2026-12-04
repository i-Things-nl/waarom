/**
 * M7-nawerk, review-r2 B1: wie de SMTP beheert, kan een inloglink van een ouder lezen. Daarom:
 *  (a) bij elke login met een e-maillink en elke nieuwe AI-koppeling een push (nooit e-mail) naar de beheerders
 *      en ouders van het gezin, vaste tekst zonder inhoud;
 *  (b) gegevens voor een banner op het ouderdashboard tot de ouder hem gezien heeft;
 *  (d) een ouder met een passkey kan inloggen met een e-maillink uitzetten (zelfde antwoord naar buiten).
 */
import { describe, expect, it } from 'vitest';
import { maakApp } from '../src/app.js';
import { hashToken, nieuwToken } from '../src/auth/tokens.js';
import { maakLogger } from '../src/logger.js';
import { BEVEILIGING_TEKST, maakBezorger } from '../src/meldingen/bezorging.js';
import { openSqliteOpslag, type GezinId, type OuderId } from '../src/opslag/index.js';
import { maakNepMail, maakNepPush, m4Omgeving, prompts } from './m4-hulp.js';

const ORIGIN = 'http://localhost:8080';
const KEYS = { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) };
const PUSH = (n: string) => `https://fcm.googleapis.com/fcm/send/${n}`;

function partner() {
  const klok = { nu: new Date('2026-12-04T10:00:00.000Z') };
  const opslag = openSqliteOpslag({ modus: 'partner', bestand: ':memory:', nu: () => klok.nu });
  const mail = maakNepMail();
  const push = maakNepPush();
  const logger = maakLogger('fout', () => {});
  const bezorger = maakBezorger({ opslag, logger, origin: ORIGIN, nu: () => klok.nu, push, mail });
  const app = maakApp({ config: { modus: 'partner', webMap: undefined, origin: ORIGIN, tijdzone: 'Europe/Amsterdam', beheerEmails: [] }, logger, opslag, nu: () => klok.nu, prompts, serversleutel: Buffer.alloc(32, 7), bezorger, mail, ai: () => undefined });
  let ip = 1;
  const vraag = async (methode: string, pad: string, body?: unknown, cookie?: string) => {
    const res = await app.request(
      pad,
      { method: methode, headers: { origin: ORIGIN, ...(cookie ? { cookie } : {}), ...(body !== undefined ? { 'content-type': 'application/json' } : {}) }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) },
      { incoming: { socket: { remoteAddress: `10.0.1.${(ip++ % 250) + 1}` } } },
    );
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return { status: res.status, json, cookie: (res.headers.get('set-cookie') ?? '').split(';')[0] ?? '' };
  };
  const tokenUit = (aan: string) => [...mail.verstuurd].reverse().find((x) => x.aan === aan)?.tekst.match(/#inlog=([A-Za-z0-9_-]+)/)?.[1];
  /** Een link aanvragen en openen; geeft de sessiecookie (of de fout). */
  const login = async (email: string) => {
    const n = mail.verstuurd.length;
    expect((await vraag('POST', '/api/partner/link', { email })).json).toEqual({ ok: true });
    if (mail.verstuurd.length === n) return { verstuurd: false as const };
    const r = await vraag('POST', '/api/partner/link/verifieer', { token: tokenUit(email) });
    return { verstuurd: true as const, ...r };
  };
  return { opslag, mail, push, klok, vraag, tokenUit, login };
}

/** Een gezin met beheerder Jan (aangemeld met een link), een tweede ouder Bo en een verzorger, elk met push. */
async function gezin() {
  const p = partner();
  const jan = await p.login('jan@voorbeeld.nl');
  const wie = p.opslag.partner!.ouderMetEmail('jan@voorbeeld.nl')!;
  const g = p.opslag.voorGezin(wie.gezinId);
  const bo = g.ouders.voegToe('ouder', 'Bo');
  g.ouders.zetEmail(bo.id, 'bo@voorbeeld.nl');
  const oma = g.ouders.voegToe('verzorger', 'Oma');
  g.push.zet(wie.ouderId, { endpoint: PUSH('jan'), ...KEYS }, 'Telefoon Jan');
  g.push.zet(bo.id, { endpoint: PUSH('bo'), ...KEYS }, 'Telefoon Bo');
  g.push.zet(oma.id, { endpoint: PUSH('oma'), ...KEYS }, 'Telefoon Oma');
  // Een sessie voor de verzorger (zonder e-mail: die logt niet in met een link).
  const token = nieuwToken();
  p.opslag.toegang.maakSessie(hashToken(token), wie.gezinId, oma.id, 'volledig', '2099-01-01T00:00:00.000Z');
  return { ...p, g, janCookie: (jan as { cookie: string }).cookie, omaCookie: `waarom_sessie=${token}`, janId: wie.ouderId, boId: bo.id, gezinId: wie.gezinId as GezinId };
}

const wacht = () => new Promise((r) => setTimeout(r, 10));

describe('review-r2 B1: login met een e-maillink', () => {
  it('push naar beheerders en ouders (niet de verzorger), vaste tekst zonder inhoud; geen e-mail', async () => {
    const o = await gezin();
    const mails = o.mail.verstuurd.length;
    o.push.verstuurd.length = 0;
    const r = await o.login('bo@voorbeeld.nl');
    expect(r).toMatchObject({ verstuurd: true, status: 200, json: { ok: true } });
    await wacht();
    expect(o.push.verstuurd.map((v) => v.endpoint).sort()).toEqual([PUSH('bo'), PUSH('jan')]);
    for (const v of o.push.verstuurd) expect(v.bericht).toEqual({ titel: 'Waarom', tekst: BEVEILIGING_TEKST.inloglink, url: '/ouder/' });
    // Alleen de inloglink zelf ging per mail; geen bericht over de login (dat kan wie de SMTP beheert tegenhouden).
    expect(o.mail.verstuurd.length).toBe(mails + 1);
  });

  it('banner: de gebeurtenis staat in /gezin tot deze ouder hem gezien heeft; de verzorger krijgt hem niet', async () => {
    const o = await gezin();
    o.klok.nu = new Date('2026-12-04T11:00:00.000Z');
    await o.login('bo@voorbeeld.nl');
    const lees = async () => ((await o.vraag('GET', '/api/ouder/gezin', undefined, o.janCookie)).json['beveiliging'] as unknown[]);
    expect(await lees()).toEqual([{ soort: 'inloglink', tijd: '2026-12-04T11:00:00.000Z', bevestigHier: true }]);
    expect((await o.vraag('GET', '/api/ouder/gezin', undefined, o.omaCookie)).json['beveiliging']).toEqual([]);
    expect((await o.vraag('POST', '/api/ouder/beveiliging/gezien', {}, o.janCookie)).status).toBe(200);
    expect(await lees()).toEqual([]);
    // Een nieuwe gebeurtenis komt weer boven.
    o.klok.nu = new Date('2026-12-04T12:00:00.000Z');
    await o.login('bo@voorbeeld.nl');
    expect(await lees()).toHaveLength(1);
    // Na 30 dagen niet meer (direct in de opslag: de sessie zelf is dan ook verlopen).
    const ongezien = (nu: string) => o.opslag.partner!.beveiligingOngezien(o.gezinId, o.boId, new Date(new Date(nu).getTime() - 30 * 86_400_000).toISOString(), 'geen-sessie');
    expect(ongezien('2027-01-02T12:00:00.000Z')).toHaveLength(2);
    expect(ongezien('2027-01-03T12:00:01.000Z')).toEqual([]);
  });

  it('de eerste aanmelding (nieuw gezin) is geen gebeurtenis', async () => {
    const p = partner();
    await p.login('nieuw@voorbeeld.nl');
    const wie = p.opslag.partner!.ouderMetEmail('nieuw@voorbeeld.nl')!;
    expect(p.opslag.partner!.beveiligingOngezien(wie.gezinId, wie.ouderId, '2000-01-01T00:00:00.000Z', 'geen-sessie')).toEqual([]);
  });
});

describe('review-r2 nacontrole: de indringer kan de banner niet zelf wegklikken', () => {
  type Gebeurtenis = { soort: string; tijd: string; bevestigHier: boolean };

  it("r2's probe: eenoudergezin zonder push, login met een onderschepte link; ook een latere sessie (passkey) van de indringer helpt niet", async () => {
    const p = partner();
    const echt = await p.login('jan@voorbeeld.nl'); // nieuw gezin, 10:00: de echte telefoon
    const wie = p.opslag.partner!.ouderMetEmail('jan@voorbeeld.nl')!;
    const echtCookie = (echt as { cookie: string }).cookie;
    p.klok.nu = new Date('2026-12-04T11:00:00.000Z');
    const indringer = await p.login('jan@voorbeeld.nl');
    const indringerCookie = (indringer as { cookie: string }).cookie;
    await wacht();
    expect(p.push.verstuurd, 'geen pushabonnement: de banner is het enige signaal').toEqual([]);
    const lees = async (cookie: string) => (await p.vraag('GET', '/api/ouder/gezin', undefined, cookie)).json['beveiliging'] as Gebeurtenis[];
    const gezien = async (cookie: string) => (await p.vraag('POST', '/api/ouder/beveiliging/gezien', {}, cookie)).json;

    expect(await lees(indringerCookie)).toEqual([{ soort: 'inloglink', tijd: '2026-12-04T11:00:00.000Z', bevestigHier: false }]);
    expect(await gezien(indringerCookie)).toEqual({ ok: true, gezien: 0 });
    // Ook niet met een tweede sessie van later (bv. met een eigen passkey die de indringer toevoegde).
    p.klok.nu = new Date('2026-12-04T11:05:00.000Z');
    const later = nieuwToken();
    p.opslag.toegang.maakSessie(hashToken(later), wie.gezinId, wie.ouderId, 'volledig', '2099-01-01T00:00:00.000Z');
    expect(await gezien(`waarom_sessie=${later}`)).toEqual({ ok: true, gezien: 0 });

    // De echte ouder ziet de banner nog, en kan hem op zijn eigen (oudere) telefoon bevestigen.
    expect(await lees(echtCookie)).toEqual([{ soort: 'inloglink', tijd: '2026-12-04T11:00:00.000Z', bevestigHier: true }]);
    expect(await gezien(echtCookie)).toEqual({ ok: true, gezien: 1 });
    expect(await lees(echtCookie)).toEqual([]);
  });

  it('een AI-koppeling door de indringer: de echte ouder houdt de banner; de indringer markeert niets', async () => {
    const f = () => Promise.resolve(new Response(JSON.stringify({ key: 'sk-or-v1-' + 'a'.repeat(64) }), { status: 200 }));
    const env = m4Omgeving({ modus: 'partner', zonderAi: true, openRouterFetch: f });
    await env.anna.vraag('PUT', '/toestemming', { versie: '2026-12-07' });
    env.klok.nu = new Date(env.klok.nu.getTime() + 60_000);
    const indringer = env.alsOuder(env.anna.ouderId);
    env.klok.nu = new Date(env.klok.nu.getTime() + 60_000);
    const start = await indringer.vraag('POST', '/ai/start', { limietEuro: 10, vervalMaanden: 3 });
    const state = new URL(String(start.json['url'])).searchParams.get('state');
    expect((await indringer.vraag('POST', '/ai/voltooi', { code: 'de-code', state })).status).toBe(200);
    await wacht();
    expect(env.push.verstuurd).toEqual([]);

    expect((await indringer.vraag('GET', '/gezin')).json['beveiliging']).toEqual([{ soort: 'koppeling', tijd: env.klok.nu.toISOString(), bevestigHier: false }]);
    expect((await indringer.vraag('POST', '/beveiliging/gezien', {})).json).toEqual({ ok: true, gezien: 0 });
    expect((await env.anna.vraag('GET', '/gezin')).json['beveiliging']).toEqual([{ soort: 'koppeling', tijd: env.klok.nu.toISOString(), bevestigHier: true }]);
    // Per ouder: wat Anna bevestigt, ziet een andere ouder nog.
    expect((await env.anna.vraag('POST', '/beveiliging/gezien', {})).json).toEqual({ ok: true, gezien: 1 });
    expect((await env.anna.vraag('GET', '/gezin')).json['beveiliging']).toEqual([]);
  });
});

describe('review-r2 B1 (d): inloggen met een e-maillink uitzetten', () => {
  it('alleen met een passkey; daarna geen link (zelfde antwoord) en een eerder verstuurde link werkt niet', async () => {
    const o = await gezin();
    const zet = (aan: boolean) => o.vraag('PUT', '/api/ouder/inloglink', { aan }, o.janCookie);
    const stand = async () => (await o.vraag('GET', '/api/ouder/gezin', undefined, o.janCookie)).json['inloglink'];
    expect(await stand()).toEqual({ aan: true, magUit: false });
    expect((await zet(false)).status).toBe(409);

    o.g.ouders.voegPasskeyToe(o.janId as OuderId, { credentialId: 'pk-jan', publiekeSleutel: new Uint8Array(65), teller: 0, transports: ['internal'] });
    expect(await stand()).toEqual({ aan: true, magUit: true });
    // Een link van vóór het uitzetten.
    await o.vraag('POST', '/api/partner/link', { email: 'jan@voorbeeld.nl' });
    const oud = o.tokenUit('jan@voorbeeld.nl');
    expect((await zet(false)).status).toBe(200);
    expect(await stand()).toEqual({ aan: false, magUit: true });

    expect(await o.login('jan@voorbeeld.nl')).toEqual({ verstuurd: false });
    expect((await o.vraag('POST', '/api/partner/link/verifieer', { token: oud })).json).toEqual({ ok: false, fout: 'verlopen' });
    // Een andere ouder van het gezin kan het nog wel.
    expect(await o.login('bo@voorbeeld.nl')).toMatchObject({ verstuurd: true, status: 200 });
    // Weer aan (na de rem van 3 links per adres per 15 minuten).
    o.klok.nu = new Date(o.klok.nu.getTime() + 16 * 60_000);
    expect((await zet(true)).status).toBe(200);
    expect(await o.login('jan@voorbeeld.nl')).toMatchObject({ verstuurd: true, status: 200 });
  });
});

describe('review-r2 B1: nieuwe AI-koppeling', () => {
  it('push naar het gezin en een banner, ook als een koppeling vervangen wordt', async () => {
    const f = () => Promise.resolve(new Response(JSON.stringify({ key: 'sk-or-v1-' + 'a'.repeat(64) }), { status: 200 }));
    const env = m4Omgeving({ modus: 'partner', zonderAi: true, openRouterFetch: f });
    env.g.push.zet(env.anna.ouderId, { endpoint: PUSH('anna'), ...KEYS }, 'Telefoon Anna');
    const bo = env.ouder('ouder', 'Bo');
    env.g.push.zet(bo.ouderId, { endpoint: PUSH('bo'), ...KEYS }, 'Telefoon Bo');
    await env.anna.vraag('PUT', '/toestemming', { versie: '2026-12-07' });
    const koppel = async () => {
      const start = await env.anna.vraag('POST', '/ai/start', { limietEuro: 10, vervalMaanden: 3 });
      const state = new URL(String(start.json['url'])).searchParams.get('state');
      expect((await env.anna.vraag('POST', '/ai/voltooi', { code: 'de-code', state })).status).toBe(200);
      await wacht();
    };
    await koppel();
    expect(env.push.verstuurd.map((v) => [v.endpoint, v.bericht.tekst]).sort()).toEqual([
      [PUSH('anna'), BEVEILIGING_TEKST.koppeling],
      [PUSH('bo'), BEVEILIGING_TEKST.koppeling],
    ]);
    expect((await bo.vraag('GET', '/gezin')).json['beveiliging']).toMatchObject([{ soort: 'koppeling', tijd: env.klok.nu.toISOString() }]);
    env.push.verstuurd.length = 0;
    env.klok.nu = new Date(env.klok.nu.getTime() + 60_000);
    await koppel();
    expect(env.push.verstuurd).toHaveLength(2);
    expect((await bo.vraag('GET', '/gezin')).json['beveiliging']).toHaveLength(2);
  });

  it('in Thuis niets van dit alles', async () => {
    const env = m4Omgeving({ modus: 'thuis' });
    const g = (await env.anna.vraag('GET', '/gezin')).json;
    expect(g).not.toHaveProperty('beveiliging');
    expect(g).not.toHaveProperty('inloglink');
    expect((await env.anna.vraag('PUT', '/inloglink', { aan: false })).status).toBe(404);
  });
});

describe('review-r1 M1 en B1 (server)', () => {
  it('Partner: delen (9+) geeft 200 en bewaart niets; 6-8 krijgt 409; profiel zegt ouderLeesMelding false', async () => {
    const env = m4Omgeving({ modus: 'partner', groep: '9-12' });
    const t = env.tablet();
    expect((await t.vraag('PUT', '/delen', { gedeeld: true })).status).toBe(200);
    expect((await t.vraag('PUT', '/delen', { gedeeld: false })).json).toEqual({ gedeeld: false });
    expect((await t.vraag('GET', '/profiel')).json['ouderLeesMelding']).toBe(false);
    const jong = m4Omgeving({ modus: 'partner', groep: '6-9' });
    expect((await jong.tablet().vraag('PUT', '/delen', { gedeeld: true })).status).toBe(409);
  });

  it('Thuis: ouderLeesMelding true', async () => {
    const env = m4Omgeving({ modus: 'thuis', groep: '6-9' });
    expect((await env.tablet().vraag('GET', '/profiel')).json['ouderLeesMelding']).toBe(true);
  });
});
