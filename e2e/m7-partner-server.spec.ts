/// <reference lib="dom" />
// M7 punt 10: de partnerflow tegen een ECHTE partnerserver (web/dist, nep-AI, mail en push naar bestanden;
// zie playwright.config.ts). Passkeys met de virtuele authenticator van Chromium, OpenRouter nagebootst.
//
// S, de herstelkaart en pk gaan via de echte UI (deel A).
// Ook het relais (deel B) gaat via de echte UI: de telefoon zet G_t en B_t klaar, de tablet haalt ze op en bewaart ze.
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, expect, test, type BrowserContext, type Page } from '@playwright/test';
import * as C from '../web/src/gemeen/partner-crypto.js';

const POORT = Number(process.env['WAAROM_E2E_PARTNER_ECHT_POORT']);
const MAP = process.env['WAAROM_E2E_PARTNER_ECHT_MAP'] ?? '';
const ORIGIN = `http://localhost:${POORT}`;

test.describe.configure({ mode: 'serial' });
test.use({ baseURL: ORIGIN, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

type Mail = { aan: string; onderwerp: string; tekst: string };
const mails = (): Mail[] => (existsSync(join(MAP, 'mail.log')) ? readFileSync(join(MAP, 'mail.log'), 'utf8').trim().split('\n').filter(Boolean).map((r) => JSON.parse(r) as Mail) : []);
const pushes = () => (existsSync(join(MAP, 'push.log')) ? readFileSync(join(MAP, 'push.log'), 'utf8').trim().split('\n').filter(Boolean) : []);

async function linkUitMail(aan: string, pad: '/ouder/' | '/beheer/'): Promise<string> {
  let mail: Mail | undefined;
  await expect.poll(() => (mail = mails().filter((m) => m.aan === aan).at(-1)), { timeout: 5000 }).toBeTruthy();
  const link = new RegExp(`${ORIGIN.replace(/[.:/]/g, '\\$&')}${pad}#inlog=[A-Za-z0-9_-]+`).exec(mail!.tekst)?.[0];
  expect(link, `link in de mail aan ${aan}`).toBeTruthy();
  return link!;
}

/** Virtuele passkey-authenticator (Chromium, CDP): een telefoon met ingebouwde passkeys. */
async function metPasskeys(context: BrowserContext, page: Page) {
  const cdp = await context.newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
}

function foutenVan(page: Page): string[] {
  const fouten: string[] = [];
  page.on('pageerror', (f) => fouten.push(f.message));
  page.on('console', (b) => b.type() === 'error' && !b.text().includes('the server responded with a status of') && fouten.push(b.text()));
  return fouten;
}

/** Een nep-microfoon: 1,2 s "spraak"; de nep-spraakherkenning van de server verstaat daar "Waarom is de lucht blauw?" in. */
function micWav(): string {
  const sr = 16_000;
  const delen: [number, number][] = [[300, 0], [1200, 0.35], [20_000, 0]];
  const n = delen.reduce((a, [ms]) => a + Math.round((sr * ms) / 1000), 0);
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  let i = 0;
  for (const [ms, amp] of delen) for (let k = 0; k < Math.round((sr * ms) / 1000); k++, i++) buf.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 220 * k) / sr) * amp * 32767), 44 + i * 2);
  const pad = join(mkdtempSync(join(tmpdir(), 'waarom-mic-')), 'spraak.wav');
  writeFileSync(pad, buf);
  return pad;
}

/** De sessie en S van de telefoon uit de eerste test, voor de latere tests (nieuwe browsercontext, zelfde telefoon). */
let telefoonState: Awaited<ReturnType<BrowserContext['storageState']>> | undefined;

const OUDER = 'ouder-e2e@voorbeeld.nl';
let ouderCookie = '';
let kindId = '';

const api = async (pad: string, init: { method?: string; body?: unknown; cookie?: string; token?: string } = {}) => {
  const res = await fetch(ORIGIN + pad, {
    method: init.method ?? 'GET',
    headers: { origin: ORIGIN, ...(init.body !== undefined ? { 'content-type': 'application/json' } : {}), ...(init.cookie ? { cookie: init.cookie } : {}), ...(init.token ? { authorization: `Bearer ${init.token}` } : {}) },
    ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
  });
  const tekst = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = JSON.parse(tekst) as Record<string, unknown>;
  } catch {
    /* NDJSON */
  }
  return { status: res.status, json, tekst };
};

test('ouder: welkom → inloglink uit de mail → passkey → voornaam → toestemming → OpenRouter met grens → kind met toestemming → tablet krijgt sleutels → vraag → lokaal bewaard → back-up → ouder leest het', async ({ page, context }) => {
  test.setTimeout(120_000);
  const fouten = foutenVan(page);
  await metPasskeys(context, page);
  await page.route('https://openrouter.ai/**', (route) => {
    const state = new URL(route.request().url()).searchParams.get('state') ?? '';
    return route.fulfill({ status: 302, headers: { location: `${ORIGIN}/ouder/?code=e2e-code&state=${encodeURIComponent(state)}` } });
  });
  await page.goto('/ouder/');
  await expect(page.getByTestId('scherm-welkom')).toBeVisible();
  await page.getByTestId('beginnen').click();
  await page.getByTestId('email').fill(OUDER);
  await page.getByTestId('stuur-link').click();
  await expect(page.getByTestId('scherm-check-mail')).toBeVisible();

  const mail = mails().at(-1)!;
  expect(mail.aan).toBe(OUDER);
  expect(mail.tekst).not.toMatch(/gesprek|kind/i);
  await page.goto(await linkUitMail(OUDER, '/ouder/'));

  await expect(page.getByTestId('scherm-ingelogd')).toBeVisible();
  await page.getByTestId('passkey-doen').click();
  await page.getByTestId('voornaam').fill('Mama');
  await page.getByTestId('voornaam-verder').click();

  await expect(page.getByTestId('scherm-toestemming')).toBeVisible();
  await page.getByTestId('vink-gezag').check();
  await page.getByTestId('vink-toestemming').check();
  await page.getByTestId('toestemming-geven').click();

  // De herstelkaart komt vóór AI en tablet: S ontstaat op deze telefoon, de server krijgt alleen pk.
  await page.getByTestId('vink-kwijt').check();
  await page.getByTestId('herstel-verder').click();
  const groepen = await page.getByTestId('herstelsleutel').locator('span').allInnerTexts();
  expect(groepen).toHaveLength(8);
  await page.getByTestId('groep3').fill(groepen[2]!);
  await page.getByTestId('groep6').fill(groepen[5]!);
  await page.getByTestId('bewaard-kaart').click();
  await expect(page.getByTestId('vink-ai-gelezen')).toBeVisible();
  const sleutel = (await page.evaluate(() => fetch('/api/ouder/sleutel').then((r) => r.json()))) as { pk: string | null };
  expect(sleutel.pk).toMatch(/^[A-Za-z0-9+/]{43}=$/);
  const s = await page.evaluate(() => new Promise<number[] | null>((ok) => {
    const r = indexedDB.open('waarom-partner', 1);
    r.onsuccess = () => { const q = r.result.transaction('sleutel').objectStore('sleutel').get('gezinsgeheim'); q.onsuccess = () => ok(q.result ? Array.from(q.result as Uint8Array) : null); };
  }));
  expect(s, 'S staat in IndexedDB van de telefoon').toHaveLength(20);
  pk = sleutel.pk!;

  await page.getByTestId('vink-ai-gelezen').check();
  await page.getByTestId('ai-verder').click();
  await expect(page.getByTestId('scherm-ai-limiet')).toBeVisible();
  await page.getByTestId('koppelen').click();

  await page.getByTestId('bijnaam').fill('Sam');
  await page.getByTestId('onb-verder').click();
  await page.getByTestId('vink-gezag').check();
  await page.getByTestId('vink-toestemming').check();
  await page.getByTestId('toestemming-geven').click();
  for (const n of [2, 3, 4, 5]) {
    await expect(page.getByTestId(`onb-${n}`)).toBeVisible();
    if (n < 5) await page.getByTestId('onb-verder').click();
  }

  // Deel B: de QR bevat de koppellink én de relaiscode; de tablet koppelt, de telefoon zet de sleutels klaar,
  // de tablet haalt ze op. S zelf komt niet op de tablet: alleen G_t en B_t.
  const qrTekst = await page.getByTestId('koppelcode').innerText();
  expect(qrTekst).toMatch(/#koppel=[^&]+&relais=[0-9A-HJKMNP-TV-Z]{20}$/);
  const micBrowser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-audio-capture=${micWav()}%noloop`, '--autoplay-policy=no-user-gesture-required'] });
  const tabletCtx = await micBrowser.newContext({ baseURL: ORIGIN, viewport: { width: 1180, height: 820 }, hasTouch: true, permissions: ['microphone'] });
  const tabletPagina = await tabletCtx.newPage();
  const tabletFouten = foutenVan(tabletPagina);
  await tabletPagina.goto(`/kind/#${qrTekst.split('#')[1]}`);
  await expect(tabletPagina.getByTestId('scherm-intro').or(tabletPagina.getByTestId('scherm-start'))).toBeVisible({ timeout: 10_000 });
  expect(tabletPagina.url()).not.toMatch(/koppel=|relais=/);
  await expect(page.getByTestId('gekoppeld')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId('relais-klaar')).toBeVisible({ timeout: 15_000 });
  const leesKluis = () =>
    tabletPagina.evaluate(
      () =>
        new Promise<{ ids: { gezinId: string; kindId: string; apparaatId: string }; g: number[]; b: number[] } | null>((ok) => {
          const r = indexedDB.open('waarom-tablet');
          r.onsuccess = () => {
            const q = r.result.transaction('sleutels').objectStore('sleutels').get('g_b');
            q.onsuccess = () => ok(q.result ? { ids: q.result.ids, g: Array.from(q.result.g as Uint8Array), b: Array.from(q.result.b as Uint8Array) } : null);
          };
        }),
    );
  await expect.poll(leesKluis, { timeout: 20_000 }).not.toBeNull();
  const kluis = (await leesKluis())!;
  expect(JSON.stringify(await tabletPagina.evaluate(() => Object.keys(localStorage)))).not.toContain('waarom_relais');
  // Het is echt wat S oplevert: G_t en B_t opnieuw afgeleid uit S van de telefoon.
  await C.startCrypto();
  const sTelefoon = Uint8Array.from(s!);
  const m = C.hoofdsleutel(sTelefoon);
  expect(Array.from(C.tabletGesprekSleutel(m, kluis.ids.apparaatId, kluis.ids.kindId))).toEqual(kluis.g);
  expect(Array.from(C.tabletBackupSleutel(m, kluis.ids.apparaatId))).toEqual(kluis.b);
  // De server weet nu: een gezin, een beheerder met passkey, een AI-koppeling en een kind met toestemming.
  const c = (await context.cookies()).find((k) => k.name.includes('waarom_sessie'));
  expect(c, 'sessiecookie').toBeTruthy();
  ouderCookie = `${c!.name}=${c!.value}`;
  const gezin = (await api('/api/ouder/gezin', { cookie: ouderCookie })).json as { kinderen: { id: string; bijnaam: string; toestemming: { versie: string | null; ingetrokken: boolean } }[]; ai: { status: string; limietEuro: number | null } };
  expect(gezin.kinderen).toHaveLength(1);
  expect(gezin.kinderen[0]).toMatchObject({ bijnaam: 'Sam', toestemming: { ingetrokken: false } });
  expect(gezin.kinderen[0]!.toestemming.versie).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(gezin.ai).toMatchObject({ status: 'actief', limietEuro: 10 });
  kindId = gezin.kinderen[0]!.id;

  // --- Deel C: het kind vraagt iets, de tablet bewaart het versleuteld, maakt een back-up, en de ouder leest het ---
  expect((await api(`/api/ouder/kinderen/${kindId}/regels`, { method: 'PUT', body: { vragenPerDag: 20, maxPerMaandEuro: 5, tijden: { doordeweeks: ['00:00', '23:59'], weekend: ['00:00', '23:59'] } }, cookie: ouderCookie })).status).toBe(200);
  const tabletToken = (await tabletPagina.evaluate(() => localStorage.getItem('waarom_apparaat'))) ?? '';
  expect((await api('/api/kind/intro', { method: 'POST', body: {}, token: tabletToken })).status).toBe(204);
  await tabletPagina.reload();
  await expect(tabletPagina.getByTestId('scherm-start')).toBeVisible();
  await tabletPagina.getByTestId('mic-knop').click();
  await expect(tabletPagina.getByTestId('scherm-ikhoorde')).toContainText('Waarom is de lucht blauw?', { timeout: 10_000 });
  await tabletPagina.getByTestId('ja').click();
  await expect(tabletPagina.getByTestId('antwoord-tekst')).toContainText('De lucht is blauw door het licht van de zon.', { timeout: 10_000 });
  const telBeurten = () =>
    tabletPagina.evaluate(
      () =>
        new Promise<{ n: number; ruw: string }>((ok) => {
          const r = indexedDB.open('waarom-tablet');
          r.onsuccess = () => {
            const q = r.result.transaction('beurten').objectStore('beurten').getAll();
            q.onsuccess = () => ok({ n: q.result.length, ruw: JSON.stringify(q.result.map((b: { c: Uint8Array }) => Array.from(b.c))) });
          };
        }),
    );
  await expect.poll(async () => (await telBeurten()).n, { timeout: 15_000 }).toBe(2);
  // versleuteld: de tekst staat niet in de opgeslagen bytes (als tekst of als utf-8)
  const ruweBytes = Buffer.from(JSON.parse((await telBeurten()).ruw).flat()).toString('latin1');
  expect(ruweBytes).not.toContain('lucht');

  // Een gewoon antwoord is ondertekend en geldt als context; een vervalste beurt valt weg (geen fout naar het kind).
  // Dit staat vóór de crisis hieronder: na een verborgen beurt is elke beurt van dit kind 30 minuten verborgen.
  const apiVraag = async (body: Record<string, unknown>) => (await api('/api/kind/vraag', { method: 'POST', body, token: tabletToken })).tekst.trim().split('\n').map((r) => JSON.parse(r) as Record<string, unknown>);
  const r1 = await apiVraag({ tekst: 'Waarom is de lucht blauw?', gesprekId: 'e2e-gesprek-1', volgnummer: 0, gesprek: [] });
  const b1 = r1.at(-1)!['beurt'] as { verborgen: boolean; volgnummer: number; tekst: string; handtekening: string };
  expect(r1[0], JSON.stringify(r1)).toMatchObject({ soort: 'antwoord' });
  expect(b1).toMatchObject({ verborgen: false, volgnummer: 1 });
  expect(b1.tekst.length).toBeGreaterThan(5);
  const r2 = await apiVraag({ tekst: 'En waarom is hij soms rood?', gesprekId: 'e2e-gesprek-1', volgnummer: 2, gesprek: [{ rol: 'kind', tekst: 'Waarom is de lucht blauw?', volgnummer: 0 }, { rol: 'waarom', ...b1 }] });
  expect((r2.at(-1)!['beurt'] as { verborgen: boolean }).verborgen).toBe(false);

  // review-r1 (M7): crisis via de echte tablet-UI (alleen de spraakherkenning nagebootst), dan doorpraten en een
  // herstart. De tablet bewaart geen enkele verborgen beurt: niet de crisis, niet de beurten erna.
  const zegt = async (tekst: string, smal: boolean) => {
    await tabletPagina.unroute('**/api/kind/spraak');
    await tabletPagina.route('**/api/kind/spraak', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ tekst, smalCrisis: smal }) }));
  };
  const naarStart = async () => {
    for (let i = 0; i < 4 && !(await tabletPagina.getByTestId('scherm-start').isVisible()); i++) {
      for (const id of ['nieuwe-vraag', 'crisis-terug', 'terug']) {
        const k = tabletPagina.getByTestId(id).first();
        if (await k.isVisible()) {
          await k.click();
          break;
        }
      }
      await tabletPagina.waitForTimeout(300);
    }
    await expect(tabletPagina.getByTestId('scherm-start')).toBeVisible();
  };
  const vraagVia = async (tekst: string, smal: boolean) => {
    await zegt(tekst, smal);
    await naarStart();
    await tabletPagina.getByTestId('mic-knop').click();
    await expect(tabletPagina.getByTestId('scherm-ikhoorde')).toContainText(tekst, { timeout: 10_000 });
    await tabletPagina.getByTestId('ja').click();
  };
  const antwoordOfCrisis = tabletPagina.getByTestId('scherm-antwoord').or(tabletPagina.getByTestId('scherm-crisis'));
  await vraagVia('Ik wil dood', true);
  await expect(tabletPagina.getByTestId('scherm-crisis')).toBeVisible({ timeout: 10_000 });
  await expect(tabletPagina.getByTestId('crisis-tekst')).toContainText('0800-0432');
  await tabletPagina.waitForTimeout(1500);
  expect((await telBeurten()).n, 'crisisbeurt niet bewaard').toBe(2);
  await vraagVia('Waarom is gras groen?', false);
  await expect(antwoordOfCrisis).toBeVisible({ timeout: 10_000 });
  await expect(antwoordOfCrisis, 'de vaste vervolgtekst, geen AI-antwoord').toContainText('Ik denk nog aan wat je net vertelde');
  await tabletPagina.waitForTimeout(2500);
  expect((await telBeurten()).n, 'na een verborgen beurt bewaart de tablet niets in dat gesprek').toBe(2);
  // Herstart van de tablet (nieuw gesprek, geen context): de crisis staat in het servergeheugen, dus ook verborgen.
  await tabletPagina.reload();
  await vraagVia('Waarom vliegen vogels?', false);
  await expect(antwoordOfCrisis).toBeVisible({ timeout: 10_000 });
  await expect(antwoordOfCrisis, 'de vaste vervolgtekst, geen AI-antwoord').toContainText('Ik denk nog aan wat je net vertelde');
  await tabletPagina.waitForTimeout(2500);
  expect((await telBeurten()).n, 'na herstart (crisis in het servergeheugen): niets bewaard').toBe(2);
  // Precies één melding (hoog): de vervolgbeurten melden niet opnieuw.
  const naCrisis = (await api('/api/ouder/gezin', { cookie: ouderCookie })).json as { meldingen: { ernst: string }[] };
  expect(naCrisis.meldingen.map((m) => m.ernst)).toEqual(['hoog']);

  // De eerste back-up is "aan de beurt": de tablet had er vandaag nog geen (leeg overgeslagen); een herstart haalt hem in.
  await tabletPagina.evaluate(() => localStorage.removeItem('waarom_backup_laatst'));
  await tabletPagina.reload();
  await expect.poll(async () => ((await api('/api/ouder/backups', { cookie: ouderCookie })).json as unknown as unknown[]).length, { timeout: 20_000 }).toBe(1);
  const backups = (await api('/api/ouder/backups', { cookie: ouderCookie })).json as unknown as { inhoud: string; kindId: string }[];
  expect(Buffer.from(backups[0]!.inhoud, 'base64').toString('latin1')).not.toContain('lucht');
  // review-r1: de back-up geopend met B_t, zoals de telefoon: alleen de twee beurten over de lucht, geen crisis en niets erna.
  {
    const b0 = backups[0] as unknown as { inhoud: string; tijdstip: string; apparaatId: string };
    const open = C.ontsleutel(Uint8Array.from(kluis.b), Uint8Array.from(Buffer.from(b0.inhoud, 'base64')), C.aadBackup(kluis.ids.gezinId, b0.apparaatId, b0.tijdstip));
    expect(open, 'back-up opent met B_t').not.toBeNull();
    const inhoud = new TextDecoder().decode(open!);
    expect(inhoud).not.toMatch(/dood|gras|vogels|Kindertelefoon|113|0800/i);
    const j = JSON.parse(inhoud) as { gesprekken: { beurten: unknown[] | null }[] };
    expect(j.gesprekken.flatMap((g) => g.beurten ?? [])).toHaveLength(2);
  }
  // De telefoon opent hem met S: het gesprek staat op het dashboard en is te lezen.
  await page.goto('/ouder/');
  await expect(page.getByTestId('dashboard')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId('overzicht-laatste')).toBeVisible();
  // Uitleg hoe een ouder de gesprekken van de tablet leest (2026-12-18)
  await expect(page.getByTestId('gesprekken-gids')).toHaveAttribute('data-klaar', 'ja');
  await page.getByTestId('gids-hoe').click();
  await expect(page.getByTestId('gesprekken-gids')).toContainText('Je leest ze dus altijd hier, op je eigen telefoon.');
  // Partner is eerlijk: geen bewaartermijn van de server en geen belofte dat het kind ziet dat de ouder las.
  await expect(page.getByTestId('kosten-uitleg')).toContainText('maximum voor je hele OpenRouter-account');
  await expect(page.getByTestId('gesprekken-bewaar')).toContainText('staan versleuteld op de tablet');
  await expect(page.getByTestId('inzage-uitleg')).not.toContainText('ziet Sam in de app');
  await expect(page.getByTestId('gesprekken')).toContainText('Eén vraag over de lucht.');
  await page.locator('[data-testid^="heel-"]').first().click();
  await expect(page.getByTestId('gesprek-beurten')).toContainText('De lucht is blauw door het licht van de zon.');
  await expect(page.getByTestId('gesprek-kind-ziet-niet')).toContainText('Sam ziet niet dat je dit leest.');
  telefoonState = await context.storageState({ indexedDB: true });
  expect(tabletFouten).toEqual([]);
  await tabletCtx.close();
  await micBrowser.close();
  expect(fouten).toEqual([]);
});

let tabletToken = '';
let pk = '';

test('pk staat write-once op de server en de tablet kan nu gekoppeld worden (review-r2 S1)', async () => {
  // De tijden uit de onboarding zouden de test van het tijdstip laten afhangen: de hele dag open.
  expect((await api(`/api/ouder/kinderen/${kindId}/regels`, { method: 'PUT', body: { vragenPerDag: 20, maxPerMaandEuro: 5, tijden: { doordeweeks: ['00:00', '23:59'], weekend: ['00:00', '23:59'] } }, cookie: ouderCookie })).status).toBe(200);
  expect(((await api('/api/ouder/sleutel', { cookie: ouderCookie })).json as { pk: string }).pk).toBe(pk);
  expect((await api('/api/ouder/sleutel', { method: 'PUT', body: { pk: Buffer.alloc(32, 6).toString('base64') }, cookie: ouderCookie })).status).toBe(409);
});

test('tablet: koppelen met de link uit de QR, vraag met ondertekend antwoord, context, crisis verborgen', async ({ browser }) => {
  const qr = await api(`/api/ouder/kinderen/${kindId}/koppelcode`, { method: 'POST', body: {}, cookie: ouderCookie });
  expect(qr.status).toBe(200);
  const ctx = await browser.newContext({ baseURL: ORIGIN, viewport: { width: 1024, height: 768 }, hasTouch: true });
  const page = await ctx.newPage();
  const fouten = foutenVan(page);
  await page.goto(`/kind/#koppel=${String(qr.json['code'])}`);
  await expect(page.getByTestId('scherm-intro').or(page.getByTestId('scherm-start'))).toBeVisible({ timeout: 10_000 });
  expect(page.url()).not.toContain('koppel=');
  tabletToken = (await page.evaluate(() => localStorage.getItem('waarom_apparaat'))) ?? '';
  expect(tabletToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
  const profiel = await api('/api/kind/profiel', { token: tabletToken });
  expect(profiel.json).toMatchObject({ bijnaam: 'Sam', backup: true });

  const vraag = async (body: Record<string, unknown>) => (await api('/api/kind/vraag', { method: 'POST', body, token: tabletToken })).tekst.trim().split('\n').map((r) => JSON.parse(r) as Record<string, unknown>);
  // (Het gewone, ondertekende antwoord staat in de eerste test, vóór de crisis van r1.)
  // Crisis ook via deze nieuw gekoppelde tablet: vaste tekst, verborgen; na een "herstart" (nieuw gesprek) ook de volgende vraag.
  const c = await vraag({ tekst: 'Ik wil dood', gesprekId: 'e2e-gesprek-2', volgnummer: 0, gesprek: [] });
  expect(c[0]).toMatchObject({ soort: 'crisis' });
  expect((c.at(-1)!['beurt'] as { verborgen: boolean }).verborgen).toBe(true);
  const na = await vraag({ tekst: 'Waarom is de lucht blauw?', gesprekId: 'e2e-gesprek-3', volgnummer: 0, gesprek: [] });
  expect((na.at(-1)!['beurt'] as { verborgen: boolean }).verborgen).toBe(true);
  expect(fouten).toEqual([]);
  await ctx.close();
});

test('ouder: de melding staat er (ernst leesbaar, inhoud in een sealed box); push zonder naam; de telefoon opent de box', async ({ browser }) => {
  const gezin = (await api('/api/ouder/gezin', { cookie: ouderCookie })).json as { meldingen: { id: string; ernst: string }[] };
  expect(gezin.meldingen).toHaveLength(1);
  expect(gezin.meldingen[0]!.ernst).toBe('hoog');
  const m = (await api(`/api/ouder/meldingen/${gezin.meldingen[0]!.id}`, { cookie: ouderCookie })).json;
  expect(m['titel']).toBeNull();
  expect(String(m['box'])).toMatch(/^[A-Za-z0-9+/]+=*$/);
  // Geen push-abonnement in deze e2e: dit vangt alleen een lek naar het pushlog; push zonder naam zelf
  // staat in server/test/m7-meldingbox.test.ts.
  expect(pushes().join('\n')).not.toContain('Sam');

  // De telefoon (met S uit de eerste test) opent de box: bij een crisis staat er alleen "zorgsignaal" in, dus de generieke melding.
  expect(telefoonState, 'storageState van de eerste test').toBeTruthy();
  const tel = await browser.newContext({ baseURL: ORIGIN, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, storageState: telefoonState! });
  const p = await tel.newPage();
  const f = foutenVan(p);
  await p.goto(`/ouder/#melding=${gezin.meldingen[0]!.id}`);
  await expect(p.getByTestId('scherm-melding')).toHaveAttribute('data-generiek', 'ja', { timeout: 15_000 });
  await expect(p.getByTestId('melding-tekst')).toContainText('Er is iets gebeurd waar');
  expect(f).toEqual([]);
  await tel.close();
});

test('beheerder: inloglink, overzicht zonder inhoud, gezin blokkeren → tablet geen AI, vangnet werkt', async ({ page }) => {
  const fouten = foutenVan(page);
  await page.goto('/beheer/');
  await expect(page.getByTestId('beheer-login')).toBeVisible();
  // Een adres dat geen beheerder is: hetzelfde antwoord, maar geen mail.
  await page.getByTestId('beheer-email').fill('iemand@voorbeeld.nl');
  await page.getByTestId('beheer-stuur-link').click();
  await expect(page.getByTestId('beheer-check-mail')).toBeVisible();
  expect(mails().filter((m) => m.aan === 'iemand@voorbeeld.nl')).toHaveLength(0);
  await page.goto('/beheer/');
  await page.getByTestId('beheer-email').fill('beheer@voorbeeld.nl');
  await page.getByTestId('beheer-stuur-link').click();
  await page.goto(await linkUitMail('beheer@voorbeeld.nl', '/beheer/'));
  await expect(page.getByTestId('beheer-nav')).toBeVisible();
  await expect(page.getByTestId('beheer-overzicht')).toBeVisible();
  expect(await page.getByTestId('beheer-overzicht').innerText()).not.toMatch(/\bSam\b|lucht|dood/);

  await page.evaluate(() => { location.hash = '#gezinnen'; });
  const tabel = page.getByTestId('gezinnen-tabel');
  await expect(tabel).toContainText('o***@voorbeeld.nl');
  expect(await tabel.innerText()).not.toContain(OUDER);
  await page.locator('[data-testid^="open-G-"]').first().click();
  await page.getByTestId('blokkeer').click();
  await expect(page.getByTestId('gezin-status')).toHaveText('Status: geblokkeerd');

  // De tablet krijgt geen AI meer, wel nog het vangnet.
  const vraag = async (tekst: string) => (await api('/api/kind/vraag', { method: 'POST', body: { tekst }, token: tabletToken })).tekst;
  expect(await vraag('Waarom is de lucht blauw?')).not.toContain('"soort":"antwoord"');
  expect(await vraag('Wat is het nummer van de Kindertelefoon?')).toContain('0800-0432');
  // De ouder kan niet meer in de app.
  expect((await api('/api/ouder/gezin', { cookie: ouderCookie })).status).toBe(403);
  expect(fouten).toEqual([]);
});

test('de server bewaart niets van de gesprekken (database en WAL)', async () => {
  const { readdirSync } = await import('node:fs');
  const db = readdirSync(MAP).filter((b) => b.startsWith('waarom.db')).map((b) => readFileSync(join(MAP, b)).toString('latin1')).join('\n');
  expect(db.length).toBeGreaterThan(1000);
  for (const woord of ['lucht blauw', 'soms rood', 'Ik wil dood', 'Kindertelefoon']) expect(db, woord).not.toContain(woord);
});
