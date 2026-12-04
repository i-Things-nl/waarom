/// <reference lib="dom" />
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// Installatiewizard Thuis (M5) tegen de nep-API (vite preview, zie playwright.config.ts). Telefoon én laptop.
const URL = process.env['WAAROM_E2E_WIZARD_URL'] ?? '';
const FORMATEN = [
  { naam: 'telefoon', viewport: { width: 390, height: 844 } },
  { naam: 'laptop', viewport: { width: 1280, height: 800 } },
] as const;

async function start(page: Page, params = '') {
  const fouten: string[] = [];
  page.on('console', (b) => b.type() === 'error' && fouten.push(b.text()));
  page.on('pageerror', (f) => fouten.push(f.message));
  await page.goto(`${URL}/wizard/?pauze=0${params ? `&${params}` : ''}`);
  return fouten;
}

async function vulBeheerder(page: Page, code = 'nepx-4821') {
  await page.getByTestId('installatiecode-veld').fill(code);
  await page.getByTestId('beheerder-naam').fill('Joeri');
  await page.getByTestId('gezinsnaam').fill('Familie Test');
}

async function geenOverloop(page: Page, waar: string) {
  const r = await page.evaluate(() => ({ b: document.documentElement.scrollWidth, w: window.innerWidth }));
  expect(r.b, `${waar}: horizontale overloop`).toBeLessThanOrEqual(r.w);
}

async function tikdoelen(page: Page, waar: string) {
  const klein = await page.evaluate(() =>
    // een vinkje is een tikdoel via zijn rij (label.schakel), niet via de 22 px van het vakje zelf
    [...document.querySelectorAll('button, a.knop, input[type="time"], summary, label.schakel')]
      .filter((e) => (e as HTMLElement).offsetParent !== null)
      .map((e) => ({ t: (e.getAttribute('data-testid') ?? e.textContent ?? '').trim().slice(0, 30), h: e.getBoundingClientRect().height, b: e.getBoundingClientRect().width }))
      .filter((e) => e.h < 44 || e.b < 44),
  );
  expect(klein, `${waar}: tikdoelen`).toEqual([]);
}

for (const f of FORMATEN) {
  test.describe(`wizard op ${f.naam}`, () => {
    test.use({ viewport: f.viewport, hasTouch: f.naam === 'telefoon' });

    test('hele wizard: veilig adres → passkey → herstelkaart → toestemming → AI → kind → back-up → klaar', async ({ page }) => {
      const fouten = await start(page);
      await expect(page.getByTestId('wz-stap')).toContainText('stap 1 van 6: Veilig adres');
      await expect(page.getByTestId('https-uitleg')).toContainText('Tailscale kan niet lezen wat je kind vraagt');
      await expect(page.getByTestId('https-uitleg')).toContainText('via internet bereikbaar');
      await geenOverloop(page, 'https-uitleg');
      await page.getByTestId('https-start').click();

      // het adres werkt pas "echt" als de ouder het zelf op de telefoon heeft geprobeerd
      await expect(page.getByTestId('adres')).toContainText('https://waarom-');
      await expect(page.getByTestId('https-werkt')).toContainText('Zet het wifi van je telefoon uit');
      await expect(page.getByTestId('https-werkt')).toContainText('nooit de naam van je kind');
      // het slot vóór de beheerder: de code staat hier, op het LAN-adres, vóór "ga verder"
      await expect(page.getByTestId('installatiecode')).toHaveText('NEPX-4821');
      await expect(page.getByTestId('https-ga')).toBeDisabled();
      await page.getByTestId('vink-geprobeerd').check();
      await geenOverloop(page, 'https-werkt');
      await page.getByTestId('https-ga').click();

      await expect(page.getByTestId('wz-stap')).toContainText('stap 2 van 6: Inloggen');
      await expect(page.getByTestId('installatiecode')).toHaveCount(0);
      await expect(page.getByTestId('passkey-maak')).toBeDisabled();
      await geenOverloop(page, 'passkey');
      await vulBeheerder(page);
      await page.getByTestId('passkey-maak').click();

      await expect(page.getByTestId('wz-stap')).toContainText('stap 3 van 6: Herstelkaart');
      await expect(page.getByTestId('kwijt-is-kwijt')).toHaveText('Kwijt is kwijt.');
      await expect(page.getByTestId('herstel-verder')).toBeDisabled();
      await page.getByTestId('vink-kwijt').check();
      await page.getByTestId('herstel-verder').click();
      const groepen = await page.getByTestId('herstelsleutel').locator('span').allInnerTexts();
      expect(groepen).toHaveLength(8);
      await page.getByTestId('groep3').fill('XXXX');
      await page.getByTestId('groep6').fill('YYYY');
      await page.getByTestId('bewaard-kaart').click();
      await expect(page.getByTestId('herstel-fout')).toBeVisible();
      await page.getByTestId('groep3').fill(groepen[2]!);
      await page.getByTestId('groep6').fill(groepen[5]!);
      await page.getByTestId('bewaard-kaart').click();

      await expect(page.getByTestId('wz-stap')).toContainText('stap 4 van 6: AI koppelen');
      await page.getByTestId('vink-gezag').check();
      await page.getByTestId('vink-toestemming').check();
      await page.getByTestId('toestemming-geven').click();
      await expect(page.getByTestId('scherm-ai-uitleg')).toContainText('alleen voor volwassenen');
      await page.getByTestId('vink-ai-gelezen').check();
      await page.getByTestId('ai-verder').click();
      await page.getByTestId('koppelen').click();

      await expect(page.getByTestId('wz-stap')).toContainText('stap 5 van 6: Eerste kind');
      await page.getByTestId('bijnaam').fill('Sam');
      await page.getByTestId('onb-verder').click();
      for (const n of [2, 3, 4, 5]) {
        await expect(page.getByTestId(`onb-${n}`)).toBeVisible();
        if (n < 5) await page.getByTestId('onb-verder').click();
      }
      await page.getByTestId('onb-klaar').click();

      await expect(page.getByTestId('wz-stap')).toContainText('stap 6 van 6: Back-up');
      await page.getByTestId('pad-/backup').click();
      await expect(page.getByTestId('pad-ok')).toContainText('GB vrij');
      await page.getByTestId('backup-bewaar').click();
      await expect(page.getByTestId('backup-bewaard')).toContainText('elke dag om 03:00');
      await page.getByTestId('backup-verder').click();

      await expect(page.getByTestId('stap-klaar')).toContainText('Waarom is klaar');
      await expect(page.getByTestId('klaar-adres')).toContainText('https://waarom-');
      await expect(page.getByTestId('stap-klaar')).toContainText('nog niet getest op een echte iPad');
      await geenOverloop(page, 'klaar');
      expect(fouten).toEqual([]);
    });

    test('Funnel mislukt: elke fout zegt wat er is en wat je doet, en opnieuw proberen werkt', async ({ page }) => {
      for (const [funnel, fout, tekst] of [
        ['herstelt', 'niet-bereikbaar', 'nog niet bereikbaar van buiten'],
        ['wacht', 'certificaat-wacht', 'veilige slotje wordt nog gemaakt'],
        ['login', 'tailscale-niet-ingelogd', 'nog niet ingelogd bij Tailscale'],
        ['goedkeuren', 'apparaat-goedkeuren', 'wacht op goedkeuring'],
      ] as const) {
        await start(page, `funnel=${funnel}`);
        await page.getByTestId('https-start').click();
        await expect(page.getByTestId('https-fout')).toHaveAttribute('data-fout', fout);
        await expect(page.getByTestId('https-fout')).toContainText(tekst);
        await expect(page.getByTestId('https-fout-doen').locator('li').first()).toBeVisible();
        await expect(page.getByTestId('https-fout')).not.toContainText(/ECONN|HTTP \d|undefined|Error/);
        if (fout === 'tailscale-niet-ingelogd') await expect(page.getByTestId('tailscale-inlog')).toHaveAttribute('href', /tailscale\.com/);
        await geenOverloop(page, `fout ${fout}`);
        await page.getByTestId('https-opnieuw').click();
        await expect(page.getByTestId('https-werkt')).toBeVisible();
      }
    });

    test('Funnel blijft mislukken: de wizard gaat niet door en blijft de oplossing tonen', async ({ page }) => {
      await start(page, 'funnel=blok');
      await page.getByTestId('https-start').click();
      await expect(page.getByTestId('https-fout')).toHaveAttribute('data-fout', 'funnel-niet-toegestaan');
      await expect(page.getByTestId('https-fout')).toContainText('Access controls');
      await page.getByTestId('https-opnieuw').click();
      await expect(page.getByTestId('https-fout')).toHaveAttribute('data-fout', 'funnel-niet-toegestaan');
      await expect(page.getByTestId('passkey-maak')).toHaveCount(0);
      await expect(page.getByTestId('https-verder')).toHaveCount(0);
    });

    test('HTTPS Certificates staat uit: eigen fout met de DNS-stap, los van Funnel', async ({ page }) => {
      await start(page, 'funnel=https-uit');
      await page.getByTestId('https-start').click();
      await expect(page.getByTestId('https-fout')).toHaveAttribute('data-fout', 'https-niet-toegestaan');
      await expect(page.getByTestId('https-fout')).toContainText('HTTPS Certificates');
      await expect(page.getByTestId('https-fout')).not.toContainText('Access controls');
    });

    test('niet ingelogd midden in de installatie (bijv. na terugzetten): eigen scherm, geen eindeloos "Laden"', async ({ page }) => {
      await start(page, 'stap=toestemming&sessie=uit');
      await expect(page.getByTestId('wizard-inloggen')).toContainText('herstelcode van je herstelkaart');
      await expect(page.getByTestId('wizard-inloggen-ga')).toHaveAttribute('href', '/ouder/');
      await geenOverloop(page, 'inloggen');
      await page.getByTestId('wizard-inloggen-opnieuw').click();
      await expect(page.getByTestId('wz-stap')).toContainText('stap 3 van 6');
    });

    test('passkey lukt niet: terugval op de herstelcode, met waarschuwing', async ({ page }) => {
      await start(page, 'stap=passkey&passkey=niet');
      await expect(page.getByTestId('kies-herstelcode')).toHaveCount(0);
      await vulBeheerder(page);
      await page.getByTestId('passkey-maak').click();
      await expect(page.getByTestId('passkey-niet-ondersteund')).toBeVisible();
      await page.getByTestId('kies-herstelcode').click();
      await expect(page.getByTestId('herstelcode-waarschuwing')).toContainText('enige manier om in te loggen');
      await page.getByTestId('herstelcode-ja').click();
      await expect(page.getByTestId('herstelcode-inlog')).toContainText('herstelcode op deze kaart');
      await expect(page.getByTestId('wz-stap')).toContainText('stap 3 van 6');
    });

    test('passkey geannuleerd: je mag het opnieuw proberen', async ({ page }) => {
      await start(page, 'stap=passkey&passkey=annuleer');
      await vulBeheerder(page);
      await page.getByTestId('passkey-maak').click();
      await expect(page.getByTestId('passkey-geannuleerd')).toBeVisible();
      await expect(page.getByTestId('passkey-maak')).toHaveText('Opnieuw proberen');
    });

    test('verkeerde installatiecode: duidelijke melding, gegevens blijven staan, daarna lukt het', async ({ page }) => {
      await start(page, 'stap=passkey');
      await vulBeheerder(page, 'AAAA-BBBB');
      await page.getByTestId('passkey-maak').click();
      await expect(page.getByTestId('code-onjuist')).toContainText('klopt niet');
      await expect(page.getByTestId('kies-herstelcode')).toHaveCount(0);
      await expect(page.getByTestId('beheerder-naam')).toHaveValue('Joeri');
      await page.getByTestId('installatiecode-veld').fill('NEPX-4821');
      await page.getByTestId('passkey-maak').click();
      await expect(page.getByTestId('wz-stap')).toContainText('stap 3 van 6');
    });

    test('tablet later koppelen: de wizard gaat door en zegt eerlijk dat het kind nog niets kan vragen', async ({ page }) => {
      await start(page, 'stap=kind');
      await page.getByTestId('bijnaam').fill('Sam');
      await page.getByTestId('onb-verder').click();
      for (const n of [2, 3, 4]) {
        await expect(page.getByTestId(`onb-${n}`)).toBeVisible();
        await page.getByTestId('onb-verder').click();
      }
      await expect(page.getByTestId('onb-5')).toContainText('Tot dan kan Sam nog niets vragen');
      await expect(page.getByTestId('onb-later')).toBeVisible();
      await page.getByTestId('onb-later').click();
      await expect(page.getByTestId('wz-stap')).toContainText('stap 6 van 6: Back-up');
    });

    test('back-up: pad op dezelfde schijf waarschuwt, back-up maken en de test van terugzetten', async ({ page }) => {
      await start(page, 'stap=backup');
      await expect(page.getByTestId('backup-bewaar')).toBeDisabled();
      await expect(page.getByTestId('backup-nu')).toBeDisabled();
      await page.getByTestId('pad-/data/backup').click();
      await expect(page.getByTestId('pad-fout')).toHaveAttribute('data-fout', 'zelfde-schijf');
      await expect(page.getByTestId('pad-fout')).toContainText('Gaat die schijf kapot');
      await expect(page.getByTestId('backup-bewaar')).toBeDisabled();
      await page.getByTestId('pad-toch').click();
      await expect(page.getByTestId('backup-bewaar')).toBeEnabled();
      await page.getByTestId('pad-/mnt/usb').click();
      await expect(page.getByTestId('pad-ok')).toBeVisible();
      await page.getByTestId('uur').fill('02:30');
      await page.getByTestId('bewaar-30').click();
      await page.getByTestId('backup-bewaar').click();
      await expect(page.getByTestId('backup-bewaard')).toContainText('elke dag om 02:30, 30 back-ups');
      await expect(page.getByTestId('terugzet-test')).toBeDisabled();
      await page.getByTestId('backup-nu').click();
      await expect(page.getByTestId('laatste-ok')).toContainText('gelukt');
      await expect(page.getByTestId('terugzet')).toContainText('Er verandert niets aan je gegevens');
      await page.getByTestId('terugzet-test').click();
      await expect(page.getByTestId('terugzet-ok')).toContainText('2 kinderen en 14 gesprekken');
      await page.getByTestId('terugzet-uitleg').locator('summary').click();
      await expect(page.getByTestId('terugzet-uitleg')).toContainText('herstelkaart');
      await geenOverloop(page, 'backup');
    });

    test('back-up mislukt of beschadigd: de fout staat in gewone woorden', async ({ page }) => {
      await start(page, 'stap=backup&backup=fout&terugzet=kapot');
      await page.getByTestId('pad-/backup').click();
      await page.getByTestId('backup-bewaar').click();
      await page.getByTestId('backup-nu').click();
      await expect(page.getByTestId('laatste-fout')).toContainText('Zit de USB-stick er nog in?');
      await expect(page.getByTestId('terugzet-test')).toBeDisabled();
    });

    test('back-up overslaan vraagt om een bewuste keuze', async ({ page }) => {
      await start(page, 'stap=backup');
      await expect(page.getByTestId('backup-verder')).toHaveCount(0);
      await page.getByTestId('backup-overslaan').click();
      await expect(page.getByTestId('backup-overslaan-waarschuwing')).toContainText('weg als de schijf kapot gaat');
      await page.getByTestId('backup-overslaan-ja').click();
      await expect(page.getByTestId('stap-klaar')).toContainText('Er is nog geen back-up');
    });

    test('back-up als instellingenpagina na de installatie', async ({ page }) => {
      await start(page, 'alleenbackup=1');
      await expect(page.getByTestId('wz-balk')).toHaveCount(0);
      await expect(page.getByTestId('stap-backup')).toBeVisible();
      await expect(page.getByTestId('backup-verder')).toHaveCount(0);
    });

    test('tikdoelen en overloop op alle schermen', async ({ page }) => {
      await start(page, 'funnel=fout');
      await tikdoelen(page, 'https-uitleg');
      await page.getByTestId('https-start').click();
      await tikdoelen(page, 'https-fout');
      for (const s of ['passkey', 'herstel-uitleg', 'ai-uitleg', 'backup', 'klaar']) {
        await start(page, `stap=${s}`);
        await expect(page.getByTestId('wz-balk')).toBeVisible();
        await geenOverloop(page, s);
        await tikdoelen(page, s);
      }
    });
  });
}
