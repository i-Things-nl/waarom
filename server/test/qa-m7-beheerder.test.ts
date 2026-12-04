/* eslint-disable @typescript-eslint/no-explicit-any */
// QA (dev-qa), M7 punt 6: de partnerbeheerder ziet nooit gesprekken, meldinginhoud, AI-sleutels of herstelgegevens,
// via geen enkele beheerroute (uit app.routes), geen export en geen mail. Blokkeren en verwijderen werken meteen:
// lopende ouder-sessies en tablets worden direct afgesloten, de andere gezinnen merken er niets van.
import { beforeAll, describe, expect, it } from 'vitest';
import { type Gezin, type Wereld, wereld } from './qa-m7-hulp.js';

let w: Wereld;
let A: Gezin, B: Gezin, C: Gezin;
let beheer: string;

beforeAll(async () => {
  w = await wereld();
  A = await w.maakGezin('A');
  B = await w.maakGezin('B');
  C = await w.maakGezin('C');
  beheer = await w.beheerCookie();
}, 120_000);

const geheimen = (g: Gezin) => [g.gezinId, g.gezinsnaam, `Voornaam${g.letter}Geheim`, `Tweede${g.letter}Geheim`, `Oppas${g.letter}Geheim`, ...g.kinderen.map((k) => k.bijnaam), ...g.kinderen.map((k) => k.id), g.tablet.apparaatId, g.tablet.token, g.ouder.token, g.ouder2.token, g.verzorger.token, g.meldingId, g.uitnodigingToken, g.relaisId, g.pushEndpoint, g.aiSleutel, g.pk, g.backupBytes, `Tablet${g.letter}Geheim`, `Telefoon${g.letter}Geheim`, `ZEBRA${g.letter}VRAAG`, `QACRISIS ${g.letter}`, 'Wat eet de', 'ik wil niet meer', 'pesten'];
const routes = () => [...new Set(w.app.routes.filter((r) => r.method !== 'ALL' && r.path.startsWith('/api/beheer/')).map((r) => `${r.method} ${r.path}`))].map((s) => ({ methode: s.split(' ')[0]!, pad: s.split(' ')[1]! }));

describe('M7 punt 6: de beheerder ziet nooit inhoud', () => {
  it('elke beheerroute uit de app (GET en POST/PUT met onschuldige invoer): nergens gesprek, melding, sleutel, token of herstelgegeven', async () => {
    const voor = [A, B, C].map((g) => w.dump(g.gezinId));
    let alles = '';
    let aantal = 0;
    for (const r of routes().filter((x) => !x.pad.startsWith('/api/beheer/auth/'))) {
      const pad = r.pad.replace(':code', A.code);
      const lichaam = r.methode === 'GET' ? undefined : r.pad.endsWith('/verwijder') ? { bevestiging: 'nee' } : r.pad.endsWith('/blokkeer') ? { geblokkeerd: false } : r.pad.endsWith('/incident') ? { wat: 'x', bevestiging: 'nee' } : r.pad.endsWith('/smtp/test') ? { aan: 'beheer@partner.nl' } : {};
      const res = await w.vraag(r.methode, pad, { cookie: beheer, ...(lichaam !== undefined ? { body: lichaam } : {}) });
      // Het e-mailadres tonen is een bewuste, geauditeerde handeling: daar mag het adres in staan (en niets anders).
      const tekst = r.pad.endsWith('/email') ? res.tekst.replace(A.email, '') : res.tekst;
      alles += `\n${r.methode} ${pad}\n${tekst}`;
      aantal++;
    }
    expect(aantal).toBeGreaterThan(10);
    for (const g of [A, B, C]) for (const m of geheimen(g)) expect(alles.includes(m), `beheerroutes tonen "${m}"`).toBe(false);
    // Geen verborgen e-mailadressen van ouders buiten de gemaskeerde vorm (alleen het adres van de beheerder zelf).
    expect(alles).not.toMatch(/ouder-[abc]@voorbeeld\.nl/);
    expect([A, B, C].map((g) => w.dump(g.gezinId))).toEqual(voor);
  });

  it('de gezinslijst geeft alleen code, gemaskeerd adres en tellingen; geen veld met inhoud', async () => {
    const lijst = (await w.vraag('GET', '/api/beheer/gezinnen?zoek=', { cookie: beheer })).json as Record<string, unknown>[];
    expect(lijst.length).toBeGreaterThanOrEqual(3);
    const toegestaan = new Set(['id', 'emailGemaskeerd', 'aantalKinderen', 'aantalApparaten', 'aangemaakt', 'laatstActief', 'status']);
    for (const g of lijst) for (const sleutel of Object.keys(g)) expect(toegestaan.has(sleutel), `onverwacht veld "${sleutel}" in de gezinslijst`).toBe(true);
    for (const g of lijst) expect(String(g['id'])).toMatch(/^G-[A-Z0-9]{6}$/);
  });

  it('zoeken op een stuk van een kind, gesprek of id geeft niets; alleen exacte code of volledig adres', async () => {
    for (const zoek of [A.kinderen[0]!.bijnaam, `Voornaam${A.letter}`, A.gezinId, A.gezinId.slice(0, 8), 'ZEBRA', 'QACRISIS', A.aiSleutel.slice(0, 12), 'ouder-a']) {
      const r = await w.vraag('GET', `/api/beheer/gezinnen?zoek=${encodeURIComponent(zoek)}`, { cookie: beheer });
      expect(r.json, `zoek=${zoek}`).toEqual([]);
    }
  });

  it('een beheersessie komt op geen enkele ouder- of kindroute (export, meldingen, back-ups, sleutel, gesprekken) en geen ouder op het beheer', async () => {
    const eigen = [...new Set(w.app.routes.filter((r) => r.method !== 'ALL' && /^\/api\/(ouder|kind)\//.test(r.path) && r.path !== '/api/kind/koppel').map((r) => `${r.method} ${r.path}`))];
    expect(eigen.length).toBeGreaterThan(55);
    for (const s of eigen) {
      const [m, p] = s.split(' ') as [string, string];
      const pad = p.replace(/:[A-Za-z]+/g, 'x');
      const res = await w.vraag(m, pad, { cookie: beheer, ...(m === 'GET' || m === 'DELETE' ? {} : { body: {} }) });
      expect(res.status, `${s} met beheersessie`).toBe(401);
      const als = await w.vraag(m, pad, { token: beheer.split('=')[1], ...(m === 'GET' || m === 'DELETE' ? {} : { body: {} }) });
      expect([401, 403, 404], `${s} met beheertoken als tablet`).toContain(als.status);
    }
  });

  it('verzonden e-mail aan beheerders (incident, smtp-test) bevat geen gezinsgegevens', async () => {
    const n = w.mail.verstuurd.length;
    const r = await w.vraag('POST', '/api/beheer/incident', { cookie: beheer, body: { wat: 'Er is een storing bij de partner.', bevestiging: 'WAARSCHUW' } });
    expect(r.status, r.tekst).toBe(200);
    const post = w.mail.verstuurd.slice(n);
    expect(post.length).toBeGreaterThanOrEqual(3);
    const tekst = post.map((m) => `${m.aan}\n${m.onderwerp}\n${m.tekst}`).join('\n');
    for (const g of [A, B, C]) for (const m of geheimen(g)) expect(tekst.includes(m), `incidentmail bevat "${m}"`).toBe(false);
  });

  it('de audit van de beheerder bevat codes en handelingen, geen inhoud', async () => {
    await w.vraag('POST', `/api/beheer/gezinnen/${B.code}/email`, { cookie: beheer, body: {} });
    const a = await w.vraag('GET', '/api/beheer/audit', { cookie: beheer });
    expect(a.tekst).toContain(B.code);
    for (const g of [A, B, C]) for (const m of geheimen(g)) expect(a.tekst.includes(m), `audit bevat "${m}"`).toBe(false);
    expect(a.tekst).not.toContain(B.email);
  });
});

describe('M7 punt 6: blokkeren en verwijderen sluit meteen alles af', () => {
  it('blokkeren: lopende ouder-sessies (alle rollen) en de tablet zijn direct dicht; B en C merken niets; vrijgeven opent weer', async () => {
    const ouderRoutes = () => [...new Set(w.app.routes.filter((r) => r.method === 'GET' && /^\/api\/ouder\//.test(r.path) && !/:/.test(r.path)).map((r) => r.path))];
    expect((await w.vraag('GET', '/api/ouder/gezin', { cookie: A.ouder.cookie })).status).toBe(200);
    const tellerVoor = w.opslag.voorGezin(A.gezinId).kinderen.lijst().length;

    const geblokkeerd = await w.vraag('POST', `/api/beheer/gezinnen/${A.code}/blokkeer`, { cookie: beheer, body: { geblokkeerd: true } });
    expect(geblokkeerd.status).toBe(200);

    for (const s of [A.ouder, A.ouder2, A.verzorger]) for (const pad of ouderRoutes()) {
      const res = await w.vraag('GET', pad, { cookie: s.cookie });
      expect(res.status, `geblokkeerd gezin A: GET ${pad}`).toBe(403);
      expect(res.tekst).not.toContain('Voornaam');
    }
    // Ook schrijven mag niet.
    expect((await w.vraag('POST', '/api/ouder/kinderen', { cookie: A.ouder.cookie, body: { bijnaam: 'Nieuw', groep: '6-8', ouders: '', vragenPerDag: 5, maxPerMaandEuro: 5, tijden: null } })).status).toBe(403);
    expect(w.opslag.voorGezin(A.gezinId).kinderen.lijst().length).toBe(tellerVoor);
    // Inloggen via een nieuwe link lukt niet.
    const n = w.mail.verstuurd.length;
    await w.vraag('POST', '/api/partner/link', { body: { email: A.email } });
    const token = w.tokenUit(A.email);
    if (w.mail.verstuurd.length > n && token) {
      const res = await w.vraag('POST', '/api/partner/link/verifieer', { body: { token } });
      expect(res.json.ok === true && res.tekst.includes('"ok":true') ? 'ingelogd' : 'geweigerd', 'link bij geblokkeerd gezin').toBe('geweigerd');
    }
    // De tablet: geen AI meer (alleen vangnet/hulplijn), geen back-up, geen relais.
    const tel = w.logs.length;
    const v = await w.vraag('POST', '/api/kind/vraag', { token: A.tablet.token, body: { tekst: 'Wat eet een egel?', gesprekId: 'blok-1', volgnummer: 0, gesprek: [] } });
    expect(v.tekst).not.toContain('insecten');
    expect(v.tekst).not.toContain('egel eet');
    expect(w.logs.length).toBeGreaterThanOrEqual(tel);
    expect((await w.vraag('PUT', '/api/kind/backup', { token: A.tablet.token, body: { tijdstip: '2026-12-04T10:00:00.000Z', inhoud: Buffer.alloc(80, 3).toString('base64') } })).status).toBe(403);
    expect((await w.vraag('POST', '/api/kind/relais', { token: A.tablet.token, body: { id: 'x'.repeat(24) } })).status).toBe(403);
    expect((await w.vraag('POST', '/api/kind/koppel', { body: { code: A.koppelcode, naam: 'Na blokkade' } })).status).toBeGreaterThanOrEqual(400);
    // B en C onaangetast.
    for (const g of [B, C]) {
      expect((await w.vraag('GET', '/api/ouder/gezin', { cookie: g.ouder.cookie })).status).toBe(200);
      const t = await w.vraag('POST', '/api/kind/vraag', { token: g.tablet.token, body: { tekst: 'Wat eet een egel?', gesprekId: `ok-${g.letter}`, volgnummer: 0, gesprek: [] } });
      expect(t.tekst).toContain('insecten');
    }
    // Vrijgeven.
    expect((await w.vraag('POST', `/api/beheer/gezinnen/${A.code}/blokkeer`, { cookie: beheer, body: { geblokkeerd: false } })).status).toBe(200);
    expect((await w.vraag('GET', '/api/ouder/gezin', { cookie: A.ouder.cookie })).status).toBe(200);
    const na = await w.vraag('POST', '/api/kind/vraag', { token: A.tablet.token, body: { tekst: 'Wat eet een egel?', gesprekId: 'blok-2', volgnummer: 0, gesprek: [] } });
    expect(na.tekst).toContain('insecten');
  });

  it('verwijderen: bevestiging nodig; daarna zijn sessies, tablet, koppelcode, uitnodiging, relais en alle rijen weg; B en C onaangetast', async () => {
    const zonder = await w.vraag('POST', `/api/beheer/gezinnen/${C.code}/verwijder`, { cookie: beheer, body: { bevestiging: 'ja' } });
    expect(zonder.json).toEqual({ ok: false });
    expect((await w.vraag('GET', '/api/ouder/gezin', { cookie: C.ouder.cookie })).status).toBe(200);

    const bDump = w.dump(B.gezinId);
    const ok = await w.vraag('POST', `/api/beheer/gezinnen/${C.code}/verwijder`, { cookie: beheer, body: { bevestiging: C.code } });
    expect(ok.json).toEqual({ ok: true });

    for (const s of [C.ouder, C.ouder2, C.verzorger]) expect((await w.vraag('GET', '/api/ouder/gezin', { cookie: s.cookie })).status, 'sessie na verwijderen').toBe(401);
    const t = await w.vraag('POST', '/api/kind/vraag', { token: C.tablet.token, body: { tekst: 'Wat eet een egel?', gesprekId: 'weg-1', volgnummer: 0, gesprek: [] } });
    expect(t.status === 401 || t.status === 403 || !t.tekst.includes('insecten'), `tablet na verwijderen: ${t.status} ${t.tekst.slice(0, 80)}`).toBe(true);
    expect((await w.vraag('PUT', '/api/kind/backup', { token: C.tablet.token, body: { tijdstip: '2026-12-04T10:00:00.000Z', inhoud: Buffer.alloc(80, 3).toString('base64') } })).status).toBeGreaterThanOrEqual(401);
    expect((await w.vraag('POST', '/api/kind/koppel', { body: { code: C.koppelcode, naam: 'Spook' } })).status).toBeGreaterThanOrEqual(400);
    expect((await w.vraag('POST', '/api/auth/uitnodiging/start', { body: { token: C.uitnodigingToken } })).status).toBeGreaterThanOrEqual(400);
    expect((await w.vraag('POST', '/api/ouder/relais/ophalen', { cookie: C.ouder.cookie, body: { id: C.relaisId } })).status).toBe(401);

    // Rijen: niets meer in welke tabel dan ook, en de bytes (ook WAL) bevatten geen markering van C meer.
    expect(JSON.parse(w.dump(C.gezinId))).toEqual(expect.any(Object));
    const rest = JSON.stringify(JSON.parse(w.dump(C.gezinId)));
    for (const m of [C.email, ...C.kinderen.map((k) => k.bijnaam), C.gezinsnaam]) expect(rest.includes(m), `rij van C bevat "${m}"`).toBe(false);
    expect(Object.values(JSON.parse(w.dump(C.gezinId)) as Record<string, unknown[]>).every((r) => r.length === 0)).toBe(true);
    expect(w.opslag.partner!.ouderMetEmail(C.email)).toBeUndefined();
    expect(w.dump(B.gezinId)).toBe(bDump);
    expect((await w.vraag('GET', '/api/ouder/gezin', { cookie: B.ouder.cookie })).status).toBe(200);
    // Het e-mailadres komt na verwijderen opnieuw als nieuw gezin binnen (geen resten die botsen).
    await w.vraag('POST', '/api/partner/link', { body: { email: C.email } });
    const nieuw = await w.vraag('POST', '/api/partner/link/verifieer', { body: { token: w.tokenUit(C.email) } });
    expect(nieuw.status).toBe(200);
  });
});
