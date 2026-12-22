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
  await page.getByTestId('stem-nl_BE-nathalie-medium').click();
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
  await expect(page.getByTestId('apparaat-a1')).toContainText('ingetrokken');
  await expect(page.getByTestId('intrekken-a1')).toHaveCount(0);
  await page.getByTestId('verwijderen-a1').click();
  await page.getByTestId('verwijderen-ja-a1').click();
  await expect(page.getByTestId('apparaat-a1')).toHaveCount(0);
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
  await page.getByTestId('stijl-strak').click();
  await expect(page.getByTestId('strak-onderwerpen')).toBeVisible();
  await page.getByTestId('stijl-los').click();
  await expect(page.getByTestId('strak-onderwerpen')).toHaveCount(0);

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
  await expect(page.getByTestId('instructie-gezin')).toContainText('Stijl: los');
  // de controleprompts staan er ook, dichtgeklapt
  await expect(page.getByTestId('prompt-invoer').locator('pre')).toBeHidden();
  await page.getByTestId('prompt-invoer').locator('summary').click();
  await expect(page.getByTestId('prompt-invoer').locator('pre')).toContainText('veiligheidsfilter');
  // alleen lezen tot je op Aanpassen tikt
  await expect(page.locator('[data-testid="scherm-instructie"] textarea, [data-testid="scherm-instructie"] input')).toHaveCount(0);
  expect(fouten).toEqual([]);
});

test('instructie vanaf het dashboard: per kind aanpassen in Simpel, het andere kind verandert niet', async ({ page }) => {
  const fouten = await open(page);
  await page.getByTestId('dashboard-naar-instructie').click();
  await page.getByTestId('profiel-bewerk').click();
  await page.getByTestId('profiel-tekst').fill('Antwoord in twee zinnen, met een voorbeeld uit voetbal.');
  await page.getByTestId('profiel-bewaar').click();
  await expect(page.getByTestId('instructie-leeftijd')).toContainText('voorbeeld uit voetbal');
  await page.getByTestId('terug').click();
  await page.getByTestId('tab-k2').click();
  await page.getByTestId('dashboard-naar-instructie').click();
  await expect(page.getByTestId('instructie-leeftijd')).toBeVisible();
  await expect(page.getByTestId('instructie-leeftijd')).not.toContainText('voetbal');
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

test('dashboard: tablet koppelen toont een code en meldt de gekoppelde tablet', async ({ page }) => {
  await open(page);
  await page.getByTestId('tablet-koppelen').click();
  await expect(page.getByTestId('koppelcode')).toBeVisible();
  await expect(page.getByTestId('gekoppeld')).toContainText('iPad woonkamer');
  await page.getByTestId('tablet-koppelen-klaar').click();
  await expect(page.getByTestId('tablet-koppelen')).toBeVisible();
});

test('instellingen: de beheerder heeft een link naar de back-uppagina, de ouder niet', async ({ page }) => {
  await open(page);
  await page.getByTestId('naar-instellingen').click();
  await expect(page.getByTestId('backup-open')).toHaveAttribute('href', '/wizard/?alleenbackup=1');
  await page.goto('/ouder/?pauze=0&rol=ouder');
  await page.getByTestId('naar-instellingen').click();
  await expect(page.getByTestId('backup-open')).toHaveCount(0);
});

test('back-up mislukt of uitgebleven: rode banner met reden; beheerder krijgt de knop, ouder niet, verzorger niets', async ({ page }) => {
  await open(page, 'backup=mislukt');
  await expect(page.getByTestId('banner-backup')).toContainText('De laatste back-up is mislukt');
  await expect(page.getByTestId('banner-backup')).toContainText('Zit de USB-stick er nog in?');
  await expect(page.getByTestId('banner-backup')).toContainText('Laatste geslaagde back-up: gisteren 03:00');
  await expect(page.getByTestId('banner-backup-open')).toHaveAttribute('href', '/wizard/?alleenbackup=1');
  await open(page, 'backup=uitgebleven');
  await expect(page.getByTestId('banner-backup')).toContainText('meer dan een dag geen back-up');
  await open(page, 'backup=mislukt&rol=ouder');
  await expect(page.getByTestId('banner-backup')).toContainText('Vraag de beheerder');
  await expect(page.getByTestId('banner-backup-open')).toHaveCount(0);
  await open(page, 'backup=mislukt&rol=verzorger');
  await expect(page.getByTestId('dashboard')).toBeVisible();
  await expect(page.getByTestId('banner-backup')).toHaveCount(0);
  await open(page, 'backup=ok');
  await expect(page.getByTestId('dashboard')).toBeVisible();
  await expect(page.getByTestId('banner-backup')).toHaveCount(0);
  await open(page, 'backup=uit');
  await expect(page.getByTestId('banner-backup')).toHaveCount(0);
});

async function geenOverloop(page: Page, waar: string) {
  const r = await page.evaluate(() => ({ b: document.documentElement.scrollWidth, w: window.innerWidth }));
  expect(r.b, `${waar}: pagina ${r.b}px breed op ${r.w}px`).toBeLessThanOrEqual(r.w);
}

for (const breedte of [390, 360]) {
  test(`mobiel-eerst ${breedte}px: kopbalk is één rij en niets loopt horizontaal over`, async ({ page }) => {
    await page.setViewportSize({ width: breedte, height: 844 });
    await open(page);
    await expect(page.getByTestId('dashboard')).toBeVisible();
    const kop = await page.getByTestId('kopbalk').boundingBox();
    expect(kop!.height, 'kopbalk hoogte').toBeLessThanOrEqual(64);
    // alle bedieningselementen van de balk staan op dezelfde rij
    const ys = await page.locator('[data-testid="kopbalk"] .merk, [data-testid="kopbalk"] .tab:visible').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
    expect(Math.max(...ys) - Math.min(...ys), `tops ${ys}`).toBeLessThanOrEqual(8);
    await geenOverloop(page, 'dashboard');

    await page.getByTestId('tab-k2').click();
    await geenOverloop(page, 'dashboard Noor');
    await page.getByTestId('naar-instellingen').click();
    await geenOverloop(page, 'instellingen');
    await page.getByTestId('terug').click();
    await page.getByTestId('naar-gezinslaag').click();
    await geenOverloop(page, 'gezinslaag');
    await page.getByTestId('naar-proef').click();
    await geenOverloop(page, 'proefgesprek');
    await page.getByTestId('terug').click();
    await page.getByTestId('naar-instructie').click();
    await geenOverloop(page, 'instructie');
    await page.goto('/ouder/?pauze=0');
    await page.getByTestId('banner-melding').click();
    await geenOverloop(page, 'melding');
    await page.goto('/ouder/?pauze=0&ai=weg');
    await expect(page.getByTestId('banner-ai-weg')).toBeVisible();
    await geenOverloop(page, 'dashboard met banner');
  });
}

test('mobiel-eerst: onboarding en AI-koppeling lopen op 360px niet over', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await open(page, 'gezin=nieuw');
  await geenOverloop(page, 'toestemming');
  await page.getByTestId('vink-gezag').check();
  await page.getByTestId('vink-toestemming').check();
  await page.getByTestId('toestemming-geven').click();
  await geenOverloop(page, 'ai-uitleg');
  await page.getByTestId('vink-ai-gelezen').check();
  await page.getByTestId('ai-verder').click();
  await geenOverloop(page, 'limiet');
  await page.getByTestId('limiet-geen').click();
  await geenOverloop(page, 'limiet zonder grens');
  await page.getByTestId('limiet-10').click();
  await page.getByTestId('koppelen').click();
  await page.getByTestId('bijnaam').fill('Sam met een heel lange bijnaam');
  await geenOverloop(page, 'onboarding 1');
  for (const n of [2, 3, 4, 5]) {
    await page.getByTestId('onb-verder').click();
    await expect(page.getByTestId(`onb-${n}`)).toBeVisible();
    await geenOverloop(page, `onboarding ${n}`);
  }
});

test('rol verzorger: alleen tijden en budget, geen inhoud en geen route erheen', async ({ page }) => {
  const fouten = await open(page, 'rol=verzorger');
  await expect(page.getByTestId('dashboard')).toBeVisible();
  await expect(page.getByTestId('vandaag')).toBeVisible();
  await expect(page.getByTestId('tijden')).toBeVisible();
  await page.getByTestId('extra-vraag').click();
  await expect(page.getByTestId('vandaag-tekst')).toHaveText('3 van 6 vragen gebruikt');
  for (const id of ['banner-melding', 'deze-week', 'opener', 'gesprekken', 'kosten', 'apparaten', 'wijzigingen', 'naar-gezinslaag', 'naar-instellingen', 'kind-toevoegen', 'sleutel-intrekken']) {
    await expect(page.getByTestId(id), id).toHaveCount(0);
  }
  const tekst = await page.locator('body').innerText();
  expect(tekst).not.toMatch(/Ruimte|Vulkanen|lucht blauw|pesten|OpenRouter|€ 2,10|iPad woonkamer/);
  await geenOverloop(page, 'verzorger');
  expect(fouten).toEqual([]);
});

test('rol ouder: ziet inhoud en instellingen, maar niet sleutel, rollen of verwijderen', async ({ page }) => {
  await open(page, 'rol=ouder');
  await expect(page.getByTestId('gesprekken')).toBeVisible();
  await expect(page.getByTestId('banner-melding')).toBeVisible();
  await expect(page.getByTestId('sleutel-intrekken')).toHaveCount(0);
  await page.getByTestId('naar-instellingen').click();
  await expect(page.getByTestId('bewaartermijn')).toBeVisible();
  await expect(page.getByTestId('rollen')).toHaveCount(0);
  await expect(page.getByTestId('verwijder-start')).toHaveCount(0);
});

test('rol beheerder: ziet sleutel, rollen en verwijderen', async ({ page }) => {
  await open(page, 'rol=beheerder');
  await expect(page.getByTestId('sleutel-intrekken')).toBeVisible();
  await page.getByTestId('naar-instellingen').click();
  await expect(page.getByTestId('rollen')).toBeVisible();
  await expect(page.getByTestId('verwijder-start')).toBeVisible();
});

test('geen limiet en alleen de leeftijdsgroep (zoals de server die geeft): geen kapotte getallen, geen balk', async ({ page }) => {
  const fouten = await open(page, 'limiet=geen');
  await expect(page.getByTestId('tab-k1')).toContainText('Sam · 6–8');
  await expect(page.getByTestId('vandaag-tekst')).toContainText('geen daglimiet');
  await expect(page.getByTestId('extra-vraag')).toHaveCount(0);
  await expect(page.getByTestId('kosten-max')).toHaveText('geen maximum ingesteld');
  await expect(page.getByTestId('kosten')).not.toContainText('NaN');
  await expect(page.getByTestId('kosten')).not.toContainText('Infinity');
  await expect(page.getByTestId('kosten').locator('.balk')).toHaveCount(0);
  // de zorgmelding zegt de groep in plaats van een leeftijd
  await page.getByTestId('banner-melding').click();
  await expect(page.getByTestId('melding-privacy')).toContainText('zit in leeftijdsgroep 9–11');
  expect(fouten).toEqual([]);
});

test('heel gesprek openen: 6–8 met "het kind ziet dit", 9–11 alleen als gedeeld', async ({ page }) => {
  const fouten = await open(page);
  await page.getByTestId('heel-g1').click();
  await expect(page.getByTestId('scherm-gesprek')).toBeVisible();
  await expect(page.getByTestId('gesprek-kind-ziet')).toContainText('Sam ziet in de app dat je dit gesprek hebt gelezen');
  await expect(page.getByTestId('beurt-0')).toContainText('Waarom is de lucht blauw?');
  await expect(page.getByTestId('beurt-1')).toContainText('Daarom zie je overal blauw.');
  await page.getByTestId('terug').click();
  await page.getByTestId('tab-k2').click();
  await page.getByTestId('heel-g4').click();
  await expect(page.getByTestId('beurt-0')).toBeVisible();
  await expect(page.getByTestId('gesprek-kind-ziet')).toHaveCount(0);
  expect(fouten).toEqual([]);
});

test('terug van OpenRouter zonder gelukte koppeling: melding op de AI-uitleg', async ({ page }) => {
  await open(page, 'gezin=nieuw&ai=geen&koppelfout=1');
  await page.getByTestId('vink-gezag').check();
  await page.getByTestId('vink-toestemming').check();
  await page.getByTestId('toestemming-geven').click();
  await expect(page.getByTestId('scherm-ai-uitleg')).toBeVisible();
  await expect(page.getByTestId('ai-koppel-fout')).toHaveText('Koppelen is niet gelukt. Probeer het nog eens.');
  // zonder de vlag staat er niets
  await open(page, 'gezin=nieuw&ai=geen');
  await page.getByTestId('vink-gezag').check();
  await page.getByTestId('vink-toestemming').check();
  await page.getByTestId('toestemming-geven').click();
  await expect(page.getByTestId('ai-koppel-fout')).toHaveCount(0);
});

test('installatie: gezin maken, herstelkaart met uitleg en controle, daarna het dashboard', async ({ page }) => {
  const fouten = await open(page, 'sessie=installatie');
  await expect(page.getByTestId('scherm-installatie')).toBeVisible();
  await expect(page.getByTestId('installeer')).toBeDisabled();
  await page.getByTestId('installatiecode').fill('ABCD-1234');
  await page.getByTestId('gezinsnaam').fill('Gezin Bakker');
  await page.getByTestId('ouder-naam').fill('Joeri');
  await page.getByTestId('installeer').click();
  await expect(page.getByTestId('herstelkaart-uitleg')).toBeVisible();
  await expect(page.getByTestId('toon-kaart')).toBeDisabled();
  await page.getByTestId('vink-herstel-begrepen').check();
  await page.getByTestId('toon-kaart').click();
  await expect(page.getByTestId('herstelkaart-kaart')).toContainText('Herstelkaart Waarom · Gezin Bakker');
  await expect(page.getByTestId('herstelcode-tekst').locator('span')).toHaveCount(8);
  await page.getByTestId('kaart-bewaard').click();
  await page.getByTestId('groep-3').fill('xxxx');
  await page.getByTestId('groep-6').fill('yyyy');
  await page.getByTestId('controleer-kaart').click();
  await expect(page.getByTestId('groep-fout')).toBeVisible();
  await page.getByTestId('groep-3').fill('9trb');
  await page.getByTestId('groep-6').fill('3jza');
  await page.getByTestId('controleer-kaart').click();
  await expect(page.getByTestId('dashboard')).toBeVisible();
  expect(fouten).toEqual([]);
});

test('inloggen met passkey, herstellen met code en foutmelding in gewone taal', async ({ page }) => {
  await open(page, 'sessie=uit&authfout=1');
  await page.getByTestId('login').click();
  await expect(page.getByTestId('toegang-fout')).toHaveText('Je hebt het inloggen afgebroken. Probeer het nog eens.');
  await open(page, 'sessie=uit');
  await page.getByTestId('login').click();
  await expect(page.getByTestId('dashboard')).toBeVisible();
  await open(page, 'sessie=uit');
  await page.getByTestId('naar-herstel').click();
  await page.getByTestId('herstelcode').fill('kort');
  await page.getByTestId('herstel').click();
  await expect(page.getByTestId('toegang-fout')).toContainText('herstelcode klopt niet');
  await page.getByTestId('herstelcode').fill('K7QM-2XPD-9TRB-4WNF-H6VC-3JZA-8LEY-5SUG');
  await page.getByTestId('herstel').click();
  await expect(page.getByTestId('herstelkaart-uitleg')).toBeVisible();
});

test('uitnodiging: token uit de adresbalk, naam, herstelkaart', async ({ page }) => {
  await open(page, 'sessie=uit');
  // Eerst de app laten opstarten: anders leest de vorige pagina (de nep-API laadt asynchroon) het token
  // na de hash-navigatie en haalt het weg voordat de reload het ziet.
  await expect(page.getByRole('heading', { name: 'Inloggen bij Waarom' })).toBeVisible();
  await page.goto('/ouder/?pauze=0&sessie=uit#uitnodiging=abc123');
  await page.reload();
  await expect(page.getByTestId('scherm-uitnodiging')).toBeVisible();
  expect(page.url()).not.toContain('uitnodiging=');
  await page.getByTestId('uitnodiging-naam').fill('Mama');
  await page.getByTestId('uitnodiging-accepteer').click();
  await expect(page.getByTestId('herstelkaart-uitleg')).toBeVisible();
});

test('push: uitleg na onboarding, oranje regel bij geweigerd en niet-mogelijk, test en e-mail in instellingen', async ({ page }) => {
  await open(page, 'push=uit&pushweigert=1');
  await expect(page.getByTestId('meldingen-regel')).toContainText('Meldingen staan uit');
  await page.getByTestId('meldingen-oplossen').click();
  await expect(page.getByTestId('scherm-push-uitleg')).toContainText('Zo hoor je het als er iets ernstigs is');
  await page.getByTestId('push-aan').click();
  await expect(page.getByTestId('push-oranje')).toContainText('Meldingen staan uit op dit apparaat');
  await page.getByTestId('push-verder').click();
  await expect(page.getByTestId('dashboard')).toBeVisible();
  await open(page, 'push=niet-mogelijk');
  await expect(page.getByTestId('meldingen-regel')).toContainText('beginscherm');
  await expect(page.getByTestId('meldingen-oplossen')).toHaveCount(0);
  await page.getByTestId('naar-instellingen').click();
  await page.getByTestId('email').fill('ouder@example.nl');
  await page.getByTestId('bewaar-email').click();
  await expect(page.getByTestId('email-bewaard')).toBeVisible();
  await page.getByTestId('test-meldingen').click();
  await expect(page.getByTestId('test-uitkomst')).toContainText('Op 1 van de 2 apparaten');
});

test('PWA: manifest (standalone, scope /ouder/) en iconen worden geserveerd en zijn gekoppeld', async ({ page, request }) => {
  await open(page);
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/ouder/manifest.webmanifest');
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute('href', '/ouder/apple-touch-icon.png');
  const res = await request.get('/ouder/manifest.webmanifest');
  expect(res.ok()).toBe(true);
  const m = (await res.json()) as { display: string; scope: string; start_url: string; icons: { src: string; sizes: string; purpose: string }[] };
  expect(m).toMatchObject({ display: 'standalone', scope: '/ouder/', start_url: '/ouder/' });
  expect(m.icons.map((i) => i.purpose)).toEqual(expect.arrayContaining(['any', 'maskable']));
  for (const src of [...m.icons.map((i) => i.src), '/ouder/apple-touch-icon.png']) {
    const r = await request.get(src);
    expect(r.ok(), src).toBe(true);
    expect(r.headers()['content-type'], src).toContain('image/png');
  }
});

test('toestemming: weigert de server, dan staat de foutmelding er en kan het opnieuw', async ({ page }) => {
  await open(page, 'gezin=nieuw&toestemmingfout=1');
  await page.getByTestId('vink-gezag').check();
  await page.getByTestId('vink-toestemming').check();
  await page.getByTestId('toestemming-geven').click();
  await expect(page.getByTestId('toestemming-fout')).toHaveText('Onbekende versie van de privacyverklaring.');
  await expect(page.getByTestId('toestemming-geven')).toBeEnabled();
  await expect(page.getByTestId('scherm-toestemming')).toBeVisible();
});

test('privacyteksten: de links openen de echte tekst, terug verliest geen vinkjes, ook bereikbaar via Instellingen', async ({ page }) => {
  const fouten = await open(page, 'gezin=nieuw');
  await page.getByTestId('vink-gezag').check();

  await page.getByTestId('lees-privacy-ouders').click();
  await expect(page.getByTestId('privacy-ouders')).toBeVisible();
  await expect(page.getByTestId('privacy-concept')).toContainText('nog niet juridisch gecontroleerd');
  await expect(page.getByRole('heading', { name: /Wat er naar buiten gaat/ })).toBeVisible();
  // de jurist-sectie hoort niet bij de ouder
  await expect(page.getByText('Voor de jurist')).toHaveCount(0);
  // geen zijwaartse scroll op de pagina zelf (tabellen scrollen binnen hun eigen kader)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  const versie = (await page.getByTestId('privacy-versie-pagina').innerText()).replace('versie ', '');
  await page.getByRole('button', { name: /Terug|Privacyverklaring/ }).first().click();

  // nog steeds hetzelfde scherm met het vinkje
  await expect(page.getByTestId('vink-gezag')).toBeChecked();
  await expect(page.getByTestId('privacy-versie')).toContainText(versie);

  await page.getByTestId('lees-privacy-kind').click();
  await expect(page.getByTestId('privacy-kind')).toBeVisible();
  await expect(page.getByText('0800-0432').first()).toBeVisible();
  await expect(page.getByTestId('privacy-versie-pagina')).toContainText(versie);
  expect(fouten).toEqual([]);
});

test('privacyteksten staan ook bij Instellingen', async ({ page }) => {
  await open(page);
  await page.getByTestId('naar-instellingen').click();
  await page.getByTestId('privacy-kind-open').click();
  await expect(page.getByTestId('privacy-kind')).toBeVisible();
  await page.getByRole('button', { name: /Terug|Voor je kind/ }).first().click();
  await page.getByTestId('privacy-ouders-open').click();
  await expect(page.getByTestId('privacy-ouders')).toBeVisible();
});

test('hoge melding die nergens aankwam: banner en meldingpagina zeggen het', async ({ page }) => {
  await open(page, 'nietverstuurd=1');
  await expect(page.getByTestId('banner-niet-verstuurd')).toContainText('kon niet worden verstuurd: zet meldingen of e-mail aan');
  await page.getByTestId('banner-melding').click();
  await expect(page.getByTestId('niet-verstuurd')).toContainText('zet meldingen of e-mail aan');
});

test('verzorger ziet de regel "meldingen staan uit" niet (krijgt nooit meldingen of mail)', async ({ page }) => {
  await open(page, 'rol=verzorger&push=uit');
  await expect(page.getByTestId('dashboard')).toBeVisible();
  await expect(page.getByTestId('meldingen-regel')).toHaveCount(0);
});

test('tijden en vragen per dag later aanpassen; extra vragen 1, 5 of 10 binnen het plafond', async ({ page }) => {
  await page.goto('/ouder/?nep');
  await expect(page.getByTestId('venster-doordeweeks')).toContainText('15:00 – 18:30');
  await page.getByTestId('tijden-aanpassen').click();
  await page.getByTestId('regel-doordeweeks-tot').fill('19:45');
  await page.getByTestId('regel-vragen-10').click();
  await page.getByTestId('regel-bewaar').click();
  await expect(page.getByTestId('regel-bewaard')).toBeVisible();
  await expect(page.getByTestId('venster-doordeweeks')).toContainText('15:00 – 19:45');
  await expect(page.getByTestId('vandaag-tekst')).toContainText('van 10 vragen');
  // eindtijd vóór begintijd: niet bewaren
  await page.getByTestId('tijden-aanpassen').click();
  await page.getByTestId('regel-weekend-tot').fill('08:00');
  await page.getByTestId('regel-bewaar').click();
  await expect(page.getByTestId('regel-fout')).toHaveText('De eindtijd moet na de begintijd liggen.');
  await page.getByTestId('regel-annuleer').click();
  // extra vragen: +5, dan kan +10 niet meer (plafond 10)
  await page.getByTestId('extra-vraag-5').click();
  await expect(page.getByTestId('extra-gegeven')).toHaveText('Sam kreeg 5 vragen extra.');
  await expect(page.getByTestId('vandaag-tekst')).toContainText('van 15 vragen');
  await expect(page.getByTestId('extra-vraag-10')).toBeDisabled();
  await expect(page.getByTestId('extra-over')).toContainText('nog 5 extra');
});

test('gesprekken lezen: de gids staat bovenaan, en zonder tablet wijst hij naar koppelen (QR)', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/ouder/?nep');
  const gids = page.getByTestId('gesprekken-gids');
  await expect(gids).toHaveAttribute('data-klaar', 'ja');
  await expect(page.getByTestId('gids-stand')).toContainText('Alles staat klaar');
  await page.getByTestId('gids-hoe').click();
  await expect(page.getByTestId('gids-leeftijd')).toContainText('Heel gesprek');
  await page.getByTestId('intrekken-a1').click();
  await page.getByTestId('intrekken-ja-a1').click();
  await expect(gids).toHaveAttribute('data-klaar', 'nee');
  await expect(page.getByTestId('gids-stand')).toHaveText('Nog 1 stap: koppel de tablet of telefoon van Sam.');
  await page.getByTestId('gids-koppel').click();
  await expect(page.getByTestId('tablet-koppelen-klaar')).toBeVisible();
});
