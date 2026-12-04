import { describe, expect, it } from 'vitest';
import { NietGekoppeld } from './api.ts';
import { maakServerApi } from './server-api.ts';

function opslag(start: Record<string, string>) {
  const m = new Map(Object.entries(start));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), has: (k: string) => m.has(k) };
}

describe('server-api: apparaattoken', () => {
  for (const status of [401, 403]) {
    it(`ruimt het token op bij ${status} ("niet meer gekoppeld") en meldt NietGekoppeld`, async () => {
      const o = opslag({ waarom_apparaat: 'tok' });
      const api = maakServerApi({ opslag: o as unknown as Storage, fetch: async () => new Response(JSON.stringify({ fout: 'Deze tablet is niet meer gekoppeld.' }), { status }) });
      await expect(api.profiel()).rejects.toBeInstanceOf(NietGekoppeld);
      expect(o.has('waarom_apparaat')).toBe(false);
    });
  }
  it('laat het token staan bij een storing (500)', async () => {
    const o = opslag({ waarom_apparaat: 'tok' });
    const api = maakServerApi({ opslag: o as unknown as Storage, fetch: async () => new Response('{}', { status: 500 }) });
    await expect(api.profiel()).rejects.toThrow();
    expect(o.has('waarom_apparaat')).toBe(true);
  });
  it('een foute koppelcode (403) wist geen bestaand token', async () => {
    const o = opslag({ waarom_apparaat: 'tok' });
    const api = maakServerApi({ opslag: o as unknown as Storage, fetch: async () => new Response('{}', { status: 403 }) });
    expect(await api.koppel('X')).toEqual({ ok: false, reden: 'ongeldig' });
    expect(o.has('waarom_apparaat')).toBe(true);
  });
  it('401 met verlopen:true: NietGekoppeld met reden token-verlopen, en het token is weg', async () => {
    const o = opslag({ waarom_apparaat: 'tok' });
    const api = maakServerApi({ opslag: o as unknown as Storage, fetch: async () => new Response(JSON.stringify({ verlopen: true }), { status: 401 }) });
    await expect(api.profiel()).rejects.toMatchObject({ name: 'NietGekoppeld', reden: 'token-verlopen' });
    expect(o.has('waarom_apparaat')).toBe(false);
  });
  it('header x-waarom-token: vernieuwen: POST /token met het oude token en bewaart het nieuwe', async () => {
    const o = opslag({ waarom_apparaat: 'oud' });
    const aanroepen: string[] = [];
    const api = maakServerApi({
      opslag: o as unknown as Storage,
      fetch: async (url, init) => {
        aanroepen.push(`${init?.method ?? 'GET'} ${String(url)} ${new Headers(init?.headers).get('authorization')}`);
        if (String(url).endsWith('/token')) return new Response(JSON.stringify({ apparaattoken: 'nieuw' }), { status: 200 });
        return new Response(JSON.stringify({ bijnaam: 'Sam', groep: '6-8' }), { status: 200, headers: { 'x-waarom-token': 'vernieuwen' } });
      },
    });
    await api.profiel();
    await new Promise((ok) => setTimeout(ok, 10));
    expect(aanroepen).toContain('POST /api/kind/token Bearer oud');
    expect(o.getItem('waarom_apparaat')).toBe('nieuw');
  });
  it('een mislukte vernieuwing is stil en laat het oude token staan', async () => {
    const o = opslag({ waarom_apparaat: 'oud' });
    const api = maakServerApi({
      opslag: o as unknown as Storage,
      fetch: async (url) => (String(url).endsWith('/token') ? new Response('{}', { status: 500 }) : new Response(JSON.stringify({ bijnaam: 'Sam', groep: '6-8' }), { status: 200, headers: { 'x-waarom-token': 'vernieuwen' } })),
    });
    await api.profiel();
    await new Promise((ok) => setTimeout(ok, 10));
    expect(o.getItem('waarom_apparaat')).toBe('oud');
  });
});
