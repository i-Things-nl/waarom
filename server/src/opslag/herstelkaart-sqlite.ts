/** Opslag van de herstelkaart per ouder (Thuis, M5); zie migraties/thuis/0012_herstelkaart.sql. */
import type { DatabaseSync } from 'node:sqlite';
import type { GezinId, OuderId } from './types.js';

export interface HerstelkaartRij {
  readonly ouderId: OuderId;
  readonly codeBlob: Uint8Array | null;
  readonly wikkel: Uint8Array;
  readonly zout: Uint8Array;
  readonly bevestigd: boolean;
  readonly gemaakt: string;
}

export interface Herstelkaarten {
  /** Nieuwe kaart (vervangt de oude van deze ouder): nog niet bevestigd. */
  zet(ouderId: OuderId, r: { codeBlob: Uint8Array; wikkel: Uint8Array; zout: Uint8Array }): void;
  van(ouderId: OuderId): HerstelkaartRij | undefined;
  /** Bevestigd: de code zelf wordt gewist. */
  bevestig(ouderId: OuderId): void;
  /** Alle wikkels, voor de back-up. */
  wikkels(): { wikkel: Uint8Array; zout: Uint8Array }[];
}

export function maakHerstelkaarten(db: DatabaseSync, gezinId: GezinId, tijd: () => string): Herstelkaarten {
  return {
    zet(ouderId, r) {
      db.prepare(
        `INSERT INTO herstelkaart (ouder_id, gezin_id, code_blob, wikkel, zout, bevestigd, gemaakt_op) VALUES (?, ?, ?, ?, ?, 0, ?)
         ON CONFLICT (ouder_id) DO UPDATE SET code_blob = excluded.code_blob, wikkel = excluded.wikkel, zout = excluded.zout, bevestigd = 0, gemaakt_op = excluded.gemaakt_op`,
      ).run(ouderId, gezinId, r.codeBlob, r.wikkel, r.zout, tijd());
    },
    van(ouderId) {
      const r = db.prepare('SELECT code_blob, wikkel, zout, bevestigd, gemaakt_op FROM herstelkaart WHERE gezin_id = ? AND ouder_id = ?').get(gezinId, ouderId) as
        | { code_blob: Uint8Array | null; wikkel: Uint8Array; zout: Uint8Array; bevestigd: number; gemaakt_op: string }
        | undefined;
      return r ? { ouderId, codeBlob: r.code_blob, wikkel: r.wikkel, zout: r.zout, bevestigd: r.bevestigd === 1, gemaakt: r.gemaakt_op } : undefined;
    },
    bevestig(ouderId) {
      db.prepare('UPDATE herstelkaart SET bevestigd = 1, code_blob = NULL WHERE gezin_id = ? AND ouder_id = ?').run(gezinId, ouderId);
    },
    wikkels() {
      // Review-r2 L1: alleen wie in de app ook alles mag zien (beheerder, ouder) krijgt een sleutel tot de
      // back-up; een verzorger nooit, ook niet na een rolwijziging (de rol van nu telt, per back-up).
      return (
        db
          .prepare("SELECT h.wikkel, h.zout FROM herstelkaart h JOIN ouder o ON o.id = h.ouder_id AND o.gezin_id = h.gezin_id WHERE h.gezin_id = ? AND o.rol IN ('beheerder', 'ouder')")
          .all(gezinId) as { wikkel: Uint8Array; zout: Uint8Array }[]
      ).map((r) => ({ wikkel: r.wikkel, zout: r.zout }));
    },
  };
}
