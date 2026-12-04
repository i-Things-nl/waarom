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
