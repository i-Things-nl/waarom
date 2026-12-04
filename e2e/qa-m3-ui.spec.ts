/// <reference lib="dom" />
// QA (dev-qa) M3: kind-app op de echte server (nep-AI/STT, echte Piper) op iPad-viewport, liggend en staand,
// voor 3–5, 6–8 en 9–11. Meet tikdoelen/ruimte per scherm en de tijden; rapporteert via console.info (QA-regels).
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, devices, expect, test, type Page } from '@playwright/test';
import { ouderCookie } from './ouder-sessie.js';

const POORT = Number(process.env['WAAROM_E2E_POORT']);
const ORIGIN = `http://localhost:${POORT}`;
const API = `http://127.0.0.1:${POORT}`;
const { defaultBrowserType: _w, ...iPad } = devices['iPad (gen 7)'];

function micWav(): string {
  const sr = 16_000;
  const delen: [number, number][] = [[2500, 0], [1200, 0.35], [20_000, 0]]; // 2,5 s stilte vooraf: zie wachtOpIkHoorde
  const n = delen.reduce((a, [ms]) => a + Math.round((sr * ms) / 1000), 0);
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  let i = 0;
  for (const [ms, amp] of delen) for (let k = 0; k < Math.round((sr * ms) / 1000); k++, i++) buf.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 220 * k) / sr) * amp * 32767), 44 + i * 2);
  const pad = join(mkdtempSync(join(tmpdir(), 'qa-mic-')), 'spraak.wav');
  writeFileSync(pad, buf);
  return pad;
}

/**
 * Wacht op "Ik hoorde". Valt het weg, dan zegt de foutmelding wat er wel was en of de opname is verstuurd:
 * geen verzoek aan /spraak = de stiltedetectie telde de spraak niet (zie de stilte vooraf in micWav).
 */
async function wachtOpIkHoorde(page: Page, spraakLog: string[], verz: string[]): Promise<void> {
  try {
    await expect(page.getByTestId('scherm-ikhoorde')).toBeVisible({ timeout: 25_000 });
  } catch (f) {
    const zichtbaar = await page.evaluate(() => [...document.querySelectorAll('[data-testid]')].map((e) => e.getAttribute('data-testid') + (e.getAttribute('data-stand') ? `=${e.getAttribute('data-stand')}` : '')).slice(0, 40));
    throw new Error(`Geen "Ik hoorde": scherm ${JSON.stringify(zichtbaar)}; opnames verstuurd ${JSON.stringify(spraakLog)}; laatste verzoeken ${JSON.stringify(verz.slice(-6))}`, { cause: f });
  }
}

let cookie = '';
async function ouderApi(m: string, p: string, body?: unknown) {
  const res = await fetch(API + p, { method: m, headers: { origin: ORIGIN, 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
  const g = res.headers.get('set-cookie');
  if (g) cookie = g.split(';')[0] ?? '';
  return { status: res.status, json: (await res.json().catch(() => ({}))) as Record<string, unknown> };
}

/** Tikdoelen en ruimte van alles wat klikbaar is op het huidige scherm. */
async function meet(page: Page, naam: string): Promise<string[]> {
  const r = await page.evaluate(() => {
    const els = [...document.querySelectorAll<HTMLElement>('button, a[href], [role="button"], input, select, textarea')].filter((e) => {
      const b = e.getBoundingClientRect();
      const s = getComputedStyle(e);
      return b.width > 0 && b.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
    });
    const boxes = els.map((e) => ({ t: (e.getAttribute('data-testid') ?? e.getAttribute('aria-label') ?? e.textContent ?? e.tagName).trim().slice(0, 24), b: e.getBoundingClientRect().toJSON() as DOMRect }));
    const klein = boxes.filter((x) => Math.min(x.b.width, x.b.height) < 111.5).map((x) => `${x.t} ${Math.round(x.b.width)}x${Math.round(x.b.height)}`);
    const krap: string[] = [];
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i]!.b, c = boxes[j]!.b;
      const dx = Math.max(c.left - a.right, a.left - c.right, 0);
      const dy = Math.max(c.top - a.bottom, a.top - c.bottom, 0);
      const afstand = Math.hypot(dx, dy);
      const overlap = dx === 0 && dy === 0;
      if (!overlap && afstand < 15.5) krap.push(`${boxes[i]!.t}↔${boxes[j]!.t} ${Math.round(afstand)}px`);
      if (overlap && !(a.left <= c.left && a.right >= c.right && a.top <= c.top && a.bottom >= c.bottom) && !(c.left <= a.left && c.right >= a.right && c.top <= a.top && c.bottom >= a.bottom)) krap.push(`${boxes[i]!.t} OVERLAPT ${boxes[j]!.t}`);
    }
    const buiten = boxes.filter((x) => x.b.right > innerWidth + 1 || x.b.bottom > innerHeight + 1 || x.b.left < -1 || x.b.top < -1).map((x) => `${x.t} buiten beeld`);
    return { klein, krap, buiten, n: boxes.length, scroll: document.documentElement.scrollHeight > innerHeight + 1 || document.documentElement.scrollWidth > innerWidth + 1 };
  });
  const regels = [...r.klein.map((k) => `KLEIN ${k}`), ...r.krap.map((k) => `RUIMTE<16 ${k}`), ...r.buiten.map((k) => k), ...(r.scroll ? ['SCROLT'] : [])];
  console.info(`QA-UI ${naam}: ${r.n} tikdoelen; ${regels.length ? regels.join(' | ') : 'ok'}`);
  return regels;
}

const GROEPEN: { groep: string; bijnaam: string }[] = [
  { groep: '3-5', bijnaam: 'Noor' },
  { groep: '6-8', bijnaam: 'Sam' },
  { groep: '9-11', bijnaam: 'Lars' },
];

test.describe.configure({ mode: 'serial' });
test('00 opzet ouder', async () => {
  // Gedeelde installatie met m3-server.spec.ts (e2e/ouder-sessie.ts).
  cookie = await ouderCookie(API, ORIGIN);
  expect((await ouderApi('GET', '/api/ouder/gezin')).status).toBe(200);
});

for (const [oriName, viewport] of [['liggend 1180x820', { width: 1180, height: 820 }], ['staand 820x1180', { width: 820, height: 1180 }], ['klein 1024x768', { width: 1024, height: 768 }], ['iPad10.2 liggend 1080x810', { width: 1080, height: 810 }], ['iPad10.2 staand 810x1080', { width: 810, height: 1080 }], ['iPadAir liggend 1194x834', { width: 1194, height: 834 }], ['iPadPro12 liggend 1366x1024', { width: 1366, height: 1024 }]] as const) {
  for (const { groep, bijnaam } of GROEPEN) {
    test(`UI ${groep} ${oriName}`, async () => {
      test.setTimeout(240_000);
      const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-audio-capture=${micWav()}%noloop`, '--autoplay-policy=no-user-gesture-required'] });
      const ctx = await browser.newContext({ ...iPad, viewport, baseURL: API, permissions: ['microphone'] });
      const page = await ctx.newPage();
      page.setDefaultTimeout(20_000);
      const fouten: string[] = [];
      page.on('pageerror', (f) => fouten.push(f.message));
      const zinBody: string[] = [];
      page.on('request', (r) => { if (r.url().endsWith('/api/kind/zin')) zinBody.push(r.postData() ?? ''); });
      const zinResp: string[] = [];
      const t00 = Date.now();
      page.on('response', (r) => { if (r.url().endsWith('/api/kind/zin')) zinResp.push(`${r.status()}@${Date.now() - t00}`); });
      const verz: string[] = [];
      const spraakLog: string[] = [];
      const tS = Date.now();
      page.on('request', (r) => { if (r.url().endsWith('/api/kind/spraak')) spraakLog.push(`req@${Date.now() - tS}`); });
      page.on('response', (r) => { if (r.url().endsWith('/api/kind/spraak')) spraakLog.push(`${r.status()}@${Date.now() - tS}`); });
      page.on('request', (r) => { if (r.url().includes('/api/kind/')) verz.push(`${r.method()} ${new URL(r.url()).pathname}`); });
      const kind = await ouderApi('POST', '/api/ouder/kinderen', { bijnaam: bijnaam + oriName.slice(0, 2), groep, ouders: 'papa en mama', vragenPerDag: 2, maxPerMaandEuro: 5, tijden: null });
      expect(kind.status).toBe(201);
      const qr = await ouderApi('POST', `/api/ouder/kinderen/${String(kind.json['id'])}/koppelcode`, {});
      const tag = `${groep} ${oriName}`;

      await page.goto(`/kind/#koppel=${String(qr.json['code'])}`);
      await expect(page.getByTestId('scherm-intro')).toBeVisible({ timeout: 20_000 });
      await meet(page, `${tag} intro`);
      await page.getByTestId('intro-snap').click();
      await expect(page.getByTestId('scherm-start')).toBeVisible();
      await meet(page, `${tag} start`);

      // Feedback bij tik: tijd tot standwissel (ms) gemeten in de pagina.
      const feedback = await page.evaluate(() => new Promise<number>((res) => {
        const mic = document.querySelector('[data-testid="mic"]') as HTMLElement;
        const t0 = performance.now();
        new MutationObserver((_m, o) => { if (mic.getAttribute('data-stand') === 'luistert') { o.disconnect(); res(performance.now() - t0); } }).observe(mic, { attributes: true });
        (document.querySelector('[data-testid="mic-knop"]') as HTMLElement).click();
        setTimeout(() => res(-1), 3000);
      }));
      const tKlik = Date.now();
      await expect(page.getByTestId('mic')).toHaveAttribute('data-stand', 'luistert');
      await meet(page, `${tag} luistert`);
      await wachtOpIkHoorde(page, spraakLog, verz);
      const stilteNaKlik = Date.now() - tKlik;
      await meet(page, `${tag} ik-hoorde`);
      console.info(`QA-UI ${tag}: feedback na tik ${Math.round(feedback)} ms; tik→"Ik hoorde" ${stilteNaKlik} ms (opname 2,5 s stilte + 1,2 s spraak, dus stilte-eind ≈ ${stilteNaKlik - 3700} ms na spraak)`);

      await page.evaluate(() => {
        const w = window as unknown as { __vl: string[] };
        w.__vl = [];
        const t0 = performance.now();
        new MutationObserver(() => {
          const e = document.querySelector('[data-testid="scherm-antwoord"],[data-testid="scherm-samen"]');
          w.__vl.push(`${e?.getAttribute('data-voorlezen') ?? '?'}@${Math.round(performance.now() - t0)}`);
        }).observe(document.body, { attributes: true, subtree: true, attributeFilter: ['data-voorlezen'] });
      });
      const tJa = Date.now();
      await page.getByTestId('ja').click();
      const denkt = await page.getByTestId('mic').getAttribute('data-stand').catch(() => 'n.v.t.');
      void denkt;
      await expect(page.getByTestId('antwoord-tekst')).toContainText('De lucht is blauw', { timeout: 5000 });
      console.info(`QA-UI ${tag}: "Ja" → eerste zin in beeld ${Date.now() - tJa} ms`);
      if (groep !== '3-5') await expect(page.getByTestId('spraakpil')).toContainText('Ik lees voor', { timeout: 8000 }).catch(() => console.info(`QA-UI ${tag}: spraakpil niet gezien`));
      await meet(page, `${tag} antwoord(voorlezen)`);
      const fs = await page.getByTestId('antwoord-tekst').evaluate((e) => getComputedStyle(e).fontSize);
      console.info(`QA-UI ${tag}: antwoordtekst ${fs}`);
      await page.waitForTimeout(12_000);
      console.info(`QA-UI ${tag}: voorlezen-wissels (ms na Ja): ${await page.evaluate(() => (window as unknown as { __vl: string[] }).__vl.join(' '))} | /zin: ${zinResp.join(' ')} | (Ja bij ${tJa - t00} ms)`);
      await meet(page, `${tag} antwoord(klaar)`);
      if (groep !== '3-5') {
        await page.getByTestId('hoe-knop').click();
        await expect(page.getByTestId('hoe-kaart')).toBeVisible();
        await meet(page, `${tag} hoe-weet-je-dat`);
      }
      // Onderbreken: tik 'Nog eens' en daarna meteen stop
      await page.getByTestId('nog-eens').click();
      const stopZichtbaar = await page.getByTestId('stop').isVisible().catch(() => false);
      console.info(`QA-UI ${tag}: na 'Nog eens' stop-knop direct zichtbaar: ${stopZichtbaar}`);
      if (stopZichtbaar) { const tStop = Date.now(); // zonder Piper faalt het voorlezen meteen en verdwijnt Stop vanzelf: dan is er niets te stoppen
        const gestopt = await page.getByTestId('stop').click({ timeout: 1500 }).then(() => true, () => false); if (!gestopt) await expect(page.getByTestId('stop')).toHaveCount(0); await expect(page.getByTestId('nog-eens')).toBeVisible({ timeout: 2000 }); console.info(`QA-UI ${tag}: stop → knop terug ${Date.now() - tStop} ms`); }
      if (await page.getByTestId('langzamer').count()) {
        zinBody.length = 0;
        await page.getByTestId('langzamer').click();
        await page.waitForTimeout(500);
        if (!zinBody.length && (await page.getByTestId('nog-eens').count())) await page.getByTestId('nog-eens').click();
        await expect.poll(() => zinBody.some((b) => b.includes('"langzaam":true')), { timeout: 8000 }).toBe(true);
      } else console.info(`QA-UI ${tag}: geen Langzamer-knop op dit scherm`);
      await page.getByTestId('stop').click({ timeout: 3000 }).catch(() => {});

      // Oog-icoon "Wat ziet mijn ouder?"
      await page.getByTestId('terug').click({ timeout: 3000 }).catch(() => {});
      const klaar = page.getByTestId('klaar-voor-vandaag').or(page.getByTestId('nieuwe-vraag'));
      await expect(klaar.first()).toBeVisible();
      await page.getByTestId('nieuwe-vraag').click();
      await expect(page.getByTestId('scherm-start')).toBeVisible();
      await page.getByTestId('tegel-ouders').click();
      await expect(page.getByTestId('scherm-ouders')).toBeVisible();
      await meet(page, `${tag} wat-ziet-mijn-ouder`);
      const tekstOuders = await page.getByTestId('scherm-ouders').innerText();
      console.info(`QA-UI ${tag}: ouders-scherm: ${tekstOuders.replace(/\n+/g, ' / ').slice(0, 330)}`);
      zinBody.length = 0;
      await page.getByTestId('lees-voor').click();
      await expect.poll(() => zinBody.length, { timeout: 8000 }).toBeGreaterThan(0);
      console.info(`QA-UI ${tag}: voorlezen ouders → ${zinBody[0]}`);
      if (await page.getByTestId('wis-tegel').count()) {
        // Wis mijn gesprekken
        await page.getByTestId('wis-tegel').click();
        await expect(page.getByTestId('wis-vraag')).toBeVisible();
        await meet(page, `${tag} wis-vraag`);
        await page.getByTestId('wis-nee').click();
        expect(verz.some((v) => v.startsWith('DELETE'))).toBe(false);
        await page.getByTestId('wis-tegel').click();
        await page.getByTestId('wis-ja').click();
        await expect(page.getByTestId('wis-klaar')).toBeVisible();
        expect(verz.some((v) => v.startsWith('DELETE'))).toBe(true);
      } else console.info(`QA-UI ${tag}: GEEN 'Wis mijn gesprekken' op het ouders-scherm`);
      await page.getByTestId('terug').click();

      // Budget: tweede vraag → "Klaar voor vandaag"
      await page.getByTestId('mic-knop').click();
      await wachtOpIkHoorde(page, spraakLog, verz);
      await page.getByTestId('ja').click();
      await expect(page.getByTestId('antwoord-tekst')).toContainText('Daarom zie je overal blauw.', { timeout: 6000 });
      await page.waitForTimeout(9000);
      console.info(`QA-UI ${tag}: bolletjes na 2e vraag: ${await page.getByTestId('bolletjes').first().getAttribute('data-over')}`);
      await page.getByTestId('klaar-voor-vandaag').click();
      await expect(page.getByTestId('scherm-afgerond')).toBeVisible();
      await meet(page, `${tag} afgerond`);
      console.info(`QA-UI ${tag}: afgerond: ${(await page.getByTestId('scherm-afgerond').innerText()).replace(/\n+/g, ' / ').slice(0, 300)}`);
      console.info(`QA-UI ${tag}: pagina-fouten: ${JSON.stringify(fouten)}`);
      expect(new URL(page.url()).hash).toBe('');
      await browser.close();
    });
  }
}
