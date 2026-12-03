/// <reference lib="dom" />
// M3: de hele kind-flow tegen de echte server (Thuis), met nep-AI en nep-spraakherkenning op de server
// (WAAROM_NEP_AI=1) en, als Piper op deze machine staat, de echte stem. Een ouder installeert (software-
// authenticator), maakt een kind en een koppelcode; de tablet opent de koppellink, het kind tikt, praat
// (Chromium's nep-microfoon), ziet "Ik hoorde", krijgt het antwoord per zin, de leervraag en "Hoe weet je dat?".
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { devices, expect, test as basis } from '@playwright/test';
import { NepAuthenticator } from '../server/test/nep-authenticator.js';

const POORT = Number(process.env['WAAROM_E2E_POORT']);
const ORIGIN = `http://localhost:${POORT}`;
const API = `http://127.0.0.1:${POORT}`;

function micWav(): string {
  const sr = 16_000;
  const delen: [number, number][] = [[300, 0], [1200, 0.35], [20_000, 0]];
  const n = delen.reduce((a, [ms]) => a + Math.round((sr * ms) / 1000), 0);
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  let i = 0;
  for (const [ms, amp] of delen) for (let k = 0; k < Math.round((sr * ms) / 1000); k++, i++) buf.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 220 * k) / sr) * amp * 32767), 44 + i * 2);
  const pad = join(mkdtempSync(join(tmpdir(), 'waarom-mic-')), 'spraak.wav');
  writeFileSync(pad, buf);
  return pad;
}

const { defaultBrowserType: _w, ...iPad } = devices['iPad (gen 7)'];
const test = basis.extend({
  page: async ({ playwright }, use) => {
    const browser = await playwright.chromium.launch({
      args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-audio-capture=${micWav()}%noloop`, '--autoplay-policy=no-user-gesture-required'],
    });
    const context = await browser.newContext({ ...iPad, viewport: { width: 1180, height: 820 }, baseURL: API, permissions: ['microphone'] });
    await use(await context.newPage());
    await browser.close();
  },
});

/** Een ouder via de API (cookie + Origin), zoals de ouder-app dat in M4 doet. */
async function ouder() {
  let cookie = '';
  const vraag = async (methode: string, pad: string, body?: unknown) => {
    const res = await fetch(`${API}${pad}`, {
      method: methode,
      headers: { origin: ORIGIN, 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    const gezet = res.headers.get('set-cookie');
    if (gezet) cookie = gezet.split(';')[0] ?? '';
    return { status: res.status, json: (await res.json().catch(() => ({}))) as Record<string, unknown> };
  };
  const code = readFileSync(join(process.env['WAAROM_E2E_DATA_MAP'] ?? '', 'installatiecode'), 'utf8').trim();
  const sleutel = new NepAuthenticator(ORIGIN);
  const start = await vraag('POST', '/api/installatie/start', { installatiecode: code, gezinsnaam: 'Gezin E2E', naam: 'Ouder' });
  expect(start.status, JSON.stringify(start.json)).toBe(200);
  const klaar = await vraag('POST', '/api/installatie/voltooi', { uitdagingId: start.json['uitdagingId'], antwoord: sleutel.registreer(start.json['opties'] as never) });
  expect(klaar.status).toBe(200);
  return vraag;
}

test('koppelen → tik → praten → "Ik hoorde" → antwoord per zin met stem, leervraag en "Hoe weet je dat?"', async ({ page }) => {
  test.setTimeout(60_000);
  const fouten: string[] = [];
  page.on('pageerror', (f) => fouten.push(f.message));
  const zinVerzoeken: number[] = [];
  page.on('response', (r) => {
    if (r.url().endsWith('/api/kind/zin')) zinVerzoeken.push(r.status());
  });

  const vraag = await ouder();
  const kind = await vraag('POST', '/api/ouder/kinderen', {
    bijnaam: 'Sam',
    groep: '6-8',
    ouders: 'papa en mama',
    vragenPerDag: 5,
    maxPerMaandEuro: 5,
    tijden: { doordeweeks: ['00:00', '23:59'], weekend: ['00:00', '23:59'] },
  });
  expect(kind.status, JSON.stringify(kind.json)).toBe(201);
  const qr = await vraag('POST', `/api/ouder/kinderen/${String(kind.json['id'])}/koppelcode`, {});
  expect(qr.status).toBe(200);

  // De tablet opent de koppellink; het token komt alleen in de api-laag, de code verdwijnt uit de adresbalk.
  await page.goto(`/kind/#koppel=${String(qr.json['code'])}`);
  await expect(page.getByTestId('scherm-intro').or(page.getByTestId('scherm-start'))).toBeVisible({ timeout: 10_000 });
  expect(page.url()).not.toContain('koppel=');
  const token = await page.evaluate(() => localStorage.getItem('waarom_apparaat'));
  expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
  // Intro overslaan via de echte API (intro zelf is getest in kind-ui.spec.ts).
  await page.evaluate(() => fetch('/api/kind/intro', { method: 'POST', headers: { authorization: `Bearer ${localStorage.getItem('waarom_apparaat')}`, 'content-type': 'application/json' }, body: '{}' }));
  await page.reload();
  await expect(page.getByTestId('scherm-start')).toBeVisible();

  // Praten: de nep-microfoon geeft 1,2 s "spraak"; de server (nep-STT) verstaat "Waarom is de lucht blauw?".
  await page.getByTestId('mic-knop').click();
  await expect(page.getByTestId('scherm-ikhoorde')).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId('scherm-ikhoorde')).toContainText('Waarom is de lucht blauw?');
  const tJa = Date.now();
  await page.getByTestId('ja').click();

  // Antwoord: zin per zin van de server, dan de leervraag (meta) en "Hoe weet je dat?".
  await expect(page.getByTestId('antwoord-tekst')).toContainText('De lucht is blauw door het licht van de zon.', { timeout: 5000 });
  const eersteZinMs = Date.now() - tJa;
  expect(eersteZinMs, 'eerste zin na "Ja" (ms)').toBeLessThan(3000);
  await expect(page.getByTestId('antwoord-tekst')).toContainText('Daarom zie je overal blauw.');
  await expect(page.getByTestId('antwoord-tekst')).not.toContainText('[leervraag]');
  await expect(page.getByTestId('leervraag')).toContainText('Welke kleur heeft de lucht als de zon ondergaat?');
  await page.getByTestId('hoe-knop').click();
  await expect(page.getByTestId('hoe-kaart')).toContainText('Mensen die licht en lucht bestuderen.');

  // De stem: echte Piper als die er is (200), anders meldt de server 503 en blijft de tekst staan.
  await expect.poll(() => zinVerzoeken.length, { timeout: 15_000 }).toBeGreaterThanOrEqual(1);
  const piper = Boolean(process.env['WAAROM_PIPER_MAP']);
  if (piper) expect(zinVerzoeken.every((s) => s === 200), `zin-statussen ${zinVerzoeken.join(',')}`).toBe(true);
  console.info(`M3 e2e: eerste zin ${eersteZinMs} ms na "Ja"; stem: ${piper ? 'Piper' : 'geen'} (${zinVerzoeken.join(',')})`);

  // Bolletje verbruikt op de server.
  const profiel = await page.evaluate(() => fetch('/api/kind/profiel', { headers: { authorization: `Bearer ${localStorage.getItem('waarom_apparaat')}` } }).then((r) => r.json()));
  expect(profiel).toMatchObject({ gebruikt: 1 });
  expect(fouten).toEqual([]);
});
