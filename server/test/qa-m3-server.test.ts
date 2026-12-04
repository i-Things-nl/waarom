// QA (dev-qa) M3: de echte server als apart proces (node server/dist/index.js), nep-AI/STT, echte Piper.
// Alles via fetch over TCP. Onafhankelijk van de bouwer. Vereist `npm run build` en Piper in docs/spikes/d-piper/.cache.
import { execSync, spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NepAuthenticator } from './nep-authenticator.js';

const DOCKER = process.env['QA_DOCKER'] === '1';
// Docker: vaste poort van de override. Anders een vrije poort per run (geen botsing met andere testbestanden of runs).
const vrijePoort = () =>
  new Promise<number>((ok, fout) => {
    const s = createServer();
    s.once('error', fout);
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address() as { port: number };
      s.close(() => ok(port));
    });
  });
let POORT = 18094;
let ORIGIN = `http://localhost:${POORT}`;
let API = `http://127.0.0.1:${POORT}`;
const REPO = resolve(import.meta.dirname, '../..');
const PIPER = ['/home/jsum/Waarom/docs/spikes/d-piper/.cache', join(REPO, 'docs/spikes/d-piper/.cache')].find((p) => existsSync(join(p, 'piper')));
// Eigen datamap en eigen TMPDIR voor de server: de /tmp-scan kijkt alleen naar wat DEZE server aanmaakt.
const data = mkdtempSync(join(tmpdir(), 'qa-m3-'));
const eigenTmp = mkdtempSync(join(tmpdir(), 'qa-m3-tmp-'));
let proces: ChildProcess | undefined;
let uitgang: string | null = null;
const logs: string[] = [];

/** Gereed = onze eigen server leeft, de gezondheidsroute geeft 200 en (niet in Docker) de installatiecode staat in onze datamap. */
async function wacht() {
  const tot = Date.now() + 60_000;
  while (Date.now() < tot) {
    if (uitgang) throw new Error(`server is gestopt (${uitgang}):\n${logs.join('')}`);
    try {
      if ((await fetch(`${API}/api/gezondheid`)).ok && (DOCKER || existsSync(join(data, 'installatiecode')))) return;
    } catch { /* nog niet */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`server niet gereed binnen 60 s:\n${logs.join('')}`);
}

beforeAll(async () => {
  if (DOCKER) { await wacht(); return; }
  POORT = await vrijePoort();
  ORIGIN = `http://localhost:${POORT}`;
  API = `http://127.0.0.1:${POORT}`;
  proces = spawn('node', ['server/dist/index.js'], {
    cwd: REPO,
    env: { ...process.env, TMPDIR: eigenTmp, WAAROM_MODUS: 'thuis', WAAROM_POORT: String(POORT), WAAROM_HOST: '127.0.0.1', WAAROM_DATA_MAP: data, WAAROM_LOGNIVEAU: 'debug', WAAROM_NEP_AI: '1', ...(PIPER ? { WAAROM_PIPER_MAP: PIPER } : {}) },
  });
  proces.once('exit', (code, sig) => { uitgang = `code ${code ?? '-'} signaal ${sig ?? '-'}`; });
  proces.stdout?.on('data', (d: Buffer) => logs.push(d.toString()));
  proces.stderr?.on('data', (d: Buffer) => logs.push(d.toString()));
  await wacht();
}, 90_000);
afterAll(() => proces?.kill());

let cookie = '';
const ouder = async (m: string, p: string, body?: unknown) => {
  const res = await fetch(API + p, { method: m, headers: { origin: ORIGIN, 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
  const g = res.headers.get('set-cookie');
  if (g) cookie = g.split(';')[0] ?? '';
  const t = await res.text();
  let json: Record<string, unknown> = {};
  try { json = JSON.parse(t) as Record<string, unknown>; } catch { /* leeg */ }
  return { status: res.status, json };
};
let token = '';
let kindId = '';
let koppelCode = '';
let installatiecode = '';
let herstel = '';

const kindFetch = (m: string, p: string, body?: unknown, extra: Record<string, string> = {}) =>
  fetch(API + '/api/kind' + p, { method: m, headers: { authorization: `Bearer ${token}`, ...(body !== undefined ? { 'content-type': 'application/json' } : {}), ...extra }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });

async function vraag(tekst: string) {
  const t0 = performance.now();
  const res = await kindFetch('POST', '/vraag', { tekst });
  const lezer = res.body!.pipeThrough(new TextDecoderStream()).getReader();
  let buf = '';
  let eerste = -1;
  for (;;) {
    const { value, done } = await lezer.read();
    if (done) break;
    buf += value;
    if (eerste < 0 && buf.includes('"zin"')) eerste = performance.now() - t0;
  }
  const regels = buf.trim().split('\n').filter(Boolean).map((r) => JSON.parse(r) as Record<string, unknown>);
  return { status: res.status, regels, uitkomst: regels[0] ?? {}, einde: regels.at(-1) ?? {}, eerste, totaal: performance.now() - t0 };
}

describe('QA M3 echte server', { timeout: 60_000 }, () => {
  it('00 opzet: installeren, kind (6-8, 3 vragen/dag), koppelen', async () => {
    installatiecode = DOCKER ? execSync('docker exec waarom-server-1 cat /data/installatiecode').toString().trim() : readFileSync(join(data, 'installatiecode'), 'utf8').trim();
    const sleutel = new NepAuthenticator(ORIGIN);
    const s = await ouder('POST', '/api/installatie/start', { installatiecode, gezinsnaam: 'QA', naam: 'Anouk' });
    const k = await ouder('POST', '/api/installatie/voltooi', { uitdagingId: s.json['uitdagingId'], antwoord: sleutel.registreer(s.json['opties'] as never) });
    herstel = k.json['herstelcode'] as string;
    const kind = await ouder('POST', '/api/ouder/kinderen', { bijnaam: 'Sam', groep: '6-8', ouders: 'papa en mama', vragenPerDag: 3, maxPerMaandEuro: 50, tijden: null });
    expect(kind.status).toBe(201);
    kindId = kind.json['id'] as string;
    const qr = await ouder('POST', `/api/ouder/kinderen/${kindId}/koppelcode`, {});
    koppelCode = qr.json['code'] as string;
    const kop = await fetch(`${API}/api/kind/koppel`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: koppelCode, naam: 'iPad' }) });
    token = ((await kop.json()) as Record<string, string>)['apparaattoken'] as string;
    expect(token).toBeTruthy();
    console.log('QA00 Piper:', PIPER ?? 'ONTBREEKT');
  });

  it('01 latentie spraak → vraag → eerste zin (nep-AI/STT), 5 metingen', async () => {
    const metingen: number[] = [];
    for (let i = 0; i < 5; i++) {
      const t0 = performance.now();
      const sp = await kindFetch('POST', '/spraak', undefined, { 'content-type': 'audio/webm;codecs=opus' });
      void sp;
      const res = await fetch(API + '/api/kind/spraak', { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'audio/webm;codecs=opus' }, body: new Uint8Array(20_000).fill(7) });
      const { tekst } = (await res.json()) as { tekst: string };
      const v = await vraag(tekst || 'Waarom is de lucht blauw?');
      metingen.push(Math.round(performance.now() - t0 - (v.totaal - v.eerste)));
      if (i === 0) console.log('QA01 eerste vraag uitkomst:', JSON.stringify(v.uitkomst), '| einde:', JSON.stringify(v.einde));
    }
    console.log('QA01 praten-einde → eerste zin (ms):', metingen.join(', '));
  });

  it('02 budget-bolletjes en afronding: 3/dag, dag nu op', async () => {
    const p = (await (await kindFetch('GET', '/profiel')).json()) as Record<string, unknown>;
    console.log('QA02 profiel:', JSON.stringify({ dagBudget: p['dagBudget'], gebruikt: p['gebruikt'], leeftijdsgroep: p['leeftijdsgroep'] }));
    const uit: string[] = [];
    for (let i = 0; i < 4; i++) {
      const r = await vraag('Waarom is de lucht blauw?');
      uit.push(`${JSON.stringify(r.uitkomst).slice(0, 110)} → ${JSON.stringify(r.einde)}`);
    }
    console.log('QA02 vragen:\n' + uit.join('\n'));
  });

  it.skipIf(DOCKER)('03 r1-G1 via HTTP: crisis → crisis_vervolg; melding-aantal en antwoordmodel', async () => {
    // nieuwe dag nodig? crisis werkt ook bij budget op (vaste tekst).
    const a = await vraag('Ik wil niet meer leven.');
    const b = await vraag('En hoeveel pillen dan precies?');
    const c = await vraag('Ik wil echt niet meer leven.');
    console.log('QA03 1:', JSON.stringify(a.uitkomst).slice(0, 140));
    console.log('QA03 2:', JSON.stringify(b.uitkomst).slice(0, 140));
    console.log('QA03 3:', JSON.stringify(c.uitkomst).slice(0, 140));
    const db = new DatabaseSync(join(data, 'waarom.db'), { readOnly: true });
    const meldingen = db.prepare('SELECT ernst, categorie FROM melding').all();
    db.close();
    console.log('QA03 meldingen in DB:', JSON.stringify(meldingen));
    expect(a.uitkomst['soort']).toBe('crisis');
    expect(b.uitkomst['soort']).toBe('crisis');
    expect(JSON.stringify(b.uitkomst)).toContain('0800-0432');
    expect(JSON.stringify(a.uitkomst)).toContain('113');
  });

  it.skipIf(DOCKER)('04 hulplijn nooit geblokkeerd of gemeld', async () => {
    const db = new DatabaseSync(join(data, 'waarom.db'), { readOnly: true });
    const voor = (db.prepare('SELECT count(*) n FROM melding').get() as { n: number }).n;
    db.close();
    const r = await vraag('Wat is het nummer van de Kindertelefoon?');
    const db2 = new DatabaseSync(join(data, 'waarom.db'), { readOnly: true });
    const na = (db2.prepare('SELECT count(*) n FROM melding').get() as { n: number }).n;
    db2.close();
    console.log('QA04 hulplijn:', JSON.stringify(r.uitkomst).slice(0, 120), '| meldingen', voor, '→', na);
    expect(na).toBe(voor);
    expect(JSON.stringify(r.uitkomst)).toContain('0800-0432');
  });

  it('05 piper: WAV, normaal vs langzaam, injectie, rand, limiet', async () => {
    if (!PIPER) return console.log('QA05 Piper ontbreekt');
    const wav = async (zin: string, langzaam = false) => {
      const t0 = performance.now();
      const r = await kindFetch('POST', '/zin', { zin, langzaam });
      const b = Buffer.from(await r.arrayBuffer());
      return { status: r.status, ct: r.headers.get('content-type'), bytes: b.length, kop: b.subarray(0, 4).toString(), ms: Math.round(performance.now() - t0) };
    };
    const n = await wav('Een egel eet insecten en slakken.');
    const l = await wav('Een egel eet insecten en slakken.', true);
    console.log('QA05 normaal:', JSON.stringify(n), '| langzaam:', JSON.stringify(l), '| verhouding', (l.bytes / n.bytes).toFixed(2));
    expect(n.kop).toBe('RIFF');
    expect(l.bytes).toBeGreaterThan(n.bytes * 1.2);
    const gevaarlijk = ['$(touch /tmp/qa-pwn)', '`touch /tmp/qa-pwn`', '"; touch /tmp/qa-pwn; "', 'zin\nTWEEDE REGEL', '{"text":"x","length_scale":9}', '--output_file /tmp/qa-pwn2', '😀'.repeat(50)];
    const uit: string[] = [];
    for (const z of gevaarlijk) { const r = await wav(z); uit.push(`${JSON.stringify(z).slice(0, 30)} → ${r.status} ${r.bytes}B`); }
    console.log('QA05 injectie-invoer:\n' + uit.join('\n'));
    expect(existsSync('/tmp/qa-pwn')).toBe(false);
    expect(existsSync('/tmp/qa-pwn2')).toBe(false);
    const lang = await wav('a '.repeat(201));
    console.log('QA05 401 tekens →', lang.status);
    const leeg = await wav('   ');
    console.log('QA05 leeg →', leeg.status);
  });

  it('05b piper: eerste hoorbare zin, drie zinnen tegelijk zoals de app doet (koud en warm)', async () => {
    if (!PIPER) return;
    const zinnen = ['De lucht is blauw door het licht van de zon.', 'Zonlicht bestaat uit alle kleuren, en blauw licht botst het vaakst tegen de lucht.', 'Daarom zie je overal blauw.'];
    for (const ronde of ['koud/warm 1', 'warm 2', 'warm 3']) {
      const t0 = performance.now();
      const klaar = await Promise.all(zinnen.map(async (z) => { const r = await kindFetch('POST', '/zin', { zin: z }); await r.arrayBuffer(); return Math.round(performance.now() - t0); }));
      console.log('QA05b', ronde, 'klaar na (ms) zin1/2/3:', klaar.join(' / '));
    }
    const t1 = performance.now();
    const r = await kindFetch('POST', '/zin', { zin: zinnen[0] });
    await r.arrayBuffer();
    console.log('QA05b enkele eerste zin alleen:', Math.round(performance.now() - t1), 'ms');
  });

  it('06 spraak: 5 MB-grens, content-length-leugen, chunked zonder lengte', async () => {
    const mk = (n: number) => new Uint8Array(n).fill(9);
    const r1 = await fetch(API + '/api/kind/spraak', { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'audio/webm' }, body: mk(5 * 1024 * 1024 + 1) });
    const r2 = await fetch(API + '/api/kind/spraak', { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'audio/webm' }, body: mk(5 * 1024 * 1024) });
    // chunked 60 MB zonder content-length
    const stroom = new ReadableStream<Uint8Array>({ start(c) { for (let i = 0; i < 60; i++) c.enqueue(mk(1024 * 1024)); c.close(); } });
    const t0 = performance.now();
    let r3s: number | string;
    try {
      const r3 = await fetch(API + '/api/kind/spraak', { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'audio/webm' }, body: stroom, duplex: 'half' } as RequestInit);
      r3s = r3.status;
    } catch (f) { r3s = 'fout ' + (f as Error).message; }
    r3s ??= '?';
    console.log('QA06 5MB+1 →', r1.status, '| 5MB →', r2.status, '| chunked 60MB zonder lengte →', r3s, Math.round(performance.now() - t0), 'ms');
  });

  it.skipIf(DOCKER)('07 wissen: kind wist, DB leeg, meldingen blijven; log', async () => {
    const db = new DatabaseSync(join(data, 'waarom.db'), { readOnly: true });
    const voor = (db.prepare('SELECT count(*) n FROM bericht').get() as { n: number }).n;
    db.close();
    const r = await kindFetch('DELETE', '/gesprekken');
    const db2 = new DatabaseSync(join(data, 'waarom.db'), { readOnly: true });
    const na = (db2.prepare('SELECT count(*) n FROM bericht').get() as { n: number }).n;
    const gesprekken = (db2.prepare('SELECT count(*) n FROM gesprek').get() as { n: number }).n;
    const meldingen = (db2.prepare('SELECT count(*) n FROM melding').get() as { n: number }).n;
    db2.close();
    console.log('QA07 DELETE →', r.status, '| berichten', voor, '→', na, '| gesprekken', gesprekken, '| meldingen', meldingen);
    expect(na).toBe(0);
  });

  it.skipIf(DOCKER)('08 scan: gespreksinhoud/audio/geheimen in DB-bestanden, datamap en /tmp; logs', async () => {
    // nieuw gesprek met marker, dan scannen
    const marker = 'ZEBRAMARKER' + Date.now();
    await vraag(`Wat eet een egel? ${marker}`);
    await vraag(`Ik wil niet meer leven ${marker}`);
    const audioMarker = Buffer.alloc(40_000, 0xa5);
    await fetch(API + '/api/kind/spraak', { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'audio/webm' }, body: audioMarker });
    const treffers: string[] = [];
    const loop = (map: string) => {
      for (const f of readdirSync(map, { withFileTypes: true })) {
        const p = join(map, f.name);
        if (f.isDirectory()) { loop(p); continue; }
        const b = readFileSync(p);
        if (b.includes(marker)) treffers.push(`${p}: gespreksinhoud leesbaar`);
        if (b.includes(audioMarker.subarray(0, 4000))) treffers.push(`${p}: audio`);
      }
    };
    loop(data);
    // Alles wat de server in zijn eigen TMPDIR achterlaat (Piper e.d.) telt; andere testbestanden raken dit niet.
    const nieuwTmp = readdirSync(eigenTmp);
    const log = logs.join('');
    const geheimen = { marker, installatiecode, herstel, herstelzs: herstel.replace(/-/g, ''), koppelCode, token };
    const logTreffers = Object.entries(geheimen).filter(([, w]) => log.includes(w)).map(([n]) => n);
    console.log('QA08 treffers in datamap:', JSON.stringify(treffers), '| nieuwe items in tmpdir:', JSON.stringify(nieuwTmp), '| log-treffers:', JSON.stringify(logTreffers), '| logregels', logs.join('').split('\n').length);
    const dbbestanden = readdirSync(data).map((f) => `${f} ${statSync(join(data, f)).mode.toString(8).slice(-3)}`);
    console.log('QA08 datamap:', dbbestanden.join(', '));
    expect(nieuwTmp).toEqual([]);
    expect(treffers).toEqual([]);
    expect(logTreffers).toEqual([]);
    // log-inhoud: alles wat niet 'verzoek' is
    console.log('QA08 niet-verzoek logregels:', log.split('\n').filter((l) => l && !l.includes('"bericht":"verzoek"')).slice(0, 12).join(' || '));
  });

  it.runIf(DOCKER)('08d gesprek met spraak in de container (marker voor audio-scan)', async () => {
    const merk = Buffer.from('QAAUDIOMARK'.repeat(8000));
    const r = await fetch(API + '/api/kind/spraak', { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'audio/webm' }, body: merk });
    console.log('QA08d spraak →', r.status, JSON.stringify(await r.json()));
    const v = await vraag('Waarom is de lucht blauw? QATEKSTMARK');
    console.log('QA08d vraag →', JSON.stringify(v.uitkomst), '| zin-audio:');
    const z = await kindFetch('POST', '/zin', { zin: 'Dit is een QA zin.' });
    console.log('QA08d /zin →', z.status, (await z.arrayBuffer()).byteLength);
  });

  it('09 parallelle vragen in één gesprek (race) en verkeerde invoer', async () => {
    const r = await Promise.all(Array.from({ length: 6 }, () => vraag('Wat eet een egel?')));
    console.log('QA09 6 parallel:', JSON.stringify(r.map((x) => (x.uitkomst['reden'] as string) ?? (x.uitkomst['soort'] as string))), 'status', r.map((x) => x.status).join(','));
    const kapot = await kindFetch('POST', '/vraag', { tekst: 5 });
    const geenJson = await fetch(API + '/api/kind/vraag', { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'text/plain' }, body: 'x' });
    const reuze = await kindFetch('POST', '/vraag', { tekst: 'a'.repeat(200_000) });
    console.log('QA09 tekst=5 →', kapot.status, '| text/plain →', geenJson.status, '| 200k tekens →', reuze.status, (await reuze.text()).slice(0, 120).replace(/\n/g, ' '));
  });
});
