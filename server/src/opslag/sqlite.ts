/**
 * SQLite-implementatie van de opslaginterface (`node:sqlite`, ingebouwd in Node 24: geen native
 * module, dus probleemloos multi-arch).
 */
import { randomBytes, randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import type { Modus } from '../config.js';
import { maakApparaten, maakKindInstellingen, maakOuders, maakRegels, maakToegang, maakVerbruik, maakWijzigingen } from './gezin-sqlite.js';
import { leesMigraties, STANDAARD_MIGRATIEMAP, voerMigratiesUit } from './migraties.js';
import {
  LEEFTIJDSGROEPEN,
  OpslagFout,
  type GesprekId,
  type Gesprekken,
  type Meldingen,
  type Gezin,
  type GezinId,
  type Gezinnen,
  type GezinOpslag,
  type Kind,
  type KindId,
  type Kinderen,
  type Leeftijdsgroep,
  type NieuwKind,
  type Opslag,
} from './types.js';

export interface SqliteOpties {
  readonly modus: Modus;
  /** Pad naar het databasebestand, of `:memory:` in tests. */
  readonly bestand: string;
  readonly migratieMap?: string;
  readonly nu?: () => Date;
}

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

function isLeeftijdsgroep(waarde: string): waarde is Leeftijdsgroep {
  return (LEEFTIJDSGROEPEN as readonly string[]).includes(waarde);
}

function naarGezin(rij: Rij): Gezin {
  return {
    id: tekst(rij, 'id') as GezinId,
    naam: tekst(rij, 'naam'),
    gemaaktOp: tekst(rij, 'gemaakt_op'),
    geblokkeerdOp: tekstOfNull(rij, 'geblokkeerd_op'),
  };
}

function naarKind(rij: Rij): Kind {
  const groep = tekst(rij, 'leeftijdsgroep');
  if (!isLeeftijdsgroep(groep)) throw new OpslagFout(`Onbekende leeftijdsgroep in database: ${groep}`);
  return {
    id: tekst(rij, 'id') as KindId,
    gezinId: tekst(rij, 'gezin_id') as GezinId,
    bijnaam: tekst(rij, 'bijnaam'),
    leeftijdsgroep: groep,
    gemaaktOp: tekst(rij, 'gemaakt_op'),
  };
}

function controleerBijnaam(bijnaam: string): string {
  const getrimd = bijnaam.trim();
  if (getrimd.length < 1 || getrimd.length > 40) throw new OpslagFout('Een bijnaam heeft 1 tot 40 tekens.');
  return getrimd;
}

export function openSqliteOpslag(opties: SqliteOpties): Opslag {
  const { modus } = opties;
  const nu = opties.nu ?? (() => new Date());
  const db = new DatabaseSync(opties.bestand);

  try {
    db.exec('PRAGMA foreign_keys = ON');
    db.exec('PRAGMA busy_timeout = 5000');
    if (opties.bestand !== ':memory:') db.exec('PRAGMA journal_mode = WAL');
    // Gewiste data wordt overschreven in plaats van alleen vrijgegeven.
    db.exec('PRAGMA secure_delete = ON');

    // Eerst de modus controleren, dan pas migreren: anders zou een partnerdatabase die per
    // ongeluk als Thuis start eerst de gesprekstabellen krijgen.
    controleerModus(db, modus);
    voerMigratiesUit(db, leesMigraties(opties.migratieMap ?? STANDAARD_MIGRATIEMAP, modus));
    vergrendelModus(db, modus);
    // Ouders van vóór migratie 0004 krijgen eenmalig een willekeurige WebAuthn user.id (review-r2 L2).
    for (const rij of db.prepare('SELECT id FROM ouder WHERE webauthn_id IS NULL').all()) {
      db.prepare('UPDATE ouder SET webauthn_id = ? WHERE id = ? AND webauthn_id IS NULL').run(randomBytes(16).toString('base64url'), String(rij['id']));
    }
  } catch (fout) {
    db.close();
    throw fout;
  }

  const tijd = (): string => nu().toISOString();

  const gezinnen: Gezinnen = {
    maak(naam) {
      const getrimd = naam.trim();
      if (getrimd.length < 1 || getrimd.length > 80) throw new OpslagFout('Een gezinsnaam heeft 1 tot 80 tekens.');
      if (modus === 'thuis' && gezinnen.aantal() >= 1) {
        throw new OpslagFout('In Thuis-modus hoort bij één server precies één gezin.');
      }
      const id = randomUUID() as GezinId;
      db.prepare('INSERT INTO gezin (id, naam, gemaakt_op) VALUES (?, ?, ?)').run(id, getrimd, tijd());
      const gezin = gezinnen.haal(id);
      if (!gezin) throw new OpslagFout('Gezin niet gevonden direct na aanmaken.');
      return gezin;
    },
    haal(id) {
      const rij = db.prepare('SELECT id, naam, gemaakt_op, geblokkeerd_op FROM gezin WHERE id = ?').get(id);
      return rij ? naarGezin(rij) : undefined;
    },
    aantal() {
      const rij = db.prepare('SELECT count(*) AS n FROM gezin').get();
      return Number(rij?.['n'] ?? 0);
    },
    blokkeer(id, geblokkeerd) {
      const r = db.prepare('UPDATE gezin SET geblokkeerd_op = ? WHERE id = ?').run(geblokkeerd ? tijd() : null, id);
      return Number(r.changes) === 1;
    },
    enige() {
      if (modus !== 'thuis') return undefined;
      const rij = db.prepare('SELECT id FROM gezin LIMIT 1').get();
      return rij ? (tekst(rij, 'id') as GezinId) : undefined;
    },
  };

  function maakKinderen(gezinId: GezinId): Kinderen {
    const kolommen = 'id, gezin_id, bijnaam, leeftijdsgroep, gemaakt_op';
    return {
      voegToe(nieuw: NieuwKind) {
        const bijnaam = controleerBijnaam(nieuw.bijnaam);
        if (!isLeeftijdsgroep(nieuw.leeftijdsgroep)) throw new OpslagFout('Onbekende leeftijdsgroep.');
        const id = randomUUID() as KindId;
        db.prepare('INSERT INTO kind (id, gezin_id, bijnaam, leeftijdsgroep, gemaakt_op) VALUES (?, ?, ?, ?, ?)').run(
          id,
          gezinId,
          bijnaam,
          nieuw.leeftijdsgroep,
          tijd(),
        );
        const kind = this.haal(id);
        if (!kind) throw new OpslagFout('Kind niet gevonden direct na aanmaken.');
        return kind;
      },
      haal(id) {
        const rij = db.prepare(`SELECT ${kolommen} FROM kind WHERE id = ? AND gezin_id = ?`).get(id, gezinId);
        return rij ? naarKind(rij) : undefined;
      },
      lijst() {
        return db
          .prepare(`SELECT ${kolommen} FROM kind WHERE gezin_id = ? ORDER BY gemaakt_op, id`)
          .all(gezinId)
          .map(naarKind);
      },
      wijzigBijnaam(id, bijnaam) {
        const resultaat = db
          .prepare('UPDATE kind SET bijnaam = ? WHERE id = ? AND gezin_id = ?')
          .run(controleerBijnaam(bijnaam), id, gezinId);
        return Number(resultaat.changes) === 1;
      },
      verwijder(id) {
        const resultaat = db.prepare('DELETE FROM kind WHERE id = ? AND gezin_id = ?').run(id, gezinId);
        return Number(resultaat.changes) === 1;
      },
    };
  }

  function maakGesprekken(gezinId: GezinId): Gesprekken {
    return {
      aantal() {
        const rij = db.prepare('SELECT count(*) AS n FROM gesprek WHERE gezin_id = ?').get(gezinId);
        return Number(rij?.['n'] ?? 0);
      },
      lopend(kindId, na) {
        const rij = db
          .prepare(
            `SELECT g.id FROM gesprek g JOIN bericht b ON b.gesprek_id = g.id AND b.gezin_id = g.gezin_id
             WHERE g.gezin_id = ? AND g.kind_id = ? AND b.tijd >= ? ORDER BY b.tijd DESC LIMIT 1`,
          )
          .get(gezinId, kindId, na);
        return rij ? (String(rij['id']) as GesprekId) : undefined;
      },
      start(kindId) {
        const id = randomUUID() as GesprekId;
        db.prepare('INSERT INTO gesprek (id, gezin_id, kind_id, gestart_op) VALUES (?, ?, ?, ?)').run(id, gezinId, kindId, tijd());
        return id;
      },
      voegToe(gesprekId, rol, inhoud) {
        db.prepare('INSERT INTO bericht (id, gezin_id, gesprek_id, rol, inhoud_versleuteld, tijd) VALUES (?, ?, ?, ?, ?, ?)').run(
          randomUUID(),
          gezinId,
          gesprekId,
          rol,
          inhoud,
          tijd(),
        );
      },
      laatste(gesprekId, n) {
        const rijen = db
          .prepare(`SELECT rol, inhoud_versleuteld FROM bericht WHERE gezin_id = ? AND gesprek_id = ? AND rol IN ('kind', 'waarom') ORDER BY tijd DESC, rowid DESC LIMIT ?`)
          .all(gezinId, gesprekId, n);
        return rijen.reverse().map((x) => ({ rol: x['rol'] === 'kind' ? 'kind' : 'waarom', inhoud: x['inhoud_versleuteld'] as Uint8Array }));
      },
      wisVanKind(kindId) {
        const uit = db.prepare('DELETE FROM gesprek WHERE gezin_id = ? AND kind_id = ?').run(gezinId, kindId);
        // secure_delete staat aan; de WAL kan nog oude pagina's bevatten, dus meteen wegschrijven.
        db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
        return Number(uit.changes);
      },
      sleutel() {
        const rij = db.prepare('SELECT sleutel_versleuteld FROM gezin_sleutel WHERE gezin_id = ?').get(gezinId);
        return rij ? (rij['sleutel_versleuteld'] as Uint8Array) : undefined;
      },
      zetSleutelAlsLeeg(versleuteld) {
        db.prepare('INSERT OR IGNORE INTO gezin_sleutel (gezin_id, sleutel_versleuteld, gemaakt_op) VALUES (?, ?, ?)').run(gezinId, versleuteld, tijd());
      },
      vervangSleutel(oud, nieuw) {
        // Alleen als er nog precies de oude staat (geen race met een andere aanroep).
        db.prepare('UPDATE gezin_sleutel SET sleutel_versleuteld = ? WHERE gezin_id = ? AND sleutel_versleuteld = ?').run(nieuw, gezinId, oud);
      },
    };
  }

  function maakMeldingen(gezinId: GezinId): Meldingen {
    return {
      voegToe(m) {
        db.prepare('INSERT INTO melding (id, gezin_id, kind_id, categorie, ernst, tijd, samenvatting_versleuteld, gesprek_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
          randomUUID(),
          gezinId,
          m.kindId,
          m.categorie,
          m.ernst,
          tijd(),
          m.samenvatting,
          m.gesprekId,
        );
      },
      hoogsteZorgsignaal(gesprekId) {
        const rij = db
          .prepare(`SELECT max(CASE ernst WHEN 'hoog' THEN 2 WHEN 'middel' THEN 1 ELSE 0 END) AS n FROM melding WHERE gezin_id = ? AND gesprek_id = ? AND categorie = 'zorgsignaal'`)
          .get(gezinId, gesprekId);
        const n = Number(rij?.['n'] ?? 0);
        return n === 2 ? 'hoog' : n === 1 ? 'middel' : null;
      },
      aantal(kindId) {
        return Number(db.prepare('SELECT count(*) AS n FROM melding WHERE gezin_id = ? AND kind_id = ?').get(gezinId, kindId)?.['n'] ?? 0);
      },
    };
  }

  return {
    modus,
    gezinnen,
    toegang: maakToegang(db, tijd),
    voorGezin(gezinId): GezinOpslag {
      const gezin = gezinnen.haal(gezinId);
      if (!gezin) throw new OpslagFout('Onbekend gezin.');
      return {
        gezinId,
        gezin,
        kinderen: maakKinderen(gezinId),
        ouders: maakOuders(db, gezinId, tijd),
        apparaten: maakApparaten(db, gezinId, tijd),
        regels: maakRegels(db, gezinId, tijd),
        verbruik: maakVerbruik(db, gezinId),
        wijzigingen: maakWijzigingen(db, gezinId, tijd),
        instellingen: maakKindInstellingen(db, gezinId, tijd),
        gesprekken: modus === 'thuis' ? maakGesprekken(gezinId) : undefined,
        meldingen: maakMeldingen(gezinId),
      };
    },
    sluit() {
      db.close();
    },
  };
}

/**
 * Legt bij de eerste start de modus vast in de database. Start dezelfde data later in een andere
 * modus, dan weigert de server (een Thuis-database met gesprekken mag nooit als partnerserver
 * draaien, en andersom).
 */
function vergrendelModus(db: DatabaseSync, modus: Modus): void {
  db.prepare("INSERT OR IGNORE INTO meta (sleutel, waarde) VALUES ('modus', ?)").run(modus);
  controleerModus(db, modus);
}

function controleerModus(db: DatabaseSync, modus: Modus): void {
  const metaBestaat = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'meta'").get();
  if (!metaBestaat) return;
  const rij = db.prepare("SELECT waarde FROM meta WHERE sleutel = 'modus'").get();
  if (!rij) return;
  const vastgelegd = String(rij['waarde']);
  if (vastgelegd !== modus) {
    throw new OpslagFout(
      `Deze database is aangemaakt in modus "${vastgelegd}", maar WAAROM_MODUS is "${modus}". ` +
        'Wisselen van modus op dezelfde data is niet toegestaan.',
    );
  }
}
