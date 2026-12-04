/// <reference lib="dom" />
// Maakt de schermafbeeldingen voor docs/ouderhandleiding.md van onze eigen app, tegen de echte server
// (verse installatie, nep-AI). Ouder: telefoon-viewport; kind: iPad. Alleen eigen schermen: geen pagina's
// van OpenRouter of Tailscale. Uitvoer: docs/afbeeldingen/handleiding/*.png. Draaien: `npm run handleiding`.
//
// Eerlijk over wat nep is: het Tailscale-scherm (stap 1) komt uit de nep-API van de wizard (er is hier geen
// Tailscale), de AI-antwoorden zijn vast (nep-AI), de naam "Sam" en het gezin "de Vries" zijn verzonnen.
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { devices, expect, test, type Page } from '@playwright/test';

const POORT = Number(process.env['WAAROM_HB_POORT']);
const MAP = process.env['WAAROM_HB_DATA_MAP'] ?? '';
const BACKUP = process.env['WAAROM_HB_BACKUP'] ?? '';
const ORIGIN = `http://localhost:${POORT}`;
const API = `http://127.0.0.1:${POORT}`;
const UIT = join(import.meta.dirname, '../../docs/afbeeldingen/handleiding');
mkdirSync(UIT, { recursive: true });

const telefoon = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, baseURL: ORIGIN } as const;
const { defaultBrowserType: _w, ...iPad } = devices['iPad (gen 7)'];

const foto = async (page: Page, naam: string) => {
  await page.waitForTimeout(250);
  await page.screenshot({ path: join(UIT, `${naam}.png`) });
};

test('handleiding: alle schermen', async ({ browser }) => {
  test.setTimeout(240_000);

  // --- Stap 1 (Tailscale): uit de nep-wizard, want hier is geen Tailscale ---------------------------
  {
    const ctx = await browser.newContext(telefoon);
    const p = await ctx.newPage();
    await p.goto('/wizard/?pauze=0&funnel=ok');
    await expect(p.getByTestId('wz-stap')).toContainText('stap 1 van 6');
    await foto(p, '01-wizard-veilig-adres');
    await p.getByTestId('https-start').click();
    await expect(p.getByTestId('https-werkt')).toBeVisible({ timeout: 15_000 });
    await foto(p, '02-wizard-adres-klaar');
    await ctx.close();
  }

  // --- De echte wizard, met een echte passkey (virtuele authenticator) ------------------------------
  const ctx = await browser.newContext(telefoon);
  const p = await ctx.newPage();
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
  });
  await p.route('https://openrouter.ai/**', (route) => {
    const u = new URL(route.request().url());
    return route.fulfill({ status: 302, headers: { location: `${u.searchParams.get('callback_url') ?? ''}?code=hb-code&state=${encodeURIComponent(u.searchParams.get('state') ?? '')}` } });
  });

  await p.goto('/');
  await expect(p.getByTestId('wz-stap')).toContainText('stap 2 van 6');
  await p.getByTestId('installatiecode-veld').fill(readFileSync(join(MAP, 'installatiecode'), 'utf8').trim());
  await p.getByTestId('beheerder-naam').fill('Sanne');
  await p.getByTestId('gezinsnaam').fill('Gezin de Vries');
  await foto(p, '03-wizard-inloggen');
  await p.getByTestId('passkey-maak').click();

  await expect(p.getByTestId('wz-stap')).toContainText('stap 3 van 6');
  await foto(p, '04-herstelkaart-uitleg');
  await p.getByTestId('vink-kwijt').check();
  await p.getByTestId('herstel-verder').click();
  const groepen = await p.getByTestId('herstelsleutel').locator('span').allInnerTexts();
  await foto(p, '05-herstelkaart');
  await p.getByTestId('groep3').fill(groepen[2] ?? '');
  await p.getByTestId('groep6').fill(groepen[5] ?? '');
  await p.getByTestId('bewaard-kaart').click();

  await expect(p.getByTestId('wz-stap')).toContainText('stap 4 van 6');
  await p.getByTestId('vink-gezag').check();
  await p.getByTestId('vink-toestemming').check();
  await foto(p, '06-toestemming');
  await p.getByTestId('toestemming-geven').click();
  await p.getByTestId('vink-ai-gelezen').check();
  await foto(p, '07-ai-uitleg');
  await p.getByTestId('ai-verder').click();
  await p.getByTestId('limiet-10').click();
  await foto(p, '08-ai-limiet');
  await p.getByTestId('koppelen').click();

  await expect(p.getByTestId('wz-stap')).toContainText('stap 5 van 6', { timeout: 15_000 });
  await p.getByTestId('bijnaam').fill('Sam');
  await foto(p, '09-kind-toevoegen');
  await p.getByTestId('onb-verder').click();
  await foto(p, '10-kind-vragen');
  const koppel = p.waitForResponse((r) => r.url().includes('/koppelcode'));
  for (const n of [2, 3, 4, 5]) {
    await expect(p.getByTestId(`onb-${n}`)).toBeVisible();
    if (n < 5) await p.getByTestId('onb-verder').click();
  }
  const link = String(((await (await koppel).json()) as Record<string, unknown>)['link']);
  await foto(p, '11-tablet-qr');

  // --- De iPad van het kind koppelt via die link -----------------------------------------------------
  const tabletCtx = await browser.newContext({ ...iPad, viewport: { width: 1180, height: 820 }, deviceScaleFactor: 1, baseURL: ORIGIN });
  const t = await tabletCtx.newPage();
  await t.goto(`/kind/#koppel=${decodeURIComponent(link.split('#koppel=')[1] ?? '')}`);
  await expect(t.getByTestId('scherm-intro').or(t.getByTestId('scherm-start'))).toBeVisible({ timeout: 10_000 });
  await expect(p.getByTestId('gekoppeld')).toBeVisible({ timeout: 10_000 });
  await foto(p, '12-tablet-gekoppeld');
  await p.getByTestId('onb-klaar').click();

  await expect(p.getByTestId('wz-stap')).toContainText('stap 6 van 6');
  await p.getByTestId(`pad-${BACKUP}`).click();
  await p.getByTestId('pad-toch').click();
  await foto(p, '13-wizard-backup');
  await p.getByTestId('backup-bewaar').click();
  await p.getByTestId('backup-nu').click();
  await expect(p.getByTestId('laatste-ok')).toBeVisible();
  await p.getByTestId('terugzet-test').click();
  await expect(p.getByTestId('terugzet-ok')).toBeVisible();
  await foto(p, '14-wizard-backup-gelukt');
  await p.getByTestId('backup-verder').click();
  await expect(p.getByTestId('stap-klaar')).toBeVisible();
  await foto(p, '15-wizard-klaar');
  await p.getByTestId('klaar-ouder').click();

  // --- Het kind: de tablet ----------------------------------------------------------------------------
  await t.reload();
  await expect(t.getByTestId('scherm-intro')).toBeVisible();
  await foto(t, '20-kind-intro');
  await t.evaluate(() => fetch('/api/kind/intro', { method: 'POST', headers: { authorization: `Bearer ${localStorage.getItem('waarom_apparaat')}`, 'content-type': 'application/json' }, body: '{}' }));
  await t.reload();
  await expect(t.getByTestId('scherm-start')).toBeVisible();
  await foto(t, '21-kind-start');
  const token = (await t.evaluate(() => localStorage.getItem('waarom_apparaat'))) ?? '';
  // Voor de schermafbeeldingen staan de tijden de hele dag open (anders weigert Waarom buiten 15:00 een gewone vraag).
  const kinderen = (await (await p.request.get('/api/ouder/gezin')).json()) as { kinderen: { id: string }[] };
  const kindId = kinderen.kinderen[0]?.id ?? '';
  const open = await p.request.put(`/api/ouder/kinderen/${kindId}/regels`, {
    headers: { origin: ORIGIN },
    data: { vragenPerDag: 5, maxPerMaandEuro: 5, tijden: { doordeweeks: ['00:00', '23:59'], weekend: ['00:00', '23:59'] } },
  });
  expect(open.status(), await open.text()).toBe(200);
  // Een gewone vraag, rechtstreeks aan de server (de microfoon laat zich hier niet nabootsen).
  const gewoon = await fetch(`${API}/api/kind/vraag`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ tekst: 'Waarom is de lucht blauw?' }) });
  console.info('gewone vraag', gewoon.status, (await gewoon.text()).slice(0, 200));
  await t.getByTestId('tegel-ouders').click();
  await expect(t.getByTestId('scherm-ouders')).toBeVisible();
  await foto(t, '22-kind-ziet-wat-ouder-ziet');

  // --- De ouder: dashboard, gesprek, gezinslaag, instellingen ----------------------------------------
  await p.goto('/ouder/');
  await expect(p.getByTestId('dashboard')).toBeVisible();
  await foto(p, '30-dashboard');
  await p.screenshot({ path: join(UIT, '30-dashboard-lang.png'), fullPage: true });
  await p.locator('[data-testid^="heel-"]').first().click();
  await expect(p.getByTestId('gesprek-beurten')).toBeVisible();
  await foto(p, '34-gesprek');
  await p.goBack();
  await p.getByTestId('naar-gezinslaag').click();
  await expect(p.getByTestId('scherm-gezinslaag')).toBeVisible();
  await foto(p, '31-gezinslaag');
  await p.goBack();
  await p.getByTestId('naar-instellingen').click();
  await expect(p.getByTestId('scherm-instellingen')).toBeVisible();
  await foto(p, '32-instellingen');
  await p.screenshot({ path: join(UIT, '33-instellingen-lang.png'), fullPage: true });

  // --- Een zorgsignaal (vaste tekst, geen inhoud) ------------------------------------------------------
  const crisis = await fetch(`${API}/api/kind/vraag`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ tekst: 'Ik wil niet meer leven.' }) });
  await crisis.text();
  await p.goto('/ouder/');
  await expect(p.getByTestId('banner-melding')).toBeVisible({ timeout: 10_000 });
  await foto(p, '40-dashboard-melding');
  await p.getByTestId('banner-melding').click();
  await expect(p.getByTestId('scherm-melding')).toBeVisible();
  await foto(p, '41-melding');
  // Het crisisscherm van het kind, per leeftijd. Het komt uit de nagebootste kind-app (dezelfde schermen en vaste
  // teksten als de echte); de microfoon laat zich hier niet nabootsen.
  for (const [leeftijd, naam] of [['6-8', '42-kind-crisis-6-8'], ['3-5', '43-kind-crisis-3-5']] as const) {
    const k = await tabletCtx.newPage();
    await k.goto(`/kind/?intro=over&nep=crisis&leeftijd=${leeftijd}&zin=60&pauze=30&denk=150`);
    await expect(k.getByTestId('scherm-start')).toBeVisible();
    await k.getByTestId('mic-knop').click();
    await k.getByTestId('mic-knop').click();
    await k.getByTestId('ja').click();
    await expect(k.getByTestId('scherm-crisis')).toBeVisible();
    await foto(k, naam);
    await k.close();
  }

  await ctx.close();
  await tabletCtx.close();
});
