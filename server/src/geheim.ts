/**
 * Serversleutel in `<dataMap>/secret` (BOUWPLAN §3): 32 willekeurige bytes, aangemaakt bij de
 * eerste start met rechten 600. Hiermee worden later AI-sleutels at rest versleuteld.
 *
 * Fail-closed: is het bestand er wel maar te ruim leesbaar, geen gewoon bestand of van de
 * verkeerde lengte, dan start de server niet. We repareren dat niet stilletjes, want een
 * sleutel die voor anderen leesbaar was, moet de beheerder zelf beoordelen.
 */
import { randomBytes } from 'node:crypto';
import { closeSync, constants, fstatSync, lstatSync, mkdirSync, openSync, readFileSync, writeSync } from 'node:fs';
import { join } from 'node:path';

export const GEHEIM_BESTAND = 'secret';
export const GEHEIM_LENGTE = 32;

export class GeheimFout extends Error {
  override readonly name = 'GeheimFout';
}

export interface Serversleutel {
  readonly sleutel: Buffer;
  /** true als de sleutel bij deze start is aangemaakt. */
  readonly nieuw: boolean;
}

export function zorgVoorServersleutel(dataMap: string): Serversleutel {
  mkdirSync(dataMap, { recursive: true, mode: 0o700 });
  const pad = join(dataMap, GEHEIM_BESTAND);

  try {
    // O_EXCL: faalt als het bestand al bestaat, zodat een bestaande sleutel nooit wordt overschreven.
    const fd = openSync(pad, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL, 0o600);
    try {
      const sleutel = randomBytes(GEHEIM_LENGTE);
      writeSync(fd, sleutel);
      // mode bij open wordt door umask beperkt maar nooit verruimd; toch expliciet controleren.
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

  const info = lstatSync(pad);
  if (!info.isFile()) {
    throw new GeheimFout(`${pad} is geen gewoon bestand (bijvoorbeeld een symbolische link). Waarom start niet.`);
  }
  if ((info.mode & 0o077) !== 0) {
    const rechten = (info.mode & 0o777).toString(8);
    throw new GeheimFout(
      `${pad} heeft rechten ${rechten}; dat moet 600 zijn. Controleer of iemand anders de sleutel heeft kunnen lezen, ` +
        `en zet daarna de rechten met: chmod 600 ${pad}`,
    );
  }
  const sleutel = readFileSync(pad);
  if (sleutel.length !== GEHEIM_LENGTE) {
    throw new GeheimFout(`${pad} heeft een onverwachte lengte (${sleutel.length} bytes in plaats van ${GEHEIM_LENGTE}).`);
  }
  return { sleutel, nieuw: false };
}
