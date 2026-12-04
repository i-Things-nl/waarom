/**
 * Review-r2 O3 (M6-securityreview, M7): het apparaattoken van een tablet werkt hooguit een jaar. Na 300
 * dagen vraagt de server om een nieuw token; het vorige blijft dan nog 7 dagen geldig.
 */
import { describe, expect, it } from 'vitest';
import { hashToken, nieuwToken } from '../src/auth/tokens.js';
import { m4Omgeving } from './m4-hulp.js';

const DAG = 24 * 60 * 60_000;

function opzet() {
  const o = m4Omgeving();
  const koppel = async () => {
    const code = nieuwToken();
    o.opslag.toegang.maakKoppelcode(hashToken(code), o.gezinId, o.kindId, '2099-01-01T00:00:00.000Z');
    const r = await o.app.request('/api/kind/koppel', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code, naam: 'iPad' }) });
    return ((await r.json()) as { apparaattoken: string }).apparaattoken;
  };
  const profiel = (token: string) => o.app.request('/api/kind/profiel', { headers: { authorization: `Bearer ${token}` } });
  const vernieuw = async (token: string) => {
    const r = await o.app.request('/api/kind/token', { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: '{}' });
    return { status: r.status, json: (await r.json()) as { apparaattoken?: string }, header: r.headers.get('x-waarom-token') };
  };
  const later = (dagen: number) => {
    o.klok.nu = new Date(o.klok.nu.getTime() + dagen * DAG);
  };
  return { o, koppel, profiel, vernieuw, later };
}

describe('O3: maximale levensduur van het apparaattoken', () => {
  it('na 300 dagen: header "vernieuwen"; nieuw token werkt, het oude nog 7 dagen', async () => {
    const t = opzet();
    const oud = await t.koppel();
    const vers = await t.profiel(oud);
    expect(vers.status).toBe(200);
    expect(vers.headers.get('x-waarom-token')).toBeNull();
    t.later(300);
    const oudJaar = await t.profiel(oud);
    expect(oudJaar.status).toBe(200);
    expect(oudJaar.headers.get('x-waarom-token')).toBe('vernieuwen');

    const v = await t.vernieuw(oud);
    expect(v.status).toBe(200);
    expect(v.header).toBeNull();
    const nieuw = v.json.apparaattoken!;
    expect(nieuw).not.toBe(oud);
    const r = await t.profiel(nieuw);
    expect(r.status).toBe(200);
    expect(r.headers.get('x-waarom-token')).toBeNull();
    // Het oude werkt nog even (het antwoord kan verloren zijn gegaan), daarna niet meer.
    expect((await t.profiel(oud)).status).toBe(200);
    t.later(7);
    expect((await t.profiel(oud)).status).toBe(401);
    expect((await t.profiel(nieuw)).status).toBe(200);
  });

  it('antwoord verloren: vernieuwen met het vorige token geeft weer een werkend token', async () => {
    const t = opzet();
    const oud = await t.koppel();
    t.later(301);
    const eerste = (await t.vernieuw(oud)).json.apparaattoken!;
    const tweede = await t.vernieuw(oud);
    expect(tweede.status).toBe(200);
    expect((await t.profiel(tweede.json.apparaattoken!)).status).toBe(200);
    // Het eerste nieuwe token is vervangen (er is maar één huidig token).
    expect((await t.profiel(eerste)).status).toBe(401);
  });

  it('niet vernieuwd: na een jaar opnieuw koppelen', async () => {
    const t = opzet();
    const oud = await t.koppel();
    t.later(365);
    const r = await t.profiel(oud);
    expect(r.status).toBe(401);
    expect(await r.json()).toMatchObject({ verlopen: true });
    expect((await t.vernieuw(oud)).status).toBe(401);
  });

  it('een ingetrokken tablet kan zijn token niet vernieuwen', async () => {
    const t = opzet();
    const oud = await t.koppel();
    const apparaat = t.o.opslag.toegang.apparaat(hashToken(oud))!;
    t.o.g.apparaten.trekIn(apparaat.apparaatId);
    t.later(301);
    expect((await t.vernieuw(oud)).status).toBe(403);
  });
});
