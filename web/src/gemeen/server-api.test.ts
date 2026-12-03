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
});
