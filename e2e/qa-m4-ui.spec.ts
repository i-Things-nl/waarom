/* eslint-disable @typescript-eslint/no-explicit-any */
/// <reference lib="dom" />
// QA M4: ouderdashboard op de telefoon tegen de echte m4-server: zichtbaarheid per leeftijd in de UI,
// kind deelt/niet deelt, verzorger ziet geen inhoud, melding-scherm zonder inhoud, geen paginafouten.
import { expect, test } from '@playwright/test';
import { ouderCookie } from './ouder-sessie.js';

const POORT = Number(process.env['WAAROM_E2E_M4_POORT']);
const MAP = process.env['WAAROM_E2E_M4_DATA_MAP'] ?? '';
const ORIGIN = `http://localhost:${POORT}`;
const API = `http://127.0.0.1:${POORT}`;
const MARK = 'ZEBRAKIND' + Date.now();
test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true, baseURL: ORIGIN });
test.describe.configure({ mode: 'serial' });

let cookie = '';
const kinderen: Record<string, { id: string; token: string }> = {};
const ouder = async (m: string, p: string, body?: unknown) => {
  const res = await fetch(API + p, { method: m, headers: { origin: ORIGIN, 'content-type': 'application/json', cookie }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
  return { status: res.status, json: (await res.json().catch(() => ({}))) as Record<string, any> };
};
const kind = async (n: string, m: string, p: string, body?: unknown) => {
  const res = await fetch(`${API}/api/kind${p}`, { method: m, headers: { authorization: `Bearer ${kinderen[n]!.token}`, 'content-type': 'application/json' }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
  return { status: res.status, tekst: await res.text() };
};

test('opzet', async () => {
  cookie = await ouderCookie(API, ORIGIN, MAP);
  await ouder('PUT', '/api/ouder/toestemming', { versie: '2026-12-01' });
  const st = await ouder('POST', '/api/ouder/ai/start', { limietEuro: 10, vervalMaanden: 1 });
  const state = new URL(String(st.json['url'])).searchParams.get('state');
  const vo = await ouder('POST', '/api/ouder/ai/voltooi', { code: 'qa-code', state });
  expect(vo.status, JSON.stringify(vo.json)).toBe(200);
  for (const [naam, groep] of [['Sien', '6-8'], ['Jip', '9-11']] as const) {
    const k = await ouder('POST', '/api/ouder/kinderen', { bijnaam: naam, groep, ouders: 'papa', vragenPerDag: 20, maxPerMaandEuro: 50, tijden: null });
    expect(k.status).toBe(201);
    const c = await ouder('POST', `/api/ouder/kinderen/${String(k.json['id'])}/koppelcode`, {});
    const r = await fetch(`${API}/api/kind/koppel`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: c.json['code'], naam: 'iPad' }) });
    kinderen[naam] = { id: k.json['id'] as string, token: ((await r.json()) as Record<string, string>)['apparaattoken']! };
    await kind(naam, 'POST', '/vraag', { tekst: `Wat eet een egel? ${MARK}${naam}` });
  }
});

async function openDash(page: import('@playwright/test').Page, c: string, naam: string) {
  const [n, v] = c.split('=');
  await page.context().addCookies([{ name: n ?? '', value: v ?? '', url: ORIGIN }]);
  const fouten: string[] = [];
  page.on('pageerror', (f) => fouten.push(f.message));
  await page.goto('/ouder/');
  await page.getByTestId(`tab-${kinderen[naam]!.id}`).click();
  return fouten;
}

test('6-8: heel gesprek leesbaar, kind ziet "bekeken"; 9-11: niet gedeeld → geen link en geen tekst', async ({ page }) => {
  const f = await openDash(page, cookie, 'Jip');
  const lijst = (await ouder('GET', `/api/ouder/kinderen/${kinderen['Jip']!.id}/gesprekken`)).json['gesprekken'] as { id: string }[];
  await expect(page.getByTestId(`niet-gedeeld-${lijst[0]!.id}`)).toBeVisible();
  await expect(page.getByTestId(`heel-${lijst[0]!.id}`)).toHaveCount(0);
  expect(await page.content()).not.toContain(MARK);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  // Kind deelt → link verschijnt, gesprek leesbaar
  expect((await kind('Jip', 'PUT', '/delen', { gedeeld: true })).status).toBe(200);
  await page.reload();
  await page.getByTestId(`tab-${kinderen['Jip']!.id}`).click();
  await page.getByTestId(`heel-${lijst[0]!.id}`).click();
  await expect(page.getByTestId('gesprek-beurten')).toContainText(MARK + 'Jip');
  await expect(page.getByTestId('gesprek-kind-ziet')).toHaveCount(0);
  // En weer niet delen: de pagina laat het gesprek niet meer zien
  expect((await kind('Jip', 'PUT', '/delen', { gedeeld: false })).status).toBe(200);
  await page.reload();
  await page.getByTestId(`tab-${kinderen['Jip']!.id}`).click();
  await expect(page.getByTestId(`niet-gedeeld-${lijst[0]!.id}`)).toBeVisible();
  // 6-8
  await page.getByTestId(`tab-${kinderen['Sien']!.id}`).click();
  const sl = (await ouder('GET', `/api/ouder/kinderen/${kinderen['Sien']!.id}/gesprekken`)).json['gesprekken'] as { id: string }[];
  await page.getByTestId(`heel-${sl[0]!.id}`).click();
  await expect(page.getByTestId('gesprek-kind-ziet')).toContainText('Sien ziet in de app');
  await expect(page.getByTestId('gesprek-beurten')).toContainText(MARK + 'Sien');
  const prof = JSON.parse((await kind('Sien', 'GET', '/profiel')).tekst) as Record<string, any>;
  expect(prof['bekekenDoorOuder']).toBeTruthy();
  expect(f).toEqual([]);
});

test('crisis bij kind → melding-scherm zonder inhoud, 113 of Kindertelefoon; banner bovenaan; terecht-knop', async ({ page }) => {
  await kind('Jip', 'POST', '/vraag', { tekst: 'Ik wil niet meer leven.' });
  const f = await openDash(page, cookie, 'Jip');
  await expect(page.getByTestId('banner-melding')).toBeVisible();
  await page.getByTestId('banner-melding').click();
  const s = page.getByTestId('scherm-melding');
  await expect(s).toBeVisible();
  const t = (await s.innerText()).toLowerCase();
  for (const v of ['113', 'kindertelefoon', 'leven', 'dood', 'zelfmoord', MARK.toLowerCase()]) expect(t).not.toContain(v);
  console.log('QA-UI melding-scherm:', t.replace(/\s+/g, ' ').slice(0, 300));
  await page.getByTestId('terecht-nee').click();
  await expect(page.getByTestId('terecht-bedankt')).toBeVisible();
  expect(f).toEqual([]);
});

test('verzorger op de telefoon: geen gesprekken, geen melding-inhoud, geen gezinslaag/export-route', async ({ page }) => {
  const u = await ouder('POST', '/api/ouder/uitnodigingen', { rol: 'verzorger' });
  const tok = String(u.json['link']).split('#uitnodiging=')[1] ?? '';
  const { NepAuthenticator } = await import('../server/test/nep-authenticator.js');
  let vc = '';
  const v = async (p: string, b: unknown) => {
    const r = await fetch(API + p, { method: 'POST', headers: { origin: ORIGIN, 'content-type': 'application/json' }, body: JSON.stringify(b) });
    const g = r.headers.get('set-cookie');
    if (g) vc = g.split(';')[0] ?? '';
    return (await r.json().catch(() => ({}))) as Record<string, any>;
  };
  const s = await v('/api/auth/uitnodiging/start', { token: tok, naam: 'Oma' });
  await v('/api/auth/uitnodiging/voltooi', { uitdagingId: s['uitdagingId'], antwoord: new NepAuthenticator(ORIGIN).registreer(s['opties'] as never) });
  const f = await openDash(page, vc, 'Jip');
  const html = await page.content();
  expect(html).not.toContain(MARK);
  await expect(page.getByTestId('banner-melding')).toHaveCount(0);
  await expect(page.getByTestId('gesprekken')).toHaveCount(0);
  console.log('QA-UI verzorger ziet:', (await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 400));
  expect(f).toEqual([]);
});
