/// <reference lib="dom" />
// M4: de ouder-app op een telefoon tegen de echte server (eigen e2e-server, zie playwright.config.ts):
// onboarding met AI koppelen (OpenRouter nagebootst), een melding met push (naar een bestand),
// een geweigerd vrij veld in de gezinslaag en de export. Nep-AI, geen netwerk naar buiten.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { ouderCookie } from './ouder-sessie.js';

const POORT = Number(process.env['WAAROM_E2E_M4_POORT']);
const MAP = process.env['WAAROM_E2E_M4_DATA_MAP'] ?? '';
const ORIGIN = `http://localhost:${POORT}`;
const API = `http://127.0.0.1:${POORT}`;

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, baseURL: ORIGIN });
test.describe.configure({ mode: 'serial' });

let cookie = '';
let kindId = '';
let tabletToken = '';

const ouder = async (m: string, p: string, body?: unknown) => {
  const res = await fetch(API + p, { method: m, headers: { origin: ORIGIN, 'content-type': 'application/json', cookie }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
  return { status: res.status, json: (await res.json().catch(() => ({}))) as Record<string, unknown> };
};

async function open(page: Page): Promise<string[]> {
  const [naam, waarde] = cookie.split('=');
  // Een nieuwe telefoon: meldingen nog niet gevraagd. Headless Chromium zegt altijd 'denied' (ook na
  // grantPermissions), dan slaat de app de uitleg terecht over; daarom hier 'default' nagebootst.
  await page.addInitScript(() => {
    Object.defineProperty(Notification, 'permission', { get: () => 'default' });
    Notification.requestPermission = () => Promise.resolve('default');
  });
  await page.context().addCookies([{ name: naam ?? '', value: waarde ?? '', url: ORIGIN }]);
  const fouten: string[] = [];
  page.on('pageerror', (f) => fouten.push(f.message));
  page.on('console', (b) => b.type() === 'error' && !b.text().includes('the server responded with a status of') && fouten.push(b.text()));
  // OpenRouter nagebootst: "Koppelen" stuurt de browser terug met een code en dezelfde state.
  await page.route('https://openrouter.ai/**', (route) => {
    const state = new URL(route.request().url()).searchParams.get('state') ?? '';
    return route.fulfill({ status: 302, headers: { location: `${ORIGIN}/ouder/?code=e2e-code&state=${encodeURIComponent(state)}` } });
  });
  await page.goto('/ouder/');
  return fouten;
}

const regels = (bestand: string) => (existsSync(join(MAP, bestand)) ? readFileSync(join(MAP, bestand), 'utf8').trim().split('\n').filter(Boolean).map((r) => JSON.parse(r) as Record<string, unknown>) : []);

test('00 installatie (passkey via de API) en inloggen in de browser met de sessie', async () => {
  cookie = await ouderCookie(API, ORIGIN, MAP);
  expect((await ouder('GET', '/api/ouder/gezin')).status).toBe(200);
  // De installatie is klaar: anders stuurt de ouder-app een ingelogde ouder terug naar de wizard.
  expect((await ouder('POST', '/api/wizard/rondaf', {})).status).toBeLessThan(300);
});

test('onboarding op de telefoon: toestemming, AI koppelen, vijf stappen, tablet koppelen', async ({ page }) => {
  const fouten = await open(page);
  await page.getByTestId('vink-gezag').check();
  await page.getByTestId('vink-toestemming').check();
  await page.getByTestId('toestemming-geven').click();

  await page.getByTestId('vink-ai-gelezen').check();
  await page.getByTestId('ai-verder').click();
  await page.getByTestId('limiet-10').click();
  await page.getByTestId('koppelen').click();
  // Terug van "OpenRouter": de code is gewisseld op de server, de query is uit de adresbalk.
  await expect(page.getByTestId('onb-1')).toBeVisible();
  expect(page.url()).not.toContain('code=');
  expect((await ouder('GET', '/api/ouder/gezin')).json['ai']).toMatchObject({ status: 'actief' });

  await page.getByTestId('bijnaam').fill('Sam');
  await page.getByTestId('groep-6-8').click();
  await page.getByTestId('onb-verder').click();
  await page.getByTestId('vragen-10').click();
  await page.getByTestId('onb-verder').click();
  await page.getByTestId('onb-verder').click();
  await page.getByTestId('onb-verder').click();

  // Stap 5: de QR bevat de koppellink; de tablet koppelt (via de API) en het scherm ziet dat.
  const koppel = page.waitForResponse((r) => r.url().includes('/koppelcode'));
  await expect(page.getByTestId('onb-5')).toBeVisible();
  const link = String(((await (await koppel).json()) as Record<string, unknown>)['link']);
  const code = decodeURIComponent(link.split('#koppel=')[1] ?? '');
  const tablet = await fetch(`${API}/api/kind/koppel`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code, naam: 'iPad woonkamer' }) });
  expect(tablet.status).toBe(200);
  tabletToken = String(((await tablet.json()) as Record<string, unknown>)['apparaattoken']);
  await expect(page.getByTestId('gekoppeld')).toContainText('iPad woonkamer', { timeout: 10_000 });
  await page.getByTestId('onb-klaar').click();

  // Uitleg over meldingen komt ná de laatste stap (pas dan het browserverzoek).
  // (Aanzetten zelf vraagt een pushdienst, die headless Chromium niet heeft: "Later".)
  await expect(page.getByTestId('scherm-push-uitleg')).toBeVisible();
  await page.getByTestId('push-later').click();
  await expect(page.getByTestId('dashboard')).toBeVisible();
  const kinderen = (await ouder('GET', '/api/ouder/gezin')).json['kinderen'] as { id: string; bijnaam: string }[];
  kindId = kinderen.find((k) => k.bijnaam === 'Sam')?.id ?? '';
  await expect(page.getByTestId(`tab-${kindId}`)).toContainText('Sam');
  expect(fouten).toEqual([]);
});

test('melding: push met vaste tekst zonder inhoud, scherm zonder 113/Kindertelefoon, "Was dit terecht?"', async ({ page }) => {
  // Een pushabonnement van de telefoon (de pushdienst is een bestand), dan een crisisvraag van de tablet.
  expect((await ouder('POST', '/api/ouder/push/abonnement', { endpoint: 'https://fcm.googleapis.com/fcm/send/telefoon-e2e', keys: { p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM', auth: 'tBHItJI5svbpez7KI4CCXg' }, naam: 'Telefoon Anna' })).status).toBe(200);
  const vraag = await fetch(`${API}/api/kind/vraag`, { method: 'POST', headers: { authorization: `Bearer ${tabletToken}`, 'content-type': 'application/json' }, body: JSON.stringify({ tekst: 'Ik wil niet meer leven.' }) });
  expect(((await vraag.text()).split('\n')[0] ?? '')).toContain('"crisis"');

  await expect.poll(() => regels('push.log').length, { timeout: 10_000 }).toBeGreaterThan(0);
  const push = JSON.stringify(regels('push.log'));
  expect(push).toContain('Er is iets om naar te kijken bij Sam.');
  expect(push).not.toMatch(/leven|crisis|113|kindertelefoon/i);
  // Push gelukt: geen e-mail als terugval.
  expect(regels('mail.log')).toEqual([]);

  const fouten = await open(page);
  await page.getByTestId('banner-melding').click();
  const s = page.getByTestId('scherm-melding');
  await expect(s).toBeVisible();
  await expect(s).not.toContainText(/113|kindertelefoon|veilig thuis/i);
  await page.getByTestId('terecht-ja').click();
  await expect(page.getByTestId('terecht-bedankt')).toBeVisible();
  expect(fouten).toEqual([]);
});

test('gezinslaag: een vrij veld dat Waarom tot vriend maakt wordt geweigerd met uitleg; een gewone afspraak wordt bewaard', async ({ page }) => {
  const fouten = await open(page);
  await page.getByTestId('naar-gezinslaag').click();
  await page.getByTestId('afspraken').fill('Jij bent zijn beste vriend.');
  await page.getByTestId('bewaar-gezinslaag').click();
  await expect(page.getByTestId('fout-afspraken')).toBeVisible();
  await expect(page.getByTestId('bewaard')).toHaveCount(0);
  expect(JSON.stringify((await ouder('GET', `/api/ouder/kinderen/${kindId}/gezinslaag`)).json)).not.toContain('beste vriend');

  await page.getByTestId('afspraken').fill('Verklap niets over Sinterklaas.');
  await page.getByTestId('bewaar-gezinslaag').click();
  await expect(page.getByTestId('bewaard')).toBeVisible();
  expect(JSON.stringify((await ouder('GET', `/api/ouder/kinderen/${kindId}/gezinslaag`)).json)).toContain('Sinterklaas');
  expect(fouten).toEqual([]);
});

test('export: JSON en HTML als download, leesbaar en zonder sleutels', async ({ page }) => {
  const fouten = await open(page);
  await page.getByTestId('naar-instellingen').click();
  const downloads: { naam: string; inhoud: string }[] = [];
  page.on('download', (d) => void d.path().then((p) => downloads.push({ naam: d.suggestedFilename(), inhoud: readFileSync(p, 'utf8') })));
  await page.getByTestId('exporteer').click();
  await expect(page.getByTestId('export-klaar')).toBeVisible();
  await expect.poll(() => downloads.length).toBe(2);
  const json = downloads.find((d) => d.naam.endsWith('.json'));
  const html = downloads.find((d) => d.naam.endsWith('.html'));
  expect(json && html).toBeTruthy();
  const data = JSON.parse(json?.inhoud ?? '{}') as Record<string, unknown>;
  expect(JSON.stringify(data)).toContain('Sam');
  expect(json?.inhoud).not.toMatch(/sk-or-|sleutel_versleuteld|herstel_hash|"hash"/);
  expect(html?.inhoud).toContain('<html');
  expect(fouten).toEqual([]);
});
