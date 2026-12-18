/**
 * Opslag die alleen in partnermodus bestaat (M7): magic links, partnerinstellingen en het beheer.
 * Zie migraties/partner/0013_partner.sql. Niets hier bevat gespreksinhoud.
 *
 * Let op: dit is de enige plek die over gezinnen heen kijkt (`ouderMetEmail`, `gezinnenOverzicht`).
 * Een `GezinId` die hieruit komt, wordt alleen gebruikt om een sessie te starten (inloggen) of door het
 * beheer, nooit uit een verzoek van een ouder of tablet.
 */
import type { DatabaseSync } from 'node:sqlite';
import type { GezinId, OuderId } from './types.js';

export type LinkDoel = 'ouder' | 'beheer';

export interface BeheerPasskey {
  readonly credentialId: string;
  readonly email: string;
  readonly publiekeSleutel: Uint8Array;
  readonly teller: number;
  readonly transports: readonly string[];
}

export interface GezinOverzichtRij {
  readonly gezinId: GezinId;
  readonly aangemaakt: string;
  readonly geblokkeerd: boolean;
  readonly aantalKinderen: number;
  readonly aantalApparaten: number;
  readonly laatstActief: string;
  /** e-mail van de eerste beheerder van het gezin (alleen voor maskeren of na een auditregel tonen) */
  readonly email: string | null;
}

export type BeveiligingSoort = 'inloglink' | 'koppeling';
export interface BeveiligingGebeurtenis {
  readonly soort: BeveiligingSoort;
  readonly tijd: string;
  readonly bevestigHier: boolean;
}

export interface PartnerOpslag {
  /** Ouder met dit e-mailadres (hoofdletters maken niet uit), over alle gezinnen. */
  ouderMetEmail(email: string): { gezinId: GezinId; ouderId: OuderId } | undefined;

  /** Moet deze ouder nog een voornaam kiezen (aangemeld met een magic link)? */
  naamNodig(ouderId: OuderId): boolean;
  zetNaamNodig(ouderId: OuderId, nodig: boolean): void;

  /** Review-r2 B1 (d): heeft deze ouder inloggen met een e-maillink uitgezet? */
  inloglinkUit(ouderId: OuderId): boolean;
  zetInloglinkUit(ouderId: OuderId, uit: boolean): void;
  /**
   * Review-r2 B1 (a, b): een login met een e-maillink of een nieuwe AI-koppeling in dit gezin. `sessieHash`: de
   * sessie die hem veroorzaakte (de nieuwe loginsessie, of de sessie die koppelde).
   */
  beveiligingNieuw(gezinId: GezinId, soort: BeveiligingSoort, tijd: string, sessieHash: string): void;
  /**
   * Gebeurtenissen na `sinds` die deze ouder nog niet als gezien markeerde, nieuwste eerst (hooguit 20).
   * `bevestigHier`: mag de sessie `sessieHash` hem als gezien markeren (zie zetBeveiligingGezien)?
   */
  beveiligingOngezien(gezinId: GezinId, ouderId: OuderId, sinds: string, sessieHash: string): BeveiligingGebeurtenis[];
  /**
   * Review-r2 nacontrole: markeert als gezien voor deze ouder, alleen de gebeurtenissen na `sinds` die deze sessie
   * mag bevestigen: de sessie bestond al vóór de gebeurtenis en veroorzaakte hem niet. Wie met een onderschepte link
   * inlogde, heeft alleen sessies van ná zijn eigen gebeurtenissen en kan de banner van de ouder dus niet wegklikken.
   * Geeft het aantal gemarkeerde gebeurtenissen.
   */
  zetBeveiligingGezien(gezinId: GezinId, ouderId: OuderId, sinds: string, sessieHash: string): number;

  maakInloglink(tokenHash: string, email: string, doel: LinkDoel, verlooptOp: string): void;
  /** Eenmalig en atomair. `undefined` bij onbekend of ander doel. */
  gebruikInloglink(tokenHash: string, doel: LinkDoel, nu: string): { email: string } | 'verlopen' | 'gebruikt' | undefined;
  /** Aantal links voor dit adres sinds `sinds` (rem per adres). */
  linksSinds(email: string, sinds: string): number;

  instelling(sleutel: string): unknown;
  zetInstelling(sleutel: string, waarde: unknown): void;

  maakBeheerSessie(tokenHash: string, email: string, verlooptOp: string): void;
  beheerSessie(tokenHash: string): { email: string; verlooptOp: string } | undefined;
  verwijderBeheerSessie(tokenHash: string): void;

  voegBeheerPasskeyToe(p: BeheerPasskey): void;
  beheerPasskey(credentialId: string): BeheerPasskey | undefined;
  beheerPasskeys(email: string): BeheerPasskey[];
  werkBeheerPasskeyBij(credentialId: string, teller: number): void;

  audit(wie: string, wat: string): void;
  auditLijst(max: number): { tijd: string; wie: string; wat: string }[];

  gezinnenOverzicht(): GezinOverzichtRij[];
  aantalApparaten(): number;
  vragenSinds(dag: string): number;

  /** Nachtelijke taak: verlopen links en beheersessies weg. */
  ruimOp(nu: string): number;

  /** M7 punt 4: de publieke gezinssleutel. Write-once: false als er al een staat. */
  zetPk(gezinId: GezinId, pk: Uint8Array): boolean;
  pk(gezinId: GezinId): Uint8Array | undefined;
  /**
   * "Herstelkaart kwijt": de beheerder zet een nieuwe pk (docs/partner-cryptografie.md §2, "S vernieuwen").
   * Alleen als `oud` nog de huidige pk is (CAS: twee vernieuwingen tegelijk → één wint). In dezelfde
   * transactie gaan de back-ups van de tablets weg (die zijn met de oude S versleuteld). false: pk was anders.
   */
  vernieuwPk(gezinId: GezinId, oud: Uint8Array, nieuw: Uint8Array): boolean;
  /** Back-up van een tablet; 'ouder' als er al een nieuwere of even oude staat (geen rollback). */
  zetBackup(gezinId: GezinId, apparaatId: string, tijdstip: string, inhoud: Uint8Array): 'ok' | 'ouder';
  backups(gezinId: GezinId): { apparaatId: string; tijdstip: string; inhoud: Uint8Array }[];
  verwijderBackup(gezinId: GezinId, apparaatId: string): void;
}

/** Zo lang toont het ouderdashboard een login met een e-maillink of een nieuwe koppeling. */
export const BEVEILIGING_DAGEN = 30;

/**
 * Mag de sessie (parameters: sessie-hash, ouder-id, sessie-hash) gebeurtenis `e` als gezien markeren? Alleen een
 * sessie van deze ouder die al bestond vóór de gebeurtenis en hem niet zelf veroorzaakte.
 */
const MAG_BEVESTIGEN = `EXISTS (SELECT 1 FROM sessie s WHERE s.token_hash = ? AND s.ouder_id = ? AND s.gemaakt_op < e.tijd)
  AND (e.sessie_hash IS NULL OR e.sessie_hash <> ?)`;

export function normaliseerEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function maakPartnerOpslag(db: DatabaseSync, tijd: () => string): PartnerOpslag {
  const naarPasskey = (r: Record<string, unknown>): BeheerPasskey => ({
    credentialId: String(r['credential_id']),
    email: String(r['email']),
    publiekeSleutel: new Uint8Array(r['publieke_sleutel'] as Uint8Array),
    teller: Number(r['teller']),
    transports: JSON.parse(String(r['transports'])) as string[],
  });

  return {
    ouderMetEmail(email) {
      const r = db.prepare('SELECT id, gezin_id FROM ouder WHERE lower(email) = ? LIMIT 1').get(normaliseerEmail(email));
      return r ? { gezinId: String(r['gezin_id']) as GezinId, ouderId: String(r['id']) as OuderId } : undefined;
    },

    naamNodig(ouderId) {
      return Number(db.prepare('SELECT naam_nodig FROM ouder WHERE id = ?').get(ouderId)?.['naam_nodig'] ?? 0) === 1;
    },
    zetNaamNodig(ouderId, nodig) {
      db.prepare('UPDATE ouder SET naam_nodig = ? WHERE id = ?').run(nodig ? 1 : 0, ouderId);
    },

    inloglinkUit(ouderId) {
      return Number(db.prepare('SELECT inloglink_uit FROM ouder WHERE id = ?').get(ouderId)?.['inloglink_uit'] ?? 0) === 1;
    },
    zetInloglinkUit(ouderId, uit) {
      db.prepare('UPDATE ouder SET inloglink_uit = ? WHERE id = ?').run(uit ? 1 : 0, ouderId);
    },
    beveiligingNieuw(gezinId, soort, tijdstip, sessieHash) {
      db.prepare('INSERT INTO beveiliging_gebeurtenis (gezin_id, soort, tijd, sessie_hash) VALUES (?, ?, ?, ?)').run(gezinId, soort, tijdstip, sessieHash);
    },
    beveiligingOngezien(gezinId, ouderId, sinds, sessieHash) {
      return db
        .prepare(
          `SELECT e.soort, e.tijd, (${MAG_BEVESTIGEN}) AS hier FROM beveiliging_gebeurtenis e
           WHERE e.gezin_id = ? AND e.tijd > ?
             AND NOT EXISTS (SELECT 1 FROM beveiliging_gezien z WHERE z.gebeurtenis_id = e.id AND z.ouder_id = ?)
           ORDER BY e.tijd DESC, e.id DESC LIMIT 20`,
        )
        .all(sessieHash, ouderId, sessieHash, gezinId, sinds, ouderId)
        .map((r) => ({ soort: String(r['soort']) as BeveiligingSoort, tijd: String(r['tijd']), bevestigHier: Number(r['hier']) === 1 }));
    },
    zetBeveiligingGezien(gezinId, ouderId, sinds, sessieHash) {
      return Number(
        db
          .prepare(
            `INSERT OR IGNORE INTO beveiliging_gezien (gebeurtenis_id, ouder_id)
             SELECT e.id, ? FROM beveiliging_gebeurtenis e WHERE e.gezin_id = ? AND e.tijd > ? AND (${MAG_BEVESTIGEN})`,
          )
          .run(ouderId, gezinId, sinds, sessieHash, ouderId, sessieHash).changes,
      );
    },

    maakInloglink(tokenHash, email, doel, verlooptOp) {
      db.prepare('INSERT INTO inloglink (token_hash, email, doel, verloopt_op, gemaakt_op) VALUES (?, ?, ?, ?, ?)').run(tokenHash, normaliseerEmail(email), doel, verlooptOp, tijd());
    },
    gebruikInloglink(tokenHash, doel, nu) {
      db.exec('BEGIN IMMEDIATE');
      try {
        const r = db.prepare('SELECT email, doel, verloopt_op, gebruikt_op FROM inloglink WHERE token_hash = ?').get(tokenHash);
        let uit: { email: string } | 'verlopen' | 'gebruikt' | undefined;
        if (!r || String(r['doel']) !== doel) uit = undefined;
        else if (r['gebruikt_op'] !== null) uit = 'gebruikt';
        else if (String(r['verloopt_op']) <= nu) uit = 'verlopen';
        else {
          db.prepare('UPDATE inloglink SET gebruikt_op = ? WHERE token_hash = ? AND gebruikt_op IS NULL').run(nu, tokenHash);
          uit = { email: String(r['email']) };
        }
        db.exec('COMMIT');
        return uit;
      } catch (f) {
        db.exec('ROLLBACK');
        throw f;
      }
    },
    linksSinds(email, sinds) {
      const r = db.prepare('SELECT count(*) AS n FROM inloglink WHERE email = ? AND gemaakt_op >= ?').get(normaliseerEmail(email), sinds);
      return Number(r?.['n'] ?? 0);
    },

    instelling(sleutel) {
      const r = db.prepare('SELECT waarde FROM partner_instelling WHERE sleutel = ?').get(sleutel);
      return r ? (JSON.parse(String(r['waarde'])) as unknown) : undefined;
    },
    zetInstelling(sleutel, waarde) {
      db.prepare('INSERT INTO partner_instelling (sleutel, waarde) VALUES (?, ?) ON CONFLICT (sleutel) DO UPDATE SET waarde = excluded.waarde').run(sleutel, JSON.stringify(waarde));
    },

    maakBeheerSessie(tokenHash, email, verlooptOp) {
      db.prepare('INSERT INTO beheer_sessie (token_hash, email, verloopt_op, gemaakt_op) VALUES (?, ?, ?, ?)').run(tokenHash, normaliseerEmail(email), verlooptOp, tijd());
    },
    beheerSessie(tokenHash) {
      const r = db.prepare('SELECT email, verloopt_op FROM beheer_sessie WHERE token_hash = ?').get(tokenHash);
      return r ? { email: String(r['email']), verlooptOp: String(r['verloopt_op']) } : undefined;
    },
    verwijderBeheerSessie(tokenHash) {
      db.prepare('DELETE FROM beheer_sessie WHERE token_hash = ?').run(tokenHash);
    },

    voegBeheerPasskeyToe(p) {
      db.prepare('INSERT INTO beheer_passkey (credential_id, email, publieke_sleutel, teller, transports, gemaakt_op) VALUES (?, ?, ?, ?, ?, ?)').run(
        p.credentialId,
        normaliseerEmail(p.email),
        p.publiekeSleutel,
        p.teller,
        JSON.stringify(p.transports),
        tijd(),
      );
    },
    beheerPasskey(credentialId) {
      const r = db.prepare('SELECT * FROM beheer_passkey WHERE credential_id = ?').get(credentialId);
      return r ? naarPasskey(r) : undefined;
    },
    beheerPasskeys(email) {
      return db.prepare('SELECT * FROM beheer_passkey WHERE email = ?').all(normaliseerEmail(email)).map(naarPasskey);
    },
    werkBeheerPasskeyBij(credentialId, teller) {
      db.prepare('UPDATE beheer_passkey SET teller = ? WHERE credential_id = ?').run(teller, credentialId);
    },

    audit(wie, wat) {
      db.prepare('INSERT INTO beheer_audit (tijd, wie, wat) VALUES (?, ?, ?)').run(tijd(), wie, wat);
    },
    auditLijst(max) {
      return db
        .prepare('SELECT tijd, wie, wat FROM beheer_audit ORDER BY id DESC LIMIT ?')
        .all(max)
        .map((r) => ({ tijd: String(r['tijd']), wie: String(r['wie']), wat: String(r['wat']) }));
    },

    gezinnenOverzicht() {
      return db
        .prepare(
          `SELECT g.id, g.gemaakt_op, g.geblokkeerd_op,
             (SELECT count(*) FROM kind k WHERE k.gezin_id = g.id) AS kinderen,
             (SELECT count(*) FROM apparaat a WHERE a.gezin_id = g.id AND a.ingetrokken_op IS NULL) AS apparaten,
             coalesce((SELECT max(a.laatst_gezien) FROM apparaat a WHERE a.gezin_id = g.id), g.gemaakt_op) AS actief,
             (SELECT o.email FROM ouder o WHERE o.gezin_id = g.id AND o.rol = 'beheerder' ORDER BY o.gemaakt_op LIMIT 1) AS email
           FROM gezin g ORDER BY g.gemaakt_op`,
        )
        .all()
        .map((r) => ({
          gezinId: String(r['id']) as GezinId,
          aangemaakt: String(r['gemaakt_op']),
          geblokkeerd: r['geblokkeerd_op'] !== null,
          aantalKinderen: Number(r['kinderen']),
          aantalApparaten: Number(r['apparaten']),
          laatstActief: String(r['actief']),
          email: r['email'] === null ? null : String(r['email']),
        }));
    },
    aantalApparaten() {
      return Number(db.prepare('SELECT count(*) AS n FROM apparaat WHERE ingetrokken_op IS NULL').get()?.['n'] ?? 0);
    },
    vragenSinds(dag) {
      return Number(db.prepare('SELECT coalesce(sum(aantal_vragen), 0) AS n FROM verbruik WHERE dag >= ?').get(dag)?.['n'] ?? 0);
    },

    zetPk(gezinId, pk) {
      return Number(db.prepare('INSERT INTO gezin_pk (gezin_id, pk, gezet_op) VALUES (?, ?, ?) ON CONFLICT (gezin_id) DO NOTHING').run(gezinId, pk, tijd()).changes) === 1;
    },
    pk(gezinId) {
      const r = db.prepare('SELECT pk FROM gezin_pk WHERE gezin_id = ?').get(gezinId);
      return r ? new Uint8Array(r['pk'] as Uint8Array) : undefined;
    },
    vernieuwPk(gezinId, oud, nieuw) {
      db.exec('BEGIN IMMEDIATE');
      try {
        const n = Number(db.prepare('UPDATE gezin_pk SET pk = ?, gezet_op = ? WHERE gezin_id = ? AND pk = ?').run(nieuw, tijd(), gezinId, oud).changes);
        if (n !== 1) {
          db.exec('ROLLBACK');
          return false;
        }
        db.prepare('DELETE FROM tablet_backup WHERE gezin_id = ?').run(gezinId);
        db.exec('COMMIT');
        return true;
      } catch (f) {
        db.exec('ROLLBACK');
        throw f;
      }
    },
    zetBackup(gezinId, apparaatId, tijdstip, inhoud) {
      const n = db
        .prepare(
          `INSERT INTO tablet_backup (apparaat_id, gezin_id, tijdstip, inhoud, ontvangen_op) VALUES (?, ?, ?, ?, ?)
           ON CONFLICT (apparaat_id) DO UPDATE SET tijdstip = excluded.tijdstip, inhoud = excluded.inhoud, ontvangen_op = excluded.ontvangen_op
           WHERE excluded.tijdstip > tablet_backup.tijdstip AND tablet_backup.gezin_id = excluded.gezin_id`,
        )
        .run(apparaatId, gezinId, tijdstip, inhoud, tijd()).changes;
      return Number(n) === 1 ? 'ok' : 'ouder';
    },
    backups(gezinId) {
      return db
        .prepare('SELECT apparaat_id, tijdstip, inhoud FROM tablet_backup WHERE gezin_id = ? ORDER BY apparaat_id')
        .all(gezinId)
        .map((r) => ({ apparaatId: String(r['apparaat_id']), tijdstip: String(r['tijdstip']), inhoud: new Uint8Array(r['inhoud'] as Uint8Array) }));
    },
    verwijderBackup(gezinId, apparaatId) {
      db.prepare('DELETE FROM tablet_backup WHERE gezin_id = ? AND apparaat_id = ?').run(gezinId, apparaatId);
    },

    ruimOp(nu) {
      const a = Number(db.prepare('DELETE FROM inloglink WHERE verloopt_op <= ?').run(nu).changes);
      const b = Number(db.prepare('DELETE FROM beheer_sessie WHERE verloopt_op <= ?').run(nu).changes);
      // Beveiligingsgebeurtenissen: 30 dagen (daarna toont de banner ze toch niet meer).
      const grens = new Date(new Date(nu).getTime() - BEVEILIGING_DAGEN * 86_400_000).toISOString();
      const c = Number(db.prepare('DELETE FROM beveiliging_gebeurtenis WHERE tijd <= ?').run(grens).changes);
      return a + b + c;
    },
  };
}
