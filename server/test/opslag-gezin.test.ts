/**
 * M2-opslag: ouders, passkeys, apparaten, regels, verbruik, wijzigingslog en `Toegang`.
 * Nadruk op wat een aanvaller zou proberen: eenmalige codes twee keer gebruiken, verlopen codes,
 * gegevens van een ander gezin aanraken, het budget voorbij reserveren.
 */
import { describe, expect, it } from 'vitest';
import { OpslagFout, openSqliteOpslag, type KindId } from '../src/opslag/index.js';

let klok = new Date('2026-12-03T10:00:00.000Z');
const nu = () => klok;
const iso = (d: Date) => d.toISOString();
const later = (ms: number) => iso(new Date(klok.getTime() + ms));

function maak() {
  klok = new Date('2026-12-03T10:00:00.000Z');
  const opslag = openSqliteOpslag({ modus: 'partner', bestand: ':memory:', nu });
  const a = opslag.voorGezin(opslag.gezinnen.maak('Gezin A').id);
  const b = opslag.voorGezin(opslag.gezinnen.maak('Gezin B').id);
  const kindA = a.kinderen.voegToe({ bijnaam: 'Sam', leeftijdsgroep: '6-9' }).id;
  const kindB = b.kinderen.voegToe({ bijnaam: 'Kim', leeftijdsgroep: '9-12' }).id;
  return { opslag, a, b, kindA, kindB };
}

describe('ouders en rollen', () => {
  it('een ouder van gezin A is niet te zien of te wijzigen via gezin B', () => {
    const { a, b } = maak();
    const ouder = a.ouders.voegToe('beheerder', 'Ouder A');
    expect(b.ouders.haal(ouder.id)).toBeUndefined();
    expect(b.ouders.zetRol(ouder.id, 'verzorger')).toBe(false);
    expect(() => b.ouders.zetHerstelcode(ouder.id, 'x')).toThrow(OpslagFout);
    expect(a.ouders.haal(ouder.id)?.rol).toBe('beheerder');
  });

  it('de laatste beheerder kan zijn rol niet kwijt', () => {
    const { a } = maak();
    const ouder = a.ouders.voegToe('beheerder', 'Ouder A');
    expect(() => a.ouders.zetRol(ouder.id, 'ouder')).toThrow(/beheerder/);
    const tweede = a.ouders.voegToe('beheerder', 'Ouder B');
    expect(a.ouders.zetRol(ouder.id, 'ouder')).toBe(true);
    expect(a.ouders.haal(tweede.id)?.rol).toBe('beheerder');
  });

  it('herstelcode vervangen is compare-and-swap: twee keer dezelfde oude hash → één keer raak (review-r2 M1)', () => {
    const { a } = maak();
    const ouder = a.ouders.voegToe('beheerder', 'O');
    a.ouders.zetHerstelcode(ouder.id, 'oud');
    expect(a.ouders.vervangHerstelcode(ouder.id, 'oud', 'nieuw-1')).toBe(true);
    expect(a.ouders.vervangHerstelcode(ouder.id, 'oud', 'nieuw-2')).toBe(false);
    expect(a.ouders.herstelcodes()).toEqual([{ ouderId: ouder.id, hash: 'nieuw-1' }]);
  });

  it('onbekende rol wordt geweigerd', () => {
    const { a } = maak();
    expect(() => a.ouders.voegToe('admin' as never, 'X')).toThrow(OpslagFout);
  });
});

describe('uitnodigingen (eenmalig, verloopt)', () => {
  it('werkt één keer; hergebruik en verlopen mislukken', () => {
    const { opslag, a } = maak();
    const door = a.ouders.voegToe('beheerder', 'Ouder A');
    opslag.toegang.maakUitnodiging('hash1', a.gezinId, 'ouder', door.id, later(60_000));
    expect(opslag.toegang.gebruikUitnodiging('hash1', iso(klok))?.rol).toBe('ouder');
    expect(opslag.toegang.gebruikUitnodiging('hash1', iso(klok))).toBeUndefined();

    opslag.toegang.maakUitnodiging('hash2', a.gezinId, 'verzorger', door.id, later(60_000));
    klok = new Date(klok.getTime() + 61_000);
    expect(opslag.toegang.gebruikUitnodiging('hash2', iso(klok))).toBeUndefined();
    expect(opslag.toegang.gebruikUitnodiging('bestaat-niet', iso(klok))).toBeUndefined();
  });
});

describe('koppelcodes en apparaten', () => {
  it('koppelcode werkt één keer, maakt een apparaat en verloopt na de geldigheid', () => {
    const { opslag, a, kindA } = maak();
    opslag.toegang.maakKoppelcode('code1', a.gezinId, kindA, later(5 * 60_000));
    const rij = opslag.toegang.gebruikKoppelcode('code1', iso(klok), 'apparaat-hash-1', 'Tablet');
    expect(rij).toMatchObject({ gezinId: a.gezinId, kindId: kindA, ingetrokkenOp: null });
    expect(opslag.toegang.gebruikKoppelcode('code1', iso(klok), 'apparaat-hash-2', 'Tablet')).toBeUndefined();
    expect(opslag.toegang.apparaat('apparaat-hash-1')?.kindId).toBe(kindA);
    expect(opslag.toegang.apparaat('apparaat-hash-2')).toBeUndefined();
    expect(opslag.toegang.koppelStatus(a.gezinId, kindA, iso(new Date(klok.getTime() - 1000)))?.apparaatId).toBe(rij !== 'geblokkeerd' ? rij?.apparaatId : undefined);

    opslag.toegang.maakKoppelcode('code2', a.gezinId, kindA, later(5 * 60_000));
    klok = new Date(klok.getTime() + 5 * 60_000 + 1);
    expect(opslag.toegang.gebruikKoppelcode('code2', iso(klok), 'apparaat-hash-3', 'Tablet')).toBeUndefined();
  });

  it('een koppelcode voor een kind van een ander gezin kan niet gemaakt worden', () => {
    const { opslag, a, kindB } = maak();
    expect(() => opslag.toegang.maakKoppelcode('c', a.gezinId, kindB, later(60_000))).toThrow(OpslagFout);
  });

  it('intrekken: alleen binnen het eigen gezin, en daarna zichtbaar als ingetrokken', () => {
    const { opslag, a, b, kindA } = maak();
    opslag.toegang.maakKoppelcode('c', a.gezinId, kindA, later(60_000));
    const rij = opslag.toegang.gebruikKoppelcode('c', iso(klok), 'h', 'Tablet');
    if (!rij || rij === 'geblokkeerd') throw new Error('koppelen mislukt');
    expect(b.apparaten.trekIn(rij.apparaatId)).toBe(false);
    expect(a.apparaten.trekIn(rij.apparaatId)).toBe(true);
    expect(a.apparaten.trekIn(rij.apparaatId)).toBe(false);
    expect(opslag.toegang.apparaat('h')?.ingetrokkenOp).not.toBeNull();
    expect(a.apparaten.lijst(kindA)).toHaveLength(1);
    expect(b.apparaten.lijst()).toHaveLength(0);
  });
});

describe('regels en verbruik', () => {
  it('tijden worden streng gevalideerd', () => {
    const { a, kindA } = maak();
    const ouder = a.ouders.voegToe('beheerder', 'O');
    const goed = { doordeweeks: { van: '07:00', tot: '19:00' }, weekend: { van: '08:00', tot: '20:00' } };
    a.regels.zet(kindA, ouder.id, { vragenPerDag: 10, maxMaandMicroEur: null, tijden: goed });
    expect(a.regels.lijst(kindA)[0]?.tijden).toEqual(goed);
    for (const fout of [{ van: '19:00', tot: '07:00' }, { van: '7:00', tot: '19:00' }, { van: '07:00', tot: '24:00' }]) {
      expect(() => a.regels.zet(kindA, ouder.id, { vragenPerDag: 10, maxMaandMicroEur: null, tijden: { doordeweeks: fout, weekend: goed.weekend } })).toThrow(
        OpslagFout,
      );
    }
    expect(() => a.regels.zet(kindA, ouder.id, { vragenPerDag: 101, maxMaandMicroEur: null, tijden: null })).toThrow(OpslagFout);
  });

  it('regels voor een kind van een ander gezin worden geweigerd', () => {
    const { a, kindB } = maak();
    const ouder = a.ouders.voegToe('beheerder', 'O');
    expect(() => a.regels.zet(kindB, ouder.id, { vragenPerDag: 1, maxMaandMicroEur: null, tijden: null })).toThrow(OpslagFout);
  });

  it('reserveren stopt precies bij de limiet; "één vraag extra" geeft er één bij; teruggeven werkt', () => {
    const { a, kindA } = maak();
    const dag = '2026-12-03';
    expect(a.verbruik.reserveer(kindA, dag, 2)).toBe(true);
    expect(a.verbruik.reserveer(kindA, dag, 2)).toBe(true);
    expect(a.verbruik.reserveer(kindA, dag, 2)).toBe(false);
    a.verbruik.extraVraag(kindA, dag, 3);
    expect(a.verbruik.reserveer(kindA, dag, 2)).toBe(true);
    expect(a.verbruik.reserveer(kindA, dag, 2)).toBe(false);
    a.verbruik.geefTerug(kindA, dag);
    expect(a.verbruik.dag(kindA, dag).aantalVragen).toBe(2);
    expect(a.verbruik.reserveer(kindA, dag, 0)).toBe(false);
  });

  it('kosten per kind en per maand, alleen van het eigen gezin', () => {
    const { a, b, kindA, kindB } = maak();
    a.verbruik.telKosten(kindA, '2026-12-01', 1500);
    a.verbruik.telKosten(kindA, '2026-12-03', 500);
    a.verbruik.telKosten(kindA, '2026-11-30', 9999);
    b.verbruik.telKosten(kindB, '2026-12-03', 7);
    expect(a.verbruik.maandKosten(kindA, '2026-12')).toBe(2000);
    expect(a.verbruik.maandKostenPerKind('2026-12')).toEqual([{ kindId: kindA, microEur: 2000 }]);
    expect(() => a.verbruik.telKosten(kindB, '2026-12-03', 1)).toThrow(OpslagFout);
    expect(a.verbruik.maandKosten(kindB, '2026-12')).toBe(0);
    expect(() => a.verbruik.telKosten(kindA, '2026-12-03', -1)).toThrow(OpslagFout);
  });
});

describe('wijzigingslog en sessies', () => {
  it('logt alleen met ouders/kinderen van het eigen gezin', () => {
    const { a, b, kindA, kindB } = maak();
    const ouder = a.ouders.voegToe('beheerder', 'O');
    a.wijzigingen.log('Vragen per dag: 10', { ouderId: ouder.id, kindId: kindA });
    expect(() => a.wijzigingen.log('x', { kindId: kindB })).toThrow(OpslagFout);
    expect(a.wijzigingen.lijst()).toHaveLength(1);
    expect(b.wijzigingen.lijst()).toHaveLength(0);
  });

  it('sessie op hash; uitloggen van een ouder verwijdert al diens sessies', () => {
    const { opslag, a } = maak();
    const ouder = a.ouders.voegToe('beheerder', 'O');
    opslag.toegang.maakSessie('s1', a.gezinId, ouder.id, 'volledig', later(1000));
    opslag.toegang.maakSessie('s2', a.gezinId, ouder.id, 'herstel', later(1000));
    expect(opslag.toegang.sessie('s1')).toMatchObject({ gezinId: a.gezinId, ouderId: ouder.id, soort: 'volledig' });
    opslag.toegang.verwijderSessiesVanOuder(ouder.id);
    expect(opslag.toegang.sessie('s1')).toBeUndefined();
    expect(opslag.toegang.sessie('s2')).toBeUndefined();
  });

  it('kindinstellingen alleen voor het eigen kind', () => {
    const { a, kindA, kindB } = maak();
    a.instellingen.zet(kindA, { leermodus: 'hint' });
    expect(a.instellingen.haal(kindA)).toEqual({ leermodus: 'hint' });
    expect(() => a.instellingen.zet(kindB as KindId, {})).toThrow(OpslagFout);
    expect(a.instellingen.haal(kindB)).toEqual({});
  });
});
