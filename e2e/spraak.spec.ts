/// <reference lib="dom" />
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { devices, expect, test as basis } from '@playwright/test';
import type { Page } from '@playwright/test';

// Nep-microfoon (Chromium): een WAV met 300 ms stilte, 1,2 s "spraak" (toon) en daarna 20 s stilte. Chromium begint het bestand bij elke
// nieuwe opname opnieuw (`%noloop`: zonder herhaling), zodat de stiltedetectie echt afloopt. Eigen browser per test houdt dat los van andere tests.
function maakMicWav(segmenten: [number, number][]): string {
  const sr = 16_000;
  const n = segmenten.reduce((a, [ms]) => a + Math.round((sr * ms) / 1000), 0);
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  let i = 0;
  for (const [ms, amp] of segmenten) {
    for (let k = 0; k < Math.round((sr * ms) / 1000); k++, i++) buf.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 220 * k) / sr) * amp * 32767), 44 + i * 2);
  }
  const pad = join(mkdtempSync(join(tmpdir(), 'waarom-mic-')), 'spraak.wav');
  writeFileSync(pad, buf);
  return pad;
}
const MIC = {
  spraak: maakMicWav([[300, 0], [1200, 0.35], [20_000, 0]]),
  stil: maakMicWav([[20_000, 0]]),
};
const { defaultBrowserType: _w, ...iPad } = devices['iPad (gen 7)'];

const test = basis.extend<{ mic: 'spraak' | 'stil' }>({
  mic: ['spraak', { option: true }],
  page: async ({ playwright, baseURL, mic }, use) => {
    const browser = await playwright.chromium.launch({
      args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-audio-capture=${MIC[mic]}%noloop`],
    });
    const context = await browser.newContext({ ...iPad, viewport: { width: 1180, height: 820 }, baseURL: baseURL ?? 'http://127.0.0.1:4173', permissions: ['microphone'] });
    await use(await context.newPage());
    await browser.close();
  },
});

// Echte opname en echt afspelen in de browser (?mic=echt), tegen Chromium's nep-microfoon (zie playwright.config.ts:
// 0,3 s stilte, 1,2 s "spraak", daarna stilte) en een nep-server voor spraak-naar-tekst en de stem.
// Een echte iPad blijft "wacht op ouder": hier wordt alleen de browserlogica bewezen.

type NepLog = { verstuurd: { mime: string; bytes: number }[]; opgehaald: { zin: string; langzaam: boolean }[] };
type Win = { __nepSpraak: NepLog; __streams: MediaStream[] };

async function open(page: Page, params = '') {
  const fouten: string[] = [];
  page.on('console', (b) => b.type() === 'error' && fouten.push(b.text()));
  page.on('pageerror', (f) => fouten.push(f.message));
  // Houd de microfoonstreams bij, zodat we kunnen controleren dat de microfoon na de opname dichtgaat.
  await page.addInitScript(() => {
    const w = window as unknown as Win;
    w.__streams = [];
    const gum = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (c) => {
      const s = await gum(c);
      w.__streams.push(s);
      return s;
    };
  });
  await page.goto(`/kind/?intro=over&mic=echt&haal=20&woord=70&denk=150&pauze=30${params ? `&${params}` : ''}`);
  await expect(page.getByTestId('scherm-start')).toBeVisible();
  return fouten;
}

const log = (page: Page) => page.evaluate(() => (window as unknown as Win).__nepSpraak);
const stand = (page: Page) => page.getByTestId('mic');

test('tik → luistert (< 0,1 s) → vanzelf stoppen na stilte → "Ik hoorde" → denkt na (< 1 s) → voorlezen per zin', async ({ page }) => {
  const fouten = await open(page, 'herkend=Waarom is de lucht blauw?');
  await expect(stand(page)).toHaveAttribute('data-stand', 'klaar');

  // Feedback binnen 0,1 s: meet in de pagina, niet via Playwright-roundtrips.
  await page.evaluate(() => {
    const knop = document.querySelector('[data-testid="mic-knop"]')!;
    const mic = document.querySelector('[data-testid="mic"]')!;
    const w = window as unknown as Record<string, number>;
    knop.addEventListener('click', () => { w['tik'] = performance.now(); }, { capture: true });
    new MutationObserver(() => {
      if (mic.getAttribute('data-stand') === 'luistert' && w['luistert'] === undefined) w['luistert'] = performance.now();
      if (mic.getAttribute('data-stand') === 'klaar' && w['tik'] !== undefined && w['luistert'] !== undefined && w['klaar'] === undefined) w['klaar'] = performance.now();
    }).observe(mic, { attributes: true, attributeFilter: ['data-stand'] });
  });
  await page.getByTestId('mic-knop').click();
  await expect(stand(page)).toHaveAttribute('data-stand', 'luistert');
  const feedback = await page.evaluate(() => { const w = window as unknown as Record<string, number>; return w['luistert']! - w['tik']!; });
  expect(feedback, 'feedback na tik in ms').toBeLessThan(100);

  // Zonder tweede tik: na de spraak (tot ± 1,5 s) en 1,8 s stilte volgt "Ik hoorde".
  await expect(page.getByTestId('scherm-ikhoorde')).toBeVisible({ timeout: 8000 });
  await expect(page.getByTestId('scherm-ikhoorde')).toContainText('Waarom is de lucht blauw?');
  const l = await log(page);
  expect(l.verstuurd).toHaveLength(1);
  expect(l.verstuurd[0]!.mime).toMatch(/^audio\/(webm|mp4|ogg)/);
  expect(l.verstuurd[0]!.bytes).toBeGreaterThan(500);

  // De microfoon is dicht.
  const open_ = await page.evaluate(() => (window as unknown as Win).__streams.flatMap((s) => s.getTracks()).filter((t) => t.readyState === 'live').length);
  expect(open_, 'microfoontracks nog open').toBe(0);

  // "Denkt na" binnen 1 s na "Ja".
  await page.evaluate(() => {
    const w = window as unknown as Record<string, number>;
    document.querySelector('[data-testid="ja"]')!.addEventListener('click', () => { w['ja'] = performance.now(); }, { capture: true });
    new MutationObserver(() => {
      const m = document.querySelector('[data-testid="mic"]');
      if (m?.getAttribute('data-stand') === 'denkt' && w['denkt'] === undefined) w['denkt'] = performance.now();
    }).observe(document.body, { subtree: true, attributes: true, childList: true });
  });
  await page.getByTestId('ja').click();
  await expect(page.getByTestId('scherm-antwoord')).toBeVisible();
  const denkt = await page.evaluate(() => { const w = window as unknown as Record<string, number>; return w['denkt']! - w['ja']!; });
  expect(denkt, 'denkt na in ms').toBeLessThan(1000);

  // Voorlezen start en loopt zin voor zin door de wachtrij; daarna klaar.
  await expect(page.getByTestId('scherm-antwoord')).toHaveAttribute('data-voorlezen', 'ja');
  await expect.poll(async () => (await log(page)).opgehaald.length).toBeGreaterThanOrEqual(2);
  await expect(page.getByTestId('scherm-antwoord')).toHaveAttribute('data-voorlezen', 'nee', { timeout: 15_000 });

  // Geen opslag van audio.
  const opslag = await page.evaluate(async () => ({
    db: (await indexedDB.databases()).length,
    cache: (await caches.keys()).length,
    ls: Object.entries(localStorage).filter(([k, v]) => /audio|webm|blob/i.test(k) || v.length > 5000).length,
  }));
  expect(opslag).toEqual({ db: 0, cache: 0, ls: 0 });
  expect(fouten).toEqual([]);
});

test('een tweede tik rondt de opname meteen af', async ({ page }) => {
  await open(page, 'herkend=Hoe+groot+is+de+zon?');
  await page.getByTestId('mic-knop').click();
  await page.waitForTimeout(1000); // de nep-microfoon heeft dan al ruim 0,25 s spraak laten horen
  await page.getByTestId('mic-knop').click();
  await expect(page.getByTestId('scherm-ikhoorde')).toBeVisible({ timeout: 2000 });
  expect((await log(page)).verstuurd).toHaveLength(1);
});

test.describe('stille kamer', () => {
  test.use({ mic: 'stil' });

  test('niets gezegd: na 7 s "Ik hoorde niets", niets verstuurd, en de microfoon begint niet vanzelf opnieuw', async ({ page }) => {
    await open(page);
    await page.getByTestId('mic-knop').click();
    await expect(stand(page)).toHaveAttribute('data-stand', 'luistert');
    await expect(page.getByTestId('mic-sub')).toContainText('Ik hoorde niets', { timeout: 12_000 });
    await expect(page.getByTestId('mic-sub')).toContainText('Tik en zeg het nog eens');
    await expect(stand(page)).toHaveAttribute('data-stand', 'klaar');
    await page.waitForTimeout(1500);
    await expect(stand(page)).toHaveAttribute('data-stand', 'klaar'); // niet vanzelf weer luisteren
    expect((await log(page)).verstuurd).toHaveLength(0); // zonder spraak gaat er niets naar de server
    const open_ = await page.evaluate(() => (window as unknown as Win).__streams.flatMap((x) => x.getTracks()).filter((t) => t.readyState === 'live').length);
    expect(open_).toBe(0);
  });
});

test('naar een ander scherm of de achtergrond: de opname gaat weg zonder iets te versturen', async ({ page }) => {
  await open(page);
  await page.getByTestId('mic-knop').click();
  await expect(stand(page)).toHaveAttribute('data-stand', 'luistert');
  await page.getByTestId('tegel-ouders').click();
  await expect(page.getByTestId('scherm-ouders')).toBeVisible();
  await page.getByTestId('terug').click();
  await expect(stand(page)).toHaveAttribute('data-stand', 'klaar');
  await page.waitForTimeout(500);
  expect((await log(page)).verstuurd).toHaveLength(0);
  expect(await page.evaluate(() => (window as unknown as Win).__streams.flatMap((s) => s.getTracks()).filter((t) => t.readyState === 'live').length)).toBe(0);

  // app naar de achtergrond
  await page.getByTestId('mic-knop').click();
  await expect(stand(page)).toHaveAttribute('data-stand', 'luistert');
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(stand(page)).toHaveAttribute('data-stand', 'klaar');
  expect((await log(page)).verstuurd).toHaveLength(0);
});

test('voorlezen is altijd te onderbreken en "Langzamer" vraagt de trage versie', async ({ page }) => {
  await open(page, 'woord=400');
  await page.getByTestId('mic-knop').click();
  await expect(page.getByTestId('scherm-ikhoorde')).toBeVisible({ timeout: 8000 });
  await page.getByTestId('ja').click();
  await expect(page.getByTestId('scherm-antwoord')).toHaveAttribute('data-voorlezen', 'ja');
  await page.getByTestId('stop').click();
  await expect(page.getByTestId('scherm-antwoord')).toHaveAttribute('data-voorlezen', 'nee', { timeout: 1000 });

  await page.getByTestId('langzamer').click();
  await expect(page.getByTestId('langzamer')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(async () => (await log(page)).opgehaald.some((z) => z.langzaam)).toBe(true);
  await page.getByTestId('stop').click();
  await expect(page.getByTestId('scherm-antwoord')).toHaveAttribute('data-voorlezen', 'nee', { timeout: 1000 });
  // "Nog eens": opnieuw voorlezen
  const voor = (await log(page)).opgehaald.length;
  await page.getByTestId('nog-eens').click();
  await expect.poll(async () => (await log(page)).opgehaald.length).toBeGreaterThan(voor);
  await page.getByTestId('stop').click();
});

test('microfoon geweigerd: een vaste tekst, geen dode knop, en het kind kan het later opnieuw proberen', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('geweigerd', 'NotAllowedError'));
  });
  await page.goto('/kind/?intro=over&mic=echt');
  await page.getByTestId('mic-knop').click();
  await expect(page.getByTestId('scherm-vast')).toHaveAttribute('data-reden', 'geen-microfoon');
  await expect(page.getByTestId('vast-tekst')).toHaveText('Ik kan je niet horen. Vraag papa en mama om de microfoon aan te zetten.');
  await expect(page.getByTestId('kindertelefoon')).toHaveCount(0);
  await page.getByTestId('vast-terug').click();
  await expect(page.getByTestId('scherm-start')).toBeVisible();
  await expect(stand(page)).toHaveAttribute('data-stand', 'klaar');
});
