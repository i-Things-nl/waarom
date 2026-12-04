import { describe, expect, it } from 'vitest';
import type { Dashboard, Gezin, Melding, OuderApi } from './ouder-api.ts';
import type { BackupStand, SleutelApi } from './partner-api.ts';
import { metBackups, samenvatting } from './partner-ouder-api.ts';

const NU = Date.parse('2026-12-04T12:00:00.000Z');
const KIND = 'kind-1';
const dashboardBasis = (zichtbaarheid: Dashboard['zichtbaarheid']): Dashboard =>
  ({ kind: { id: KIND, bijnaam: 'Sam' }, zichtbaarheid, periode: 'Afgelopen 7 dagen', vragenDezeWeek: 3, onderwerpen: [], opener: '', gesprekken: [] }) as unknown as Dashboard;
const gezin = { gezinId: 'gezin-1', kinderen: [{ id: KIND, bijnaam: 'Sam' }] } as unknown as Gezin;

function api(o: { zicht?: Dashboard['zichtbaarheid']; melding?: Partial<Melding> & { box?: string | null } } = {}): OuderApi {
  return {
    gezin: async () => gezin,
    dashboard: async () => dashboardBasis(o.zicht ?? 'hele-gesprekken'),
    melding: async () => ({ id: 'm1', kindId: KIND, kindBijnaam: 'Sam', ernst: 'middel', generiek: false, titel: null, uitleg: null, tip: null, ...o.melding }) as unknown as Melding,
  } as unknown as OuderApi;
}
const sleutel = (stand: BackupStand, melding: Awaited<ReturnType<SleutelApi['openMeldingBox']>> = null): SleutelApi => ({ leesBackups: async () => stand, openMeldingBox: async () => melding }) as unknown as SleutelApi;
const gesprek = (id: string, start: string, o: { gedeeld?: boolean; beurten?: boolean; onderwerpen?: string[] } = {}) => ({
  id,
  start,
  gedeeld: o.gedeeld ?? false,
  onderwerpen: o.onderwerpen ?? [],
  beurten: o.beurten === false ? null : [{ rol: 'kind' as const, tekst: 'Wat eet een egel?', tijd: start }, { rol: 'waarom' as const, tekst: 'Insecten.', tijd: start }],
});
const backup = (gesprekken: ReturnType<typeof gesprek>[], kindId = KIND): BackupStand => ({ backups: [{ apparaatId: 'a1', tabletNaam: 'iPad', kindId, tijdstip: '2026-12-04T07:00:00.000Z', gesprekken }], problemen: [] });

describe('metBackups: dashboard', () => {
  it('3–8: titel en samenvatting uit de back-up; onderwerpen geteld; opener; alleen de laatste 7 dagen en alleen dit kind', async () => {
    const s = backup([gesprek('g1', '2026-12-04T06:00:00.000Z', { onderwerpen: ['egels'] }), gesprek('g0', '2026-11-20T06:00:00.000Z')]);
    s.backups.push({ apparaatId: 'a2', tabletNaam: 'ander', kindId: 'kind-2', tijdstip: '2026-12-04T07:00:00.000Z', gesprekken: [gesprek('x', '2026-12-04T06:30:00.000Z')] });
    const d = await metBackups(api(), sleutel(s), () => NU).dashboard(KIND);
    expect(d.gesprekken.map((g) => g.id)).toEqual(['g1']);
    expect(d.gesprekken[0]).toMatchObject({ titel: 'Egels', samenvatting: 'Eén vraag over egels.', gedeeld: true });
    expect(d.onderwerpen).toEqual([{ naam: 'egels', aantal: 1 }]);
    expect(d.opener).toBe('Vraag eens: "Sam, wat weet jij over egels?"');
    expect(d.overzicht).toEqual({ laatsteBackup: '2026-12-04T07:00:00.000Z', problemen: [] });
  });
  it('9+: een gesprek dat het kind niet deelde heeft geen tekst en staat als niet gedeeld; gedeeld wel', async () => {
    const s = backup([gesprek('prive', '2026-12-04T06:00:00.000Z', { beurten: false, onderwerpen: ['school'] }), gesprek('deel', '2026-12-04T06:30:00.000Z', { gedeeld: true, onderwerpen: ['egels'] })]);
    const d = await metBackups(api({ zicht: 'onderwerpen-en-gedeeld' }), sleutel(s), () => NU).dashboard(KIND);
    const prive = d.gesprekken.find((g) => g.id === 'prive')!;
    expect(prive).toMatchObject({ gedeeld: false, samenvatting: '', titel: 'School' });
    expect(d.gesprekken.find((g) => g.id === 'deel')!.gedeeld).toBe(true);
  });
  it('geen back-up, problemen en een mislukte lees: het dashboard blijft werken', async () => {
    const leeg = await metBackups(api(), sleutel({ backups: [], problemen: [] }), () => NU).dashboard(KIND);
    expect(leeg.gesprekken).toEqual([]);
    expect(leeg.overzicht).toEqual({ laatsteBackup: null, problemen: [] });
    const prob = await metBackups(api(), sleutel({ backups: [], problemen: [{ tabletNaam: 'iPad', soort: 'ouder' }] }), () => NU).dashboard(KIND);
    expect(prob.overzicht!.problemen).toEqual([{ tabletNaam: 'iPad', soort: 'ouder' }]);
    const stuk = metBackups(api(), { leesBackups: async () => { throw new Error('netwerk'); } } as unknown as SleutelApi, () => NU);
    expect((await stuk.dashboard(KIND)).gesprekken).toEqual([]);
  });
  it('samenvatting zonder onderwerp noemt de eerste vraag', () => {
    expect(samenvatting(2, [], 'Waarom is de lucht blauw?')).toBe('Twee vragen, de eerste: „Waarom is de lucht blauw?”');
  });
});

describe('metBackups: heel gesprek', () => {
  it('geeft de beurten; niet gedeeld → tekst zonder beurten; onbekend → fout', async () => {
    const s = backup([gesprek('g1', '2026-12-04T06:00:00.000Z'), gesprek('prive', '2026-12-04T06:10:00.000Z', { beurten: false })]);
    const a = metBackups(api(), sleutel(s), () => NU);
    expect(await a.gesprek(KIND, 'g1')).toMatchObject({ soort: 'inhoud', kindZietDit: false, beurten: [{ tekst: 'Wat eet een egel?' }, { tekst: 'Insecten.' }] });
    expect(await a.gesprek(KIND, 'prive')).toEqual({ soort: 'niet-gedeeld', tekst: 'Sam heeft dit gesprek niet gedeeld.' });
    await expect(a.gesprek(KIND, 'weg')).rejects.toThrow(/niet \(meer\) in de back-up/);
    await expect(a.gesprek('kind-2', 'g1')).rejects.toThrow(); // een gesprek van een ander kind is er niet
  });
});

describe('metBackups: melding', () => {
  const leeg: BackupStand = { backups: [], problemen: [] };
  it('vult titel en tip uit de box; de box zelf gaat niet door naar de UI', async () => {
    const m = await metBackups(api({ melding: { box: 'AAAA' } }), sleutel(leeg, { categorie: 'geweld', tekst: 'Oorlog en geweld', gesprekstip: 'Vraag wat Sam gezien heeft.' })).melding('m1');
    expect(m).toMatchObject({ generiek: false, titel: 'Oorlog en geweld', tip: 'Vraag wat Sam gezien heeft.' });
    expect('box' in m).toBe(false);
  });
  it('zorgsignaal: generiek, zonder onderwerp of tip', async () => {
    const m = await metBackups(api({ melding: { box: 'AAAA' } }), sleutel(leeg, { categorie: 'zorgsignaal' })).melding('m1');
    expect(m).toMatchObject({ generiek: true, titel: null, tip: null });
  });
  it('box niet te openen of S ontbreekt: een eerlijke regel, geen leeg scherm', async () => {
    const kapot = await metBackups(api({ melding: { box: 'AAAA' } }), sleutel(leeg, null)).melding('m1');
    expect(kapot.titel).toMatch(/kan hem niet openen/);
    expect(kapot.uitleg).toMatch(/beschadigd|andere herstelkaart/);
    const zonder = await metBackups(api({ melding: { box: 'AAAA' } }), sleutel(leeg, 'geen-sleutel')).melding('m1');
    expect(zonder.uitleg).toMatch(/herstelkaart in op deze telefoon/);
  });
  it('zonder box (bijv. Thuis): de melding gaat ongewijzigd door', async () => {
    const m = await metBackups(api({ melding: { titel: 'X' } }), sleutel(leeg)).melding('m1');
    expect(m.titel).toBe('X');
  });
});
