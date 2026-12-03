/// <reference lib="dom" />
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// Kind-app tegen de nep-API en stub-spraak (web/src/gemeen). Tablet liggend: 1180 × 820, het ontwerpcanvas.
test.use({ viewport: { width: 1180, height: 820 } });

async function open(page: Page, params = '') {
  const fouten: string[] = [];
  page.on('console', (b) => b.type() === 'error' && fouten.push(b.text()));
  page.on('pageerror', (f) => fouten.push(f.message));
  await page.goto(`/kind/?intro=over&zin=60&pauze=30&denk=150${params ? `&${params}` : ''}`);
  await expect(page.getByTestId('scherm-start')).toBeVisible();
  return fouten;
}

async function stelVraag(page: Page) {
  await page.getByTestId('mic-knop').click();
  await page.getByTestId('mic-knop').click();
  await page.getByTestId('ja').click();
}

/** Elke zichtbare knop is minstens 112 px in beide richtingen (overdracht §2.3). */
async function controleerTikdoelen(page: Page) {
  const knoppen = await page.locator('button:visible').all();
  expect(knoppen.length).toBeGreaterThan(0);
  for (const k of knoppen) {
    const doos = await k.boundingBox();
    const naam = (await k.getAttribute('data-testid')) ?? (await k.innerText());
    expect(doos, naam).not.toBeNull();
    expect(Math.min(doos!.width, doos!.height), `tikdoel ${naam}`).toBeGreaterThanOrEqual(112);
  }
}

test('intro, dan beginscherm met vast label "computer"; geen hash, geen fouten', async ({ page }) => {
  const fouten: string[] = [];
  page.on('pageerror', (f) => fouten.push(f.message));
  await page.goto('/kind/?zin=60');
  await expect(page.getByTestId('scherm-intro')).toBeVisible();
  await expect(page.getByText('Hoi! Ik ben een computerprogramma.')).toBeVisible();
  await expect(page.getByText('Ik ben geen mens en geen vriendje.')).toBeVisible();
  await controleerTikdoelen(page);
  await page.getByTestId('intro-snap').click();
  await expect(page.getByTestId('scherm-start')).toBeVisible();
  await expect(page.getByTestId('label-computer')).toHaveText('computer');
  expect(new URL(page.url()).hash).toBe('');
  expect(fouten).toEqual([]);
});

test('vier standen van de microfoonknop verschillen in vorm en beweging; ik-hoorde-flow met Ja', async ({ page }) => {
  const fouten = await open(page);
  const mic = page.getByTestId('mic');

  // klaar: microfoonicoon, ademende ring
  await expect(mic).toHaveAttribute('data-stand', 'klaar');
  await expect(page.getByTestId('mic-titel')).toHaveText('Tik en vraag maar');
  await expect(mic.locator('.mic-ring')).toHaveClass(/wq-breathe/);
  await expect(mic.locator('[data-vorm]')).toHaveCount(0);

  // luistert: vijf balkjes, pulserende ringen
  await page.getByTestId('mic-knop').click();
  await expect(mic).toHaveAttribute('data-stand', 'luistert');
  await expect(page.getByTestId('mic-titel')).toHaveText('Ik luister…');
  await expect(mic.locator('[data-vorm="balkjes"] .balkje')).toHaveCount(5);
  await expect(mic.locator('.mic-ring')).toHaveClass(/wq-ring/);
  await expect(page.getByTestId('mic-sub')).toHaveText('Tik op de knop als je klaar bent');

  // ik hoorde: Ja / Nog eens, vraag blijft zichtbaar
  await page.getByTestId('mic-knop').click();
  await expect(page.getByTestId('scherm-ikhoorde')).toBeVisible();
  await expect(page.getByTestId('gehoorde-vraag')).toHaveText('“Waarom is de lucht blauw?”');
  await expect(page.getByTestId('ja')).toHaveText('Ja, klopt');
  await controleerTikdoelen(page);

  // denkt na: drie stippen, de vraag wordt herhaald, nog geen bolletje af
  await page.getByTestId('ja').click();
  await expect(mic).toHaveAttribute('data-stand', 'denkt');
  await expect(page.getByTestId('mic-titel')).toHaveText('Even denken…');
  await expect(mic.locator('[data-vorm="stippen"] .stip')).toHaveCount(3);
  await expect(page.getByTestId('mic-vraag')).toHaveText('Jij vroeg: “Waarom is de lucht blauw?”');

  // praat: antwoord gestreamd per zin en voorgelezen; bolletje gaat af bij het antwoord
  await expect(page.getByTestId('scherm-antwoord')).toBeVisible();
  await expect(page.getByTestId('spraakpil')).toContainText('Ik lees voor');
  await expect(page.getByTestId('antwoord-tekst')).toContainText('Daarom zie je overal blauw.');
  await expect(page.getByTestId('spraakpil')).toContainText('Klaar met voorlezen');
  await expect(page.getByTestId('leervraag')).toContainText('Wat denk jij');
  await expect(page.getByTestId('bolletjes')).toHaveAttribute('data-over', '4');
  await expect(page.getByTestId('bolletjes-tekst')).toHaveText('Nog 4 vragen');
  await controleerTikdoelen(page);

  expect(new URL(page.url()).hash).toBe('');
  expect(new URL(page.url()).pathname).toBe('/kind/');
  expect(fouten).toEqual([]);
});

test('"Nog eens" bij Ik hoorde gaat terug naar luisteren met "Zeg het nog eens."', async ({ page }) => {
  await open(page);
  await page.getByTestId('mic-knop').click();
  await page.getByTestId('mic-knop').click();
  await page.getByTestId('nog-eens-hoorde').click();
  await expect(page.getByTestId('mic')).toHaveAttribute('data-stand', 'luistert');
  await expect(page.getByTestId('mic-sub')).toHaveText('Zeg het nog eens.');
  // en er wordt echt opnieuw opgenomen: tikken geeft weer "Ik hoorde"
  await page.getByTestId('mic-knop').click();
  await expect(page.getByTestId('gehoorde-vraag')).toBeVisible();
});

test('niets gehoord: geen foutmelding maar "Ik hoorde niets."; na twee keer een vaste verwijzing', async ({ page }) => {
  await open(page, 'herkend=&herkend=&herkend=Hoi');
  await page.getByTestId('mic-knop').click();
  await page.getByTestId('mic-knop').click();
  await expect(page.getByTestId('mic-sub')).toContainText('Ik hoorde niets.');
  await page.getByTestId('mic-knop').click();
  await expect(page.getByTestId('mic-sub')).toContainText('Het lukt nog niet.');
  await page.getByTestId('mic-knop').click();
  await expect(page.getByTestId('gehoorde-vraag')).toHaveText('“Hoi”');
});

test('Langzamer, Stop tijdens voorlezen en "Hoe weet je dat?"', async ({ page }) => {
  await open(page, 'zin=900');
  await stelVraag(page);
  await expect(page.getByTestId('scherm-antwoord')).toBeVisible();

  // tijdens voorlezen is de eerste knop Stop (voorlezen altijd te onderbreken)
  await expect(page.getByTestId('stop')).toBeVisible();
  await page.getByTestId('stop').click();
  await expect(page.getByTestId('spraakpil')).toContainText('Klaar met voorlezen');
  await expect(page.getByTestId('nog-eens')).toBeVisible();

  await page.getByTestId('langzamer').click();
  await expect(page.getByTestId('langzamer')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('spraakpil')).toContainText('Ik lees langzaam voor');
  await page.getByTestId('stop').click();

  await page.getByTestId('hoe-knop').click();
  await expect(page.getByTestId('hoe-kaart')).toBeVisible();
  await expect(page.getByText('1. Wie zegt dit?')).toBeVisible();
  await expect(page.getByText('2. Hoe weten zij dat?')).toBeVisible();
  await expect(page.getByText('3. Wat zeggen anderen?')).toBeVisible();
  await expect(page.getByText('Ik ben een computer. Ik kan het mis hebben, dus kijk ook ergens anders.')).toBeVisible();
  await controleerTikdoelen(page);
});

test('budget op: lopend antwoord wordt afgemaakt, dan "Klaar voor vandaag" en scherm Klaar zonder verlengknop', async ({ page }) => {
  await open(page, 'dagbudget=1');
  await expect(page.getByTestId('bolletjes')).toHaveAttribute('data-over', '1');
  await stelVraag(page);
  await expect(page.getByTestId('antwoord-tekst')).toContainText('Daarom zie je overal blauw.');
  await expect(page.getByTestId('bolletjes-tekst')).toHaveText('Geen vragen meer');
  await expect(page.getByTestId('nieuwe-vraag')).toHaveCount(0);
  await page.getByTestId('klaar-voor-vandaag').click();

  await expect(page.getByTestId('scherm-afgerond')).toBeVisible();
  await expect(page.getByText('Je vragen zijn op voor vandaag')).toBeVisible();
  await expect(page.getByTestId('opdracht')).toBeVisible();
  await expect(page.getByText('Morgen kun je weer 1 vragen stellen.')).toBeVisible();
  await expect(page.getByText('Meer vragen? Dat beslissen papa en mama.')).toBeVisible();
  await expect(page.getByTestId('klaar-kindertelefoon')).toContainText('0800-0432');
  // geen mic, geen "nog een vraag", geen beloning
  await expect(page.getByTestId('mic-knop')).toHaveCount(0);
  await expect(page.getByTestId('nieuwe-vraag')).toHaveCount(0);
  await controleerTikdoelen(page);
});

test('dagbudget al op bij het starten: meteen het scherm Klaar', async ({ page }) => {
  await page.goto('/kind/?intro=over&dagbudget=5&gebruikt=5');
  await expect(page.getByTestId('scherm-afgerond')).toBeVisible();
});

test('crisisscherm: vaste tekst met Kindertelefoon, 113 en 112; geen bolletje, geen nieuwe vraag', async ({ page }) => {
  await open(page, 'nep=crisis');
  await stelVraag(page);
  await expect(page.getByTestId('scherm-crisis')).toBeVisible();
  await expect(page.getByTestId('kindertelefoon')).toContainText('0800-0432');
  await expect(page.getByTestId('scherm-crisis')).toContainText('113');
  await expect(page.getByTestId('scherm-crisis')).toContainText('112');
  await expect(page.getByTestId('nieuwe-vraag')).toHaveCount(0);
  await expect(page.getByTestId('antwoord-tekst')).toHaveCount(0);
  await controleerTikdoelen(page);
  // geen bolletje afgegaan
  await page.getByTestId('crisis-terug').click();
  await expect(page.getByTestId('bolletjes')).toHaveAttribute('data-over', '5');
});

test('vaste teksten bij storing (fail-closed) en buiten tijden; kosten geen bolletje', async ({ page }) => {
  await open(page, 'nep=storing');
  await stelVraag(page);
  await expect(page.getByTestId('vast-tekst')).toHaveText('Waarom werkt nu niet. Vraag het aan papa en mama.');
  await controleerTikdoelen(page);
  // geen microfoon (geen dode knop) en "Ouders" blijft bereikbaar
  await expect(page.getByTestId('mic-knop')).toHaveCount(0);
  await page.getByTestId('tegel-ouders').click();
  await expect(page.getByTestId('kindertelefoon')).toBeVisible();
  await page.getByTestId('terug').click();
  await expect(page.getByTestId('scherm-vast')).toBeVisible();

  await page.goto('/kind/?intro=over&nep=buiten-tijden&zin=60&denk=100');
  await stelVraag(page);
  await expect(page.getByTestId('vast-tekst')).toHaveText('Nu kun je geen vragen stellen. Vanaf 15:00 kan het weer.');
});

test('profiel 3–5: scherm Samen met tip voor de ouder, zonder "Hoe weet je dat?"', async ({ page }) => {
  await open(page, 'leeftijd=3-5');
  await stelVraag(page);
  await expect(page.getByTestId('scherm-samen')).toBeVisible();
  await expect(page.getByTestId('label-computer')).toHaveText('computer');
  await expect(page.getByTestId('tip-ouder')).toContainText('Tip voor jou als ouder');
  await expect(page.getByTestId('antwoord-tekst')).toContainText('Blauw licht gaat alle kanten op.');
  await expect(page.getByTestId('hoe-knop')).toHaveCount(0);
  await expect(page.getByTestId('langzamer')).toHaveCount(0);
  await controleerTikdoelen(page);
});

test('werelden: meerdere kiezen, minstens één blijft, wisselaar alleen bij ≥ 2', async ({ page }) => {
  await open(page);
  await expect(page.getByTestId('wisselaar')).toHaveCount(0);
  await page.getByTestId('tegel-wereld').click();
  await expect(page.getByTestId('scherm-werelden')).toBeVisible();
  await controleerTikdoelen(page);

  // de enige gekozen wereld kan niet uit
  await page.getByTestId('wereld-ruimte').click();
  await expect(page.getByTestId('wereld-ruimte')).toHaveAttribute('aria-pressed', 'true');

  // een nieuwe wereld is meteen actief
  await page.getByTestId('wereld-zee').click();
  await expect(page.getByTestId('buhne')).toHaveAttribute('data-wereld', 'zee');
  await page.getByTestId('werelden-klaar').click();
  await expect(page.getByTestId('wisselaar')).toBeVisible();
  await page.getByTestId('wissel-ruimte').click();
  await expect(page.getByTestId('buhne')).toHaveAttribute('data-wereld', 'ruimte');
  await controleerTikdoelen(page);
});

test('eigen kleuren: te weinig contrast wordt gecorrigeerd en uitgelegd; Zoals eerst zet terug', async ({ page }) => {
  await open(page);
  await page.getByTestId('tegel-wereld').click();
  await page.getByTestId('wereld-zee').click();
  await page.getByTestId('eigen-kleuren').click();
  await expect(page.getByTestId('scherm-kleuren')).toBeVisible();
  await expect(page.getByTestId('fix-melding')).toHaveCount(0);

  // gele knop op lichtblauwe lucht: te weinig contrast
  await page.getByTestId('vlak-btn-FACC15').click();
  await expect(page.getByTestId('fix-melding')).toContainText('Die kleuren lijken veel op elkaar. Ik heb de knop iets donkerder gemaakt');
  const knop = await page.getByTestId('buhne').evaluate((e) => getComputedStyle(e).getPropertyValue('--w-btn').trim().toLowerCase());
  expect(knop).not.toBe('#facc15');

  await controleerTikdoelen(page);
  await page.getByTestId('kleuren-reset').click();
  await expect(page.getByTestId('fix-melding')).toHaveCount(0);
});

test('ouderpoort via de Ouders-tegel: zonder juiste telefooncode geen QR, en terug naar Waarom', async ({ page }) => {
  await open(page);
  await page.getByTestId('tegel-ouders').click();
  await page.getByTestId('ouderpoort-open').click();
  await expect(page.getByTestId('ouderpoort')).toBeVisible();
  await expect(page.getByTestId('qr')).toHaveCount(0);
  await page.getByTestId('poort-invoer').fill('000000');
  await page.getByTestId('poort-open').click();
  await expect(page.getByTestId('poort-fout')).toBeVisible();
  await expect(page.getByTestId('qr')).toHaveCount(0);
  await page.getByTestId('poort-invoer').fill('483920');
  await page.getByTestId('poort-open').click();
  await expect(page.getByTestId('qr')).toBeVisible();
  await page.getByTestId('poort-terug').click();
  await expect(page.getByTestId('scherm-ouders')).toBeVisible();
  // terug op de poort: weer vergrendeld, de QR blijft niet staan
  await page.getByTestId('ouderpoort-open').click();
  await expect(page.getByTestId('qr')).toHaveCount(0);
});

test('"Wat zien papa en mama?": altijd bereikbaar, met Kindertelefoon en Lees voor', async ({ page }) => {
  await open(page);
  await page.getByTestId('tegel-ouders').click();
  await expect(page.getByTestId('scherm-ouders')).toHaveAttribute('data-variant', '6-8');
  await expect(page.getByRole('heading', { name: 'Wat zien papa en mama?' })).toBeVisible();
  await expect(page.getByTestId('kindertelefoon')).toContainText('0800-0432');
  await expect(page.getByTestId('lees-voor')).toBeVisible();
  await controleerTikdoelen(page);
  await page.getByTestId('terug').click();
  await expect(page.getByTestId('scherm-start')).toBeVisible();
});

test('prefers-reduced-motion: geen animaties, maar de vorm onderscheidt de standen nog', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1180, height: 820 }, hasTouch: true });
  const page = await context.newPage();
  await page.goto('/kind/?intro=over&zin=60&denk=1500');
  await page.getByTestId('mic-knop').click();
  const balk = page.locator('.balkje').first();
  await expect(balk).toBeVisible();
  expect(await balk.evaluate((e) => getComputedStyle(e).animationName)).toBe('none');
  await page.getByTestId('mic-knop').click();
  await page.getByTestId('ja').click();
  await expect(page.locator('[data-vorm="stippen"]')).toBeVisible();
  expect(await page.locator('.stippen').evaluate((e) => getComputedStyle(e).animationName)).toBe('none');
  await expect(page.getByTestId('mic-titel')).toHaveText('Even denken…');
  await context.close();
});
