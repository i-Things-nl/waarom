/// <reference lib="dom" />
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// Partnermodus (M7) tegen de nep: ouderflow op een telefoon (390 × 844), beheerscherm op desktop en telefoon.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, baseURL: process.env['WAAROM_E2E_PARTNER_URL'] ?? '' });

type Postvak = { __nepPostvak: { berichten: { aan: string; mailtitel: string; tekst: string; link: string }[] } };

async function laatsteMail(page: Page) {
  return page.evaluate(() => (window as unknown as Postvak).__nepPostvak.berichten.at(-1) ?? null);
}

/** "Open de link in de mail": de nep-mailer geeft een hash, hetzelfde als een tik op de knop in de e-mail. */
async function openLink(page: Page) {
  const mail = await laatsteMail(page);
  expect(mail, 'er is een mail verstuurd').not.toBeNull();
  await page.evaluate((l) => { location.hash = l; }, mail!.link);
}

async function startPartner(page: Page, params = 'account=nieuw') {
  const fouten: string[] = [];
  page.on('console', (b) => b.type() === 'error' && fouten.push(b.text()));
  page.on('pageerror', (f) => fouten.push(f.message));
  await page.goto(`/ouder/?modus=partner&pauze=0&${params}`);
  return fouten;
}

async function registreer(page: Page, email = 'ouder@voorbeeld.nl') {
  await page.getByTestId('beginnen').click();
  await page.getByTestId('email').fill(email);
  await page.getByTestId('stuur-link').click();
  await expect(page.getByTestId('scherm-check-mail')).toBeVisible();
  await openLink(page);
}

test('partnerflow: welkom → magic link → passkey → toestemming → herstelkaart → OpenRouter → kind → dashboard', async ({ page }) => {
  const fouten = await startPartner(page, 'account=nieuw&partnernaam=Bibliotheek%20Zuid');
  await expect(page.getByTestId('partner-merk')).toContainText('Bibliotheek Zuid');
  await expect(page.getByTestId('scherm-welkom')).toContainText('Een computerprogramma, geen vriendje.');

  await page.getByTestId('beginnen').click();
  await expect(page.getByTestId('stuur-link')).toBeDisabled();
  await page.getByTestId('email').fill('geen-adres');
  await expect(page.getByTestId('stuur-link')).toBeDisabled();
  await page.getByTestId('email').fill('ouder@voorbeeld.nl');
  await page.getByTestId('stuur-link').click();
  await expect(page.getByTestId('mail-uitleg')).toContainText('Als dit adres bekend is, ontvang je binnen een paar minuten een link');
  await expect(page.getByTestId('opnieuw-sturen')).toBeDisabled();

  // de e-mail: onderwerp en tekst volgens §8.2, zonder kindnamen of gesprekken
  const mail = await laatsteMail(page);
  expect(mail!.mailtitel).toBe('Je inloglink voor Waarom');
  expect(mail!.tekst).toContain('De link werkt 15 minuten en maar één keer.');
  expect(mail!.tekst).not.toMatch(/gesprek|Sam|Noor|kind/i);

  await openLink(page);
  await expect(page.getByTestId('scherm-ingelogd')).toBeVisible();
  await page.getByTestId('passkey-doen').click();
  await page.getByTestId('voornaam').fill('Mama');
  await page.getByTestId('voornaam-verder').click();

  await expect(page.getByTestId('scherm-toestemming')).toContainText('Bibliotheek Zuid verwerkt de vragen');
  await expect(page.getByTestId('privacy-versie')).toContainText(/versie \d{4}-\d{2}-\d{2}/);
  await page.getByTestId('vink-gezag').check();
  await page.getByTestId('vink-toestemming').check();
  await page.getByTestId('toestemming-geven').click();

  // herstelkaart eerst: S ontstaat op deze telefoon, vóór AI en tablet; "kwijt is kwijt" vooraf, dan de kaart met controle
  await expect(page.getByTestId('kwijt-is-kwijt')).toHaveText('Kwijt is kwijt.');
  await expect(page.getByTestId('herstel-verder')).toBeDisabled();
  await page.getByTestId('vink-kwijt').check();
  await page.getByTestId('herstel-verder').click();
  await expect(page.getByTestId('herstelsleutel').locator('span')).toHaveCount(8);
  await expect(page.getByTestId('kaart')).toContainText('Herstelkaart Waarom');
  await expect(page.getByTestId('kaart')).not.toContainText(/kopieer/i);
  await page.getByTestId('groep3').fill('XXXX');
  await page.getByTestId('groep6').fill('YYYY');
  await page.getByTestId('bewaard-kaart').click();
  await expect(page.getByTestId('herstel-fout')).toBeVisible();
  await page.getByTestId('groep3').fill('e5f6');
  await page.getByTestId('groep6').fill('M1N2');
  await page.getByTestId('bewaard-kaart').click();

  // uitleg vooraf, dan OpenRouter (OAuth, terugkeer met een code), dan de grens met vervaldatum
  await expect(page.getByTestId('scherm-ai-uitleg')).toContainText('Bibliotheek Zuid bewaart je sleutel versleuteld');
  await expect(page.getByTestId('scherm-ai-uitleg')).toContainText('alleen voor volwassenen');
  await expect(page.getByTestId('ai-verder')).toBeDisabled();
  await page.getByTestId('vink-ai-gelezen').check();
  await page.getByTestId('ai-verder').click();
  await expect(page.getByTestId('scherm-ai-limiet')).toBeVisible();
  await expect(page.getByTestId('limiet-10')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('vervaldatum')).toContainText(/werkt tot \d{1,2} \p{L}+ \d{4}/u);
  await page.getByTestId('verval-24').click();
  await page.getByTestId('verval-12').click();
  await page.getByTestId('limiet-geen').click();
  await expect(page.getByTestId('geen-limiet-waarschuwing')).toBeVisible();
  await expect(page.getByTestId('koppelen')).toBeDisabled();
  await page.getByTestId('limiet-10').click();
  await page.getByTestId('koppelen').click();

  // onboarding; toestemming per kind direct na de bijnaam
  await page.getByTestId('bijnaam').fill('Sam');
  await page.getByTestId('onb-verder').click();
  await expect(page.locator('h1')).toHaveText('Toestemming voor Sam');
  await expect(page.getByTestId('scherm-toestemming')).toContainText('Privacyverklaring voor Sam (in kindertaal)');
  await expect(page.getByTestId('toestemming-geven')).toBeDisabled();
  await page.getByTestId('vink-gezag').check();
  await page.getByTestId('vink-toestemming').check();
  await page.getByTestId('toestemming-geven').click();
  for (const n of [2, 3, 4, 5]) {
    await expect(page.getByTestId(`onb-${n}`)).toBeVisible();
    if (n < 5) await page.getByTestId('onb-verder').click();
  }
  await expect(page.getByTestId('gekoppeld')).toBeVisible();
  // Partner: na het koppelen zet de telefoon de sleutels van de tablet klaar (relais)
  await expect(page.getByTestId('relais-klaar')).toBeVisible();
  await page.getByTestId('onb-klaar').click();

  await expect(page.getByTestId('dashboard')).toBeVisible();
  await expect(page.getByTestId('tab-k11')).toContainText('Sam');
  expect(fouten).toEqual([]);
});

test('magic link: hetzelfde antwoord voor een bekend en een onbekend adres', async ({ page }) => {
  const tekst: string[] = [];
  for (const account of ['nieuw', 'bekend']) {
    await startPartner(page, `account=${account}`);
    await page.getByTestId('heb-account').click();
    await page.getByTestId('email').fill('wie@voorbeeld.nl');
    await page.getByTestId('stuur-link').click();
    tekst.push(await page.getByTestId('scherm-check-mail').innerText());
  }
  expect(tekst[0]).toBe(tekst[1]);
  expect(tekst[0]).not.toMatch(/bestaat al|onbekend|geen account/i);
});

test('magic link: verlopen, al gebruikt en te vaak aangevraagd', async ({ page }) => {
  await startPartner(page);
  await page.evaluate(() => { location.hash = '#inlog=verlopen'; });
  await expect(page.getByTestId('link-fout-tekst')).toHaveText('Deze link werkt niet meer. Vraag een nieuwe aan.');

  await startPartner(page);
  await registreer(page);
  await expect(page.getByTestId('scherm-ingelogd')).toBeVisible();
  await openLink(page); // dezelfde link nog een keer
  await expect(page.getByTestId('link-fout-tekst')).toContainText('al gebruikt');
  await page.getByTestId('nieuwe-link').click();
  for (let i = 0; i < 2; i++) {
    await page.getByTestId('email').fill('ouder@voorbeeld.nl');
    await page.getByTestId('stuur-link').click();
    await expect(page.getByTestId('scherm-check-mail')).toBeVisible();
    await page.getByTestId('ander-adres').click();
  }
  await page.getByTestId('email').fill('ouder@voorbeeld.nl');
  await page.getByTestId('stuur-link').click();
  await expect(page.getByTestId('link-te-vaak')).toContainText('Je kunt over 1 minuut opnieuw een link vragen');
});

test('opnieuw sturen wordt actief na de wachttijd', async ({ page }) => {
  await startPartner(page, 'wacht=1');
  await page.getByTestId('beginnen').click();
  await page.getByTestId('email').fill('ouder@voorbeeld.nl');
  await page.getByTestId('stuur-link').click();
  await expect(page.getByTestId('opnieuw-sturen')).toBeEnabled({ timeout: 4000 });
  await page.getByTestId('opnieuw-sturen').click();
  await expect(page.getByTestId('opnieuw-verstuurd')).toBeVisible();
});

test('passkey niet beschikbaar: duidelijke melding, inloggen blijft kunnen via een link', async ({ page }) => {
  await startPartner(page, 'passkey=niet');
  await registreer(page);
  await page.getByTestId('passkey-doen').click();
  await expect(page.getByTestId('passkey-niet')).toContainText('je kunt altijd een inloglink gebruiken');
  await page.getByTestId('passkey-verder').click();
  await expect(page.getByTestId('scherm-voornaam')).toBeVisible();
});

test('toestemming per kind intrekken en opnieuw geven; nieuwe privacyverklaring vraagt bevestiging', async ({ page }) => {
  await startPartner(page, 'account=bekend&privacy=nieuw');
  await page.getByTestId('heb-account').click();
  await page.getByTestId('email').fill('ouder@voorbeeld.nl');
  await page.getByTestId('stuur-link').click();
  await openLink(page);
  await page.getByTestId('passkey-later').click();
  await expect(page.getByTestId('dashboard')).toBeVisible();
  await expect(page.getByTestId('banner-privacy')).toContainText('De privacyverklaring is veranderd');
  await page.getByTestId('privacy-bevestig').click();
  await expect(page.getByTestId('banner-privacy')).toHaveCount(0);

  await page.getByTestId('naar-instellingen').click();
  await expect(page.getByTestId('toestemming-k1')).toContainText('versie 2027-01-15');
  await page.getByTestId('intrek-k1').click();
  await page.getByTestId('intrek-ja-k1').click();
  await expect(page.getByTestId('toestemming-k1')).toContainText('Waarom staat stil voor dit kind');
  await page.getByTestId('terug').click();
  await expect(page.getByTestId('banner-toestemming')).toContainText('Waarom staat stil voor Sam');
  await page.getByTestId('toestemming-opnieuw').click();
  await expect(page.getByTestId('banner-toestemming')).toHaveCount(0);
});

test('verwijderen in partnermodus: tekst over de server en optioneel sleutel intrekken', async ({ page }) => {
  await startPartner(page, 'account=bekend&partnernaam=Bibliotheek%20Zuid');
  await page.getByTestId('heb-account').click();
  await page.getByTestId('email').fill('ouder@voorbeeld.nl');
  await page.getByTestId('stuur-link').click();
  await openLink(page);
  await page.getByTestId('passkey-later').click();
  await page.getByTestId('naar-instellingen').click();
  await page.getByTestId('verwijder-start').click();
  const m = page.getByTestId('verwijder-modaal');
  await expect(m).toContainText('op de server van Bibliotheek Zuid');
  await expect(m).toContainText('Gesprekken die op de tablet staan, blijven daar');
  await expect(page.getByTestId('ook-sleutel')).toBeChecked();
  await page.getByTestId('naar-herstel').scrollIntoViewIfNeeded();
  await page.getByTestId('naar-herstel').click();
  // Partner: de bestaande kaart opnieuw tonen (geen nieuwe S), niet de uitleg van een nieuwe kaart
  await expect(page.getByTestId('scherm-herstelkaart')).toBeVisible();
  await expect(page.getByTestId('herstelsleutel').locator('span')).toHaveCount(8);
});

test('welkom: waar de gegevens staan, de hele privacyverklaring vóór het inloggen, en geen demomelding op een gewone server', async ({ page }) => {
  const fouten = await startPartner(page);
  const waar = page.getByTestId('waar-staat-wat');
  await expect(waar).toContainText('Op de tablet van je kind');
  await expect(waar).toContainText('Op je eigen telefoon');
  await expect(waar).toContainText('Op deze server');
  await expect(waar).toContainText('Bij de AI-dienst, via je eigen account');
  await expect(waar).toContainText('De server kan ze niet lezen.');
  await expect(page.getByTestId('demo-melding')).toHaveCount(0);
  await expect(page.getByTestId('bron-link')).toHaveCount(0);
  // de knoppen om te beginnen staan boven de uitleg
  const begin = (await page.getByTestId('beginnen').boundingBox())!;
  expect(begin.y).toBeLessThan((await waar.boundingBox())!.y);

  await page.getByTestId('naar-privacy').click();
  await expect(page.getByTestId('privacy-ouders')).toContainText('Welke gegevens wij bewaren');
  await page.getByTestId('terug').click();
  await expect(page.getByTestId('scherm-welkom')).toBeVisible();
  expect(fouten).toEqual([]);
});

test('welkom op een demoserver: demo, eigen risico, geen rechten, en een link naar de broncode', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await startPartner(page, 'account=nieuw&demo=1&bron=https://code.example/waarom');
  const demo = page.getByTestId('demo-melding');
  await expect(demo).toContainText('Dit is een demo');
  await expect(demo).toContainText('partneromgeving');
  await expect(demo).toContainText('op eigen risico');
  await expect(demo).toContainText('geen rechten aan ontlenen');
  await expect(demo).toContainText('zelf te installeren');
  for (const link of await page.getByTestId('bron-link').all()) {
    await expect(link).toHaveAttribute('href', 'https://code.example/waarom');
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  await expect(page.getByTestId('bron-link')).toHaveCount(2);
  // de melding staat boven de knop om te beginnen, en niets loopt over op een smalle telefoon
  expect((await demo.boundingBox())!.y).toBeLessThan((await page.getByTestId('beginnen').boundingBox())!.y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('partnerschermen: geen horizontale overloop en tikdoelen van 44 px op 360 px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await startPartner(page);
  const controleer = async (waar: string) => {
    const r = await page.evaluate(() => ({ b: document.documentElement.scrollWidth, w: window.innerWidth }));
    expect(r.b, `${waar} overloop`).toBeLessThanOrEqual(r.w);
    for (const k of await page.locator('button:visible').all()) {
      const d = await k.boundingBox();
      expect(d && d.height >= 44 && d.width >= 44, `${waar}: ${(await k.innerText()) || 'knop'}`).toBe(true);
    }
  };
  await controleer('welkom');
  await page.getByTestId('beginnen').click();
  await controleer('e-mail');
  await page.getByTestId('email').fill('ouder@voorbeeld.nl');
  await page.getByTestId('stuur-link').click();
  await controleer('check je mail');
  await openLink(page);
  await controleer('ingelogd');
  await page.getByTestId('passkey-later').click();
  await controleer('voornaam');
  await page.getByTestId('voornaam-verder').click();
  await page.getByTestId('vink-gezag').check();
  await page.getByTestId('vink-toestemming').check();
  await controleer('toestemming');
  await page.getByTestId('toestemming-geven').click();
  await controleer('AI-uitleg');
});

// ---------------------------------------------------------------------------------------------------------
// Beheerscherm

test.describe('beheer', () => {
  test.use({ viewport: { width: 1200, height: 800 } });

  const verbod = /gesprek|kind(?!eren)|onderwerp|bijnaam|melding(?!en)|sleutelwaarde|api-sleutel/i;

  test('inloggen als beheerder met magic link', async ({ page }) => {
    await page.goto('/beheer/?ingelogd=nee&pauze=0');
    await expect(page.getByTestId('beheer-login')).toBeVisible();
    await page.getByTestId('beheer-email').fill('beheer@voorbeeld.nl');
    await page.getByTestId('beheer-stuur-link').click();
    await expect(page.getByTestId('beheer-check-mail')).toContainText('Als dit adres bekend is');
    await openLink(page);
    await expect(page.getByTestId('beheer-nav')).toBeVisible();
    await page.evaluate(() => { location.hash = '#inlog=verlopen'; });
  });

  test('de beheerder ziet nooit gesprekken, kinderen of sleutels: geen route, tab of veld', async ({ page }) => {
    await page.goto('/beheer/?pauze=0');
    await expect(page.getByTestId('beheer-overzicht')).toBeVisible();
    const nav = await page.getByTestId('beheer-nav').locator('a').allInnerTexts();
    expect(nav).toEqual(['Overzicht', 'Gezinnen', 'Koppelingen en modellen', 'Huisstijl', 'E-mail', 'Bewaartermijnen', 'Incident', 'Partnerpakket']);
    // een onbekende route (ook de verboden namen) valt terug op het overzicht
    for (const h of ['gesprekken', 'kinderen', 'sleutels', 'meldingen', 'onderwerpen']) {
      await page.evaluate((x) => { location.hash = `#${x}`; }, h);
      await expect(page.getByTestId('beheer-overzicht'), h).toBeVisible();
    }
    // door alle onderdelen: geen kindnamen of -inhoud, geen invoer voor gesprekken of sleutels
    for (const r of ['overzicht', 'gezinnen', 'koppelingen', 'huisstijl', 'email', 'bewaartermijnen', 'incident', 'partnerpakket']) {
      await page.evaluate((x) => { location.hash = `#${x}`; }, r);
      await expect(page.getByTestId(`beheer-${r}`)).toBeVisible();
      const tekst = await page.getByTestId(`beheer-${r}`).innerText();
      expect(tekst, `tekst van ${r}`).not.toMatch(/\b(Sam|Noor)\b/);
      const velden = await page.getByTestId(`beheer-${r}`).locator('input, textarea, select').evaluateAll((els) => els.map((e) => `${e.id} ${e.getAttribute('name') ?? ''} ${e.getAttribute('data-testid') ?? ''} ${e.getAttribute('aria-label') ?? ''}`));
      for (const v of velden) expect(v, `veld in ${r}`).not.toMatch(verbod);
    }
    await expect(page.getByTestId('beheer-voet')).toHaveText('Als beheerder zie je nooit gesprekken, kinderen of AI-sleutels.');
  });

  test('overzicht toont tellingen en geen bedragen per gezin', async ({ page }) => {
    await page.goto('/beheer/?pauze=0');
    await expect(page.getByTestId('tegel-gezinnen')).toContainText('2 actief · 1 geblokkeerd');
    await expect(page.getByTestId('tegel-verbruik')).toContainText('1840');
    expect(await page.getByTestId('beheer-overzicht').innerText()).not.toContain('€');
  });

  test('gezinnen: gemaskeerd e-mailadres, tonen schrijft een auditregel, blokkeren, verwijderen met id', async ({ page }) => {
    await page.goto('/beheer/?pauze=0#gezinnen');
    const tabel = page.getByTestId('gezinnen-tabel');
    await expect(tabel).toContainText('j***@voorbeeld.nl');
    expect(await tabel.innerText()).not.toMatch(/jan@voorbeeld/);
    await page.getByTestId('zoek').fill('G-2M');
    await expect(page.getByTestId('gezin-G-2MXD')).toBeVisible();
    await expect(page.getByTestId('gezin-G-7K3Q')).toHaveCount(0);
    await page.getByTestId('zoek').fill('');

    await page.getByTestId('open-G-7K3Q').click();
    await expect(page.getByTestId('gezin-email')).toHaveText('E-mail: j***@voorbeeld.nl');
    await expect(page.getByTestId('audit-regel')).toHaveCount(0);
    await page.getByTestId('toon-email').click();
    await expect(page.getByTestId('gezin-email')).toHaveText('E-mail: jan@voorbeeld.nl');
    await expect(page.getByTestId('audit-regel')).toContainText('E-mailadres van gezin G-7K3Q getoond');

    await page.getByTestId('blokkeer').click();
    await expect(page.getByTestId('gezin-status')).toHaveText('Status: geblokkeerd');
    await page.getByTestId('blokkeer').click();
    await expect(page.getByTestId('gezin-status')).toHaveText('Status: actief');

    await page.getByTestId('verwijder-gezin').click();
    await expect(page.getByTestId('gezin-verwijder-modaal')).toContainText('De gesprekken staan op de tablet van het gezin en blijven daar staan');
    await page.getByTestId('verwijder-id').fill('G-VERKEERD');
    await page.getByTestId('verwijder-gezin-ja').click();
    await expect(page.getByTestId('verwijder-id-fout')).toBeVisible();
    await page.getByTestId('verwijder-id').fill('G-7K3Q');
    await page.getByTestId('verwijder-gezin-ja').click();
    await expect(page.getByTestId('gezin-G-7K3Q')).toHaveCount(0);
    await expect(page.getByTestId('gezin-G-2MXD')).toBeVisible();
  });

  test('koppelingen en modellen: de zdr-regel is vast en niet aan te passen', async ({ page }) => {
    await page.goto('/beheer/?pauze=0#koppelingen');
    await expect(page.getByTestId('koppeling-openrouter')).toBeChecked();
    await page.getByTestId('model-mistral-small').check();
    await page.getByTestId('bewaar-koppelingen').click();
    await expect(page.getByTestId('koppelingen-bewaard')).toBeVisible();
    const regel = page.getByTestId('zdr-regel');
    await expect(regel).toContainText('zdr: true');
    await expect(regel).toContainText('data_collection: "deny"');
    await expect(regel.locator('input, button')).toHaveCount(0);
  });

  test('huisstijl: naam en logo, te groot of verkeerd type wordt geweigerd', async ({ page }) => {
    await page.goto('/beheer/?pauze=0#huisstijl');
    await page.getByTestId('huisstijl-naam').fill('Bibliotheek Noord');
    const klein = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
    await page.getByTestId('huisstijl-logo').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: klein });
    await expect(page.getByTestId('logo-voorbeeld')).toBeVisible();
    await page.getByTestId('bewaar-huisstijl').click();
    await expect(page.getByTestId('huisstijl-bewaard')).toBeVisible();
    await page.getByTestId('huisstijl-logo').setInputFiles({ name: 'groot.png', mimeType: 'image/png', buffer: Buffer.alloc(201_000) });
    await expect(page.getByTestId('huisstijl-fout')).toContainText('maximaal 200 kB');
    await page.getByTestId('huisstijl-logo').setInputFiles({ name: 'x.gif', mimeType: 'image/gif', buffer: Buffer.alloc(100) });
    await expect(page.getByTestId('huisstijl-fout')).toContainText('PNG, JPEG of WebP');
    await page.getByTestId('huisstijl-logo').setInputFiles({ name: 'x.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>') });
    await expect(page.getByTestId('huisstijl-fout')).toContainText('PNG, JPEG of WebP');
    await expect(page.getByTestId('huisstijl-domein')).toHaveText('waarom.voorbeeld.nl');
  });

  test('privacyverklaring: rode regel zolang de gegevens leeg zijn, weg na invullen', async ({ page }) => {
    await page.goto('/beheer/?pauze=0#huisstijl');
    await expect(page.getByTestId('privacy-leeg')).toContainText('Vul de gegevens voor de privacyverklaring in');
    await page.getByTestId('privacy-adres').fill('Markt 1, Zuid');
    await page.getByTestId('privacy-contact').fill('privacy@zuid.nl');
    await page.getByTestId('privacy-links').fill('zuid.nl/privacy');
    await page.getByTestId('privacy-contactBibliotheek').fill('088 123 45 67');
    await page.getByTestId('bewaar-privacy').click();
    await expect(page.getByTestId('privacy-bewaard')).toBeVisible();
    await page.getByTestId('nav-overzicht').click();
    await expect(page.getByTestId('privacy-leeg')).toHaveCount(0);
  });

  test('e-mail: het wachtwoord is nooit terug te lezen en de testmail meldt de uitkomst', async ({ page }) => {
    await page.goto('/beheer/?pauze=0#email');
    await expect(page.getByTestId('smtp-ww')).toHaveValue('');
    await expect(page.getByTestId('smtp-ww')).toHaveAttribute('type', 'password');
    await page.getByTestId('testmail').click();
    await expect(page.getByTestId('testmail-uitkomst')).toContainText('Gelukt');
    await page.getByTestId('smtp-host').fill('smtp.kapot.example');
    await page.getByTestId('testmail').click();
    await expect(page.getByTestId('testmail-uitkomst')).toContainText('De mailserver antwoordt niet');
    await page.getByTestId('smtp-ww').fill('geheim');
    await page.getByTestId('bewaar-smtp').click();
    await expect(page.getByTestId('smtp-ww')).toHaveValue('');
  });

  test('bewaartermijnen: korter mag, langer niet', async ({ page }) => {
    await page.goto('/beheer/?pauze=0#bewaartermijnen');
    await page.getByTestId('termijn-meldingen').fill('60');
    await page.getByTestId('bewaar-termijnen').click();
    await expect(page.getByTestId('termijnen-bewaard')).toBeVisible();
    await page.getByTestId('termijn-meldingen').fill('120');
    await page.getByTestId('bewaar-termijnen').click();
    await expect(page.getByTestId('termijn-fout')).toContainText('Korter mag, langer niet');
  });

  test('incident: voorbeeld, aantal ontvangers en bevestiging met WAARSCHUW', async ({ page }) => {
    await page.goto('/beheer/?pauze=0#incident');
    const knop = page.getByTestId('incident-verstuur');
    await expect(page.getByTestId('incident-aantal')).toContainText('2 gezinnen');
    await expect(knop).toBeDisabled();
    await page.getByTestId('incident-wat').fill('Een back-up van de server is mogelijk gelekt.');
    await expect(knop).toBeDisabled();
    await page.getByTestId('incident-bev').fill('waarschuw');
    await expect(knop).toBeDisabled();
    await page.getByTestId('incident-bev').fill('WAARSCHUW');
    await expect(knop).toBeEnabled();
    await expect(page.getByTestId('incident-voorbeeld')).toContainText('Belangrijk: trek je OpenRouter-sleutel in');
    await expect(page.getByTestId('incident-voorbeeld')).toContainText('Een back-up van de server is mogelijk gelekt.');
    await knop.click();
    await expect(page.getByTestId('incident-status')).toContainText('Verstuurd aan 2 gezinnen');
    // alleen actie 1 staat in M7 in het scherm
    await expect(page.getByTestId('beheer-incident')).not.toContainText('WIS SLEUTELS');
  });

  test('beheer past op een telefoon zonder horizontale overloop', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const r of ['overzicht', 'gezinnen', 'koppelingen', 'huisstijl', 'email', 'bewaartermijnen', 'incident', 'partnerpakket']) {
      await page.goto(`/beheer/?pauze=0#${r}`);
      await expect(page.getByTestId(`beheer-${r}`)).toBeVisible();
      const x = await page.evaluate(() => ({ b: document.documentElement.scrollWidth, w: window.innerWidth }));
      expect(x.b, r).toBeLessThanOrEqual(x.w);
    }
  });
});

async function loginBekend(page: Page, params: string) {
  await startPartner(page, `account=bekend&${params}`);
  await page.getByTestId('heb-account').click();
  await page.getByTestId('email').fill('ouder@voorbeeld.nl');
  await page.getByTestId('stuur-link').click();
  await openLink(page);
  await page.getByTestId('passkey-later').click();
  await expect(page.getByTestId('dashboard')).toBeVisible();
}

test('beveiligingsbanner (r2-B1): e-maillink en gewijzigde AI-koppeling zichtbaar; "Ja, dat was ik" haalt hem weg; intrekken kan vanuit de banner', async ({ page }) => {
  await loginBekend(page, 'beveiliging=1');
  const banner = page.getByTestId('banner-beveiliging');
  await expect(banner).toContainText('Er is ingelogd met een e-maillink');
  await expect(banner).toContainText('De AI-koppeling is gewijzigd');
  await page.getByTestId('beveiliging-ja').click();
  await expect(banner).toHaveCount(0);
});

test('beveiligingsbanner (r2-nacontrole): een login van deze sessie zelf blijft staan tot een ander apparaat hem bevestigt; zonder push staat dat erbij', async ({ page }) => {
  await loginBekend(page, 'beveiliging=elders&push=uit');
  const banner = page.getByTestId('banner-beveiliging');
  await expect(page.getByTestId('beveiliging-ander-apparaat')).toContainText('Je deed dit op dit toestel, dus hier kun je de melding alleen verbergen.');
  await expect(page.getByTestId('beveiliging-push-uit')).toHaveText('Meldingen staan uit op dit apparaat, dus je hoort dit niet meteen. Zet ze aan bij Instellingen.');
  // "Ja, dat was ik" bevestigt alleen de koppeling; de e-maillink blijft.
  await page.getByTestId('beveiliging-ja').click();
  await expect(page.getByTestId('beveiliging-koppeling')).toHaveCount(0);
  await expect(banner).toContainText('Er is ingelogd met een e-maillink');
  await expect(page.getByTestId('beveiliging-ja')).toHaveCount(0);
  // Wat deze sessie niet mag bevestigen, kan de ouder hier wel verbergen (alleen op dit toestel).
  await page.getByTestId('beveiliging-verberg').click();
  await expect(banner).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('waarom.beveiliging.verborgen'))).toContain('inloglink|');
});

test('beveiligingsbanner: met push aan geen push-zin', async ({ page }) => {
  await loginBekend(page, 'beveiliging=1');
  await expect(page.getByTestId('banner-beveiliging')).toBeVisible();
  await expect(page.getByTestId('beveiliging-push-uit')).toHaveCount(0);
  await expect(page.getByTestId('beveiliging-ander-apparaat')).toHaveCount(0);
});

test('beveiligingsbanner: "Sleutel intrekken" trekt in en wist de banner', async ({ page }) => {
  await loginBekend(page, 'beveiliging=1');
  await page.getByTestId('beveiliging-intrek').click();
  await expect(page.getByTestId('banner-beveiliging')).toHaveCount(0);
  await expect(page.getByTestId('dashboard')).toBeVisible();
  await expect(page.getByTestId('ai-status')).toHaveCount(0);
});

test('inloggen met een e-maillink: uitzetten kan met een passkey, zonder passkey eerst uitleg (r2-B1)', async ({ page }) => {
  await loginBekend(page, '');
  await page.getByTestId('naar-instellingen').click();
  const vink = page.getByTestId('inloglink-aan');
  await expect(vink).toBeChecked();
  await vink.uncheck();
  await expect(page.getByTestId('inloglink-kaart')).toContainText('staat uit');
  await vink.check();
  await expect(page.getByTestId('inloglink-kaart')).toContainText('staat aan');
});

test('inloggen met een e-maillink zonder passkey: knop uit, uitleg erbij', async ({ page }) => {
  await loginBekend(page, 'passkey=niet');
  await page.getByTestId('naar-instellingen').click();
  await expect(page.getByTestId('inloglink-aan')).toBeDisabled();
  await expect(page.getByTestId('inloglink-eerst-passkey')).toBeVisible();
});

test('herstelkaart kwijt op een nieuwe telefoon: uitleg, uitloggen kan, beheerder maakt een nieuwe kaart en komt verder', async ({ page }) => {
  const fouten = await startPartner(page, 'account=bekend&kaart=nee');
  await page.getByTestId('heb-account').click();
  await page.getByTestId('email').fill('ouder@voorbeeld.nl');
  await page.getByTestId('stuur-link').click();
  await openLink(page);
  await page.getByTestId('passkey-later').click();
  await expect(page.getByTestId('scherm-kaart-invoer')).toBeVisible();
  await expect(page.getByTestId('kaart-uitloggen')).toBeVisible();
  await page.getByTestId('kaart-kwijt').click();
  const kwijt = page.getByTestId('scherm-kaart-kwijt');
  await expect(kwijt).toContainText('Instellingen → Herstelkaart bekijken');
  await expect(kwijt).toContainText('Alle tablets worden ontkoppeld');
  await expect(page.getByTestId('vernieuw-kaart')).toBeDisabled();
  // terug naar het intypen kan
  await page.getByRole('button', { name: /terug/i }).first().click();
  await expect(page.getByTestId('scherm-kaart-invoer')).toBeVisible();
  await page.getByTestId('kaart-kwijt').click();
  await page.getByTestId('vink-vernieuw').check();
  await page.getByTestId('vernieuw-kaart').click();
  await page.getByTestId('vink-kwijt').check();
  await page.getByTestId('herstel-verder').click();
  await expect(page.getByTestId('herstelsleutel').locator('span')).toHaveCount(8);
  await page.getByTestId('groep3').fill('E5F6');
  await page.getByTestId('groep6').fill('M1N2');
  await page.getByTestId('bewaard-kaart').click();
  await expect(page.getByTestId('scherm-kaart-invoer')).toHaveCount(0);
  await expect(page.getByTestId('naar-instellingen')).toBeVisible();
  // Instellingen: passkey maken, kaart vernieuwen en uitloggen zijn te vinden
  await page.getByTestId('naar-instellingen').click();
  await expect(page.getByTestId('passkey-maken')).toBeVisible();
  await expect(page.getByTestId('naar-kaart-vernieuw')).toBeVisible();
  await expect(page.getByTestId('uitloggen')).toBeVisible();
  expect(fouten).toEqual([]);
});

