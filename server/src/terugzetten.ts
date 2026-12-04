/**
 * Terugzetten uit een back-up op een nieuwe of lege computer (Thuis, M5), met de herstelkaart.
 * Zolang de wizard dit nog niet kan (beslissingen V27), met één commando terwijl de server stil staat:
 *
 *   docker compose -p waarom stop server
 *   docker compose -p waarom run --rm --no-deps -it server node server/dist/terugzetten.js [bestand]
 *   docker compose -p waarom start server
 *
 * - Zonder bestand: de nieuwste back-up in /backup. De herstelcode vraagt het commando (niet als argument:
 *   dan staat hij in de shellgeschiedenis).
 * - Weigert als de datamap al een gezin heeft. Een verse, ongebruikte installatie (geen gezin) wordt
 *   opzij gezet in `<datamap>/voor-terugzetten-<tijd>/`, niet gewist.
 * - Daarna staat de wizard weer open (installatie.json: klaar = false) om het veilige adres te maken;
 *   de ouder logt in met de herstelkaart en maakt een nieuwe passkey (docs/installatie-thuis.md).
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { lijstBackups, serversleutelMetHerstelcode, zetTerug } from './backup/backup.js';
import { openSqliteOpslag } from './opslag/index.js';

const OPZIJ = ['waarom.db', 'waarom.db-wal', 'waarom.db-shm', 'secret', 'installatiecode', 'installatie.json', 'backup.json'];

export interface TerugzetOpdracht {
  readonly dataMap: string;
  readonly backupMap: string;
  readonly bestand?: string;
  readonly herstelcode: string;
  readonly nu?: () => Date;
}

/** Gooit een Error met een Nederlandse zin; geeft de gebruikte back-up terug. */
export function terugzetten(o: TerugzetOpdracht): string {
  const naam = o.bestand ?? lijstBackups(o.backupMap).at(-1);
  if (!naam) throw new Error(`Er staat geen back-up in ${o.backupMap}.`);
  if (naam.includes('/') || naam.includes('..')) throw new Error('Geef alleen de naam van het back-upbestand, zonder map.');
  const pad = join(o.backupMap, naam);
  if (!existsSync(pad)) throw new Error(`Back-up ${naam} bestaat niet in ${o.backupMap}.`);
  const sleutel = serversleutelMetHerstelcode(readFileSync(pad), o.herstelcode);
  if (!sleutel) throw new Error('Deze herstelcode opent deze back-up niet. Gebruik de herstelkaart die gold toen de back-up werd gemaakt.');

  const db = join(o.dataMap, 'waarom.db');
  if (existsSync(db)) {
    const opslag = openSqliteOpslag({ modus: 'thuis', bestand: db });
    const aantal = opslag.gezinnen.aantal();
    opslag.sluit();
    if (aantal > 0) throw new Error(`Er staat al een gezin in ${o.dataMap}. Terugzetten gaat alleen naar een nieuwe of lege installatie.`);
    const opzij = join(o.dataMap, `voor-terugzetten-${(o.nu?.() ?? new Date()).toISOString().replace(/[:.]/g, '-')}`);
    mkdirSync(opzij, { mode: 0o700 });
    for (const b of OPZIJ) if (existsSync(join(o.dataMap, b))) renameSync(join(o.dataMap, b), join(opzij, b));
  } else {
    for (const b of ['secret', 'installatiecode']) {
      if (existsSync(join(o.dataMap, b))) throw new Error(`${b} staat al in ${o.dataMap} zonder database; zet dat eerst zelf opzij.`);
    }
  }
  zetTerug({ bestand: pad, dataMap: o.dataMap, serversleutel: sleutel });
  // De wizard weer open voor het veilige adres; de back-upinstelling kiest de beheerder opnieuw.
  writeFileSync(join(o.dataMap, 'installatie.json'), `${JSON.stringify({ adres: null, funnelSinds: null, klaar: false }, null, 2)}\n`, { mode: 0o600 });
  return naam;
}

async function hoofd(): Promise<void> {
  process.umask(0o077);
  const dataMap = process.env['WAAROM_DATA_MAP'] ?? '/data';
  const backupMap = (process.env['WAAROM_BACKUP_PADEN'] ?? '/backup').split(',')[0]?.trim() ?? '/backup';
  const bestand = process.argv[2];
  const lijst = lijstBackups(backupMap);
  process.stdout.write(`Back-ups in ${backupMap}: ${lijst.length === 0 ? 'geen' : `${lijst.length}, nieuwste ${lijst.at(-1)}`}\n`);
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const herstelcode = (await rl.question('Typ de herstelcode van je herstelkaart: ')).trim();
  rl.close();
  const naam = terugzetten({ dataMap, backupMap, herstelcode, ...(bestand ? { bestand } : {}) });
  process.stdout.write(`Teruggezet: ${naam}.\nStart de server weer en open de wizard op http://<deze-computer>:8080 voor het veilige adres.\nLog daarna in op het veilige adres met je herstelkaart.\n`);
}

if (process.argv[1]?.endsWith('terugzetten.js')) {
  hoofd().catch((e: unknown) => {
    process.stderr.write(`Terugzetten is NIET gelukt: ${e instanceof Error ? e.message : 'onbekende fout'}\n`);
    process.exit(1);
  });
}
