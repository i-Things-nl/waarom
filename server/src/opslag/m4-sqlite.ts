/**
 * Opslag voor M3/M4: gesprekken (alleen Thuis, inhoud altijd al versleuteld), meldingen,
 * gezinsinstellingen, AI-koppeling en push-abonnementen. Elke query filtert op `gezin_id`.
 */
import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import {
  OpslagFout,
  type ApparaatId,
  type GesprekId,
  type GesprekRij,
  type Gesprekken,
  type GezinId,
  type GezinInstellingenOpslag,
  type KindId,
  type KoppelingRij,
  type Koppelingen,
  type MeldingRij,
  type Meldingen,
  type OuderId,
  type PushAbonnementen,
} from './types.js';

type Rij = Record<string, unknown>;
const t = (r: Rij, k: string) => String(r[k]);
const tn = (r: Rij, k: string) => (r[k] === null || r[k] === undefined ? null : String(r[k]));

export function maakGesprekken(db: DatabaseSync, gezinId: GezinId, tijd: () => string): Gesprekken {
  const naarGesprek = (r: Rij): GesprekRij => ({
    id: t(r, 'id') as GesprekId,
    kindId: t(r, 'kind_id') as KindId,
    gestartOp: t(r, 'gestart_op'),
    laatsteOp: tn(r, 'laatste_op') ?? t(r, 'gestart_op'),
    gedeeld: Number(r['gedeeld']) === 1,
    bekekenOp: tn(r, 'bekeken_op'),
    bekekenDoor: tn(r, 'bekeken_door'),
  });
  const kolommen = `g.id, g.kind_id, g.gestart_op, g.gedeeld, g.bekeken_op, g.bekeken_door,
    (SELECT max(b.tijd) FROM bericht b WHERE b.gesprek_id = g.id AND b.gezin_id = g.gezin_id AND b.verborgen = 0) AS laatste_op`;
  // Review-r1 B1: een gesprek met alleen verborgen beurten (crisis/hulplijn) bestaat niet voor ouders.
  const zichtbaar = `EXISTS (SELECT 1 FROM bericht b WHERE b.gesprek_id = g.id AND b.gezin_id = g.gezin_id AND b.verborgen = 0)`;
  return {
    aantal() {
      return Number(db.prepare('SELECT count(*) AS n FROM gesprek WHERE gezin_id = ?').get(gezinId)?.['n'] ?? 0);
    },
    lopend(kindId, na) {
      const rij = db
        .prepare(
          `SELECT g.id FROM gesprek g JOIN bericht b ON b.gesprek_id = g.id AND b.gezin_id = g.gezin_id
           WHERE g.gezin_id = ? AND g.kind_id = ? AND b.tijd >= ? ORDER BY b.tijd DESC LIMIT 1`,
        )
        .get(gezinId, kindId, na);
      return rij ? (t(rij, 'id') as GesprekId) : undefined;
    },
    start(kindId) {
      const id = randomUUID() as GesprekId;
      db.prepare('INSERT INTO gesprek (id, gezin_id, kind_id, gestart_op) VALUES (?, ?, ?, ?)').run(id, gezinId, kindId, tijd());
      return id;
    },
    voegToe(gesprekId, rol, inhoud, verborgen = false) {
      db.prepare('INSERT INTO bericht (id, gezin_id, gesprek_id, rol, inhoud_versleuteld, tijd, verborgen) VALUES (?, ?, ?, ?, ?, ?, ?)').run(randomUUID(), gezinId, gesprekId, rol, inhoud, tijd(), verborgen ? 1 : 0);
    },
    laatste(gesprekId, n) {
      const rijen = db
        .prepare(`SELECT rol, inhoud_versleuteld FROM bericht WHERE gezin_id = ? AND gesprek_id = ? AND rol IN ('kind', 'waarom') ORDER BY tijd DESC, rowid DESC LIMIT ?`)
        .all(gezinId, gesprekId, n);
      return rijen.reverse().map((x) => ({ rol: x['rol'] === 'kind' ? ('kind' as const) : ('waarom' as const), inhoud: x['inhoud_versleuteld'] as Uint8Array }));
    },
    lijst(kindId, sinds, max) {
      return db
        .prepare(`SELECT ${kolommen} FROM gesprek g WHERE g.gezin_id = ? AND g.kind_id = ? AND g.gestart_op >= ? AND ${zichtbaar} ORDER BY g.gestart_op DESC LIMIT ?`)
        .all(gezinId, kindId, sinds, max)
        .map(naarGesprek);
    },
    haalGesprek(gesprekId) {
      const r = db.prepare(`SELECT ${kolommen} FROM gesprek g WHERE g.gezin_id = ? AND g.id = ? AND ${zichtbaar}`).get(gezinId, gesprekId);
      return r ? naarGesprek(r) : undefined;
    },
    berichten(gesprekId) {
      return db
        .prepare(`SELECT rol, inhoud_versleuteld, label, tijd FROM bericht WHERE gezin_id = ? AND gesprek_id = ? AND rol IN ('kind', 'waarom') AND verborgen = 0 ORDER BY tijd, rowid`)
        .all(gezinId, gesprekId)
        .map((x) => ({ rol: x['rol'] === 'kind' ? ('kind' as const) : ('waarom' as const), inhoud: x['inhoud_versleuteld'] as Uint8Array, label: tn(x, 'label'), tijd: t(x, 'tijd') }));
    },
    zichtbareWaaromBeurten() {
      return db
        .prepare(`SELECT id, gesprek_id, inhoud_versleuteld FROM bericht WHERE gezin_id = ? AND rol = 'waarom' AND verborgen = 0`)
        .all(gezinId)
        .map((x) => ({ id: t(x, 'id'), gesprekId: t(x, 'gesprek_id') as GesprekId, inhoud: x['inhoud_versleuteld'] as Uint8Array }));
    },
    verbergPaar(waaromBerichtId) {
      const w = db.prepare('SELECT gesprek_id, tijd, rowid FROM bericht WHERE gezin_id = ? AND id = ?').get(gezinId, waaromBerichtId);
      if (!w) return;
      db.prepare('UPDATE bericht SET verborgen = 1 WHERE gezin_id = ? AND id = ?').run(gezinId, waaromBerichtId);
      db.prepare(
        `UPDATE bericht SET verborgen = 1 WHERE id = (SELECT id FROM bericht WHERE gezin_id = ? AND gesprek_id = ? AND rol = 'kind' AND (tijd < ? OR (tijd = ? AND rowid < ?)) ORDER BY tijd DESC, rowid DESC LIMIT 1)`,
      ).run(gezinId, w['gesprek_id'] as string, w['tijd'] as string, w['tijd'] as string, w['rowid'] as number);
    },
    heeftVerborgen(gesprekId) {
      return !!db.prepare('SELECT 1 FROM bericht WHERE gezin_id = ? AND gesprek_id = ? AND verborgen = 1 LIMIT 1').get(gezinId, gesprekId);
    },
    verbergNaEersteVerborgen() {
      return Number(
        db
          .prepare(
            `UPDATE bericht SET verborgen = 1 WHERE gezin_id = ? AND verborgen = 0 AND rowid > (
               SELECT min(v.rowid) FROM bericht v WHERE v.gezin_id = bericht.gezin_id AND v.gesprek_id = bericht.gesprek_id AND v.verborgen = 1)`,
          )
          .run(gezinId).changes,
      );
    },
    zetOnderwerp(gesprekId, label) {
      db.prepare(
        `UPDATE bericht SET label = ? WHERE id = (SELECT id FROM bericht WHERE gezin_id = ? AND gesprek_id = ? AND rol = 'waarom' ORDER BY tijd DESC, rowid DESC LIMIT 1)`,
      ).run(label, gezinId, gesprekId);
    },
    nieuwste(kindId) {
      const r = db.prepare(`SELECT ${kolommen} FROM gesprek g WHERE g.gezin_id = ? AND g.kind_id = ? ORDER BY g.gestart_op DESC, g.rowid DESC LIMIT 1`).get(gezinId, kindId);
      return r ? naarGesprek(r) : undefined;
    },
    zetGedeeld(gesprekId, gedeeld) {
      db.prepare('UPDATE gesprek SET gedeeld = ? WHERE id = ? AND gezin_id = ?').run(gedeeld ? 1 : 0, gesprekId, gezinId);
    },
    markeerBekeken(gesprekId, door, wanneer) {
      db.prepare('UPDATE gesprek SET bekeken_op = ?, bekeken_door = ?, bekeken_gezien = 0 WHERE id = ? AND gezin_id = ?').run(wanneer, door, gesprekId, gezinId);
    },
    ongezienBekeken(kindId) {
      const r = db
        .prepare('SELECT bekeken_door, bekeken_op FROM gesprek WHERE gezin_id = ? AND kind_id = ? AND bekeken_gezien = 0 ORDER BY bekeken_op DESC LIMIT 1')
        .get(gezinId, kindId);
      return r ? { door: t(r, 'bekeken_door'), tijd: t(r, 'bekeken_op') } : undefined;
    },
    bevestigBekeken(kindId) {
      db.prepare('UPDATE gesprek SET bekeken_gezien = 1 WHERE gezin_id = ? AND kind_id = ?').run(gezinId, kindId);
    },
    wisVanKind(kindId) {
      const uit = db.prepare('DELETE FROM gesprek WHERE gezin_id = ? AND kind_id = ?').run(gezinId, kindId);
      // secure_delete staat aan; de WAL kan nog oude pagina's bevatten, dus meteen wegschrijven.
      db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
      return Number(uit.changes);
    },
    verwijderOuderDan(voor) {
      const uit = db
        .prepare(
          `DELETE FROM gesprek WHERE gezin_id = ? AND coalesce((SELECT max(b.tijd) FROM bericht b WHERE b.gesprek_id = gesprek.id AND b.gezin_id = gesprek.gezin_id), gestart_op) < ?`,
        )
        .run(gezinId, voor);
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

export function maakMeldingen(db: DatabaseSync, gezinId: GezinId, tijd: () => string): Meldingen {
  const kolommen = 'id, kind_id, categorie, ernst, tijd, gesprek_id, samenvatting_versleuteld, terecht, bezorging, bezorgd_op, zorgsignaal';
  const naar = (r: Rij): MeldingRij => ({
    id: t(r, 'id'),
    kindId: t(r, 'kind_id') as KindId,
    categorie: t(r, 'categorie'),
    ernst: t(r, 'ernst') as MeldingRij['ernst'],
    tijd: t(r, 'tijd'),
    gesprekId: tn(r, 'gesprek_id') as GesprekId | null,
    samenvatting: (r['samenvatting_versleuteld'] as Uint8Array | null) ?? null,
    terecht: r['terecht'] === null || r['terecht'] === undefined ? null : Number(r['terecht']) === 1,
    bezorging: tn(r, 'bezorging'),
    bezorgdOp: tn(r, 'bezorgd_op'),
    zorgsignaal: Number(r['zorgsignaal']) === 1,
  });
  return {
    voegToe(m) {
      const id = randomUUID();
      db.prepare('INSERT INTO melding (id, gezin_id, kind_id, categorie, ernst, tijd, samenvatting_versleuteld, gesprek_id, zorgsignaal) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
        id,
        gezinId,
        m.kindId,
        m.categorie,
        m.ernst,
        tijd(),
        m.samenvatting,
        m.gesprekId,
        m.zorgsignaal === true || m.categorie === 'zorgsignaal' ? 1 : 0,
      );
      return id;
    },
    haal(id) {
      const r = db.prepare(`SELECT ${kolommen} FROM melding WHERE gezin_id = ? AND id = ?`).get(gezinId, id);
      return r ? naar(r) : undefined;
    },
    lijst(o = {}) {
      const waar = ['gezin_id = ?'];
      const args: (string | number)[] = [gezinId];
      if (o.kindId) {
        waar.push('kind_id = ?');
        args.push(o.kindId);
      }
      if (o.sinds) {
        waar.push('tijd >= ?');
        args.push(o.sinds);
      }
      args.push(o.max ?? 100);
      return db.prepare(`SELECT ${kolommen} FROM melding WHERE ${waar.join(' AND ')} ORDER BY tijd DESC LIMIT ?`).all(...args).map(naar);
    },
    beoordeel(id, ouderId, terecht) {
      if (!db.prepare('SELECT 1 FROM melding WHERE gezin_id = ? AND id = ?').get(gezinId, id)) return false;
      db.prepare(
        `INSERT INTO melding_beoordeling (melding_id, ouder_id, gezin_id, terecht, op) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (melding_id, ouder_id) DO UPDATE SET terecht = excluded.terecht, op = excluded.op`,
      ).run(id, ouderId, gezinId, terecht ? 1 : 0, tijd());
      return true;
    },
    beoordelingVan(id, ouderId) {
      const r = db.prepare('SELECT terecht FROM melding_beoordeling WHERE gezin_id = ? AND melding_id = ? AND ouder_id = ?').get(gezinId, id, ouderId);
      return r ? Number(r['terecht']) === 1 : null;
    },
    beoordelingen(id) {
      return db
        .prepare('SELECT ouder_id, terecht FROM melding_beoordeling WHERE gezin_id = ? AND melding_id = ? ORDER BY op')
        .all(gezinId, id)
        .map((r) => ({ ouderId: String(r['ouder_id']) as OuderId, terecht: Number(r['terecht']) === 1 }));
    },
    onbezorgd(ernst) {
      return db.prepare(`SELECT ${kolommen} FROM melding WHERE gezin_id = ? AND ernst = ? AND bezorgd_op IS NULL ORDER BY tijd`).all(gezinId, ernst).map(naar);
    },
    markeerBezorgd(ids, bezorging, wanneer) {
      const stmt = db.prepare("UPDATE melding SET bezorging = ?, bezorgd_op = ? WHERE gezin_id = ? AND id = ? AND (bezorgd_op IS NULL OR (bezorging = 'geen' AND ? <> 'geen'))");
      for (const id of ids) stmt.run(bezorging, wanneer, gezinId, id, bezorging);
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
    verwijderOuderDan(voor) {
      return Number(db.prepare('DELETE FROM melding WHERE gezin_id = ? AND tijd < ?').run(gezinId, voor).changes);
    },
  };
}

export function maakGezinInstellingen(db: DatabaseSync, gezinId: GezinId, tijd: () => string): GezinInstellingenOpslag {
  return {
    haal() {
      const r = db.prepare('SELECT instellingen FROM gezin_instellingen WHERE gezin_id = ?').get(gezinId);
      return r ? (JSON.parse(t(r, 'instellingen')) as Record<string, unknown>) : {};
    },
    zet(inst) {
      const json = JSON.stringify(inst);
      if (json.length > 20_000) throw new OpslagFout('Instellingen te groot.');
      db.prepare(
        'INSERT INTO gezin_instellingen (gezin_id, instellingen, gewijzigd_op) VALUES (?, ?, ?) ON CONFLICT (gezin_id) DO UPDATE SET instellingen = excluded.instellingen, gewijzigd_op = excluded.gewijzigd_op',
      ).run(gezinId, json, tijd());
    },
  };
}

export function maakKoppelingen(db: DatabaseSync, gezinId: GezinId, tijd: () => string): Koppelingen {
  const naar = (r: Rij): KoppelingRij => ({
    id: t(r, 'id'),
    soort: t(r, 'soort') as KoppelingRij['soort'],
    protocol: t(r, 'protocol') as KoppelingRij['protocol'],
    basisUrl: tn(r, 'basis_url'),
    sleutel: (r['sleutel_versleuteld'] as Uint8Array | null) ?? null,
    modelAntwoord: tn(r, 'model_antwoord'),
    modelControle: tn(r, 'model_controle'),
    vervaltOp: tn(r, 'vervalt_op'),
    limietMicroEur: r['limiet_micro_eur'] === null || r['limiet_micro_eur'] === undefined ? null : Number(r['limiet_micro_eur']),
    gemaaktOp: t(r, 'gemaakt_op'),
  });
  return {
    actief() {
      const r = db
        .prepare(
          'SELECT id, soort, protocol, basis_url, sleutel_versleuteld, model_antwoord, model_controle, vervalt_op, limiet_micro_eur, gemaakt_op FROM koppeling_ai WHERE gezin_id = ? AND ingetrokken_op IS NULL ORDER BY gemaakt_op DESC, rowid DESC LIMIT 1',
        )
        .get(gezinId);
      return r ? naar(r) : undefined;
    },
    nieuw(k) {
      const id = randomUUID();
      const nu = tijd();
      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare('UPDATE koppeling_ai SET ingetrokken_op = ?, sleutel_versleuteld = NULL WHERE gezin_id = ? AND ingetrokken_op IS NULL').run(nu, gezinId);
        db.prepare(
          'INSERT INTO koppeling_ai (id, gezin_id, soort, protocol, basis_url, sleutel_versleuteld, model_antwoord, model_controle, vervalt_op, limiet_micro_eur, gemaakt_op) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        ).run(id, gezinId, k.soort, k.protocol, k.basisUrl, k.sleutel, k.modelAntwoord, k.modelControle, k.vervaltOp, k.limietMicroEur, nu);
        db.exec('COMMIT');
      } catch (fout) {
        db.exec('ROLLBACK');
        throw fout;
      }
      // Review-r2 nit: de vorige sleutel is NULL gezet; ook uit de WAL.
      db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
      return { ...k, id, gemaaktOp: nu };
    },
    vervangSleutel(id, oud, nieuw) {
      const r = db.prepare('UPDATE koppeling_ai SET sleutel_versleuteld = ? WHERE gezin_id = ? AND id = ? AND sleutel_versleuteld = ?').run(nieuw, gezinId, id, oud);
      if (Number(r.changes) !== 1) return false;
      db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
      return true;
    },
    trekIn() {
      // De sleutel zelf gaat meteen weg; de rij blijft voor het overzicht.
      db.prepare('UPDATE koppeling_ai SET ingetrokken_op = ?, sleutel_versleuteld = NULL WHERE gezin_id = ? AND ingetrokken_op IS NULL').run(tijd(), gezinId);
      db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
    },
  };
}

export function maakPush(db: DatabaseSync, gezinId: GezinId, tijd: () => string): PushAbonnementen {
  return {
    zet(ouderId, a, naam, max = 10) {
      if (!db.prepare('SELECT 1 FROM ouder WHERE id = ? AND gezin_id = ?').get(ouderId, gezinId)) throw new OpslagFout('Onbekende ouder.');
      if (!/^https:\/\//.test(a.endpoint) || a.endpoint.length > 1000 || !/^[A-Za-z0-9_-]{20,200}$/.test(a.p256dh) || !/^[A-Za-z0-9_-]{10,100}$/.test(a.auth)) {
        throw new OpslagFout('Ongeldig push-abonnement.');
      }
      db.exec('BEGIN IMMEDIATE');
      try {
        const bestaand = db.prepare('SELECT gezin_id, apparaat_id FROM push_abonnement WHERE endpoint = ?').get(a.endpoint);
        if (bestaand && bestaand['gezin_id'] !== gezinId) {
          db.exec('ROLLBACK');
          return 'ander-gezin';
        }
        // Review-r2 L1a: het oude apparaat (met zijn abonnement, via cascade) gaat weg; geen wees.
        if (bestaand) db.prepare("DELETE FROM apparaat WHERE id = ? AND gezin_id = ? AND soort = 'ouder'").run(t(bestaand, 'apparaat_id'), gezinId);
        const aantal = Number(
          db.prepare("SELECT count(*) AS n FROM push_abonnement p JOIN apparaat a ON a.id = p.apparaat_id AND a.gezin_id = p.gezin_id WHERE p.gezin_id = ? AND a.ouder_id = ?").get(gezinId, ouderId)?.['n'] ?? 0,
        );
        if (aantal >= max) {
          db.exec('ROLLBACK');
          return 'te-veel';
        }
        const apparaatId = randomUUID();
        db.prepare("INSERT INTO apparaat (id, gezin_id, soort, ouder_id, token_hash, naam, laatst_gezien, gemaakt_op) VALUES (?, ?, 'ouder', ?, ?, ?, ?, ?)").run(
          apparaatId,
          gezinId,
          ouderId,
          `push:${randomUUID()}`,
          naam.slice(0, 40),
          tijd(),
          tijd(),
        );
        db.prepare('INSERT INTO push_abonnement (id, gezin_id, apparaat_id, endpoint, p256dh, auth, gemaakt_op) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
          randomUUID(),
          gezinId,
          apparaatId,
          a.endpoint,
          a.p256dh,
          a.auth,
          tijd(),
        );
        db.exec('COMMIT');
      } catch (fout) {
        db.exec('ROLLBACK');
        throw fout;
      }
      return 'ok';
    },
    lijst() {
      return db
        .prepare('SELECT p.id, a.ouder_id, p.endpoint, p.p256dh, p.auth FROM push_abonnement p JOIN apparaat a ON a.id = p.apparaat_id AND a.gezin_id = p.gezin_id WHERE p.gezin_id = ? AND a.ingetrokken_op IS NULL')
        .all(gezinId)
        .map((r) => ({ id: t(r, 'id'), ouderId: t(r, 'ouder_id') as OuderId, endpoint: t(r, 'endpoint'), p256dh: t(r, 'p256dh'), auth: t(r, 'auth') }));
    },
    verwijder(endpoint) {
      const r = db.prepare('SELECT apparaat_id FROM push_abonnement WHERE gezin_id = ? AND endpoint = ?').get(gezinId, endpoint);
      if (r) db.prepare('DELETE FROM apparaat WHERE id = ? AND gezin_id = ?').run(t(r, 'apparaat_id'), gezinId);
    },
    verwijderApparaat(id) {
      db.prepare("DELETE FROM apparaat WHERE id = ? AND gezin_id = ? AND soort = 'ouder'").run(id, gezinId);
    },
    apparaten() {
      return db
        .prepare("SELECT a.id, a.ouder_id, a.naam, a.laatst_gezien FROM apparaat a WHERE a.gezin_id = ? AND a.soort = 'ouder' AND a.ingetrokken_op IS NULL ORDER BY a.gemaakt_op")
        .all(gezinId)
        .map((r) => ({ id: t(r, 'id') as ApparaatId, ouderId: t(r, 'ouder_id') as OuderId, naam: tn(r, 'naam') ?? 'Telefoon', laatstGezien: tn(r, 'laatst_gezien') }));
    },
  };
}
