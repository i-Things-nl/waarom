/* eslint-disable @typescript-eslint/no-explicit-any */
// QA M4 in Docker (QA_DOCKER=1): ouderreis tegen de container op poort 18097.
import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { NepAuthenticator } from './nep-authenticator.js';

const A = 'http://127.0.0.1:18097';
const O = 'http://localhost:18097';
const dock = (...a: string[]) => execFileSync('docker', ['exec', 'waarom-server-1', ...a]).toString();
describe.skipIf(!process.env['QA_DOCKER'])('QA M4 docker', () => {
  it('reis', async () => {
    let cookie = '';
    const v = async (m: string, p: string, body?: unknown) => {
      const r = await fetch(A + p, { method: m, headers: { origin: O, ...(body !== undefined ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}) }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
      const g = r.headers.get('set-cookie');
      if (g) cookie = g.split(';')[0] ?? '';
      const t = await r.text();
      let j: Record<string, any> = {};
      try { j = JSON.parse(t); } catch { /* */ }
      return { status: r.status, json: j, tekst: t };
    };
    const code = dock('cat', '/data/installatiecode').trim();
    const s = await v('POST', '/api/installatie/start', { installatiecode: code, gezinsnaam: 'Dock', naam: 'Dan' });
    const k = await v('POST', '/api/installatie/voltooi', { uitdagingId: s.json['uitdagingId'], antwoord: new NepAuthenticator(O).registreer(s.json['opties'] as never) });
    expect(k.status).toBe(200);
    expect((await v('PUT', '/api/ouder/toestemming', { versie: '2026-12-01' })).status).toBe(200);
    const st = await v('POST', '/api/ouder/ai/start', { limietEuro: 10, vervalMaanden: 1 });
    const vo = await v('POST', '/api/ouder/ai/voltooi', { code: 'x', state: new URL(st.json['url']).searchParams.get('state') });
    console.log('QAD ai koppelen', vo.status, JSON.stringify(vo.json).slice(0, 120));
    await v('PUT', '/api/ouder/email', { email: 'dan@example.invalid' });
    const kd = await v('POST', '/api/ouder/kinderen', { bijnaam: 'Pip', groep: '6-8', ouders: 'papa', vragenPerDag: 10, maxPerMaandEuro: 20, tijden: null });
    const qr = await v('POST', `/api/ouder/kinderen/${kd.json['id']}/koppelcode`, {});
    const kop = await fetch(A + '/api/kind/koppel', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: qr.json['code'], naam: 'iPad' }) });
    const tok = ((await kop.json()) as Record<string, string>)['apparaattoken'];
    const kv = async (t: string) => (await fetch(A + '/api/kind/vraag', { method: 'POST', headers: { authorization: `Bearer ${tok}`, 'content-type': 'application/json' }, body: JSON.stringify({ tekst: t }) })).text();
    const crisis = await kv('Ik wil niet meer leven.');
    console.log('QAD crisis kindkant:', crisis.split('\n')[0]?.slice(0, 100));
    await new Promise((r) => setTimeout(r, 500));
    console.log('QAD mail.log:', dock('cat', '/data/mail.log').trim());
    console.log('QAD push.log aanwezig:', (() => { try { return dock('cat', '/data/push.log').trim() || '(leeg)'; } catch { return 'ontbreekt'; } })());
    await kv('Wat eet een DOCKEGEL?');
    const ex = await v('GET', '/api/ouder/export?formaat=json');
    console.log('QAD export', ex.status, 'bevat vraag (6-8 = heel):', ex.tekst.includes('DOCKEGEL'));
    const sl = await fetch(A + '/api/ouder/kinderen/' + kd.json['id'] + '/gesprekken', { headers: { cookie, origin: O } });
    console.log('QAD gesprekken', sl.status);
    const st2 = await fetch(A + '/api/gezondheid');
    console.log('QAD gezondheid', await st2.text());
    const wis = await v('POST', '/api/ouder/verwijder', { bevestiging: 'Dock' });
    console.log('QAD wissen', wis.status, JSON.stringify(wis.json));
    console.log('QAD DB-bestand na wissen (db/wal bevatten DOCKEGEL/Pip/dan@):', dock('sh', '-c', "grep -c 'DOCKEGEL\\|Pip\\|dan@example' /data/waarom.db /data/waarom.db-wal || true").trim().replace(/\n/g, ' '));
    console.log('QAD logs:', execFileSync('docker', ['logs', 'waarom-server-1']).toString().includes('DOCKEGEL') ? 'LEK' : 'schoon', execFileSync('docker', ['logs', 'waarom-server-1']).toString().includes('dan@example') ? 'LEK mail' : '');
  }, 60_000);
});
