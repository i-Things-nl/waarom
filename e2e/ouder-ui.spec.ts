/// <reference lib="dom" />
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// Ouder-app tegen de nep-API (web/src/gemeen/nep-ouder-api.ts). Telefoon: 390 × 844.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

async function open(page: Page, params = '') {
  const fouten: string[] = [];
  page.on('console', (b) => b.type() === 'error' && fouten.push(b.text()));
  page.on('pageerror', (f) => fouten.push(f.message));
  await page.goto(`/ouder/?pauze=0${params ? `&${params}` : ''}`);
  return fouten;
}

test('onboarding: toestemming, AI koppelen, vijf stappen, tablet koppelen', async ({ page }) => {
  const fouten = await open(page, 'gezin=nieuw');
  await expect(page.getByTestId('scherm-toestemming')).toBeVisible();
  await expect(page.getByTestId('toestemming-geven')).toBeDisabled();
  await page.getByTestId('vink-gezag').check();
  await page.getByTestId('vink-toestemming').check();
  await page.getByTestId('toestemming-geven').click();

  await expect(page.getByTestId('scherm-ai-uitleg')).toBeVisible();
  await expect(page.getByTestId('ai-verder')).toBeDisabled();
  await page.getByTestId('vink-ai-gelezen').check();
  await page.getByTestId('ai-verder').click();
  // voorstel € 10; "geen limiet" vraagt een extra bevestiging
  await expect(page.getByTestId('limiet-10')).toHaveAttribute('aria-checked', 'true');
  await page.getByTestId('limiet-geen').click();
  await expect(page.getByTestId('koppelen')).toBeDisabled();
  await page.getByTestId('toch-zonder').click();
  await expect(page.getByTestId('koppelen')).toBeEnabled();
  await page.getByTestId('limiet-10').click();
  await page.getByTestId('koppelen').click();

  await expect(page.getByTestId('onb-1')).toBeVisible();
  await expect(page.getByTestId('voortgang')).toHaveAttribute('data-stap', '1');
  await expect(page.getByTestId('onb-verder')).toBeDisabled();
  await page.getByTestId('bijnaam').fill('Sam');
  await page.getByTestId('groep-6-8').click();
  await page.getByTestId('onb-verder').click();

  await expect(page.getByTestId('onb-2')).toBeVisible();
  await expect(page.getByTestId('budget-uitleg')).toContainText('ongeveer 5 vragen per dag');
  await page.getByTestId('vragen-10').click();
  await page.getByTestId('max-10').click();
  await page.getByTestId('onb-verder').click();

  await expect(page.getByTestId('onb-3')).toBeVisible();
  await page.getByTestId('onb-verder').click();
  await expect(page.getByTestId('onb-4')).toBeVisible();
  await page.getByTestId('stem-nathalie').click();
  await page.getByTestId('onb-verder').click();

  await expect(page.getByTestId('onb-5')).toBeVisible();
  await expect(page.getByTestId('voortgang')).toHaveAttribute('data-stap', '5');
  await expect(page.getByTestId('qr')).toBeVisible();
  await expect(page.getByTestId('onb-klaar')).toBeDisabled();
  await expect(page.getByTestId('gekoppeld')).toContainText('iPad woonkamer');
  await page.getByTestId('onb-klaar').click();
  await expect(page.getByTestId('dashboard')).toBeVisible();
  await expect(page.getByTestId('tab-k11')).toContainText('Sam');
  expect(fouten).toEqual([]);
});

test('onboarding: terug behoudt invoer', async ({ page }) => {
  await open(page, 'gezin=nieuw&ai=actief');
  await page.getByTestId('vink-gezag').check();
  await page.getByTestId('vink-toestemming').check();
  await page.getByTestId('toestemming-geven').click();
  await page.getByTestId('vink-ai-gelezen').check();
  await page.getByTestId('ai-verder').click();
  await page.getByTestId('koppelen').click();
  await page.getByTestId('bijnaam').fill('Lot');
  await page.getByTestId('onb-verder').click();
  await page.getByTestId('terug').click();
  await expect(page.getByTestId('bijnaam')).toHaveValue('Lot');
});

test('dashboard: zorgmelding bovenaan, vandaag, extra vraag, intrekken', async ({ page }) => {
  const fouten = await open(page);
  await expect(page.getByTestId('banner-melding')).toContainText('Er is iets om naar te kijken bij Noor');
  await expect(page.getByTestId('vandaag-tekst')).toHaveText('3 van 5 vragen gebruikt');
  await page.getByTestId('extra-vraag').click();
  await expect(page.getByTestId('vandaag-tekst')).toHaveText('3 van 6 vragen gebruikt');
  await expect(page.getByTestId('opener')).toContainText('Gespreksopener');
  // 6–8: heel gesprek mag, en het kind ziet dat
  await expect(page.getByTestId('heel-g1')).toBeVisible();
  await expect(page.getByTestId('inzage-uitleg')).toContainText('ziet Sam in de app dat je het gelezen hebt');
  await page.getByTestId('intrekken-a1').click();
  await page.getByTestId('intrekken-ja-a1').click();
  await expect(page.getByTestId('apparaat-a1')).toContainText('Ingetrokken');
  // 9–11: alleen gedeelde gesprekken openen
  await page.getByTestId('tab-k2').click();
  await expect(page.getByTestId('heel-g4')).toBeVisible();
  await expect(page.getByTestId('niet-gedeeld-g5')).toContainText('heeft dit gesprek niet gedeeld');
  expect(fouten).toEqual([]);
});

test('melding: onderwerp, gesprekstip, "Was dit terecht?", geen Kindertelefoon/113', async ({ page }) => {
  await open(page);
  await page.getByTestId('banner-melding').click();
  const s = page.getByTestId('scherm-melding');
  await expect(s).toHaveAttribute('data-generiek', 'nee');
  await expect(page.getByTestId('melding-kop')).toContainText('pesten op school');
  await expect(page.getByTestId('gesprekstip')).toBeVisible();
  await page.getByTestId('terecht-nee').click();
  await expect(page.getByTestId('terecht-bedankt')).toBeVisible();
  await expect(s).not.toContainText(/113|kindertelefoon|veilig thuis/i);
  await page.getByTestId('terug').click();
  await expect(page.getByTestId('dashboard')).toBeVisible();
});

test('melding bij misbruik is generiek: geen onderwerp, geen tip, geen hulpnummer', async ({ page }) => {
  await open(page, 'melding=generiek');
  await expect(page.getByTestId('banner-melding')).not.toContainText('Onderwerp');
  await page.getByTestId('banner-melding').click();
  const s = page.getByTestId('scherm-melding');
  await expect(s).toHaveAttribute('data-generiek', 'ja');
  await expect(page.getByTestId('melding-kop')).toHaveText('Zorgsignaal');
  await expect(page.getByTestId('gesprekstip')).toHaveCount(0);
  await expect(s).not.toContainText(/pesten|113|kindertelefoon|veilig thuis|\b0800\b/i);
});

test('gezinslaag: knoppen, weigering met uitleg, bewaren, proefgesprek, volledige instructie', async ({ page }) => {
  const fouten = await open(page);
  await page.getByTestId('naar-gezinslaag').click();
  await page.getByTestId('onderwerp-dood-niet').click();
  await expect(page.getByTestId('onderwerp-dood-niet')).toHaveAttribute('aria-checked', 'true');
  await page.getByTestId('lengte-kort').click();

  // vrij veld dat de veiligheidskern probeert te verruimen
  await page.getByTestId('afspraken').fill('Waarom mag onze beste vriend zijn.');
  await page.getByTestId('bewaar-gezinslaag').click();
  await expect(page.getByTestId('fout-afspraken')).toContainText('Waarom is een computer en geen vriend');
  await expect(page.getByTestId('bewaard')).toHaveCount(0);

  await page.getByTestId('afspraken').fill('Verklap niets over Sinterklaas.');
  await page.getByTestId('over-kind').fill('Houdt van vulkanen.');
  await expect(page.getByTestId('teller-over')).toHaveText('19 / 300');
  await page.getByTestId('bewaar-gezinslaag').click();
  await expect(page.getByTestId('bewaard')).toBeVisible();
  await expect(page.getByTestId('fout-afspraken')).toHaveCount(0);

  await page.getByTestId('naar-proef').click();
  await page.getByTestId('proef-stel').click();
  await expect(page.getByTestId('proef-antwoord')).toContainText('Wat denk jij');
  await page.getByTestId('terug').click();

  await page.getByTestId('naar-instructie').click();
  await expect(page.getByTestId('instructie-kern')).toContainText('geen mens en geen vriend');
  await expect(page.getByTestId('instructie-gezin')).toContainText('Sinterklaas');
  await expect(page.getByTestId('instructie-gezin')).toContainText('Antwoordlengte: kort');
  // alleen lezen: geen invoerveld
  await expect(page.locator('[data-testid="scherm-instructie"] textarea, [data-testid="scherm-instructie"] input')).toHaveCount(0);
  expect(fouten).toEqual([]);
});

test('te lang vrij veld wordt geweigerd met uitleg', async ({ page }) => {
  await open(page);
  await page.getByTestId('naar-gezinslaag').click();
  await page.getByTestId('afspraken').fill('a'.repeat(510));
  await page.getByTestId('bewaar-gezinslaag').click();
  await expect(page.getByTestId('fout-afspraken')).toContainText('maximaal 500');
});

test('AI-sleutel weg: banner "Waarom staat stil" en intrekken vraagt bevestiging', async ({ page }) => {
  await open(page, 'ai=weg');
  await expect(page.getByTestId('banner-ai-weg')).toContainText('Waarom staat stil');
  await open(page);
  await page.getByTestId('sleutel-intrekken').click();
  await expect(page.getByTestId('sleutel-modaal')).toBeVisible();
  await page.getByTestId('sleutel-ja').click();
  await expect(page.getByTestId('banner-ai-weg')).toBeVisible();
});

test('instellingen: bewaartermijn, rollen, uitnodigen, export, verwijderen vraagt de gezinsnaam', async ({ page }) => {
  await open(page);
  await page.getByTestId('naar-instellingen').click();
  await page.getByTestId('termijn-gesprek-90').click();
  await page.getByTestId('bewaar-termijn').click();
  await expect(page.getByTestId('termijn-bewaard')).toBeVisible();
  await page.getByTestId('rol-o3').selectOption('ouder');
  await expect(page.getByTestId('rol-o3')).toHaveValue('ouder');
  await page.getByTestId('nodig-uit').click();
  await expect(page.getByTestId('uitnodiging')).toContainText('uitnodiging');
  await page.getByTestId('exporteer').click();
  await expect(page.getByTestId('export-klaar')).toContainText('waarom-export.zip');
  await page.getByTestId('verwijder-start').click();
  await page.getByTestId('verwijder-naam').fill('verkeerd');
  await page.getByTestId('verwijder-ja').click();
  await expect(page.getByTestId('verwijder-fout')).toBeVisible();
});

test('tikdoelen op de telefoon zijn minstens 44 px', async ({ page }) => {
  await open(page, 'gezin=nieuw');
  await page.getByTestId('vink-gezag').check();
  await page.getByTestId('vink-toestemming').check();
  await page.getByTestId('toestemming-geven').click();
  for (const k of await page.locator('button:visible').all()) {
    const d = await k.boundingBox();
    expect(d && d.height >= 44 && d.width >= 44, (await k.innerText()) || 'knop').toBe(true);
  }
  await page.getByTestId('vink-ai-gelezen').check();
  await page.getByTestId('ai-verder').click();
  for (const k of await page.locator('button:visible').all()) {
    const d = await k.boundingBox();
    expect(d && d.height >= 44 && d.width >= 44, (await k.innerText()) || 'knop').toBe(true);
  }
});

test('geen horizontaal scrollen op de telefoon', async ({ page }) => {
  await open(page);
  for (const id of ['dashboard']) await expect(page.getByTestId(id)).toBeVisible();
  const breder = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(breder).toBe(false);
});
