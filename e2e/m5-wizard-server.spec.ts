/// <reference lib="dom" />
// M5: de installatiewizard tegen de echte server (eigen e2e-server met een verse datamap, zie
// playwright.config.ts). Zonder Tailscale: http://localhost is hier het veilige adres; Funnel, de proef
// via het Funnel-adres en de poort voor het LAN staan in server/test/m5-wizard.test.ts. Echte passkey-
// ceremonie in de browser (virtuele authenticator van Chromium), OpenRouter nagebootst, nep-AI.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

const POORT = Number(process.env['WAAROM_E2E_M5_POORT']);
const MAP = process.env['WAAROM_E2E_M5_DATA_MAP'] ?? '';
const BACKUP = process.env['WAAROM_E2E_M5_BACKUP'] ?? '';
const ORIGIN = `http://localhost:${POORT}`;

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, baseURL: ORIGIN });

test('hele installatie tegen de server: passkey → herstelkaart → toestemming → AI → kind → back-up met terugzettest → klaar → wizard dicht', async ({ page }) => {
  test.setTimeout(120_000);
  const fouten: string[] = [];
  page.on('pageerror', (f) => fouten.push(f.message));
  page.on('console', (b) => b.type() === 'error' && !b.text().includes('the server responded with a status of') && fouten.push(b.text()));
  // Een echte passkey-ceremonie: Chromium's virtuele authenticator (gebruiker aanwezig en geverifieerd).
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
  });
  // OpenRouter nagebootst: terug naar de wizard met een code en dezelfde state.
  await page.route('https://openrouter.ai/**', (route) => {
    const u = new URL(route.request().url());
    return route.fulfill({ status: 302, headers: { location: `${u.searchParams.get('callback_url') ?? ''}?code=e2e-code&state=${encodeURIComponent(u.searchParams.get('state') ?? '')}` } });
  });

  // Nog niet geïnstalleerd: / opent de wizard.
  await page.goto('/');
  await expect(page).toHaveURL(/\/wizard\/$/);

  // Stap 2 (stap 1 is hier al klaar: localhost is het veilige adres).
  await expect(page.getByTestId('wz-stap')).toContainText('stap 2 van 6');
  await page.getByTestId('installatiecode-veld').fill('ZZZZ-ZZZZ');
  await page.getByTestId('beheerder-naam').fill('Sanne');
  await page.getByTestId('gezinsnaam').fill('Gezin de Vries');
  await page.getByTestId('passkey-maak').click();
  await expect(page.getByTestId('code-onjuist')).toBeVisible();
  // Zoals een ouder hem overtikt: kleine letters, zonder streepje.
  const code = readFileSync(join(MAP, 'installatiecode'), 'utf8').trim();
  await page.getByTestId('installatiecode-veld').fill(code.toLowerCase().replace('-', ''));
  await page.getByTestId('passkey-maak').click();

  // Stap 3: de herstelkaart van de server (8 groepen), controle van groep 3 en 6.
  await expect(page.getByTestId('wz-stap')).toContainText('stap 3 van 6');
  await page.getByTestId('vink-kwijt').check();
  await page.getByTestId('herstel-verder').click();
  const groepen = await page.getByTestId('herstelsleutel').locator('span').allInnerTexts();
  expect(groepen).toHaveLength(8);
  await expect(page.getByTestId('kaart')).toContainText('Gezin de Vries');
  await page.getByTestId('groep3').fill(groepen[2]!.toLowerCase());
  await page.getByTestId('groep6').fill(groepen[5]!);
  await page.getByTestId('bewaard-kaart').click();

  // Stap 4: toestemming en AI koppelen (OpenRouter → terug naar /wizard/).
  await expect(page.getByTestId('wz-stap')).toContainText('stap 4 van 6');
  await page.getByTestId('vink-gezag').check();
  await page.getByTestId('vink-toestemming').check();
  await page.getByTestId('toestemming-geven').click();
  await page.getByTestId('vink-ai-gelezen').check();
  await page.getByTestId('ai-verder').click();
  await page.getByTestId('koppelen').click();

  // Stap 5: eerste kind.
  await expect(page.getByTestId('wz-stap')).toContainText('stap 5 van 6', { timeout: 15_000 });
  await expect(page).toHaveURL(/\/wizard\/$/);
  await page.getByTestId('bijnaam').fill('Sam');
  await page.getByTestId('onb-verder').click();
  const koppel = page.waitForResponse((r) => r.url().includes('/koppelcode'));
  for (const n of [2, 3, 4, 5]) {
    await expect(page.getByTestId(`onb-${n}`)).toBeVisible();
    if (n < 5) await page.getByTestId('onb-verder').click();
  }
  // De tablet koppelt (via de API, zoals de kind-app doet); het scherm ziet dat.
  const link = String(((await (await koppel).json()) as Record<string, unknown>)['link']);
  const tablet = await fetch(`http://127.0.0.1:${POORT}/api/kind/koppel`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: decodeURIComponent(link.split('#koppel=')[1] ?? ''), naam: 'iPad woonkamer' }) });
  expect(tablet.status).toBe(200);
  await expect(page.getByTestId('gekoppeld')).toContainText('iPad woonkamer', { timeout: 10_000 });
  await page.getByTestId('onb-klaar').click();

  // Stap 6: back-up naar de gemounte map (in de test op dezelfde schijf: de wizard waarschuwt, je kunt toch).
  await expect(page.getByTestId('wz-stap')).toContainText('stap 6 van 6');
  await page.getByTestId(`pad-${BACKUP}`).click();
  await expect(page.getByTestId('pad-toch')).toBeVisible();
  await page.getByTestId('pad-toch').click();
  await page.getByTestId('backup-bewaar').click();
  await expect(page.getByTestId('backup-bewaard')).toContainText('elke dag om 03:00');
  await page.getByTestId('backup-nu').click();
  await expect(page.getByTestId('laatste-ok')).toBeVisible();
  await page.getByTestId('terugzet-test').click();
  await expect(page.getByTestId('terugzet-ok')).toContainText('1 kinderen');
  expect(readdirSync(BACKUP).filter((n) => n.endsWith('.waarom-backup'))).toHaveLength(1);
  await page.getByTestId('backup-verder').click();

  await expect(page.getByTestId('stap-klaar')).toContainText('Waarom is klaar');
  await page.getByTestId('klaar-ouder').click();
  await expect(page).toHaveURL(/\/ouder\/$/);

  // Na afronden: de wizard is dicht, / opent de ouderomgeving.
  await page.goto('/wizard/');
  await expect(page).toHaveURL(/\/ouder\/$/);
  await page.goto('/');
  await expect(page).toHaveURL(/\/ouder\/$/);

  // Back-up beheren na de wizard: Instellingen → "Back-up beheren" → de back-uppagina, met de laatste back-up.
  await page.getByTestId('naar-instellingen').click();
  await page.getByTestId('backup-open').click();
  await expect(page).toHaveURL(/\/wizard\/\?alleenbackup=1$/);
  await expect(page.getByTestId('stap-backup')).toBeVisible();
  await expect(page.getByTestId('laatste-ok')).toBeVisible();
  expect(fouten).toEqual([]);
});
