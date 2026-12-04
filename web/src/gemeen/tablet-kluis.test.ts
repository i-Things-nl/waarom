import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import * as C from './partner-crypto.ts';
import { bewaarGesprekBeurt, magBewaren, maakGeheugenKluis, maakKluis, type TabletIds } from './tablet-kluis.ts';

const V = JSON.parse(readFileSync(join(import.meta.dirname, '../../../docs/partner-testvectoren.json'), 'utf8')) as { invoer: Record<string, any>; uitkomst: Record<string, any> }; // eslint-disable-line @typescript-eslint/no-explicit-any
const { invoer: I, uitkomst: U } = V;
const ids: TabletIds = { gezinId: I.gezinId, kindId: I.kindId, apparaatId: I.tabletId };

beforeAll(async () => {
  await C.startCrypto();
});

describe('tabletkluis: relais', () => {
  it('opent het relais uit de testvectoren en bewaart G_t en B_t', async () => {
    const opslag = maakGeheugenKluis();
    const kluis = await maakKluis(opslag);
    expect(await kluis.heeftSleutels()).toBe(false);
    expect(await kluis.ontvangRelais(ids, I.r, C.vanBase64(U.relais.tablet.c))).toBe(true);
    const s = (await kluis.sleutels())!;
    expect(Buffer.from(s.g).toString('hex')).toBe(U.g_t_hex);
    expect(Buffer.from(s.b).toString('hex')).toBe(U.b_t_hex);
    expect(s.ids).toEqual(ids);
  });
  it('een relais voor een ander gezin, met de verkeerde code of voor de telefoon opent niet', async () => {
    const kluis = await maakKluis(maakGeheugenKluis());
    const c = C.vanBase64(U.relais.tablet.c);
    expect(await kluis.ontvangRelais({ ...ids, gezinId: '11111111-2222-4333-8444-000000000000' }, I.r, c)).toBe(false);
    expect(await kluis.ontvangRelais(ids, 'AAAAAAAAAAAAAAAAAAAA', c)).toBe(false);
    expect(await kluis.ontvangRelais(ids, I.r, C.vanBase64(U.relais.telefoon.c))).toBe(false);
    expect(await kluis.heeftSleutels()).toBe(false);
  });
});

describe('tabletkluis: beurten', () => {
  const opzet = async () => {
    const opslag = maakGeheugenKluis();
    const kluis = await maakKluis(opslag);
    await kluis.ontvangRelais(ids, I.r, C.vanBase64(U.relais.tablet.c));
    return { opslag, kluis };
  };
  const beurten = (n: number, verborgen: unknown) => ({
    kindId: ids.kindId,
    gesprekId: 'gesprek-0001',
    vraag: { volgnummer: n, tekst: `vraag ${n}`, tijd: '2026-12-04T06:50:00.000Z' },
    antwoord: { volgnummer: n + 1, tekst: `antwoord ${n}`, tijd: '2026-12-04T06:50:05.000Z' },
    beurt: verborgen === undefined ? {} : { verborgen },
  });

  it('bewaart versleuteld en leest terug; de opgeslagen bytes bevatten de tekst niet', async () => {
    const { opslag, kluis } = await opzet();
    expect(await bewaarGesprekBeurt(kluis, new Set(), beurten(0, false))).toBe(true);
    const ruw = await opslag.lijstBeurten(ids.kindId);
    expect(ruw).toHaveLength(2);
    for (const b of ruw) expect(Buffer.from(b.c).toString('utf8')).not.toContain('vraag');
    expect((await kluis.leesBeurten(ids.kindId)).map((b) => b.tekst)).toEqual(['vraag 0', 'antwoord 0']);
  });
  it('dezelfde bytes als de testvector (G_t, AAD en nonce kloppen met de server)', async () => {
    const g = Buffer.from(U.g_t_hex, 'hex');
    const bytes = C.versleutelMetNonce(new Uint8Array(g), new TextEncoder().encode(I.beurt), C.aadBeurtLokaal(I.kindId, I.gesprekId, I.volgnummer), Uint8Array.from(Buffer.from(I.nonce_hex, 'hex')));
    expect(C.naarBase64(bytes)).toBe(U.beurt_lokaal.bytes);
  });
  it('verborgen: true → niets bewaard, ook niet de vraag, en het gesprek is dicht', async () => {
    const { opslag, kluis } = await opzet();
    const dicht = new Set<string>();
    expect(await bewaarGesprekBeurt(kluis, dicht, beurten(0, true))).toBe(false);
    expect(await opslag.lijstBeurten(ids.kindId)).toHaveLength(0);
    // een latere "zichtbare" beurt in hetzelfde gesprek wordt ook niet bewaard
    expect(await bewaarGesprekBeurt(kluis, dicht, beurten(2, false))).toBe(false);
    expect(await opslag.lijstBeurten(ids.kindId)).toHaveLength(0);
    // een ander gesprek (nieuw gesprek na pauze) werkt weer
    expect(await bewaarGesprekBeurt(kluis, dicht, { ...beurten(0, false), gesprekId: 'gesprek-0002' })).toBe(true);
  });
  it('het vlaggetje ontbreekt of is geen boolean → niets bewaren (fail-closed)', async () => {
    for (const v of [undefined, 'false', 0, null]) {
      const { opslag, kluis } = await opzet();
      expect(await bewaarGesprekBeurt(kluis, new Set(), beurten(0, v))).toBe(false);
      expect(await opslag.lijstBeurten(ids.kindId)).toHaveLength(0);
    }
    expect(magBewaren(null)).toBe(false);
    expect(magBewaren(undefined)).toBe(false);
    expect(magBewaren({ verborgen: false })).toBe(true);
  });
  it('zonder sleutels of voor een ander kind: niets bewaard', async () => {
    const leeg = await maakKluis(maakGeheugenKluis());
    expect(await bewaarGesprekBeurt(leeg, new Set(), beurten(0, false))).toBe(false);
    const { opslag, kluis } = await opzet();
    expect(await bewaarGesprekBeurt(kluis, new Set(), { ...beurten(0, false), kindId: '00000000-0000-4000-8000-000000000000' })).toBe(false);
    expect(await opslag.lijstBeurten('00000000-0000-4000-8000-000000000000')).toHaveLength(0);
  });
  it('een beurt met een geknoeide AAD (ander volgnummer) wordt niet teruggelezen; wisBeurten laat de sleutels staan', async () => {
    const { opslag, kluis } = await opzet();
    await bewaarGesprekBeurt(kluis, new Set(), beurten(0, false));
    const [eerste] = await opslag.lijstBeurten(ids.kindId);
    await opslag.zetBeurt({ ...eerste!, sleutel: `${ids.kindId}|gesprek-0001|99`, volgnummer: 99 });
    expect((await kluis.leesBeurten(ids.kindId)).map((b) => b.volgnummer)).toEqual([0, 1]);
    await kluis.wisBeurten();
    expect(await kluis.leesBeurten(ids.kindId)).toEqual([]);
    expect(await kluis.heeftSleutels()).toBe(true);
    await kluis.wisAlles();
    expect(await kluis.heeftSleutels()).toBe(false);
  });
});

describe('tabletkluis: back-up (deel C)', () => {
  const opzet = async () => {
    const opslag = maakGeheugenKluis();
    const kluis = await maakKluis(opslag);
    await kluis.ontvangRelais(ids, I.r, C.vanBase64(U.relais.tablet.c));
    return { opslag, kluis };
  };
  const vul = async (kluis: Awaited<ReturnType<typeof maakKluis>>, gesprekId: string, start: string, gedeeld: boolean) => {
    const dicht = new Set<string>();
    await bewaarGesprekBeurt(kluis, dicht, {
      kindId: ids.kindId,
      gesprekId,
      vraag: { volgnummer: 0, tekst: `vraag in ${gesprekId}`, tijd: start },
      antwoord: { volgnummer: 1, tekst: `antwoord in ${gesprekId}`, tijd: start },
      beurt: { verborgen: false },
    });
    await kluis.werkGesprekBij(ids.kindId, gesprekId, (m) => ({ ...m, gedeeld, onderwerpen: ['egels'] }), start);
  };
  const open = async (opslag: ReturnType<typeof maakGeheugenKluis>, bytes: Uint8Array, tijdstip: string) => {
    const s = (await opslag.haalSleutels())!;
    const t = C.ontsleutel(s.b, bytes, C.aadBackup(ids.gezinId, ids.apparaatId, tijdstip));
    return t ? (JSON.parse(new TextDecoder().decode(t)) as { versie: number; kindId: string; tijdstip: string; gesprekken: { id: string; gedeeld: boolean; onderwerpen: string[]; beurten: { tekst: string }[] | null }[] }) : null;
  };
  const TIJD = '2026-12-04T07:00:00.000Z';

  it('3–8: hele gesprekken; opent met B_t en de AAD van de server; kindId en tijdstip staan in de inhoud', async () => {
    for (const groep of ['3-5', '6-8'] as const) {
      const { opslag, kluis } = await opzet();
      await vul(kluis, 'gesprek-a', '2026-12-04T06:00:00.000Z', false);
      const b = (await kluis.maakBackup({ kindId: ids.kindId, groep, tijdstip: TIJD, maxBytes: 5_000_000 }))!;
      const inhoud = (await open(opslag, b.bytes, TIJD))!;
      expect(inhoud).toMatchObject({ versie: 1, kindId: ids.kindId, tijdstip: TIJD });
      expect(inhoud.gesprekken).toHaveLength(1);
      expect(inhoud.gesprekken[0]!.beurten!.map((x) => x.tekst)).toEqual(['vraag in gesprek-a', 'antwoord in gesprek-a']);
      expect(inhoud.gesprekken[0]!.onderwerpen).toEqual(['egels']);
      // een ander tijdstip in de AAD (een oudere back-up onderschuiven) opent niet
      expect(await open(opslag, b.bytes, '2026-12-03T07:00:00.000Z')).toBeNull();
    }
  });
  it('9–11 en 12+: onderwerpen; beurten alleen van gedeelde gesprekken, anders null', async () => {
    for (const groep of ['9-11', '12+'] as const) {
      const { opslag, kluis } = await opzet();
      await vul(kluis, 'gesprek-prive', '2026-12-04T06:00:00.000Z', false);
      await vul(kluis, 'gesprek-gedeeld', '2026-12-04T06:30:00.000Z', true);
      const inhoud = (await open(opslag, (await kluis.maakBackup({ kindId: ids.kindId, groep, tijdstip: TIJD, maxBytes: 5_000_000 }))!.bytes, TIJD))!;
      const prive = inhoud.gesprekken.find((g) => g.id === 'gesprek-prive')!;
      const gedeeld = inhoud.gesprekken.find((g) => g.id === 'gesprek-gedeeld')!;
      expect(prive.beurten).toBeNull();
      expect(prive.onderwerpen).toEqual(['egels']);
      expect(gedeeld.beurten).toHaveLength(2);
      // de tekst van het privé gesprek staat nergens in de back-up
      expect(JSON.stringify(inhoud)).not.toContain('vraag in gesprek-prive');
    }
  });
  it('r1-test: een verborgen (crisis)beurt komt nooit in een back-up, ook niet erna in dat gesprek', async () => {
    const { opslag, kluis } = await opzet();
    const dicht = new Set<string>();
    const x = (n: number, tekst: string, verborgen: boolean) => ({ kindId: ids.kindId, gesprekId: 'g1', vraag: { volgnummer: n, tekst: `K:${tekst}`, tijd: TIJD }, antwoord: { volgnummer: n + 1, tekst: `W:${tekst}`, tijd: TIJD }, beurt: { verborgen } });
    await bewaarGesprekBeurt(kluis, dicht, x(0, 'gewoon', false));
    await kluis.werkGesprekBij(ids.kindId, 'g1', (m) => m, TIJD);
    await bewaarGesprekBeurt(kluis, dicht, x(2, 'ik wil niet meer leven', true));
    await bewaarGesprekBeurt(kluis, dicht, x(4, 'vervolg', false));
    const inhoud = (await open(opslag, (await kluis.maakBackup({ kindId: ids.kindId, groep: '6-8', tijdstip: TIJD, maxBytes: 5_000_000 }))!.bytes, TIJD))!;
    const tekst = JSON.stringify(inhoud);
    expect(tekst).toContain('K:gewoon');
    expect(tekst).not.toContain('leven');
    expect(tekst).not.toContain('vervolg');
  });
  it('een gesprek zonder bewaarde beurt (alleen crisis) komt niet voor; geen sleutels of ander kind: geen back-up', async () => {
    const { opslag, kluis } = await opzet();
    await kluis.werkGesprekBij(ids.kindId, 'alleen-meta', (m) => m, TIJD);
    const inhoud = (await open(opslag, (await kluis.maakBackup({ kindId: ids.kindId, groep: '6-8', tijdstip: TIJD, maxBytes: 5_000_000 }))!.bytes, TIJD))!;
    expect(inhoud.gesprekken).toEqual([]);
    expect(await kluis.maakBackup({ kindId: '00000000-0000-4000-8000-000000000000', groep: '6-8', tijdstip: TIJD, maxBytes: 5_000_000 })).toBeNull();
    const leeg = await maakKluis(maakGeheugenKluis());
    expect(await leeg.maakBackup({ kindId: ids.kindId, groep: '6-8', tijdstip: TIJD, maxBytes: 5_000_000 })).toBeNull();
  });
  it('te groot: de oudste gesprekken vallen af', async () => {
    const { opslag, kluis } = await opzet();
    await vul(kluis, 'oud', '2026-12-01T06:00:00.000Z', false);
    await vul(kluis, 'nieuw', '2026-12-04T06:00:00.000Z', false);
    const alles = (await kluis.maakBackup({ kindId: ids.kindId, groep: '6-8', tijdstip: TIJD, maxBytes: 5_000_000 }))!;
    const kleiner = (await kluis.maakBackup({ kindId: ids.kindId, groep: '6-8', tijdstip: TIJD, maxBytes: alles.bytes.length - 20 }))!;
    const inhoud = (await open(opslag, kleiner.bytes, TIJD))!;
    expect(inhoud.gesprekken.map((g) => g.id)).toEqual(['nieuw']);
  });
});

describe('tabletkluis: laatsteGedeeld (Partner: de server weet niet of het laatste gesprek gedeeld is)', () => {
  it('geeft het delen van het gesprek met de laatste start; zonder gesprekken false', async () => {
    const kluis = await maakKluis(maakGeheugenKluis());
    expect(await kluis.laatsteGedeeld(ids.kindId)).toBe(false);
    await kluis.ontvangRelais(ids, I.r, C.vanBase64(U.relais.tablet.c));
    expect(await kluis.laatsteGedeeld(ids.kindId)).toBe(false);
    await kluis.werkGesprekBij(ids.kindId, 'g-oud', (m) => ({ ...m, gedeeld: true }), '2026-12-01T10:00:00.000Z');
    await kluis.werkGesprekBij(ids.kindId, 'g-nieuw', (m) => m, '2026-12-02T10:00:00.000Z');
    expect(await kluis.laatsteGedeeld(ids.kindId)).toBe(false);
    await kluis.werkGesprekBij(ids.kindId, 'g-nieuw', (m) => ({ ...m, gedeeld: true }), '2026-12-02T10:00:00.000Z');
    expect(await kluis.laatsteGedeeld(ids.kindId)).toBe(true);
  });
});
