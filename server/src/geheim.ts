/**
 * Serversleutel in `<dataMap>/secret` (BOUWPLAN §3): 32 willekeurige bytes, aangemaakt bij de
 * eerste start met rechten 600. Hiermee worden later AI-sleutels at rest versleuteld.
 *
 * Fail-closed: is het bestand er wel maar te ruim leesbaar, geen gewoon bestand of van de
 * verkeerde lengte, dan start de server niet. We repareren dat niet stilletjes, want een
 * sleutel die voor anderen leesbaar was, moet de beheerder zelf beoordelen. Hetzelfde geldt voor
 * de datamap en de database (bijvoorbeeld na het terugzetten van een back-up).
 */
import { randomBytes } from 'node:crypto';
import { closeSync, constants, existsSync, fstatSync, fsyncSync, lstatSync, mkdirSync, openSync, readSync, writeSync } from 'node:fs';
import { join } from 'node:path';

export const GEHEIM_BESTAND = 'secret';
export const GEHEIM_LENGTE = 32;
/** Bestanden in de datamap die alleen voor de servergebruiker mogen zijn. */
export const DATABASE_BESTANDEN = ['waarom.db', 'waarom.db-wal', 'waarom.db-shm'] as const;

export class GeheimFout extends Error {
  override readonly name = 'GeheimFout';
}

export interface Serversleutel {
  readonly sleutel: Buffer;
  /** true als de sleutel bij deze start is aangemaakt. */
  readonly nieuw: boolean;
}

function rechten(mode: number): string {
  return (mode & 0o777).toString(8);
}

/**
 * Controleert dat de datamap en de databasebestanden alleen voor de servergebruiker zijn.
 * Maakt een ontbrekende datamap aan met rechten 700.
 */
export function controleerDataMap(dataMap: string): void {
  mkdirSync(dataMap, { recursive: true, mode: 0o700 });
  const map = lstatSync(dataMap);
  if (map.isSymbolicLink()) {
    throw new GeheimFout(
      `De datamap ${dataMap} is een symbolische link. Waarom start niet. ` +
        'Zet WAAROM_DATA_MAP op de echte map (bijvoorbeeld de map op je NAS zelf).',
    );
  }
  if (!map.isDirectory()) throw new GeheimFout(`${dataMap} is geen map. Waarom start niet.`);
  if ((map.mode & 0o077) !== 0) {
    throw new GeheimFout(
      `De datamap ${dataMap} heeft rechten ${rechten(map.mode)}; dat moet 700 zijn. ` +
        `Zet de rechten met: chmod 700 ${dataMap}`,
    );
  }
  for (const naam of DATABASE_BESTANDEN) {
    const pad = join(dataMap, naam);
    if (!existsSync(pad)) continue;
    const info = lstatSync(pad);
    if (!info.isFile()) throw new GeheimFout(`${pad} is geen gewoon bestand. Waarom start niet.`);
    if ((info.mode & 0o077) !== 0) {
      throw new GeheimFout(
        `${pad} heeft rechten ${rechten(info.mode)}; dat moet 600 zijn. Zet de rechten met: chmod 600 ${pad}`,
      );
    }
  }
}

export function zorgVoorServersleutel(dataMap: string): Serversleutel {
  controleerDataMap(dataMap);
  const pad = join(dataMap, GEHEIM_BESTAND);

  try {
    // O_EXCL: faalt als het bestand al bestaat (ook als het een symbolische link is), zodat een
    // bestaande sleutel nooit wordt overschreven.
    const fd = openSync(pad, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL, 0o600);
    try {
      const sleutel = randomBytes(GEHEIM_LENGTE);
      writeSync(fd, sleutel);
      // Naar schijf voordat we verder gaan: een stroomstoring mag geen leeg sleutelbestand achterlaten.
      fsyncSync(fd);
      if ((fstatSync(fd).mode & 0o077) !== 0) {
        throw new GeheimFout(`${pad} kreeg te ruime rechten bij aanmaken.`);
      }
      return { sleutel, nieuw: true };
    } finally {
      closeSync(fd);
    }
  } catch (fout) {
    if (!(fout instanceof Error) || (fout as NodeJS.ErrnoException).code !== 'EEXIST') throw fout;
  }

  // Openen zonder symbolische links te volgen, en controleren en lezen op dezelfde bestandsdescriptor:
  // zo kan het bestand tussen controle en lezen niet worden verwisseld.
  let fd: number;
  try {
    fd = openSync(pad, constants.O_RDONLY | constants.O_NOFOLLOW);
  } catch (fout) {
    if ((fout as NodeJS.ErrnoException).code === 'ELOOP') {
      throw new GeheimFout(`${pad} is geen gewoon bestand (een symbolische link). Waarom start niet.`);
    }
    throw fout;
  }
  try {
    const info = fstatSync(fd);
    if (!info.isFile()) {
      throw new GeheimFout(`${pad} is geen gewoon bestand. Waarom start niet.`);
    }
    if ((info.mode & 0o077) !== 0) {
      throw new GeheimFout(
        `${pad} heeft rechten ${rechten(info.mode)}; dat moet 600 zijn. Controleer of iemand anders de sleutel ` +
          `heeft kunnen lezen, en zet daarna de rechten met: chmod 600 ${pad}`,
      );
    }
    if (info.size !== GEHEIM_LENGTE) {
      throw new GeheimFout(`${pad} heeft een onverwachte lengte (${info.size} bytes in plaats van ${GEHEIM_LENGTE}).`);
    }
    const sleutel = Buffer.alloc(GEHEIM_LENGTE);
    let gelezen = 0;
    while (gelezen < GEHEIM_LENGTE) {
      const n = readSync(fd, sleutel, gelezen, GEHEIM_LENGTE - gelezen, gelezen);
      if (n === 0) break;
      gelezen += n;
    }
    if (gelezen !== GEHEIM_LENGTE) throw new GeheimFout(`${pad} kon niet volledig worden gelezen.`);
    return { sleutel, nieuw: false };
  } finally {
    closeSync(fd);
  }
}
