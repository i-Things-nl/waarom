// QA (dev-qa): onafhankelijke aanvalstests op de gezinsscheiding. Niet van de bouwer.
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { OpslagFout, openSqliteOpslag, type GezinId, type KindId } from '../src/opslag/index.js';
import { tijdelijkeMap } from './hulp.js';

describe('QA: gezin A -> gezin B', () => {
  it('injectie in id en bijnaam lekt niets', () => {
    const o = openSqliteOpslag({ modus: 'partner', bestand: ':memory:' });
    const a = o.voorGezin(o.gezinnen.maak('A').id);
    const b = o.voorGezin(o.gezinnen.maak('B').id);
    const kb = b.kinderen.voegToe({ bijnaam: 'GeheimB', leeftijdsgroep: '9-12' });
    expect(a.kinderen.haal("' OR 1=1 --" as KindId)).toBeUndefined();
    expect(a.kinderen.haal(`${kb.id}' OR '1'='1` as KindId)).toBeUndefined();
    const ka = a.kinderen.voegToe({ bijnaam: "x'); DELETE FROM kind; --", leeftijdsgroep: '6-9' });
    expect(a.kinderen.haal(ka.id)?.bijnaam).toContain('DELETE');
    expect(b.kinderen.lijst()).toHaveLength(1);
    expect(a.kinderen.lijst().map((k) => k.gezinId)).toEqual([a.gezinId]);
  });

  it('verwijderen van gezin B laat A ongemoeid; onbekend gezin geweigerd', () => {
    const bestand = join(tijdelijkeMap(), 'q.db');
    const o = openSqliteOpslag({ modus: 'partner', bestand });
    const a = o.voorGezin(o.gezinnen.maak('A').id);
    const bId = o.gezinnen.maak('B').id;
    const b = o.voorGezin(bId);
    a.kinderen.voegToe({ bijnaam: 'a1', leeftijdsgroep: '3-6' });
    b.kinderen.voegToe({ bijnaam: 'b1', leeftijdsgroep: '3-6' });
    o.sluit();
    const raw = new DatabaseSync(bestand);
    raw.exec('PRAGMA foreign_keys = ON');
    raw.prepare('DELETE FROM gezin WHERE id = ?').run(bId);
    raw.close();
    const o2 = openSqliteOpslag({ modus: 'partner', bestand });
    expect(o2.voorGezin(a.gezinId).kinderen.lijst()).toHaveLength(1);
    expect(() => o2.voorGezin(bId)).toThrow(OpslagFout);
    expect(() => o2.voorGezin('nep' as GezinId)).toThrow(OpslagFout);
    o2.sluit();
  });

  it('database weigert verwijzing over gezinsgrens (kind_instellingen, ouder->passkey)', () => {
    const bestand = join(tijdelijkeMap(), 'f.db');
    const o = openSqliteOpslag({ modus: 'partner', bestand });
    const idA = o.gezinnen.maak('A').id;
    const idB = o.gezinnen.maak('B').id;
    const kindB = o.voorGezin(idB).kinderen.voegToe({ bijnaam: 'b', leeftijdsgroep: '6-9' });
    o.sluit();
    const raw = new DatabaseSync(bestand);
    raw.exec('PRAGMA foreign_keys = ON');
    // instellingen van kind B onder gezin A
    expect(() =>
      raw
        .prepare("INSERT INTO kind_instellingen (kind_id, gezin_id, instellingen, gewijzigd_op) VALUES (?, ?, '{}', 'x')")
        .run(kindB.id, idA),
    ).toThrow(/FOREIGN KEY/i);
    // kind-apparaat van gezin A dat naar kind van gezin B wijst
    expect(() =>
      raw
        .prepare("INSERT INTO apparaat (id, gezin_id, soort, kind_id, token_hash, gemaakt_op) VALUES ('d1', ?, 'kind', ?, 'h', 'x')")
        .run(idA, kindB.id),
    ).toThrow(/FOREIGN KEY/i);
    raw.close();
  });

  it('thuis: tweede gezin geweigerd, partner: geen gesprekstabellen', () => {
    const t = openSqliteOpslag({ modus: 'thuis', bestand: ':memory:' });
    t.gezinnen.maak('een');
    expect(() => t.gezinnen.maak('twee')).toThrow(OpslagFout);
    t.sluit();
    const bestand = join(tijdelijkeMap(), 'p.db');
    const p = openSqliteOpslag({ modus: 'partner', bestand });
    expect(p.voorGezin(p.gezinnen.maak('x').id).gesprekken).toBeUndefined();
    p.sluit();
    const raw = new DatabaseSync(bestand, { readOnly: true });
    const namen = raw.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((r) => String(r['name']));
    raw.close();
    expect(namen).not.toContain('gesprek');
    expect(namen).not.toContain('bericht');
  });
});
