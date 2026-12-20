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
const PROFIEL = { bijnaam: 'Sam', groep: '6-8', leeftijdsgroep: '6-8', gezinId: I.gezinId, kindId: I.kindId, apparaatId: I.tabletId, backup: true };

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

describe('tablet: back-up uploaden', () => {
  async function opzet(profiel: Record<string, unknown> = PROFIEL, begin: Record<string, string> = {}) {
    const kluisOpslag = maakGeheugenKluis();
    const k = await maakKluis(kluisOpslag);
    await k.ontvangRelais({ gezinId: I.gezinId, kindId: I.kindId, apparaatId: I.tabletId }, I.r, C.vanBase64(U.relais.tablet.c));
    const o = opslag({ waarom_apparaat: 'tok', ...begin });
    const uploads: { tijdstip: string; inhoud: string; status: number }[] = [];
    let status = 200;
    const api = maakServerApi({
      opslag: o as unknown as Storage,
      kluis: kluisOpslag,
      backupControleMs: 0,
      fetch: async (url, init) => {
        const u = String(url);
        if (u.endsWith('/profiel')) return new Response(JSON.stringify(profiel));
        if (u.endsWith('/backup')) {
          uploads.push({ ...(JSON.parse(String(init?.body)) as { tijdstip: string; inhoud: string }), status });
          return new Response(status === 200 ? '{"ok":true}' : '{}', { status });
        }
        if (u.endsWith('/vraag')) {
          const n = (JSON.parse(String(init?.body)) as { volgnummer: number }).volgnummer;
          return ndjson([{ soort: 'antwoord' }, { zin: 'x.' }, { meta: { onderwerpen: ['egels'] } }, { einde: true, gebruikt: 1, totaal: 5, beurt: { tekst: `antwoord ${n}`, verborgen: false, volgnummer: n + 1, handtekening: 'h' } }]);
        }
        return new Response('{}');
      },
    });
    const stel = async (t: string) => {
      const x = await api.vraag(t);
      if (x.soort === 'antwoord') for await (const z of x.zinnen) void z;
      await wacht(40);
    };
    const lees = async (b: { tijdstip: string; inhoud: string }) => {
      const s = (await kluisOpslag.haalSleutels())!;
      const t = C.ontsleutel(s.b, C.vanBase64(b.inhoud), C.aadBackup(I.gezinId, I.tabletId, b.tijdstip));
      return t ? (JSON.parse(new TextDecoder().decode(t)) as { kindId: string; tijdstip: string; gesprekken: { onderwerpen: string[]; beurten: { tekst: string }[] | null }[] }) : null;
    };
    return { api, o, uploads, stel, lees, zetStatus: (s: number) => void (status = s), kluisOpslag };
  }

  it('een back-up is aan de beurt: gemaakt met B_t, tijdstip in de AAD, onderwerpen uit de meta, en het tijdstip is ISO met ms', async () => {
    const t = await opzet();
    await t.api.profiel();
    await wacht(60); // de eerste controle (niets te melden) loopt af voordat het kind iets vraagt
    await t.stel('Wat eet een egel?');
    expect(t.uploads).toHaveLength(0); // nog niets "aan de beurt": er was al een poging vandaag? nee: leeg gesprek werd overgeslagen
    // 21 uur later is de volgende controle aan de beurt
    t.o.setItem('waarom_backup_laatst', String(Date.now() - 21 * 3_600_000));
    await t.api.profiel();
    await wacht(80);
    expect(t.uploads).toHaveLength(1);
    expect(t.uploads[0]!.tijdstip).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    const inhoud = (await t.lees(t.uploads[0]!))!;
    expect(inhoud).toMatchObject({ kindId: I.kindId, tijdstip: t.uploads[0]!.tijdstip });
    expect(inhoud.gesprekken[0]).toMatchObject({ onderwerpen: ['egels'] });
    expect(inhoud.gesprekken[0]!.beurten!.map((b) => b.tekst)).toEqual(['Wat eet een egel?', 'antwoord 0']);
  });
  it('na een nieuw gesprek binnen 10 minuten een nieuwe back-up, zodat de ouder snel kan lezen', async () => {
    const t = await opzet(PROFIEL, { waarom_backup_laatst: String(Date.now() - 3_600_000) });
    await t.api.profiel();
    await wacht(60);
    await t.stel('vraag');
    await wacht(80);
    expect(t.uploads).toHaveLength(1);
    expect(t.o.getItem('waarom_backup_nieuw')).toBeNull();
  });
  it('niet vaker dan eens per 10 minuten (nieuw gesprek) of 20 uur; 409 (nieuwere of uit) telt als klaar', async () => {
    const t = await opzet(PROFIEL, { waarom_backup_laatst: String(Date.now() - 5 * 60_000) });
    await t.api.profiel();
    await wacht(60); // de eerste controle (niets te melden) loopt af voordat het kind iets vraagt
    await t.stel('vraag');
    await t.api.profiel();
    await wacht(60);
    expect(t.uploads).toHaveLength(0);
    t.o.setItem('waarom_backup_laatst', String(Date.now() - 25 * 3_600_000));
    t.zetStatus(409);
    await t.api.profiel();
    await wacht(80);
    expect(t.uploads).toHaveLength(1);
    expect(Number(t.o.getItem('waarom_backup_laatst'))).toBeGreaterThan(Date.now() - 5000);
  });
  it('de ouder zette de back-up uit (profiel.backup false): niets uploaden', async () => {
    const t = await opzet({ ...PROFIEL, backup: false }, { waarom_backup_laatst: String(Date.now() - 30 * 3_600_000) });
    await t.api.profiel();
    await wacht(60); // de eerste controle (niets te melden) loopt af voordat het kind iets vraagt
    await t.stel('vraag');
    await t.api.profiel();
    await wacht(60);
    expect(t.uploads).toHaveLength(0);
  });
  it('"Wis mijn gesprekken": meteen een nieuwe, lege back-up zodat de oude op de server vervangen wordt; mislukt dat, dan blijft het nodig', async () => {
    const t = await opzet();
    await t.api.profiel();
    await wacht(60); // de eerste controle (niets te melden) loopt af voordat het kind iets vraagt
    await t.stel('vraag');
    t.zetStatus(500);
    await t.api.wisGesprekken();
    await wacht(80);
    expect(t.uploads).toHaveLength(1);
    expect(t.o.getItem('waarom_backup_nodig')).toBe('1');
    t.zetStatus(200);
    await t.api.profiel();
    await wacht(80);
    expect(t.uploads).toHaveLength(2);
    expect((await t.lees(t.uploads[1]!))!.gesprekken).toEqual([]);
    expect(t.o.getItem('waarom_backup_nodig')).toBeNull();
  });
  it('na "Wis mijn gesprekken" begint er een nieuw gesprekId (r2-nit): een eerder, dichtgegaan gesprek komt niet terug', async () => {
    const ids: string[] = [];
    const api = maakServerApi({
      opslag: opslag({ waarom_apparaat: 'tok' }) as unknown as Storage,
      kluis: maakGeheugenKluis(),
      backupControleMs: 0,
      fetch: async (url, init) => {
        if (String(url).endsWith('/vraag')) {
          const b = JSON.parse(String(init?.body)) as { gesprekId: string; volgnummer: number };
          ids.push(`${b.gesprekId}:${b.volgnummer}`);
          return ndjson([{ soort: 'antwoord' }, { zin: 'x.' }, { meta: {} }, { einde: true, beurt: { tekst: 'a', verborgen: false, volgnummer: b.volgnummer + 1, handtekening: 'h' } }]);
        }
        return new Response(String(url).endsWith('/profiel') ? JSON.stringify(PROFIEL) : '{}');
      },
    });
    for (const t of ['een', 'twee']) {
      const x = await api.vraag(t);
      if (x.soort === 'antwoord') for await (const z of x.zinnen) void z;
    }
    await api.wisGesprekken();
    const x = await api.vraag('drie');
    if (x.soort === 'antwoord') for await (const z of x.zinnen) void z;
    const [a1, a2, a3] = ids.map((i) => i.split(':'));
    expect(a1![0]).toBe(a2![0]);
    expect(a3![0]).not.toBe(a1![0]);
    expect(a3![1]).toBe('0');
  });
  it('9+: "deel het laatste gesprek" zet gedeeld in de meta en vraagt een nieuwe back-up', async () => {
    const t = await opzet({ ...PROFIEL, leeftijdsgroep: '9-11' });
    await t.api.profiel();
    await wacht(60); // de eerste controle (niets te melden) loopt af voordat het kind iets vraagt
    await t.stel('vraag');
    await t.api.deelLaatsteGesprek(true);
    await wacht(80);
    expect(t.uploads).toHaveLength(1);
    expect((await t.lees(t.uploads[0]!))!.gesprekken[0]!.beurten).toHaveLength(2);
  });
});

describe('tablet: delen 9+ in Partner (r1-M1)', () => {
  it('profiel.laatsteGesprekGedeeld komt uit de meta van de tablet (de server geeft false), en delen zet het in de meta', async () => {
    const kluisOpslag = maakGeheugenKluis();
    const kluis = await maakKluis(kluisOpslag);
    await kluis.ontvangRelais({ gezinId: I.gezinId, kindId: I.kindId, apparaatId: I.tabletId }, I.r, C.vanBase64(U.relais.tablet.c));
    await kluis.werkGesprekBij(I.kindId, 'g1', (m) => ({ ...m, gedeeld: true }), '2026-12-04T08:00:00.000Z');
    const api = maakServerApi({
      opslag: opslag({ waarom_apparaat: 'tok' }) as unknown as Storage,
      kluis: kluisOpslag,
      backupControleMs: 0,
      fetch: async (url) => (String(url).endsWith('/profiel') ? new Response(JSON.stringify({ ...PROFIEL, leeftijdsgroep: '9-11', groep: '9-11', ouderLeesMelding: false, laatsteGesprekGedeeld: false })) : new Response('{"gedeeld":true}')),
    });
    const p = await api.profiel();
    expect(p.laatsteGesprekGedeeld).toBe(true);
    expect(p.ouderLeesMelding).toBe(false);
  });
});
