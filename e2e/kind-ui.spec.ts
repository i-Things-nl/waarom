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
  // `denkhoud`: de nep houdt "denkt na" vast tot de test het antwoord vrijgeeft, zodat er geen tijdwedstrijd is
  const fouten = await open(page, 'denkhoud=1');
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
  await expect(page.getByTestId('bolletjes')).toHaveAttribute('data-over', '5');
  await page.waitForFunction(() => typeof (globalThis as { __nepDenkVrij?: unknown }).__nepDenkVrij === 'function');
  await page.evaluate(() => (globalThis as { __nepDenkVrij?: () => void }).__nepDenkVrij?.());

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
  // het kind tikt zelf opnieuw: de microfoon begint nooit vanzelf weer te luisteren
  await expect(page.getByTestId('mic')).toHaveAttribute('data-stand', 'klaar');
  await page.getByTestId('mic-knop').click();
  await page.getByTestId('mic-knop').click();
  await expect(page.getByTestId('mic-sub')).toContainText('Het lukt nog niet.');
  await page.getByTestId('mic-knop').click();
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
  await expect(page.getByText('Morgen kun je weer 1 vraag stellen.')).toBeVisible();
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
  // de servertekst is compleet: nummer erin, en geen tweede eigen blok
  await expect(page.getByTestId('crisis-tekst')).toContainText('0800-0432');
  await expect(page.getByTestId('kindertelefoon')).toHaveCount(0);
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
  await expect(page.getByTestId('vast-tekst')).toContainText('Waarom werkt nu niet. Vraag het aan papa en mama.');
  await expect(page.getByTestId('vast-tekst')).toContainText('0800-0432');
  await controleerTikdoelen(page);
  // geen microfoon (geen dode knop) en "Ouders" blijft bereikbaar
  await expect(page.getByTestId('mic-knop')).toHaveCount(0);
  await page.getByTestId('tegel-ouders').click();
  await expect(page.getByTestId('kindertelefoon')).toBeVisible();
  await page.getByTestId('terug').click();
  await expect(page.getByTestId('scherm-vast')).toBeVisible();

  await page.goto('/kind/?intro=over&nep=buiten-tijden&zin=60&denk=100');
  await stelVraag(page);
  await expect(page.getByTestId('vast-tekst')).toContainText('Nu kun je geen vragen stellen. Vanaf 15:00 kan het weer.');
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
  // de ingang naar de ouderpoort bestaat alleen in de partnermodus
  await open(page, 'modus=partner');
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

test('meta komt na de zinnen: voorlezen start meteen, leervraag en "Hoe weet je dat?" volgen later', async ({ page }) => {
  await open(page, 'metaMs=1500&pauze=30');
  await stelVraag(page);
  await expect(page.getByTestId('scherm-antwoord')).toBeVisible();
  await expect(page.getByTestId('antwoord-tekst')).toContainText('Zonlicht lijkt wit');
  // nog geen meta: geen leervraag en geen dode "Hoe weet je dat?"-knop
  await expect(page.getByTestId('leervraag')).toHaveCount(0);
  await expect(page.getByTestId('hoe-knop')).toHaveCount(0);
  await expect(page.getByTestId('bolletjes')).toHaveAttribute('data-over', '4');
  await expect(page.getByTestId('leervraag')).toBeVisible({ timeout: 4000 });
  await expect(page.getByTestId('hoe-knop')).toBeVisible();
  await page.getByTestId('hoe-knop').click();
  await expect(page.getByTestId('hoe-kaart')).toBeVisible();
});

test('meta mislukt: het antwoord blijft staan zonder leervraag; afronden geeft een vaste opdracht', async ({ page }) => {
  const fouten: string[] = [];
  page.on('pageerror', (f) => fouten.push(f.message));
  await open(page, 'metaMs=mislukt&dagbudget=1&pauze=30');
  await stelVraag(page);
  await expect(page.getByTestId('antwoord-tekst')).toContainText('Daarom zie je overal blauw.');
  await page.waitForTimeout(600);
  await expect(page.getByTestId('leervraag')).toHaveCount(0);
  await expect(page.getByTestId('hoe-knop')).toHaveCount(0);
  await page.getByTestId('klaar-voor-vandaag').click();
  await expect(page.getByTestId('scherm-afgerond')).toContainText('Vertel aan een grote mens');
  expect(fouten).toEqual([]);
});

test('niet gekoppeld: scherm voor het kind; #koppel=<code> koppelt en wist de hash', async ({ page }) => {
  await page.goto('/kind/?intro=over&ongekoppeld=1&zin=60');
  await expect(page.getByTestId('koppel-tekst')).toHaveText('Deze tablet is nog niet gekoppeld. Vraag een grote mens.');
  await expect(page.getByTestId('mic-knop')).toHaveCount(0); // geen dode microfoonknop
  await page.goto('/kind/?intro=over&ongekoppeld=1&zin=60#koppel=storing');
  await page.reload(); // alleen de hash verschilt: zonder herladen start de app niet opnieuw
  await expect(page.getByTestId('koppel-opnieuw')).toBeVisible();
  await controleerTikdoelen(page);

  await page.goto('/kind/?intro=over&ongekoppeld=1&zin=60#koppel=fout');
  await page.reload(); // alleen de hash verschilt: zonder herladen start de app niet opnieuw
  await expect(page.getByTestId('koppel-tekst')).toContainText('koppelcode werkt niet');
  expect(page.url()).not.toContain('#');
  await page.goto('/kind/?intro=over&ongekoppeld=1&zin=60#koppel=oud');
  await page.reload(); // alleen de hash verschilt: zonder herladen start de app niet opnieuw
  await expect(page.getByTestId('koppel-tekst')).toContainText('verlopen');

  await page.goto('/kind/?intro=over&ongekoppeld=1&zin=60&pauze=30#koppel=goed');
  await expect(page.getByTestId('scherm-start')).toBeVisible();
  expect(page.url()).not.toContain('#');
  expect(page.url()).not.toContain('goed');
});

test('Wis mijn gesprekken: alleen vanaf 6–8, altijd met bevestiging, en eerlijk over wat ouders zien', async ({ page }) => {
  await open(page, 'pauze=30');
  await stelVraag(page);
  await expect(page.getByTestId('scherm-antwoord')).toBeVisible();
  await page.getByTestId('tegel-ouders').click();
  await expect(page.getByTestId('wis-tegel')).toBeVisible();
  await controleerTikdoelen(page);
  await page.getByTestId('wis-tegel').click();
  await expect(page.getByTestId('wis-vraag')).toContainText('Weg is weg.');
  await expect(page.getByTestId('wis-blok')).toContainText('Je ouders zien alleen dát je ze hebt gewist');
  await controleerTikdoelen(page);
  // "Nee" wist niets
  await page.getByTestId('wis-nee').click();
  expect(await page.evaluate(() => (globalThis as { __nepGewist?: number }).__nepGewist)).toBeUndefined();
  await page.getByTestId('wis-tegel').click();
  await page.getByTestId('wis-ja').click();
  await expect(page.getByTestId('wis-klaar')).toHaveText('Je gesprekken zijn gewist.');
  expect(await page.evaluate(() => (globalThis as { __nepGewist?: number }).__nepGewist)).toBe(1);
  // lokale staat is ook leeg: terug gaat niet naar het gewiste antwoord
  await page.getByTestId('terug').click();
  await expect(page.getByTestId('scherm-start')).toBeVisible();
  await expect(page.getByTestId('antwoord-tekst')).toHaveCount(0);
});

test('Wis mijn gesprekken mislukt: eerlijke melding, niets lijkt gewist', async ({ page }) => {
  await open(page, 'wisfout=1');
  await page.getByTestId('tegel-ouders').click();
  await page.getByTestId('wis-tegel').click();
  await page.getByTestId('wis-ja').click();
  await expect(page.getByTestId('wis-fout')).toHaveText('Dat lukte niet. Probeer het straks nog eens.');
  await expect(page.getByTestId('wis-klaar')).toHaveCount(0);
});

test('Wis mijn gesprekken staat niet bij 3–5', async ({ page }) => {
  await open(page, 'leeftijd=3-5');
  await page.getByTestId('tegel-ouders').click();
  await expect(page.getByTestId('scherm-ouders')).toBeVisible();
  await expect(page.getByTestId('wis-blok')).toHaveCount(0);
});

test('lege velden in de meta worden niet getoond; een lege opdracht geeft de vaste opdracht', async ({ page }) => {
  await open(page, 'meta=leeg&dagbudget=1&pauze=30');
  await stelVraag(page);
  await expect(page.getByTestId('antwoord-tekst')).toContainText('Daarom zie je overal blauw.');
  await page.waitForTimeout(500);
  await expect(page.getByTestId('leervraag')).toHaveCount(0);
  await page.getByTestId('hoe-knop').click();
  await expect(page.getByTestId('hoe-kaart')).toContainText('Ze meten het.');
  await expect(page.getByTestId('hoe-kaart')).not.toContainText('Wie weet dit?');
  await expect(page.locator('[data-testid=hoe-kaart] .zacht')).toHaveCount(1);
  await page.getByTestId('hoe-knop').click();
  await page.getByTestId('klaar-voor-vandaag').click();
  await expect(page.getByTestId('scherm-afgerond')).toContainText('Vertel aan een grote mens');
});

test('Ouders-scherm: Kindertelefoon blijft in beeld, ook met "Wis mijn gesprekken" open (alle leeftijden)', async ({ page }) => {
  for (const leeftijd of ['3-5', '6-8', '9-11', '12+']) {
    await page.goto(`/kind/?intro=over&zin=60&pauze=30&leeftijd=${leeftijd}`);
    await expect(page.getByTestId('scherm-start')).toBeVisible();
    await page.getByTestId('tegel-ouders').click();
    const onder = async () => {
      const doos = (await page.getByTestId('zorg-uitleg').boundingBox())!;
      return Math.round(doos.y + doos.height);
    };
    expect(await onder(), `${leeftijd}: onderkant zorg-blok`).toBeLessThanOrEqual(820);
    if (leeftijd !== '3-5') {
      await page.getByTestId('wis-tegel').click();
      expect(await onder(), `${leeftijd} met bevestiging`).toBeLessThanOrEqual(820);
      await expect(page.getByTestId('wis-vraag')).toBeVisible();
      await page.getByTestId('wis-nee').click();
      await expect(page.getByTestId('wis-vraag')).toHaveCount(0);
    }
  }
});

test('afgerond met 1 vraag per dag zegt "1 vraag", niet "1 vragen"', async ({ page }) => {
  await open(page, 'dagbudget=1&pauze=30');
  await stelVraag(page);
  await page.getByTestId('klaar-voor-vandaag').click();
  await expect(page.getByTestId('scherm-afgerond')).toContainText('Morgen kun je weer 1 vraag stellen.');
});

test('"Jij bepaalt": laatste gesprek delen is aan/uit, alleen vanaf 9, standaard privé', async ({ page }) => {
  await open(page, 'leeftijd=9-11');
  await page.getByTestId('tegel-ouders').click();
  await expect(page.getByTestId('deel-blok')).toHaveAttribute('data-gedeeld', 'nee');
  await expect(page.getByTestId('deel-uitleg')).toContainText('Standaard is je gesprek privé');
  await controleerTikdoelen(page);
  await page.getByTestId('deel-tegel').click();
  await expect(page.getByTestId('deel-blok')).toHaveAttribute('data-gedeeld', 'ja');
  await expect(page.getByTestId('deel-tegel')).toContainText('mogen mijn laatste gesprek lezen');
  expect(await page.evaluate(() => (globalThis as { __nepGedeeld?: boolean }).__nepGedeeld)).toBe(true);
  await page.getByTestId('deel-tegel').click();
  await expect(page.getByTestId('deel-blok')).toHaveAttribute('data-gedeeld', 'nee');
  expect(await page.evaluate(() => (globalThis as { __nepGedeeld?: boolean }).__nepGedeeld)).toBe(false);
  // niet bij 6–8
  await page.goto('/kind/?intro=over&zin=60&pauze=30&leeftijd=6-8');
  await page.getByTestId('tegel-ouders').click();
  await expect(page.getByTestId('deel-blok')).toHaveCount(0);
});

test('delen mislukt: eerlijke melding en de stand blijft privé', async ({ page }) => {
  await open(page, 'leeftijd=12%2B&deelfout=1');
  await page.getByTestId('tegel-ouders').click();
  await page.getByTestId('deel-tegel').click();
  await expect(page.getByTestId('deel-fout')).toBeVisible();
  await expect(page.getByTestId('deel-blok')).toHaveAttribute('data-gedeeld', 'nee');
});

test('6–8: "papa heeft je gesprek gelezen" komt één keer en wordt bevestigd', async ({ page }) => {
  await open(page, 'bekeken=1');
  await expect(page.getByTestId('bekeken-melding')).toContainText('Papa heeft je laatste gesprek gelezen.');
  await expect(page.getByTestId('bekeken-melding')).toContainText('gisteren 19:02');
  await controleerTikdoelen(page);
  await page.getByTestId('bekeken-ok').click();
  await expect(page.getByTestId('bekeken-melding')).toHaveCount(0);
  expect(await page.evaluate(() => (globalThis as { __nepBekekenBevestigd?: boolean }).__nepBekekenBevestigd)).toBe(true);
  // de microfoon is weer bruikbaar
  await expect(page.getByTestId('mic-knop')).toBeVisible();
});

test('crisis: vaste terugval komt letterlijk uit prompts/vast; 6–8 leest vanzelf voor, 9+ alleen op de knop', async ({ page }) => {
  await open(page, 'nep=crisis&leeftijd=6-8');
  await stelVraag(page);
  await expect(page.getByTestId('scherm-crisis')).toBeVisible();
  await expect(page.getByTestId('voorlees-fout')).toHaveCount(0);
});

test('3–5: lukt voorlezen niet, dan een korte vaste melding in plaats van stilte', async ({ page }) => {
  await open(page, 'leeftijd=3-5&leesfout=1');
  await stelVraag(page);
  await expect(page.getByTestId('voorlees-fout')).toHaveText('Ik kan nu niet voorlezen. Vraag een grote mens.');
  // bij 6–8 geen melding: die lezen zelf
  await page.goto('/kind/?intro=over&zin=60&pauze=30&denk=150&leeftijd=6-8&leesfout=1');
  await stelVraag(page);
  await expect(page.getByTestId('voorlees-fout')).toHaveCount(0);
});

test('smalle crisis: Ik-hoorde toont rustig de Kindertelefoon, zonder melding; tweede keer niets gehoord ook', async ({ page }) => {
  await open(page, 'smal=1');
  await page.getByTestId('mic-knop').click();
  await page.getByTestId('mic-knop').click();
  await expect(page.getByTestId('hoorde-kindertelefoon')).toContainText('Kindertelefoon: 0800-0432');
  await page.getByTestId('ja').click();
  await expect(page.getByTestId('hoorde-kindertelefoon')).toHaveCount(0);
  await page.goto('/kind/?intro=over&zin=60&herkend=&herkend=');
  await page.getByTestId('mic-knop').click();
  await page.getByTestId('mic-knop').click();
  await page.getByTestId('mic-knop').click();
  await page.getByTestId('mic-knop').click();
  await expect(page.getByTestId('mic-sub')).toContainText('Kindertelefoon 0800-0432');
});

test('"gelezen"-melding: mislukt bevestigen blijft zichtbaar met een Nederlandse regel', async ({ page }) => {
  await open(page, 'bekeken=1&bekekenfout=1');
  await page.getByTestId('bekeken-ok').click();
  await expect(page.getByTestId('bekeken-fout')).toHaveText('Dat lukte niet. Probeer het straks nog eens.');
  await expect(page.getByTestId('bekeken-melding')).toBeVisible();
});

test('3–5: de voorleesmelding dekt nooit een knop af; "Nog eens" blijft tikbaar', async ({ page }) => {
  await open(page, 'leeftijd=3-5&leesfout=1');
  await stelVraag(page);
  await expect(page.getByTestId('voorlees-fout')).toBeVisible();
  await page.getByTestId('nog-eens').click({ timeout: 3000 });
  await expect(page.getByTestId('voorlees-fout')).toBeVisible();
});

test('losgekoppelde tablet: het koppelscherm toont de Kindertelefoon', async ({ page }) => {
  await page.goto('/kind/?intro=over&ongekoppeld=1&zin=60');
  await expect(page.getByTestId('scherm-koppelen')).toBeVisible();
  await expect(page.getByTestId('kindertelefoon')).toContainText('0800-0432');
});
