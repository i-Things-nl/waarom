// De tablet in Partner (M7 punt 4B): koppelen met een relaiscode, het relais ophalen, en alleen zichtbare beurten
// lokaal bewaren. Tegen een nepserver met de vorm van server/src/routes/kind.ts.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import * as C from './partner-crypto.ts';
import { maakServerApi } from './server-api.ts';
import { maakGeheugenKluis, maakKluis } from './tablet-kluis.ts';

const V = JSON.parse(readFileSync(join(import.meta.dirname, '../../../docs/partner-testvectoren.json'), 'utf8')) as { invoer: Record<string, any>; uitkomst: Record<string, any> }; // eslint-disable-line @typescript-eslint/no-explicit-any
const { invoer: I, uitkomst: U } = V;
const PROFIEL = { bijnaam: 'Sam', groep: '6-8', gezinId: I.gezinId, kindId: I.kindId, apparaatId: I.tabletId, backup: true };

function opslag(start: Record<string, string> = {}) {
  const m = new Map(Object.entries(start));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), has: (k: string) => m.has(k) };
}
const ndjson = (regels: unknown[]) => new Response(regels.map((r) => JSON.stringify(r)).join('\n') + '\n', { status: 200 });
const wacht = (ms = 30) => new Promise((ok) => setTimeout(ok, ms));

beforeAll(async () => {
  await C.startCrypto();
});

describe('tablet: relais ophalen na het koppelen', () => {
  it('koppel(code, R) → profiel met id\'s → peilt tot het relais er is → G_t en B_t staan in de kluis, R is weg', async () => {
    const o = opslag();
    const kluisOpslag = maakGeheugenKluis();
    let relaisAanroepen = 0;
    const api = maakServerApi({
      opslag: o as unknown as Storage,
      kluis: kluisOpslag,
      relaisPeilMs: 5,
      fetch: async (url, init) => {
        const u = String(url);
        if (u.endsWith('/koppel')) return new Response(JSON.stringify({ apparaattoken: 'tok' }));
        if (u.endsWith('/profiel')) return new Response(JSON.stringify(PROFIEL));
        if (u.endsWith('/relais')) {
          expect(JSON.parse(String(init?.body))).toEqual({ id: U.relais.id });
          expect(new Headers(init?.headers).get('authorization')).toBe('Bearer tok');
          return ++relaisAanroepen < 3 ? new Response('{}', { status: 404 }) : new Response(JSON.stringify({ c: U.relais.tablet.c }));
        }
        return new Response('{}');
      },
    });
    expect(await api.koppel('CODE', I.r)).toEqual({ ok: true });
    expect(o.has('waarom_relais')).toBe(true);
    await api.profiel();
    await wacht(150);
    expect(relaisAanroepen).toBe(3);
    const s = (await kluisOpslag.haalSleutels())!;
    expect(Buffer.from(s.g).toString('hex')).toBe(U.g_t_hex);
    expect(Buffer.from(s.b).toString('hex')).toBe(U.b_t_hex);
    expect(s.ids).toEqual({ gezinId: I.gezinId, kindId: I.kindId, apparaatId: I.tabletId });
    expect(o.has('waarom_relais')).toBe(false);
  });
  it('zonder relaiscode of met een ongeldige: niets te halen, geen verzoek', async () => {
    for (const r of [undefined, 'te-kort', 'AAAAAAAAAAAAAAAAAAAI']) {
      const o = opslag();
      let relais = 0;
      const api = maakServerApi({
        opslag: o as unknown as Storage,
        kluis: maakGeheugenKluis(),
        fetch: async (url) => {
          if (String(url).endsWith('/koppel')) return new Response(JSON.stringify({ apparaattoken: 'tok' }));
          if (String(url).endsWith('/relais')) relais++;
          return new Response(JSON.stringify(PROFIEL));
        },
      });
      await api.koppel('CODE', r);
      await api.profiel();
      await wacht(20);
      expect(relais).toBe(0);
      expect(o.has('waarom_relais')).toBe(false);
    }
  });
  it('een verlopen R (na 6 minuten) wordt weggegooid zonder verzoek', async () => {
    const o = opslag({ waarom_apparaat: 'tok', waarom_relais: JSON.stringify({ r: I.r, tot: Date.now() - 1 }) });
    let relais = 0;
    const api = maakServerApi({ opslag: o as unknown as Storage, kluis: maakGeheugenKluis(), fetch: async (url) => { if (String(url).endsWith('/relais')) relais++; return new Response(JSON.stringify(PROFIEL)); } });
    await api.profiel();
    await wacht(20);
    expect(relais).toBe(0);
    expect(o.has('waarom_relais')).toBe(false);
  });
  it('een relais dat niet opent (verkeerde code): geen sleutels en geen herhaling', async () => {
    const o = opslag();
    const kluisOpslag = maakGeheugenKluis();
    let relais = 0;
    const api = maakServerApi({
      opslag: o as unknown as Storage,
      kluis: kluisOpslag,
      relaisPeilMs: 5,
      fetch: async (url) => {
        if (String(url).endsWith('/koppel')) return new Response(JSON.stringify({ apparaattoken: 'tok' }));
        if (String(url).endsWith('/relais')) { relais++; return new Response(JSON.stringify({ c: U.relais.tablet.c })); }
        return new Response(JSON.stringify(PROFIEL));
      },
    });
    await api.koppel('CODE', 'AAAAAAAAAAAAAAAAAAAA');
    await api.profiel();
    await wacht(60);
    expect(relais).toBe(1);
    expect(await kluisOpslag.haalSleutels()).toBeNull();
    expect(o.has('waarom_relais')).toBe(false);
  });
  it('Thuis (profiel zonder id\'s): de kluis wordt niet aangeraakt', async () => {
    const kluisOpslag = maakGeheugenKluis();
    const api = maakServerApi({ opslag: opslag({ waarom_apparaat: 'tok' }) as unknown as Storage, kluis: kluisOpslag, fetch: async () => new Response(JSON.stringify({ bijnaam: 'Sam', groep: '6-8' })) });
    await api.profiel();
    await wacht(20);
    expect(await kluisOpslag.haalSleutels()).toBeNull();
  });
});

describe('tablet: beurten lokaal bewaren', () => {
  async function opzet(verborgenPerVraag: (n: number) => unknown) {
    const kluisOpslag = maakGeheugenKluis();
    const k = await maakKluis(kluisOpslag);
    await k.ontvangRelais({ gezinId: I.gezinId, kindId: I.kindId, apparaatId: I.tabletId }, I.r, C.vanBase64(U.relais.tablet.c));
    const api = maakServerApi({
      opslag: opslag({ waarom_apparaat: 'tok' }) as unknown as Storage,
      kluis: kluisOpslag,
      fetch: async (url, init) => {
        if (String(url).endsWith('/profiel')) return new Response(JSON.stringify(PROFIEL));
        if (!String(url).endsWith('/vraag')) return new Response('{}');
        const n = (JSON.parse(String(init?.body)) as { volgnummer: number }).volgnummer;
        const v = verborgenPerVraag(n);
        const beurt = v === 'ontbreekt' ? { tekst: 'antwoord', volgnummer: n + 1, handtekening: 'h' } : { tekst: `antwoord ${n}`, verborgen: v, volgnummer: n + 1, handtekening: 'h' };
        return ndjson([{ soort: 'antwoord' }, { zin: 'x.' }, { meta: {} }, { einde: true, gebruikt: 1, totaal: 5, beurt }]);
      },
    });
    await api.profiel();
    const stel = async (t: string) => {
      const u = await api.vraag(t);
      if (u.soort === 'antwoord') for await (const z of u.zinnen) void z;
      await wacht(30);
    };
    const beurten = async () => (await k.leesBeurten(I.kindId)).map((b) => b.tekst);
    return { stel, beurten, kluisOpslag };
  }
  it('zichtbare beurten gaan versleuteld naar de kluis (vraag en antwoord)', async () => {
    const t = await opzet(() => false);
    await t.stel('Wat eet een egel?');
    expect(await t.beurten()).toEqual(['Wat eet een egel?', 'antwoord 0']);
    for (const b of await t.kluisOpslag.lijstBeurten(I.kindId)) expect(Buffer.from(b.c).toString()).not.toContain('egel');
  });
  it('een verborgen beurt: niets, en ook niets meer in dat gesprek (ook niet als een latere zichtbaar zegt)', async () => {
    const t = await opzet((n) => n === 2);
    await t.stel('Eerste vraag');
    expect(await t.beurten()).toHaveLength(2);
    await t.stel('Crisisvraag'); // volgnummer 2: verborgen
    await t.stel('Derde vraag'); // volgnummer 4: zichtbaar volgens de server, maar het gesprek is dicht
    expect(await t.beurten()).toEqual(['Eerste vraag', 'antwoord 0']);
  });
  it('het vlaggetje ontbreekt: niets bewaard', async () => {
    const t = await opzet(() => 'ontbreekt');
    await t.stel('Vraag');
    expect(await t.beurten()).toEqual([]);
  });
  it('"Wis mijn gesprekken" wist ook de lokale beurten (de sleutels blijven)', async () => {
    const t = await opzet(() => false);
    await t.stel('Vraag');
    expect(await t.beurten()).toHaveLength(2);
    const k = await maakKluis(t.kluisOpslag);
    const api = maakServerApi({ opslag: opslag({ waarom_apparaat: 'tok' }) as unknown as Storage, kluis: t.kluisOpslag, fetch: async (url) => new Response(String(url).endsWith('/profiel') ? JSON.stringify(PROFIEL) : '{}') });
    await api.profiel();
    await api.wisGesprekken();
    expect(await k.leesBeurten(I.kindId)).toEqual([]);
    expect(await k.heeftSleutels()).toBe(true);
  });
});
