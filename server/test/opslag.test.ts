import { DatabaseSync } from 'node:sqlite';
import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Modus } from '../src/config.js';
import { MigratieFout, OpslagFout, openSqliteOpslag, type GezinId, type KindId } from '../src/opslag/index.js';
import { STANDAARD_MIGRATIEMAP } from '../src/opslag/migraties.js';
import { tijdelijkeMap } from './hulp.js';

function geheugen(modus: Modus) {
  return openSqliteOpslag({ modus, bestand: ':memory:' });
}

function tabellen(bestand: string): string[] {
  const db = new DatabaseSync(bestand, { readOnly: true });
  try {
    return db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
      .all()
      .map((r) => String(r['name']));
  } finally {
    db.close();
  }
}

describe('opslag: gezinnen strikt gescheiden', () => {
  it('gezin A kan kinderen van gezin B niet lezen, wijzigen of verwijderen', () => {
    const opslag = geheugen('partner');
    const a = opslag.voorGezin(opslag.gezinnen.maak('Gezin A').id);
    const b = opslag.voorGezin(opslag.gezinnen.maak('Gezin B').id);
    const kindB = b.kinderen.voegToe({ bijnaam: 'Sam', leeftijdsgroep: '6-9' });

    expect(a.kinderen.lijst()).toEqual([]);
    expect(a.kinderen.haal(kindB.id)).toBeUndefined();
    expect(a.kinderen.wijzigBijnaam(kindB.id, 'Gekaapt')).toBe(false);
    expect(a.kinderen.verwijder(kindB.id)).toBe(false);

    expect(b.kinderen.haal(kindB.id)?.bijnaam).toBe('Sam');
    expect(b.kinderen.lijst()).toHaveLength(1);
    opslag.sluit();
  });

  it('weigert toegang tot een onbekend gezin', () => {
    const opslag = geheugen('partner');
    expect(() => opslag.voorGezin('bestaat-niet' as GezinId)).toThrow(OpslagFout);
    opslag.sluit();
  });

  it('de database weigert een verwijzing naar een kind van een ander gezin', () => {
    const map = tijdelijkeMap();
    const bestand = join(map, 'waarom.db');
    const opslag = openSqliteOpslag({ modus: 'partner', bestand });
    const gezinA = opslag.gezinnen.maak('Gezin A').id;
    const gezinB = opslag.gezinnen.maak('Gezin B').id;
    const kindB = opslag.voorGezin(gezinB).kinderen.voegToe({ bijnaam: 'Sam', leeftijdsgroep: '6-9' });
    opslag.sluit();

    const db = new DatabaseSync(bestand);
    db.exec('PRAGMA foreign_keys = ON');
    const nu = new Date().toISOString();
    // Een melding of verbruik van gezin A dat naar het kind van gezin B wijst: geweigerd.
    expect(() =>
      db
        .prepare('INSERT INTO melding (id, gezin_id, kind_id, categorie, ernst, tijd) VALUES (?, ?, ?, ?, ?, ?)')
        .run('m1', gezinA, kindB.id, 'test', 'laag', nu),
    ).toThrow(/FOREIGN KEY/);
    expect(() =>
      db.prepare('INSERT INTO verbruik (gezin_id, kind_id, dag) VALUES (?, ?, ?)').run(gezinA, kindB.id, '2026-12-03'),
    ).toThrow(/FOREIGN KEY/);
    db.close();
  });

  it('valideert bijnaam en leeftijdsgroep', () => {
    const opslag = geheugen('partner');
    const gezin = opslag.voorGezin(opslag.gezinnen.maak('Gezin').id);
    expect(() => gezin.kinderen.voegToe({ bijnaam: '  ', leeftijdsgroep: '6-9' })).toThrow(OpslagFout);
    expect(() => gezin.kinderen.voegToe({ bijnaam: 'x'.repeat(41), leeftijdsgroep: '6-9' })).toThrow(OpslagFout);
    expect(() =>
      gezin.kinderen.voegToe({ bijnaam: 'Sam', leeftijdsgroep: '5-7' as unknown as '6-9' }),
    ).toThrow(OpslagFout);
    expect(gezin.kinderen.haal('onbekend' as KindId)).toBeUndefined();
    opslag.sluit();
  });
});

describe('opslag: twee modi', () => {
  it('thuis: precies één gezin, met gespreksopslag', () => {
    const opslag = geheugen('thuis');
    const gezin = opslag.gezinnen.maak('Ons gezin');
    expect(() => opslag.gezinnen.maak('Tweede gezin')).toThrow(/precies één gezin/);
    expect(opslag.voorGezin(gezin.id).gesprekken?.aantal()).toBe(0);
    opslag.sluit();
  });

  it('partner: meerdere gezinnen, geen gespreksopslag en geen gesprekstabellen', () => {
    const bestand = join(tijdelijkeMap(), 'waarom.db');
    const opslag = openSqliteOpslag({ modus: 'partner', bestand });
    const een = opslag.gezinnen.maak('Een');
    opslag.gezinnen.maak('Twee');
    expect(opslag.gezinnen.aantal()).toBe(2);
    expect(opslag.voorGezin(een.id).gesprekken).toBeUndefined();
    opslag.sluit();

    const namen = tabellen(bestand);
    expect(namen).not.toContain('gesprek');
    expect(namen).not.toContain('bericht');
    expect(namen).toContain('kind');
  });

  it('thuis heeft wel gesprekstabellen', () => {
    const bestand = join(tijdelijkeMap(), 'waarom.db');
    openSqliteOpslag({ modus: 'thuis', bestand }).sluit();
    expect(tabellen(bestand)).toEqual(expect.arrayContaining(['gesprek', 'bericht']));
  });

  it('weigert dezelfde data in een andere modus te starten, zonder de database te wijzigen', () => {
    const bestand = join(tijdelijkeMap(), 'waarom.db');
    openSqliteOpslag({ modus: 'partner', bestand }).sluit();
    expect(() => openSqliteOpslag({ modus: 'thuis', bestand })).toThrow(/modus "partner"/);
    expect(tabellen(bestand)).not.toContain('gesprek');

    const thuisBestand = join(tijdelijkeMap(), 'waarom.db');
    openSqliteOpslag({ modus: 'thuis', bestand: thuisBestand }).sluit();
    expect(() => openSqliteOpslag({ modus: 'partner', bestand: thuisBestand })).toThrow(OpslagFout);
  });

  it('heropenen past geen migraties opnieuw toe en behoudt gegevens', () => {
    const bestand = join(tijdelijkeMap(), 'waarom.db');
    const eerste = openSqliteOpslag({ modus: 'thuis', bestand });
    const id = eerste.gezinnen.maak('Ons gezin').id;
    eerste.sluit();
    const tweede = openSqliteOpslag({ modus: 'thuis', bestand });
    expect(tweede.gezinnen.haal(id)?.naam).toBe('Ons gezin');
    tweede.sluit();
  });
});

describe('migraties', () => {
  function kopieMigraties(): string {
    const map = join(tijdelijkeMap(), 'migraties');
    cpSync(STANDAARD_MIGRATIEMAP, map, { recursive: true });
    return map;
  }

  it('weigert te starten als een toegepaste migratie is gewijzigd', () => {
    const migratieMap = kopieMigraties();
    const bestand = join(tijdelijkeMap(), 'waarom.db');
    openSqliteOpslag({ modus: 'partner', bestand, migratieMap }).sluit();
    writeFileSync(join(migratieMap, 'gemeen', '0001_basis.sql'), '-- gewijzigd\n', { flag: 'a' });
    expect(() => openSqliteOpslag({ modus: 'partner', bestand, migratieMap })).toThrow(/gewijzigd/);
  });

  it('weigert dubbele migratienummers', () => {
    const migratieMap = kopieMigraties();
    writeFileSync(join(migratieMap, 'partner', '0001_dubbel.sql'), 'SELECT 1;');
    expect(() => openSqliteOpslag({ modus: 'partner', bestand: ':memory:', migratieMap })).toThrow(MigratieFout);
  });

  it('rolt een mislukte migratie volledig terug', () => {
    const migratieMap = kopieMigraties();
    mkdirSync(join(migratieMap, 'partner'), { recursive: true });
    writeFileSync(
      join(migratieMap, 'partner', '0900_kapot.sql'),
      'CREATE TABLE half_af (id TEXT) STRICT; INSERT INTO bestaat_niet VALUES (1);',
    );
    const bestand = join(tijdelijkeMap(), 'waarom.db');
    expect(() => openSqliteOpslag({ modus: 'partner', bestand, migratieMap })).toThrow(/0900_kapot/);
    expect(tabellen(bestand)).not.toContain('half_af');
  });
});
