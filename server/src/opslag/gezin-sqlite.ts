/**
 * SQLite-implementatie van de M2-onderdelen van de opslag: ouders en passkeys, apparaten,
 * regels (budget en tijden), verbruik, wijzigingslog, kindinstellingen, en `Toegang` (opzoeken
 * op tokenhash, de enige plek waar een `GezinId` uit iets van buiten ontstaat).
 *
 * Elke query op gezinsgegevens filtert op `gezin_id`. Eenmalige codes en tokens worden atomair
 * "gebruikt" (UPDATE … WHERE gebruikt_op IS NULL AND verloopt_op > nu), zodat hergebruik of een
 * race met twee gelijktijdige verzoeken maar één keer slaagt.
 */
import { randomBytes, randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import {
  OpslagFout,
  ROLLEN,
  type Apparaat,
  type ApparaatId,
  type ApparaatRij,
  type Apparaten,
  type DagVerbruik,
  type GezinId,
  type KindId,
  type KindInstellingen,
  type KindRegel,
  type Ouder,
  type OuderId,
  type Ouders,
  type Passkey,
  type Regels,
  type Rol,
  type SessieRij,
  type Tijden,
  type Toegang,
  type UitnodigingRij,
  type VerbruikOpslag,
  type Wijziging,
  type Wijzigingen,
} from './types.js';

type Rij = Record<string, unknown>;

function tekst(rij: Rij, kolom: string): string {
  const waarde = rij[kolom];
  if (typeof waarde !== 'string') throw new OpslagFout(`Kolom ${kolom} heeft geen tekstwaarde.`);
  return waarde;
}

function tekstOfNull(rij: Rij, kolom: string): string | null {
  const waarde = rij[kolom];
  if (waarde === null || waarde === undefined) return null;
  if (typeof waarde !== 'string') throw new OpslagFout(`Kolom ${kolom} heeft geen tekstwaarde.`);
  return waarde;
}

function getalOfNull(rij: Rij, kolom: string): number | null {
  const waarde = rij[kolom];
  if (waarde === null || waarde === undefined) return null;
  return Number(waarde);
}

function isRol(waarde: string): waarde is Rol {
  return (ROLLEN as readonly string[]).includes(waarde);
}

function rol(rij: Rij): Rol {
  const r = tekst(rij, 'rol');
  if (!isRol(r)) throw new OpslagFout(`Onbekende rol in database: ${r}`);
  return r;
}

function controleerNaam(naam: string, max: number, wat: string): string {
  const getrimd = naam.trim();
  if (getrimd.length < 1 || getrimd.length > max) throw new OpslagFout(`${wat} heeft 1 tot ${max} tekens.`);
  return getrimd;
}

const TIJD = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

/** Valideert tijden streng; een ongeldige waarde komt nooit in de database. */
export function controleerTijden(tijden: Tijden): Tijden {
  for (const venster of [tijden.doordeweeks, tijden.weekend]) {
    if (!TIJD.test(venster.van) || !TIJD.test(venster.tot) || venster.van >= venster.tot) {
      throw new OpslagFout('Een tijdvenster is "HH:MM" tot "HH:MM", met het begin vóór het einde.');
    }
  }
  return { doordeweeks: { van: tijden.doordeweeks.van, tot: tijden.doordeweeks.tot }, weekend: { van: tijden.weekend.van, tot: tijden.weekend.tot } };
}

function leesTijden(json: string | null): Tijden | null {
  if (json === null) return null;
  return controleerTijden(JSON.parse(json) as Tijden);
}

function transactie<T>(db: DatabaseSync, werk: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const uit = werk();
    db.exec('COMMIT');
    return uit;
  } catch (fout) {
    db.exec('ROLLBACK');
    throw fout;
  }
}

export function maakOuders(db: DatabaseSync, gezinId: GezinId, tijd: () => string): Ouders {
  const kolommen = 'id, gezin_id, rol, weergavenaam, gemaakt_op, webauthn_id, email';
  const naarOuder = (r: Rij): Ouder => ({
    id: tekst(r, 'id') as OuderId,
    gezinId: tekst(r, 'gezin_id') as GezinId,
    rol: rol(r),
    weergavenaam: tekst(r, 'weergavenaam'),
    gemaaktOp: tekst(r, 'gemaakt_op'),
    webauthnId: tekstOfNull(r, 'webauthn_id') ?? '',
    email: tekstOfNull(r, 'email'),
  });
  const naarPasskey = (r: Rij): Passkey => ({
    credentialId: tekst(r, 'credential_id'),
    ouderId: tekst(r, 'ouder_id') as OuderId,
    gezinId: tekst(r, 'gezin_id') as GezinId,
    publiekeSleutel: new Uint8Array(r['publieke_sleutel'] as Uint8Array),
    teller: Number(r['teller']),
    transports: JSON.parse(tekstOfNull(r, 'transports') ?? '[]') as string[],
  });
  return {
    voegToe(r, weergavenaam, webauthnId) {
      if (!isRol(r)) throw new OpslagFout('Onbekende rol.');
      const id = randomUUID() as OuderId;
      const wid = webauthnId ?? randomBytes(16).toString('base64url');
      if (!/^[A-Za-z0-9_-]{22}$/.test(wid)) throw new OpslagFout('Ongeldige WebAuthn-id.');
      db.prepare('INSERT INTO ouder (id, gezin_id, rol, weergavenaam, gemaakt_op, webauthn_id) VALUES (?, ?, ?, ?, ?, ?)').run(
        id,
        gezinId,
        r,
        controleerNaam(weergavenaam, 40, 'Een naam'),
        tijd(),
        wid,
      );
      const ouder = this.haal(id);
      if (!ouder) throw new OpslagFout('Ouder niet gevonden direct na aanmaken.');
      return ouder;
    },
    haal(id) {
      const r = db.prepare(`SELECT ${kolommen} FROM ouder WHERE id = ? AND gezin_id = ?`).get(id, gezinId);
      return r ? naarOuder(r) : undefined;
    },
    lijst() {
      return db.prepare(`SELECT ${kolommen} FROM ouder WHERE gezin_id = ? ORDER BY gemaakt_op, id`).all(gezinId).map(naarOuder);
    },
    zetRol(id, r) {
      if (!isRol(r)) throw new OpslagFout('Onbekende rol.');
      return transactie(db, () => {
        const huidig = this.haal(id);
        if (!huidig) return false;
        // Er blijft altijd minstens één beheerder: anders kan niemand het gezin nog beheren.
        if (huidig.rol === 'beheerder' && r !== 'beheerder') {
          const n = Number(db.prepare("SELECT count(*) AS n FROM ouder WHERE gezin_id = ? AND rol = 'beheerder'").get(gezinId)?.['n'] ?? 0);
          if (n <= 1) throw new OpslagFout('Er moet altijd minstens één beheerder zijn.');
        }
        return Number(db.prepare('UPDATE ouder SET rol = ? WHERE id = ? AND gezin_id = ?').run(r, id, gezinId).changes) === 1;
      });
    },
    voegPasskeyToe(ouderId, passkey) {
      if (!this.haal(ouderId)) throw new OpslagFout('Onbekende ouder.');
      db.prepare(
        'INSERT INTO passkey (id, gezin_id, ouder_id, credential_id, publieke_sleutel, teller, transports, gemaakt_op) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      ).run(randomUUID(), gezinId, ouderId, passkey.credentialId, passkey.publiekeSleutel, passkey.teller, JSON.stringify(passkey.transports), tijd());
    },
    zetNaam(ouderId, naam) {
      db.prepare('UPDATE ouder SET weergavenaam = ? WHERE id = ? AND gezin_id = ?').run(controleerNaam(naam, 40, 'Een naam'), ouderId, gezinId);
    },
    zetEmail(ouderId, email) {
      if (email !== null && (email.length > 254 || !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email))) throw new OpslagFout('Dat is geen geldig e-mailadres.');
      try {
        db.prepare('UPDATE ouder SET email = ? WHERE id = ? AND gezin_id = ?').run(email, ouderId, gezinId);
      } catch {
        throw new OpslagFout('Dit e-mailadres is al in gebruik.');
      }
    },
    passkeys(ouderId) {
      return db
        .prepare('SELECT credential_id, ouder_id, gezin_id, publieke_sleutel, teller, transports FROM passkey WHERE ouder_id = ? AND gezin_id = ?')
        .all(ouderId, gezinId)
        .map(naarPasskey);
    },
    zetHerstelcode(ouderId, hash) {
      if (!this.haal(ouderId)) throw new OpslagFout('Onbekende ouder.');
      db.prepare(
        'INSERT INTO herstelcode (ouder_id, gezin_id, hash, gemaakt_op) VALUES (?, ?, ?, ?) ON CONFLICT (ouder_id) DO UPDATE SET hash = excluded.hash, gemaakt_op = excluded.gemaakt_op',
      ).run(ouderId, gezinId, hash, tijd());
    },
    vervangHerstelcode(ouderId, oudeHash, nieuweHash) {
      const r = db.prepare('UPDATE herstelcode SET hash = ?, gemaakt_op = ? WHERE ouder_id = ? AND gezin_id = ? AND hash = ?').run(nieuweHash, tijd(), ouderId, gezinId, oudeHash);
      return Number(r.changes) === 1;
    },
    herstelMetPasskey(ouderId, oudeHash, nieuweHash, passkey) {
      return transactie(db, () => {
        if (!this.vervangHerstelcode(ouderId, oudeHash, nieuweHash)) return false;
        this.voegPasskeyToe(ouderId, passkey);
        return true;
      });
    },
    herstelcodes() {
      return db
        .prepare('SELECT ouder_id, hash FROM herstelcode WHERE gezin_id = ?')
        .all(gezinId)
        .map((r) => ({ ouderId: tekst(r, 'ouder_id') as OuderId, hash: tekst(r, 'hash') }));
    },
  };
}

export function maakApparaten(db: DatabaseSync, gezinId: GezinId, tijd: () => string): Apparaten {
  const naar = (r: Rij): Apparaat => ({
    id: tekst(r, 'id') as ApparaatId,
    kindId: tekst(r, 'kind_id') as KindId,
    naam: tekstOfNull(r, 'naam') ?? 'Tablet',
    gemaaktOp: tekst(r, 'gemaakt_op'),
    laatstGezien: tekstOfNull(r, 'laatst_gezien'),
    ingetrokkenOp: tekstOfNull(r, 'ingetrokken_op'),
  });
  const kolommen = 'id, kind_id, naam, gemaakt_op, laatst_gezien, ingetrokken_op';
  return {
    lijst(kindId) {
      const rijen =
        kindId === undefined
          ? db.prepare(`SELECT ${kolommen} FROM apparaat WHERE gezin_id = ? AND soort = 'kind' ORDER BY gemaakt_op`).all(gezinId)
          : db.prepare(`SELECT ${kolommen} FROM apparaat WHERE gezin_id = ? AND soort = 'kind' AND kind_id = ? ORDER BY gemaakt_op`).all(gezinId, kindId);
      return rijen.map(naar);
    },
    trekIn(id) {
      return (
        Number(
          db.prepare('UPDATE apparaat SET ingetrokken_op = ? WHERE id = ? AND gezin_id = ? AND ingetrokken_op IS NULL').run(tijd(), id, gezinId).changes,
        ) === 1
      );
    },
    verwijder(id) {
      return (
        Number(
          db.prepare("DELETE FROM apparaat WHERE id = ? AND gezin_id = ? AND soort = 'kind' AND ingetrokken_op IS NOT NULL").run(id, gezinId).changes,
        ) === 1
      );
    },
  };
}

function kindHoortBijGezin(db: DatabaseSync, gezinId: GezinId, kindId: KindId): void {
  if (!db.prepare('SELECT 1 FROM kind WHERE id = ? AND gezin_id = ?').get(kindId, gezinId)) throw new OpslagFout('Onbekend kind.');
}

export function maakRegels(db: DatabaseSync, gezinId: GezinId, tijd: () => string): Regels {
  return {
    lijst(kindId) {
      return db
        .prepare('SELECT ouder_id, vragen_per_dag, max_maand_micro_eur, tijden, gewijzigd_op FROM kind_regel WHERE kind_id = ? AND gezin_id = ?')
        .all(kindId, gezinId)
        .map(
          (r): KindRegel => ({
            ouderId: tekst(r, 'ouder_id') as OuderId,
            vragenPerDag: getalOfNull(r, 'vragen_per_dag'),
            maxMaandMicroEur: getalOfNull(r, 'max_maand_micro_eur'),
            tijden: leesTijden(tekstOfNull(r, 'tijden')),
            gewijzigdOp: tekst(r, 'gewijzigd_op'),
          }),
        );
    },
    zet(kindId, ouderId, regel) {
      kindHoortBijGezin(db, gezinId, kindId);
      const v = regel.vragenPerDag;
      if (v !== null && (!Number.isInteger(v) || v < 0 || v > 100)) throw new OpslagFout('Vragen per dag is 0 tot 100.');
      const m = regel.maxMaandMicroEur;
      if (m !== null && (!Number.isInteger(m) || m < 0 || m > 1_000_000_000)) throw new OpslagFout('Ongeldig maandbedrag.');
      const tijden = regel.tijden === null ? null : JSON.stringify(controleerTijden(regel.tijden));
      db.prepare(
        `INSERT INTO kind_regel (kind_id, gezin_id, ouder_id, vragen_per_dag, max_maand_micro_eur, tijden, gewijzigd_op)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (kind_id, ouder_id) DO UPDATE SET vragen_per_dag = excluded.vragen_per_dag,
           max_maand_micro_eur = excluded.max_maand_micro_eur, tijden = excluded.tijden, gewijzigd_op = excluded.gewijzigd_op`,
      ).run(kindId, gezinId, ouderId, v, m, tijden, tijd());
    },
  };
}

export function maakVerbruik(db: DatabaseSync, gezinId: GezinId): VerbruikOpslag {
  const zorgVoorRij = (kindId: KindId, dag: string): void => {
    kindHoortBijGezin(db, gezinId, kindId);
    db.prepare('INSERT OR IGNORE INTO verbruik (gezin_id, kind_id, dag) VALUES (?, ?, ?)').run(gezinId, kindId, dag);
  };
  const dagVerbruik = (kindId: KindId, dag: string): DagVerbruik => {
    const r = db
      .prepare('SELECT aantal_vragen, extra_vragen, kosten_micro_eur FROM verbruik WHERE kind_id = ? AND gezin_id = ? AND dag = ?')
      .get(kindId, gezinId, dag);
    return {
      dag,
      aantalVragen: Number(r?.['aantal_vragen'] ?? 0),
      extraVragen: Number(r?.['extra_vragen'] ?? 0),
      kostenMicroEur: Number(r?.['kosten_micro_eur'] ?? 0),
    };
  };
  return {
    dag: dagVerbruik,
    maandKosten(kindId, maand) {
      const r = db
        .prepare("SELECT coalesce(sum(kosten_micro_eur), 0) AS k FROM verbruik WHERE kind_id = ? AND gezin_id = ? AND dag LIKE ? || '-%'")
        .get(kindId, gezinId, maand);
      return Number(r?.['k'] ?? 0);
    },
    maandKostenPerKind(maand) {
      return db
        .prepare(
          "SELECT kind.id AS kind_id, coalesce(sum(verbruik.kosten_micro_eur), 0) AS k FROM kind LEFT JOIN verbruik ON verbruik.kind_id = kind.id AND verbruik.gezin_id = kind.gezin_id AND verbruik.dag LIKE ? || '-%' WHERE kind.gezin_id = ? GROUP BY kind.id ORDER BY kind.gemaakt_op",
        )
        .all(maand, gezinId)
        .map((r) => ({ kindId: tekst(r, 'kind_id') as KindId, microEur: Number(r['k']) }));
    },
    reserveer(kindId, dag, limiet) {
      zorgVoorRij(kindId, dag);
      const resultaat =
        limiet === null
          ? db.prepare('UPDATE verbruik SET aantal_vragen = aantal_vragen + 1 WHERE kind_id = ? AND gezin_id = ? AND dag = ?').run(kindId, gezinId, dag)
          : db
              .prepare(
                'UPDATE verbruik SET aantal_vragen = aantal_vragen + 1 WHERE kind_id = ? AND gezin_id = ? AND dag = ? AND aantal_vragen < ? + extra_vragen',
              )
              .run(kindId, gezinId, dag, limiet);
      return Number(resultaat.changes) === 1;
    },
    geefTerug(kindId, dag) {
      db.prepare('UPDATE verbruik SET aantal_vragen = aantal_vragen - 1 WHERE kind_id = ? AND gezin_id = ? AND dag = ? AND aantal_vragen > 0').run(
        kindId,
        gezinId,
        dag,
      );
    },
    telKosten(kindId, dag, microEur) {
      if (!Number.isInteger(microEur) || microEur < 0) throw new OpslagFout('Ongeldige kosten.');
      zorgVoorRij(kindId, dag);
      db.prepare('UPDATE verbruik SET kosten_micro_eur = kosten_micro_eur + ? WHERE kind_id = ? AND gezin_id = ? AND dag = ?').run(
        microEur,
        kindId,
        gezinId,
        dag,
      );
    },
    verwijderOuderDan(dag) {
      return Number(db.prepare('DELETE FROM verbruik WHERE gezin_id = ? AND dag < ?').run(gezinId, dag).changes);
    },
    extraVraag(kindId, dag, max, aantal = 1) {
      if (!Number.isInteger(aantal) || aantal < 1) throw new OpslagFout('Ongeldig aantal.');
      zorgVoorRij(kindId, dag);
      const r = db
        .prepare('UPDATE verbruik SET extra_vragen = extra_vragen + ? WHERE kind_id = ? AND gezin_id = ? AND dag = ? AND extra_vragen + ? <= ?')
        .run(aantal, kindId, gezinId, dag, aantal, max);
      return Number(r.changes) === 1 ? dagVerbruik(kindId, dag) : undefined;
    },
  };
}

export function maakWijzigingen(db: DatabaseSync, gezinId: GezinId, tijd: () => string): Wijzigingen {
  return {
    log(wat, door, opties = {}) {
      if (door.ouderId && !db.prepare('SELECT 1 FROM ouder WHERE id = ? AND gezin_id = ?').get(door.ouderId, gezinId)) {
        throw new OpslagFout('Onbekende ouder.');
      }
      if (door.kindId) kindHoortBijGezin(db, gezinId, door.kindId);
      db.prepare('INSERT INTO wijziging (id, gezin_id, ouder_id, kind_id, wat, wanneer, voor_verzorger) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
        randomUUID(),
        gezinId,
        door.ouderId ?? null,
        door.kindId ?? null,
        wat.slice(0, 200),
        tijd(),
        opties.voorVerzorger ? 1 : 0,
      );
    },
    lijst(opties = {}) {
      const max = Math.min(Math.max(opties.max ?? 50, 1), 500);
      const verz = opties.verzorger ? ' AND voor_verzorger = 1' : '';
      const rijen =
        opties.kindId === undefined
          ? db.prepare(`SELECT ouder_id, kind_id, wat, wanneer FROM wijziging WHERE gezin_id = ?${verz} ORDER BY wanneer DESC, rowid DESC LIMIT ?`).all(gezinId, max)
          : db
              .prepare(`SELECT ouder_id, kind_id, wat, wanneer FROM wijziging WHERE gezin_id = ? AND (kind_id = ? OR kind_id IS NULL)${verz} ORDER BY wanneer DESC, rowid DESC LIMIT ?`)
              .all(gezinId, opties.kindId, max);
      return rijen.map(
        (r): Wijziging => ({ ouderId: tekstOfNull(r, 'ouder_id'), kindId: tekstOfNull(r, 'kind_id'), wat: tekst(r, 'wat'), wanneer: tekst(r, 'wanneer') }),
      );
    },
  };
}

export function maakKindInstellingen(db: DatabaseSync, gezinId: GezinId, tijd: () => string): KindInstellingen {
  return {
    haal(kindId) {
      const r = db.prepare('SELECT instellingen FROM kind_instellingen WHERE kind_id = ? AND gezin_id = ?').get(kindId, gezinId);
      return r ? (JSON.parse(tekst(r, 'instellingen')) as Record<string, unknown>) : {};
    },
    zet(kindId, instellingen) {
      kindHoortBijGezin(db, gezinId, kindId);
      const json = JSON.stringify(instellingen);
      if (json.length > 20_000) throw new OpslagFout('Instellingen te groot.');
      db.prepare(
        'INSERT INTO kind_instellingen (kind_id, gezin_id, instellingen, gewijzigd_op) VALUES (?, ?, ?, ?) ON CONFLICT (kind_id) DO UPDATE SET instellingen = excluded.instellingen, gewijzigd_op = excluded.gewijzigd_op',
      ).run(kindId, gezinId, json, tijd());
    },
  };
}

export function maakToegang(db: DatabaseSync, tijd: () => string): Toegang {
  const naarSessie = (r: Rij): SessieRij => {
    const soort = tekst(r, 'soort');
    if (soort !== 'volledig' && soort !== 'herstel') throw new OpslagFout('Onbekende sessiesoort.');
    return { gezinId: tekst(r, 'gezin_id') as GezinId, ouderId: tekst(r, 'ouder_id') as OuderId, soort, verlooptOp: tekst(r, 'verloopt_op') };
  };
  const naarUitnodiging = (r: Rij): UitnodigingRij => ({
    gezinId: tekst(r, 'gezin_id') as GezinId,
    rol: rol(r),
    verlooptOp: tekst(r, 'verloopt_op'),
    gebruiktOp: tekstOfNull(r, 'gebruikt_op'),
  });
  const naarApparaat = (r: Rij): ApparaatRij => ({
    gezinId: tekst(r, 'gezin_id') as GezinId,
    kindId: tekst(r, 'kind_id') as KindId,
    apparaatId: tekst(r, 'id') as ApparaatId,
    ingetrokkenOp: tekstOfNull(r, 'ingetrokken_op'),
    tokenOp: tekstOfNull(r, 'token_op') ?? tekst(r, 'gemaakt_op'),
  });
  /** Koppelcode gebruiken in één transactie; met `maxTablets` ook het plafond per gezin (review-r2 M2). */
  const koppel = (codeHash: string, nu: string, apparaatTokenHash: string, naam: string, maxTablets: number | undefined): ApparaatRij | 'geblokkeerd' | 'te-veel' | undefined => {
    return transactie(db, () => {
      const r = db
        .prepare(
          'SELECT koppelcode.gezin_id AS gezin_id, koppelcode.kind_id AS kind_id, gezin.geblokkeerd_op AS geblokkeerd_op FROM koppelcode JOIN gezin ON gezin.id = koppelcode.gezin_id WHERE code_hash = ? AND gebruikt_op IS NULL AND verloopt_op > ?',
        )
        .get(codeHash, nu);
      if (!r) return undefined;
      if (tekstOfNull(r, 'geblokkeerd_op') !== null) return 'geblokkeerd' as const;
      const gezinId = tekst(r, 'gezin_id') as GezinId;
      const kindId = tekst(r, 'kind_id') as KindId;
      if (maxTablets !== undefined) {
        const n = Number(db.prepare("SELECT count(*) AS n FROM apparaat WHERE gezin_id = ? AND soort = 'kind' AND ingetrokken_op IS NULL").get(gezinId)?.['n'] ?? 0);
        if (n >= maxTablets) return 'te-veel' as const;
      }
      const apparaatId = randomUUID() as ApparaatId;
      db.prepare("INSERT INTO apparaat (id, gezin_id, soort, kind_id, token_hash, naam, gemaakt_op, token_op) VALUES (?, ?, 'kind', ?, ?, ?, ?, ?)").run(
        apparaatId,
        gezinId,
        kindId,
        apparaatTokenHash,
        controleerNaam(naam, 40, 'Een apparaatnaam'),
        nu,
        nu,
      );
      const gewijzigd = db
        .prepare('UPDATE koppelcode SET gebruikt_op = ?, apparaat_id = ? WHERE code_hash = ? AND gebruikt_op IS NULL')
        .run(nu, apparaatId, codeHash).changes;
      if (Number(gewijzigd) !== 1) throw new OpslagFout('Koppelcode al gebruikt.');
      return { gezinId, kindId, apparaatId, ingetrokkenOp: null, tokenOp: nu };
    });
  };
  return {
    maakSessie(tokenHash, gezinId, ouderId, soort, verlooptOp) {
      db.prepare('INSERT INTO sessie (token_hash, gezin_id, ouder_id, soort, gemaakt_op, verloopt_op) VALUES (?, ?, ?, ?, ?, ?)').run(
        tokenHash,
        gezinId,
        ouderId,
        soort,
        tijd(),
        verlooptOp,
      );
    },
    sessie(tokenHash) {
      const r = db.prepare('SELECT gezin_id, ouder_id, soort, verloopt_op FROM sessie WHERE token_hash = ?').get(tokenHash);
      return r ? naarSessie(r) : undefined;
    },
    verwijderSessie(tokenHash) {
      db.prepare('DELETE FROM sessie WHERE token_hash = ?').run(tokenHash);
    },
    verwijderSessiesVanOuder(ouderId) {
      db.prepare('DELETE FROM sessie WHERE ouder_id = ?').run(ouderId);
    },
    zetSessieSoort(tokenHash, soort, verlooptOp) {
      db.prepare('UPDATE sessie SET soort = ?, verloopt_op = ? WHERE token_hash = ?').run(soort, verlooptOp, tokenHash);
    },

    passkey(credentialId) {
      const r = db
        .prepare('SELECT credential_id, ouder_id, gezin_id, publieke_sleutel, teller, transports FROM passkey WHERE credential_id = ?')
        .get(credentialId);
      if (!r) return undefined;
      return {
        credentialId: tekst(r, 'credential_id'),
        ouderId: tekst(r, 'ouder_id') as OuderId,
        gezinId: tekst(r, 'gezin_id') as GezinId,
        publiekeSleutel: new Uint8Array(r['publieke_sleutel'] as Uint8Array),
        teller: Number(r['teller']),
        transports: JSON.parse(tekstOfNull(r, 'transports') ?? '[]') as string[],
      };
    },
    werkPasskeyBij(credentialId, teller) {
      db.prepare('UPDATE passkey SET teller = ?, laatst_gebruikt = ? WHERE credential_id = ?').run(teller, tijd(), credentialId);
    },

    maakUitnodiging(tokenHash, gezinId, r, door, verlooptOp) {
      if (!isRol(r)) throw new OpslagFout('Onbekende rol.');
      db.prepare('INSERT INTO uitnodiging (token_hash, gezin_id, rol, gemaakt_door, gemaakt_op, verloopt_op) VALUES (?, ?, ?, ?, ?, ?)').run(
        tokenHash,
        gezinId,
        r,
        door,
        tijd(),
        verlooptOp,
      );
    },
    uitnodiging(tokenHash) {
      const r = db.prepare('SELECT gezin_id, rol, verloopt_op, gebruikt_op FROM uitnodiging WHERE token_hash = ?').get(tokenHash);
      return r ? naarUitnodiging(r) : undefined;
    },
    gebruikUitnodiging(tokenHash, nu) {
      return transactie(db, () => {
        const r = db.prepare('SELECT gezin_id, rol, verloopt_op, gebruikt_op FROM uitnodiging WHERE token_hash = ?').get(tokenHash);
        if (!r) return undefined;
        const gewijzigd = db
          .prepare('UPDATE uitnodiging SET gebruikt_op = ? WHERE token_hash = ? AND gebruikt_op IS NULL AND verloopt_op > ?')
          .run(nu, tokenHash, nu).changes;
        return Number(gewijzigd) === 1 ? naarUitnodiging(r) : undefined;
      });
    },

    maakKoppelcode(codeHash, gezinId, kindId, verlooptOp) {
      kindHoortBijGezin(db, gezinId, kindId);
      db.prepare('INSERT INTO koppelcode (code_hash, gezin_id, kind_id, gemaakt_op, verloopt_op) VALUES (?, ?, ?, ?, ?)').run(
        codeHash,
        gezinId,
        kindId,
        tijd(),
        verlooptOp,
      );
    },
    gebruikKoppelcode(codeHash, nu, apparaatTokenHash, naam) {
      const r = koppel(codeHash, nu, apparaatTokenHash, naam, undefined);
      if (r === 'te-veel') throw new OpslagFout('Onmogelijk zonder plafond.');
      return r;
    },
    gebruikKoppelcodeBegrensd(codeHash, nu, apparaatTokenHash, naam, maxTablets) {
      return koppel(codeHash, nu, apparaatTokenHash, naam, maxTablets);
    },
    koppelStatus(gezinId, kindId, sinds) {
      const r = db
        .prepare(
          "SELECT apparaat.id AS id, apparaat.naam AS naam FROM koppelcode JOIN apparaat ON apparaat.id = koppelcode.apparaat_id AND apparaat.gezin_id = koppelcode.gezin_id WHERE koppelcode.gezin_id = ? AND koppelcode.kind_id = ? AND koppelcode.gebruikt_op >= ? ORDER BY koppelcode.gebruikt_op DESC LIMIT 1",
        )
        .get(gezinId, kindId, sinds);
      return r ? { apparaatId: tekst(r, 'id') as ApparaatId, naam: tekstOfNull(r, 'naam') ?? 'Tablet' } : undefined;
    },

    apparaat(tokenHash, nu) {
      const kolommen = 'id, gezin_id, kind_id, ingetrokken_op, token_op, gemaakt_op';
      const r =
        db.prepare(`SELECT ${kolommen} FROM apparaat WHERE token_hash = ? AND soort = 'kind'`).get(tokenHash) ??
        (nu ? db.prepare(`SELECT ${kolommen} FROM apparaat WHERE vorige_token_hash = ? AND vorige_tot > ? AND soort = 'kind'`).get(tokenHash, nu) : undefined);
      return r ? naarApparaat(r) : undefined;
    },
    vernieuwApparaatToken(apparaatId, oudeHash, nieuweHash, nu, vorigeTot) {
      return transactie(db, () => {
        const huidig = db.prepare('UPDATE apparaat SET vorige_token_hash = token_hash, vorige_tot = ?, token_hash = ?, token_op = ? WHERE id = ? AND token_hash = ? AND ingetrokken_op IS NULL').run(vorigeTot, nieuweHash, nu, apparaatId, oudeHash);
        if (Number(huidig.changes) === 1) return true;
        const vorig = db.prepare('UPDATE apparaat SET token_hash = ?, token_op = ? WHERE id = ? AND vorige_token_hash = ? AND vorige_tot > ? AND ingetrokken_op IS NULL').run(nieuweHash, nu, apparaatId, oudeHash, nu);
        return Number(vorig.changes) === 1;
      });
    },
    zieApparaat(apparaatId, nu) {
      db.prepare('UPDATE apparaat SET laatst_gezien = ? WHERE id = ?').run(nu, apparaatId);
    },
    ruimVerlopenOp(nu) {
      // Gebruikte codes en uitnodigingen hoeven niet te blijven: hergebruik faalt ook zonder rij.
      let n = 0;
      n += Number(db.prepare('DELETE FROM sessie WHERE verloopt_op <= ?').run(nu).changes);
      n += Number(db.prepare('DELETE FROM uitnodiging WHERE verloopt_op <= ? OR gebruikt_op IS NOT NULL').run(nu).changes);
      n += Number(db.prepare('DELETE FROM koppelcode WHERE verloopt_op <= ? OR gebruikt_op IS NOT NULL').run(nu).changes);
      return n;
    },
  };
}
