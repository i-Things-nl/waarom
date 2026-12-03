/**
 * Migratierunner. Past `gemeen/` plus de map van de modus toe, in volgorde van het nummer.
 * Fail-closed: een gewijzigde, al toegepaste migratie of een ontbrekend bestand stopt de start.
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { DatabaseSync } from 'node:sqlite';
import type { Modus } from '../config.js';

export class MigratieFout extends Error {
  override readonly name = 'MigratieFout';
}

export interface Migratie {
  readonly naam: string;
  readonly nummer: number;
  readonly sql: string;
  readonly sha256: string;
}

const BESTANDSNAAM = /^(\d{4})_[a-z0-9_]+\.sql$/;

/** Standaardmap: `server/migraties`, zowel vanuit `src/opslag` als `dist/opslag`. */
export const STANDAARD_MIGRATIEMAP = fileURLToPath(new URL('../../migraties/', import.meta.url));

export function leesMigraties(map: string, modus: Modus): Migratie[] {
  const migraties: Migratie[] = [];
  for (const sub of ['gemeen', modus]) {
    const pad = join(map, sub);
    for (const bestand of readdirSync(pad).sort()) {
      if (!bestand.endsWith('.sql')) continue;
      const match = BESTANDSNAAM.exec(bestand);
      if (!match?.[1]) throw new MigratieFout(`Ongeldige migratienaam: ${sub}/${bestand}`);
      const sql = readFileSync(join(pad, bestand), 'utf8');
      migraties.push({
        naam: `${sub}/${bestand}`,
        nummer: Number(match[1]),
        sql,
        sha256: createHash('sha256').update(sql).digest('hex'),
      });
    }
  }
  migraties.sort((a, b) => a.nummer - b.nummer);
  for (let i = 1; i < migraties.length; i++) {
    const vorige = migraties[i - 1];
    const huidige = migraties[i];
    if (vorige && huidige && vorige.nummer === huidige.nummer) {
      throw new MigratieFout(`Dubbel migratienummer: ${vorige.naam} en ${huidige.naam}`);
    }
  }
  return migraties;
}

/** Past openstaande migraties toe. Geeft de namen van de nieuw toegepaste migraties terug. */
export function voerMigratiesUit(db: DatabaseSync, migraties: readonly Migratie[]): string[] {
  db.exec(`CREATE TABLE IF NOT EXISTS schema_migratie (
    naam        TEXT PRIMARY KEY,
    sha256      TEXT NOT NULL,
    toegepast_op TEXT NOT NULL
  ) STRICT`);

  const toegepast = new Map<string, string>();
  for (const rij of db.prepare('SELECT naam, sha256 FROM schema_migratie').all()) {
    toegepast.set(String(rij['naam']), String(rij['sha256']));
  }

  const bekend = new Set(migraties.map((m) => m.naam));
  for (const naam of toegepast.keys()) {
    if (!bekend.has(naam)) {
      throw new MigratieFout(
        `De database bevat migratie ${naam}, maar die staat niet in deze versie. ` +
          'Is er een oudere versie van Waarom gestart op nieuwere data, of is de modus gewisseld?',
      );
    }
  }

  const nieuw: string[] = [];
  const registreer = db.prepare('INSERT INTO schema_migratie (naam, sha256, toegepast_op) VALUES (?, ?, ?)');
  for (const migratie of migraties) {
    const bestaand = toegepast.get(migratie.naam);
    if (bestaand !== undefined) {
      if (bestaand !== migratie.sha256) {
        throw new MigratieFout(`Migratie ${migratie.naam} is gewijzigd nadat hij is toegepast. Maak een nieuwe migratie.`);
      }
      continue;
    }
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec(migratie.sql);
      registreer.run(migratie.naam, migratie.sha256, new Date().toISOString());
      db.exec('COMMIT');
    } catch (fout) {
      db.exec('ROLLBACK');
      throw new MigratieFout(`Migratie ${migratie.naam} mislukt: ${fout instanceof Error ? fout.message : String(fout)}`);
    }
    nieuw.push(migratie.naam);
  }
  return nieuw;
}
