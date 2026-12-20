/// <reference lib="dom" />
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// De kind-UI schaalt nooit omlaag: op elke iPad is een tikdoel minstens 112 px, past het scherm niet dan scrolt het
// (QA UI-1). Gewone iPad 10,2" liggend en staand, 1024×768, en de ontwerpmaat.
const MATEN = [[1180, 820], [1080, 810], [810, 1080], [1024, 768]] as const;

async function tikdoelenEnRand(page: Page, wat: string, min = 112) {
  const dim = await page.evaluate(() => ({ b: document.documentElement.clientWidth, s: (document.querySelector('.bs') as HTMLElement).scrollWidth }));
  expect(dim.s, `${wat}: geen zijwaartse scroll`).toBeLessThanOrEqual(dim.b);
  for (const k of await page.locator('button:visible').all()) {
    const doos = await k.boundingBox();
    const naam = (await k.getAttribute('data-testid')) ?? (await k.innerText());
    expect(Math.min(doos!.width, doos!.height), `${wat}: tikdoel ${naam}`).toBeGreaterThanOrEqual(min);
  }
}

for (const [w, h] of MATEN) {
  test(`kind-UI op ${w}×${h}: tikdoelen ≥ 112 px, niets buiten beeld, Kindertelefoon blijft zichtbaar`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true });
    const page = await context.newPage();
    for (const leeftijd of ['3-5', '6-8', '12%2B']) {
      const wat = `${w}×${h} ${leeftijd}`;
      await page.goto(`/kind/?intro=over&zin=60&pauze=30&denk=150&leeftijd=${leeftijd}`);
      await page.getByTestId('scherm-start').waitFor();
      await tikdoelenEnRand(page, `${wat} start`);
      await page.getByTestId('mic-knop').click();
      await page.getByTestId('mic-knop').click();
      await tikdoelenEnRand(page, `${wat} ik-hoorde`);
      await page.getByTestId('ja').click();
      await page.getByTestId('nieuwe-vraag').waitFor();
      await tikdoelenEnRand(page, `${wat} antwoord`);
      await page.goto(`/kind/?intro=over&zin=60&leeftijd=${leeftijd}`);
      await page.getByTestId('tegel-ouders').click();
      await tikdoelenEnRand(page, `${wat} ouders`);
      const kt = await page.getByTestId('kindertelefoon').boundingBox();
      expect(kt!.y + kt!.height, `${wat}: Kindertelefoon in beeld`).toBeLessThanOrEqual(h);
    }
    await page.goto('/kind/?intro=over&nep=crisis&zin=60&leeftijd=6-8');
    await page.getByTestId('mic-knop').click();
    await page.getByTestId('mic-knop').click();
    await page.getByTestId('ja').click();
    await page.getByTestId('scherm-crisis').waitFor();
    await tikdoelenEnRand(page, `${w}×${h} crisis`);
    await context.close();
  });
}

// Telefoon (staand): tikdoelen minstens 64 px, niets zijwaarts, Kindertelefoon in beeld op het ouderscherm.
for (const [w, h] of [[375, 667], [390, 844]] as const) {
  test(`kind-UI op telefoon ${w}×${h}: tikdoelen ≥ 64 px, niets buiten beeld, Kindertelefoon blijft zichtbaar`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    for (const leeftijd of ['3-5', '6-8', '12%2B']) {
      const wat = `${w}×${h} ${leeftijd}`;
      await page.goto(`/kind/?intro=over&zin=60&pauze=30&denk=150&leeftijd=${leeftijd}`);
      await page.getByTestId('scherm-start').waitFor();
      await tikdoelenEnRand(page, `${wat} start`, 64);
      await page.getByTestId('mic-knop').click();
      await page.getByTestId('mic-knop').click();
      await tikdoelenEnRand(page, `${wat} ik-hoorde`, 64);
      await page.getByTestId('ja').click();
      await page.getByTestId('nieuwe-vraag').waitFor();
      await tikdoelenEnRand(page, `${wat} antwoord`, 64);
      await page.goto(`/kind/?intro=over&zin=60&leeftijd=${leeftijd}`);
      await page.getByTestId('tegel-ouders').click();
      await tikdoelenEnRand(page, `${wat} ouders`, 64);
      const kt = await page.getByTestId('kindertelefoon').boundingBox();
      expect(kt!.y + kt!.height, `${wat}: Kindertelefoon in beeld`).toBeLessThanOrEqual(h);
    }
    await context.close();
  });
}

// Tablet liggend met browserbalk (lager dan de ontwerpmaat): "Ja, klopt" en "Nog eens" staan zonder scrollen in beeld,
// ook bij een heel lange vraag.
for (const [w, h] of [[1280, 680], [1024, 600]] as const) {
  test(`Ik-hoorde en antwoord op tablet liggend ${w}×${h}: knoppen in beeld zonder scrollen`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true });
    const page = await context.newPage();
    await page.goto('/kind/?intro=over&zin=60&pauze=30&denk=150&leeftijd=9-12');
    await page.getByTestId('mic-knop').click();
    await page.getByTestId('mic-knop').click();
    await page.getByTestId('scherm-ikhoorde').waitFor();
    await page.getByTestId('gehoorde-vraag').evaluate((el) => {
      el.textContent = '“Waarom is de lucht blauw en waarom wordt hij dan soms helemaal oranje en rood als de zon ondergaat achter de huizen?”';
    });
    const scroll = await page.evaluate(() => { const bs = document.querySelector('.bs') as HTMLElement; return bs.scrollHeight - bs.clientHeight; });
    expect(scroll, 'geen scroll nodig').toBeLessThanOrEqual(0);
    for (const id of ['ja', 'nog-eens-hoorde']) {
      const doos = await page.getByTestId(id).boundingBox();
      expect(doos!.y + doos!.height, `${id} in beeld`).toBeLessThanOrEqual(h);
      expect(Math.min(doos!.width, doos!.height), `${id} tikdoel`).toBeGreaterThanOrEqual(112);
    }
    // Antwoord: ook daar staat de knoppenrij zonder scrollen in beeld.
    await page.getByTestId('ja').click();
    await page.getByTestId('nieuwe-vraag').waitFor();
    await page.getByTestId('antwoord-tekst').evaluate((el) => { el.textContent = (el.textContent ?? '').repeat(4); });
    const scrollA = await page.evaluate(() => { const bs = document.querySelector('.bs') as HTMLElement; return bs.scrollHeight - bs.clientHeight; });
    expect(scrollA, 'antwoord: geen scroll nodig').toBeLessThanOrEqual(0);
    for (const k of await page.locator('.rij button:visible').all()) {
      const doos = await k.boundingBox();
      expect(doos!.y + doos!.height, 'antwoordknop in beeld').toBeLessThanOrEqual(h);
    }
    await context.close();
  });
}
