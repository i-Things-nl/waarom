/**
 * M7 (Partner) punt 1, 2 en 6: gezinsscheiding over HTTP, magic link en het beheer.
 * Alles met een nep-mailer; geen echte SMTP.
 */
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { maakApp } from '../src/app.js';
import { kiesModel, maakProductieAi, STANDAARD_ANTWOORDMODEL, STANDAARD_CONTROLEMODEL, versleutelAiSleutel } from '../src/ai/koppeling.js';
import { maakLogger } from '../src/logger.js';
import { maakBezorger } from '../src/meldingen/bezorging.js';
import { openSqliteOpslag, type GezinId, type KindId } from '../src/opslag/index.js';
import { gezinCode, maskeer } from '../src/routes/beheer.js';
import { maakNepMail, maakNepPush, prompts } from './m4-hulp.js';

const ORIGIN = 'http://localhost:8080';
const BEHEER = 'beheer@partner.nl';

function partner() {
  const klok = { nu: new Date('2026-12-04T10:00:00.000Z') };
  const opslag = openSqliteOpslag({ modus: 'partner', bestand: ':memory:', nu: () => klok.nu });
  const mail = maakNepMail();
  const logregels: string[] = [];
  const logger = maakLogger('debug', (r) => logregels.push(r));
  const bezorger = maakBezorger({ opslag, logger, origin: ORIGIN, nu: () => klok.nu, push: maakNepPush(), mail });
  const app = maakApp({
    config: { modus: 'partner', webMap: undefined, origin: ORIGIN, tijdzone: 'Europe/Amsterdam', beheerEmails: [BEHEER] },
    logger,
    opslag,
    nu: () => klok.nu,
    prompts,
    serversleutel: Buffer.alloc(32, 7),
    bezorger,
    mail,
    ai: () => undefined,
  });
  let ip = 1;
  const vraag = async (methode: string, pad: string, body?: unknown, cookie?: string, client?: string) => {
    const res = await app.request(
      pad,
      {
        method: methode,
        headers: { origin: ORIGIN, ...(cookie ? { cookie } : {}), ...(body !== undefined ? { 'content-type': 'application/json' } : {}) },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      },
      // Elke aanvraag zijn eigen client, tenzij gegeven (de rem per client is apart getest).
      { incoming: { socket: { remoteAddress: client ?? `10.0.0.${(ip++ % 250) + 1}` } } },
    );
    const tekst = await res.text();
    let json: Record<string, unknown> = {};
    try {
      json = JSON.parse(tekst) as Record<string, unknown>;
    } catch {
      /* leeg */
    }
    const zet = res.headers.get('set-cookie') ?? '';
    return { status: res.status, json, tekst, cookie: zet.split(';')[0] ?? '' };
  };
  const tokenUit = (aan: string) => {
    const m = [...mail.verstuurd].reverse().find((x) => x.aan === aan);
    return m?.tekst.match(/#inlog=([A-Za-z0-9_-]+)/)?.[1];
  };
  const aanmelden = async (email: string) => {
    await vraag('POST', '/api/partner/link', { email });
    const token = tokenUit(email.toLowerCase());
    const r = await vraag('POST', '/api/partner/link/verifieer', { token });
    return { ...r, gezinId: opslag.partner!.ouderMetEmail(email)?.gezinId as GezinId };
  };
  const beheerder = async () => {
    await vraag('POST', '/api/beheer/auth/link', { email: BEHEER });
    const r = await vraag('POST', '/api/beheer/auth/link/verifieer', { token: tokenUit(BEHEER) });
    return r.cookie;
  };
  return { app, opslag, mail, klok, vraag, tokenUit, aanmelden, beheerder, logregels };
}

describe('M7 punt 2: magic link', () => {
  it('zelfde antwoord voor een bekend en een onbekend adres; de link staat alleen in het #fragment', async () => {
    const p = partner();
    await p.aanmelden('jan@voorbeeld.nl');
    const bekend = await p.vraag('POST', '/api/partner/link', { email: 'jan@voorbeeld.nl' });
    const onbekend = await p.vraag('POST', '/api/partner/link', { email: 'nieuw@voorbeeld.nl' });
    expect(bekend.status).toBe(onbekend.status);
    expect(bekend.tekst).toBe(onbekend.tekst);
    for (const m of p.mail.verstuurd) {
      expect(m.tekst).toMatch(/\/ouder\/#inlog=[A-Za-z0-9_-]{40,}/);
      expect(m.tekst).not.toMatch(/\/ouder\/[A-Za-z0-9_-]{20,}/);
    }
  });

  it('eerste link maakt het gezin, met de ouder als beheerder; nieuw tot de voornaam er is', async () => {
    const p = partner();
    const r = await p.aanmelden('Fatima@Mail.Example');
    expect(r.json).toEqual({ ok: true, nieuw: true });
    expect(p.opslag.gezinnen.aantal()).toBe(1);
    const g = p.opslag.voorGezin(r.gezinId);
    expect(g.ouders.lijst()).toMatchObject([{ rol: 'beheerder', email: 'fatima@mail.example' }]);
    expect((await p.vraag('GET', '/api/partner/sessie', undefined, r.cookie)).json).toEqual({ ingelogd: true, passkey: false, voornaam: null, nieuw: true });
    expect((await p.vraag('PUT', '/api/partner/naam', { naam: 'Fatima' }, r.cookie)).status).toBe(200);
    expect((await p.vraag('GET', '/api/partner/sessie', undefined, r.cookie)).json).toEqual({ ingelogd: true, passkey: false, voornaam: 'Fatima', nieuw: false });
    // Tweede keer inloggen (hoofdletters maken niet uit): zelfde gezin, niet nieuw.
    const weer = await p.aanmelden('fatima@mail.example');
    expect(weer.json).toEqual({ ok: true, nieuw: false });
    expect(p.opslag.gezinnen.aantal()).toBe(1);
  });

  it('eenmalig en kort geldig: tweede keer "gebruikt", na 15 minuten "verlopen", onzin "verlopen"', async () => {
    const p = partner();
    await p.vraag('POST', '/api/partner/link', { email: 'a@voorbeeld.nl' });
    const token = p.tokenUit('a@voorbeeld.nl');
    expect((await p.vraag('POST', '/api/partner/link/verifieer', { token })).json).toMatchObject({ ok: true });
    expect((await p.vraag('POST', '/api/partner/link/verifieer', { token })).json).toEqual({ ok: false, fout: 'gebruikt' });
    await p.vraag('POST', '/api/partner/link', { email: 'b@voorbeeld.nl' });
    const oud = p.tokenUit('b@voorbeeld.nl');
    p.klok.nu = new Date(p.klok.nu.getTime() + 15 * 60_000 + 1);
    expect((await p.vraag('POST', '/api/partner/link/verifieer', { token: oud })).json).toEqual({ ok: false, fout: 'verlopen' });
    expect((await p.vraag('POST', '/api/partner/link/verifieer', { token: 'x' })).json).toEqual({ ok: false, fout: 'verlopen' });
    // Een beheerlink werkt niet als ouderlink (en andersom).
    await p.vraag('POST', '/api/beheer/auth/link', { email: BEHEER });
    expect((await p.vraag('POST', '/api/partner/link/verifieer', { token: p.tokenUit(BEHEER) })).json).toEqual({ ok: false, fout: 'verlopen' });
  });

  it('rem per adres (3 per kwartier), gelijk voor bekend en onbekend; ongeldig adres 400', async () => {
    const p = partner();
    await p.aanmelden('jan@voorbeeld.nl');
    for (const email of ['jan@voorbeeld.nl', 'niemand@voorbeeld.nl']) {
      const n0 = p.mail.verstuurd.length;
      const uit = [];
      for (let i = 0; i < 4; i++) uit.push((await p.vraag('POST', '/api/partner/link', { email })).status);
      // jan had al één link (aanmelden): na nog twee is het op.
      expect(uit).toEqual(email.startsWith('jan') ? [200, 200, 429, 429] : [200, 200, 200, 429]);
      expect(p.mail.verstuurd.length - n0).toBe(email.startsWith('jan') ? 2 : 3);
    }
    expect((await p.vraag('POST', '/api/partner/link', { email: 'geen adres' })).status).toBe(400);
  });

  it('rem per client: 20 per uur', async () => {
    const p = partner();
    const st = [];
    for (let i = 0; i < 21; i++) st.push((await p.vraag('POST', '/api/partner/link', { email: `x${i}@voorbeeld.nl` }, undefined, '10.9.9.9')).status);
    expect(st.slice(0, 20).every((s) => s === 200)).toBe(true);
    expect(st[20]).toBe(429);
  });

  it('geblokkeerd gezin: de link logt niet in', async () => {
    const p = partner();
    const r = await p.aanmelden('jan@voorbeeld.nl');
    p.opslag.gezinnen.blokkeer(r.gezinId, true);
    await p.vraag('POST', '/api/partner/link', { email: 'jan@voorbeeld.nl' });
    const v = await p.vraag('POST', '/api/partner/link/verifieer', { token: p.tokenUit('jan@voorbeeld.nl') });
    expect(v.status).toBe(403);
    expect(v.cookie).toBe('');
    // De oude sessie werkt ook niet meer.
    expect((await p.vraag('GET', '/api/ouder/gezin', undefined, r.cookie)).status).toBe(403);
  });

  it('tokens komen nooit in het log (alleen routepatronen)', async () => {
    const p = partner();
    await p.aanmelden('jan@voorbeeld.nl');
    const token = p.mail.verstuurd[0]!.tekst.match(/#inlog=([A-Za-z0-9_-]+)/)![1]!;
    const log = p.logregels.join('\n');
    expect(log).toContain('/api/partner/link/verifieer');
    expect(log).not.toContain(token);
    expect(log).not.toContain('jan@voorbeeld.nl');
  });
});

describe('M7 punt 1: gezinnen strikt gescheiden over HTTP', () => {
  it('ouder van gezin B kan niets lezen of wijzigen van gezin A', async () => {
    const p = partner();
    const a = await p.aanmelden('a@voorbeeld.nl');
    const b = await p.aanmelden('b@voorbeeld.nl');
    const ga = p.opslag.voorGezin(a.gezinId);
    const kind = ga.kinderen.voegToe({ bijnaam: 'GeheimA', leeftijdsgroep: '6-9' });
    const ouderA = ga.ouders.lijst()[0]!;
    ga.regels.zet(kind.id, ouderA.id, { vragenPerDag: 7, maxMaandMicroEur: null, tijden: null });
    const meldingId = ga.meldingen.voegToe({ kindId: kind.id, categorie: 'pesten', ernst: 'middel', gesprekId: null, samenvatting: null });
    const k = kind.id as KindId;
    const pogingen: [string, string, unknown?][] = [
      ['GET', `/api/ouder/kinderen/${k}/dashboard`],
      ['GET', `/api/ouder/kinderen/${k}/gesprekken`],
      ['GET', `/api/ouder/kinderen/${k}/overzicht`],
      ['GET', `/api/ouder/kinderen/${k}/gezinslaag`],
      ['GET', `/api/ouder/kinderen/${k}/instructie`],
      ['GET', `/api/ouder/kinderen/${k}/koppelstatus`],
      ['POST', `/api/ouder/kinderen/${k}/koppelcode`, {}],
      ['PUT', `/api/ouder/kinderen/${k}/regels`, { vragenPerDag: 99, maxMaandEuro: null, tijden: null }],
      ['PUT', `/api/ouder/kinderen/${k}/extra-plafond`, { plafond: 5 }],
      ['POST', `/api/ouder/kinderen/${k}/extra-vraag`, {}],
      ['GET', `/api/ouder/meldingen/${meldingId}`],
      ['POST', `/api/ouder/meldingen/${meldingId}/beoordeling`, { terecht: false }],
      ['PUT', `/api/ouder/ouders/${ouderA.id}/rol`, { rol: 'verzorger' }],
    ];
    for (const [m, pad, body] of pogingen) {
      const r = await p.vraag(m, pad, body, b.cookie);
      expect([400, 403, 404], `${m} ${pad} gaf ${r.status}`).toContain(r.status);
      expect(r.tekst).not.toContain('GeheimA');
    }
    // B ziet in het eigen gezin niets van A.
    const gezinB = await p.vraag('GET', '/api/ouder/gezin', undefined, b.cookie);
    expect(gezinB.status).toBe(200);
    expect(gezinB.tekst).not.toContain('GeheimA');
    expect(gezinB.tekst).not.toContain('a@voorbeeld.nl');
    // A is onveranderd.
    expect(ga.regels.lijst(kind.id).map((r) => r.vragenPerDag)).toEqual([7]);
    expect(ga.meldingen.beoordelingen(meldingId)).toEqual([]);
    expect(ga.ouders.haal(ouderA.id)?.rol).toBe('beheerder');
    // En A ziet zijn kind wel.
    expect((await p.vraag('GET', '/api/ouder/gezin', undefined, a.cookie)).tekst).toContain('GeheimA');
  });

  it('een ouder-sessie opent het beheer niet, en een beheer-sessie geen ouderomgeving', async () => {
    const p = partner();
    const a = await p.aanmelden('a@voorbeeld.nl');
    expect((await p.vraag('GET', '/api/beheer/overzicht', undefined, a.cookie)).status).toBe(401);
    const bc = await p.beheerder();
    expect((await p.vraag('GET', '/api/ouder/gezin', undefined, bc)).status).toBe(401);
  });

  it('een beheerder die ook ouder is, krijgt via de ouderlink zijn gezin, niet het beheer', async () => {
    const p = partner();
    const r = await p.aanmelden(BEHEER);
    expect(r.json).toMatchObject({ ok: true });
    expect((await p.vraag('GET', '/api/beheer/overzicht', undefined, r.cookie)).status).toBe(401);
  });
});

describe('M7 punt 6: beheerscherm', () => {
  it('alleen adressen uit WAAROM_BEHEER_EMAILS krijgen een beheerlink; zelfde antwoord voor anderen', async () => {
    const p = partner();
    const ja = await p.vraag('POST', '/api/beheer/auth/link', { email: 'Beheer@Partner.nl' });
    const nee = await p.vraag('POST', '/api/beheer/auth/link', { email: 'ouder@voorbeeld.nl' });
    expect(ja.tekst).toBe(nee.tekst);
    expect(p.mail.verstuurd.map((m) => m.aan)).toEqual([BEHEER]);
    expect(p.mail.verstuurd[0]!.tekst).toMatch(/\/beheer\/#inlog=/);
    const c = await p.beheerder();
    expect((await p.vraag('GET', '/api/beheer/auth/sessie', undefined, c)).json).toMatchObject({ ingelogd: true });
    expect((await p.vraag('GET', '/api/beheer/overzicht')).status).toBe(401);
  });

  it('beheersessie verloopt na 8 uur', async () => {
    const p = partner();
    const c = await p.beheerder();
    p.klok.nu = new Date(p.klok.nu.getTime() + 8 * 60 * 60_000 + 1);
    expect((await p.vraag('GET', '/api/beheer/overzicht', undefined, c)).status).toBe(401);
  });

  it('gezinnen tellen, gemaskeerd tonen, e-mail tonen met auditregel, blokkeren en verwijderen', async () => {
    const p = partner();
    const a = await p.aanmelden('jan@voorbeeld.nl');
    await p.aanmelden('sanne@voorbeeld.nl');
    p.opslag.voorGezin(a.gezinId).kinderen.voegToe({ bijnaam: 'GeheimKind', leeftijdsgroep: '6-9' });
    const c = await p.beheerder();
    const o = await p.vraag('GET', '/api/beheer/overzicht', undefined, c);
    expect(o.json).toMatchObject({ gezinnenActief: 2, gezinnenGeblokkeerd: 0, backup: 'onbekend' });
    const lijst = await p.vraag('GET', '/api/beheer/gezinnen?zoek=', undefined, c);
    expect(lijst.tekst).not.toContain('jan@voorbeeld.nl');
    expect(lijst.tekst).not.toContain('GeheimKind');
    expect(lijst.tekst).not.toContain(a.gezinId);
    const code = gezinCode(a.gezinId);
    expect(lijst.json).toBeInstanceOf(Array);
    expect((lijst.json as unknown as { id: string; emailGemaskeerd: string; aantalKinderen: number }[]).find((g) => g.id === code)).toMatchObject({ emailGemaskeerd: 'j***@voorbeeld.nl', aantalKinderen: 1 });
    // Zoeken: op code of het volledige adres, niet op een stukje.
    expect((await p.vraag('GET', `/api/beheer/gezinnen?zoek=${code}`, undefined, c)).json).toHaveLength(1);
    expect((await p.vraag('GET', '/api/beheer/gezinnen?zoek=jan@voorbeeld.nl', undefined, c)).json).toHaveLength(1);
    expect((await p.vraag('GET', '/api/beheer/gezinnen?zoek=jan', undefined, c)).json).toHaveLength(0);

    expect((await p.vraag('POST', `/api/beheer/gezinnen/${code}/email`, {}, c)).json).toEqual({ email: 'jan@voorbeeld.nl' });
    const audit = await p.vraag('GET', '/api/beheer/audit', undefined, c);
    expect(audit.tekst).toContain(`E-mailadres getoond: ${code}`);
    expect(audit.tekst).toContain(BEHEER);

    expect((await p.vraag('POST', `/api/beheer/gezinnen/${code}/blokkeer`, { geblokkeerd: true }, c)).status).toBe(200);
    expect((await p.vraag('GET', '/api/ouder/gezin', undefined, a.cookie)).status).toBe(403);
    expect((await p.vraag('GET', '/api/beheer/overzicht', undefined, c)).json).toMatchObject({ gezinnenActief: 1, gezinnenGeblokkeerd: 1 });

    expect((await p.vraag('POST', `/api/beheer/gezinnen/${code}/verwijder`, { bevestiging: 'ja' }, c)).json).toEqual({ ok: false });
    expect(p.opslag.gezinnen.aantal()).toBe(2);
    expect((await p.vraag('POST', `/api/beheer/gezinnen/${code}/verwijder`, { bevestiging: code }, c)).json).toEqual({ ok: true });
    expect(p.opslag.gezinnen.aantal()).toBe(1);
    expect(p.opslag.partner!.ouderMetEmail('jan@voorbeeld.nl')).toBeUndefined();
    expect((await p.vraag('GET', '/api/beheer/audit', undefined, c)).tekst).toContain(`Verwijderd: ${code}`);
  });

  it('geen enkele beheerroute geeft gesprekken, kinderen, meldingen of sleutels', async () => {
    const p = partner();
    const a = await p.aanmelden('jan@voorbeeld.nl');
    const g = p.opslag.voorGezin(a.gezinId);
    g.kinderen.voegToe({ bijnaam: 'GeheimKind', leeftijdsgroep: '6-9' });
    const c = await p.beheerder();
    await p.vraag('PUT', '/api/beheer/smtp', { smtp: { host: 'smtp.partner.nl', poort: 587, gebruiker: 'u', afzenderNaam: 'Bieb', afzenderAdres: 'noreply@partner.nl' }, wachtwoord: 'GeheimWachtwoord' }, c);
    const code = gezinCode(a.gezinId);
    let alles = '';
    for (const pad of ['overzicht', 'gezinnen', `gezinnen?zoek=${code}`, 'audit', 'koppelingen', 'huisstijl', 'smtp', 'bewaartermijnen', 'incident']) {
      const r = await p.vraag('GET', `/api/beheer/${pad}`, undefined, c);
      expect(r.status, pad).toBe(200);
      alles += r.tekst;
    }
    for (const verboden of ['GeheimKind', 'GeheimWachtwoord', 'sk-or-', a.gezinId, 'jan@voorbeeld.nl']) expect(alles).not.toContain(verboden);
    expect((await p.vraag('GET', '/api/beheer/smtp', undefined, c)).json).toMatchObject({ host: 'smtp.partner.nl', wachtwoordIngesteld: true });
    expect(JSON.stringify(p.opslag.partner!.instelling('smtp'))).not.toContain('GeheimWachtwoord');
  });

  it('instellingen worden gecontroleerd: koppelingen, huisstijl (geen SVG), bewaartermijnen (langer niet)', async () => {
    const p = partner();
    const c = await p.beheerder();
    expect((await p.vraag('GET', '/api/beheer/koppelingen', undefined, c)).json).toMatchObject({ openrouter: true, eigenAanbieder: false, lokaalModel: false });
    expect((await p.vraag('PUT', '/api/beheer/koppelingen', { openrouter: false, eigenAanbieder: false, lokaalModel: false, modellen: ['openai/gpt-5-mini'] }, c)).status).toBe(400);
    expect((await p.vraag('PUT', '/api/beheer/koppelingen', { openrouter: true, eigenAanbieder: false, lokaalModel: false, modellen: ['ander/model'] }, c)).status).toBe(400);
    expect((await p.vraag('PUT', '/api/beheer/koppelingen', { openrouter: true, eigenAanbieder: false, lokaalModel: false, modellen: [{ id: 'openai/gpt-5-mini', toegestaan: true }, { id: 'anthropic/claude-haiku-5.5', toegestaan: false }] }, c)).status).toBe(200);
    const k = (await p.vraag('GET', '/api/beheer/koppelingen', undefined, c)).json as { modellen: { id: string; toegestaan: boolean }[] };
    expect(k.modellen.filter((m) => m.toegestaan).map((m) => m.id)).toEqual(['openai/gpt-5-mini']);

    const svg = `data:image/svg+xml;base64,${Buffer.from('<svg onload="alert(1)"/>').toString('base64')}`;
    expect((await p.vraag('PUT', '/api/beheer/huisstijl', { naam: 'Bieb', logo: svg, domein: '' }, c)).json).toMatchObject({ ok: false });
    expect((await p.vraag('PUT', '/api/beheer/huisstijl', { naam: 'Bibliotheek Voorbeeld', logo: 'data:image/png;base64,iVBORw0KGgo=', domein: 'waarom.bieb.nl' }, c)).json).toEqual({ ok: true });
    expect((await p.vraag('GET', '/api/partner/info')).json).toEqual({ naam: 'Bibliotheek Voorbeeld', logo: 'data:image/png;base64,iVBORw0KGgo=', privacy: { adres: '', contact: '', links: '', contactBibliotheek: '' } });
    // Review-r2 L2: het domein is alleen-lezen; een meegestuurd domein telt niet, GET toont het echte.
    expect((await p.vraag('GET', '/api/beheer/huisstijl', undefined, c)).json).toMatchObject({ naam: 'Bibliotheek Voorbeeld', domein: 'localhost:8080' });

    // Gegevens voor de privacyverklaring: platte tekst, verschijnen in /info (die de app in de verklaring zet).
    const privacy = { adres: 'Straat 1, 1234 AB Plaats', contact: 'privacy@bieb.nl', links: 'https://bieb.nl/privacy', contactBibliotheek: 'balie@bieb.nl' };
    expect((await p.vraag('PUT', '/api/beheer/privacygegevens', { ...privacy, contact: '<script>' }, c)).json).toMatchObject({ ok: false });
    expect((await p.vraag('PUT', '/api/beheer/privacygegevens', { adres: 'x' }, c)).json).toMatchObject({ ok: false });
    expect((await p.vraag('PUT', '/api/beheer/privacygegevens', privacy)).status).toBe(401);
    expect((await p.vraag('PUT', '/api/beheer/privacygegevens', privacy, c)).json).toEqual({ ok: true });
    expect((await p.vraag('GET', '/api/partner/info')).json['privacy']).toEqual(privacy);
    expect((await p.vraag('GET', '/api/beheer/privacygegevens', undefined, c)).json).toEqual(privacy);

    expect((await p.vraag('PUT', '/api/beheer/bewaartermijnen', { meldingenDagen: 31, verbruikMaanden: 12, magicLinkMinuten: 15 }, c)).json).toMatchObject({ ok: false });
    expect((await p.vraag('PUT', '/api/beheer/bewaartermijnen', { meldingenDagen: 14, verbruikMaanden: 6, magicLinkMinuten: 10 }, c)).json).toEqual({ ok: true });
    // De kortere linkduur geldt meteen.
    await p.vraag('POST', '/api/partner/link', { email: 'x@voorbeeld.nl' });
    expect(p.mail.verstuurd.at(-1)!.tekst).toContain('werkt 10 minuten');
    const t = p.tokenUit('x@voorbeeld.nl');
    p.klok.nu = new Date(p.klok.nu.getTime() + 10 * 60_000 + 1);
    expect((await p.vraag('POST', '/api/partner/link/verifieer', { token: t })).json).toEqual({ ok: false, fout: 'verlopen' });
  });

  it('incident: mail aan beheerders en ouders van alle gezinnen, niet aan verzorgers; alleen met WAARSCHUW', async () => {
    const p = partner();
    const a = await p.aanmelden('jan@voorbeeld.nl');
    await p.aanmelden('sanne@voorbeeld.nl');
    const g = p.opslag.voorGezin(a.gezinId);
    g.ouders.zetEmail(g.ouders.voegToe('ouder', 'Bo').id, 'bo@voorbeeld.nl');
    g.ouders.zetEmail(g.ouders.voegToe('verzorger', 'Oma').id, 'oma@voorbeeld.nl');
    const c = await p.beheerder();
    expect((await p.vraag('POST', '/api/beheer/incident', { wat: 'Lek', bevestiging: 'ja' }, c)).status).toBe(400);
    const n0 = p.mail.verstuurd.length;
    const r = await p.vraag('POST', '/api/beheer/incident', { wat: 'De server is mogelijk gehackt.', bevestiging: 'WAARSCHUW' }, c);
    expect(r.json).toMatchObject({ ok: true, aantal: 3 });
    const nieuw = p.mail.verstuurd.slice(n0);
    expect(nieuw.map((m) => m.aan).sort()).toEqual(['bo@voorbeeld.nl', 'jan@voorbeeld.nl', 'sanne@voorbeeld.nl']);
    expect(nieuw[0]!.onderwerp).toBe('Belangrijk: trek je OpenRouter-sleutel in');
    expect(nieuw[0]!.tekst).toContain('De server is mogelijk gehackt.');
    expect((await p.vraag('GET', '/api/beheer/incident', undefined, c)).json).toMatchObject({ verstuurd: { aantal: 3 } });
  });

  it('QA F1: gezin verwijderen haalt ook de inloglinks van al zijn ouders weg (ook met hoofdletters); andere gezinnen blijven', async () => {
    const p = partner();
    const a = await p.aanmelden('jan@voorbeeld.nl');
    await p.aanmelden('sanne@voorbeeld.nl');
    const g = p.opslag.voorGezin(a.gezinId);
    g.ouders.zetEmail(g.ouders.voegToe('ouder', 'Bo').id, 'Bo@Voorbeeld.NL');
    for (const email of ['jan@voorbeeld.nl', 'bo@voorbeeld.nl', 'sanne@voorbeeld.nl']) p.opslag.partner!.maakInloglink(`h-${email}`, email, 'ouder', '2099-01-01T00:00:00.000Z');
    const tel = (email: string) => p.opslag.partner!.linksSinds(email, '1970-01-01T00:00:00.000Z');
    expect(tel('bo@voorbeeld.nl')).toBe(1);
    expect(p.opslag.gezinnen.verwijder(a.gezinId)).toBe(true);
    expect(tel('jan@voorbeeld.nl')).toBe(0);
    expect(tel('bo@voorbeeld.nl')).toBe(0);
    expect(tel('sanne@voorbeeld.nl')).toBeGreaterThan(0);
  });

  it('van de lijst gehaald = lopende beheersessie werkt niet meer', async () => {
    const p = partner();
    const c = await p.beheerder();
    // Zelfde database, nieuwe app zonder deze beheerder (herstart met andere WAAROM_BEHEER_EMAILS).
    const app2 = maakApp({ config: { modus: 'partner', webMap: undefined, origin: ORIGIN, beheerEmails: ['ander@partner.nl'] }, logger: maakLogger('fout', () => {}), opslag: p.opslag, nu: () => p.klok.nu, prompts, serversleutel: Buffer.alloc(32, 7), ai: () => undefined });
    const r = await app2.request('/api/beheer/overzicht', { headers: { cookie: c } });
    expect(r.status).toBe(401);
  });

  it('demo: /info zegt dat dit een demo is en waar de broncode staat; zonder instelling staat er niets', async () => {
    const p = partner();
    expect((await p.vraag('GET', '/api/partner/info')).json).not.toHaveProperty('demo');
    const app2 = maakApp({ config: { modus: 'partner', webMap: undefined, origin: ORIGIN, beheerEmails: [BEHEER], demo: true, bronUrl: 'https://code.voorbeeld.nl/waarom' }, logger: maakLogger('fout', () => {}), opslag: p.opslag, nu: () => p.klok.nu, prompts, serversleutel: Buffer.alloc(32, 7), ai: () => undefined });
    expect(await (await app2.request('/api/partner/info')).json()).toMatchObject({ demo: true, bron: 'https://code.voorbeeld.nl/waarom' });
  });

  it('terugkeer van OpenRouter op /ouder?code=… (zonder slash): de doorverwijzing houdt de query', async () => {
    const p = partner();
    const map = mkdtempSync(join(tmpdir(), 'waarom-web-'));
    const app2 = maakApp({ config: { modus: 'partner', webMap: map, origin: ORIGIN, beheerEmails: [BEHEER] }, logger: maakLogger('fout', () => {}), opslag: p.opslag, nu: () => p.klok.nu, prompts, serversleutel: Buffer.alloc(32, 7), ai: () => undefined });
    const r = await app2.request('/ouder?code=abc-123');
    expect(r.status).toBe(301);
    expect(r.headers.get('location')).toBe('/ouder/?code=abc-123');
    expect((await app2.request('/ouder')).headers.get('location')).toBe('/ouder/');
  });

  it('maskeer en gezinCode', () => {
    expect(maskeer('jan@voorbeeld.nl')).toBe('j***@voorbeeld.nl');
    expect(maskeer(null)).toBe('');
    expect(gezinCode('abc' as GezinId)).toMatch(/^G-[0-9A-HJKMNP-TV-Z]{6}$/);
    expect(gezinCode('abc' as GezinId)).toBe(gezinCode('abc' as GezinId));
  });
});

describe('M7 punt 3: wat de partner toestaat, dwingt de server per aanroep af', () => {
  const ai = () => {
    const opslag = openSqliteOpslag({ modus: 'partner', bestand: ':memory:' });
    const g = opslag.voorGezin(opslag.gezinnen.maak('G').id);
    const sleutel = Buffer.alloc(32, 7);
    g.koppelingen.nieuw({ soort: 'openrouter', protocol: 'openai', basisUrl: null, sleutel: versleutelAiSleutel(sleutel, g.gezinId, 'sk-or-test'), modelAntwoord: STANDAARD_ANTWOORDMODEL, modelControle: STANDAARD_CONTROLEMODEL, vervaltOp: null, limietMicroEur: null });
    const regels = { openrouter: true, modellen: ['openai/gpt-5-mini'] };
    const fetches: string[] = [];
    const p = maakProductieAi({ opslag, serversleutel: sleutel, logger: maakLogger('fout', () => {}), partnerRegels: () => regels, fetch: (url, init) => (fetches.push(String(init?.body)), Promise.resolve(new Response('{}', { status: 500 }))) });
    return { p, g, regels, fetches };
  };

  it('kiesModel: opgeslagen model als het mag, anders een toegestaan model, anders geen', () => {
    expect(kiesModel('a', 'b', ['a', 'b'])).toBe('a');
    expect(kiesModel('x', 'b', ['a', 'b'])).toBe('b');
    expect(kiesModel('x', 'y', ['a'])).toBe('a');
    expect(kiesModel('x', 'y', [])).toBeUndefined();
  });

  it('alleen toegestane modellen; een ander model wordt geweigerd vóór er iets verstuurd wordt', async () => {
    const { p, g, fetches } = ai();
    const k = p.ai(g.gezinId)!;
    expect(k.antwoord.model).toBe('openai/gpt-5-mini');
    expect(k.controle.model).toBe('openai/gpt-5-mini');
    await expect(k.antwoord.adapter.chat({ model: STANDAARD_ANTWOORDMODEL, berichten: [{ rol: 'gebruiker', inhoud: 'hoi' }] } as never)).rejects.toThrow(/niet toegestaan/);
    expect(fetches).toEqual([]);
    // Een toegestaan model gaat wel de deur uit, met zdr, deny en zonder terugval.
    await k.antwoord.adapter.chat({ model: 'openai/gpt-5-mini', berichten: [{ rol: 'gebruiker', inhoud: 'hoi' }] } as never).catch(() => undefined);
    expect(JSON.parse(fetches[0]!)).toMatchObject({ model: 'openai/gpt-5-mini', provider: { zdr: true, data_collection: 'deny', allow_fallbacks: false } });
  });

  it('OpenRouter uit = geen AI; de keuze geldt meteen, zonder herstart', () => {
    const { p, g, regels } = ai();
    expect(p.ai(g.gezinId)).toBeDefined();
    regels.openrouter = false;
    expect(p.ai(g.gezinId)).toBeUndefined();
    regels.openrouter = true;
    regels.modellen = [STANDAARD_ANTWOORDMODEL];
    expect(p.ai(g.gezinId)?.antwoord.model).toBe(STANDAARD_ANTWOORDMODEL);
  });

  it('koppelen met OpenRouter weigert als de beheerder het uitzet', async () => {
    const p = partner();
    const a = await p.aanmelden('jan@voorbeeld.nl');
    await p.vraag('PUT', '/api/ouder/toestemming', { versie: '2026-12-06' }, a.cookie);
    expect((await p.vraag('POST', '/api/ouder/ai/start', { limietEuro: 10, vervalMaanden: 12 }, a.cookie)).status).toBe(200);
    const c = await p.beheerder();
    await p.vraag('PUT', '/api/beheer/koppelingen', { openrouter: false, eigenAanbieder: true, lokaalModel: false, modellen: ['openai/gpt-5-mini'] }, c);
    const r = await p.vraag('POST', '/api/ouder/ai/start', { limietEuro: 10, vervalMaanden: 12 }, a.cookie);
    expect(r.status).toBe(409);
    expect(r.tekst).toContain('staat op deze server uit');
  });
});
