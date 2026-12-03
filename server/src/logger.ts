/**
 * Logger die by design geen inhoud kan loggen.
 *
 * - Velden zijn alleen korte primitieve waarden (geen objecten, geen arrays), zodat er niet
 *   per ongeluk een request-body, header of gesprek in een logregel belandt.
 * - Tekstvelden worden afgekapt op MAX_VELD_LENGTE.
 * - Het request-log bevat methode, pad zónder querystring, status en duur. Nooit body,
 *   headers, cookies of querystring (daar kunnen tokens in staan).
 *
 * Voorbereiding op de log-scan-test van M7: na een gesprek mag geen inhoud in de logs staan.
 */
import type { LogNiveau } from './config.js';

export type LogWaarde = string | number | boolean | null;
export type LogVelden = Readonly<Record<string, LogWaarde>>;

export interface Logger {
  fout(bericht: string, velden?: LogVelden): void;
  waarschuwing(bericht: string, velden?: LogVelden): void;
  info(bericht: string, velden?: LogVelden): void;
  debug(bericht: string, velden?: LogVelden): void;
}

export type LogSchrijver = (regel: string) => void;

const VOLGORDE: Record<LogNiveau, number> = { fout: 0, waarschuwing: 1, info: 2, debug: 3 };
export const MAX_VELD_LENGTE = 200;

function kap(waarde: LogWaarde): LogWaarde {
  if (typeof waarde === 'string' && waarde.length > MAX_VELD_LENGTE) {
    return `${waarde.slice(0, MAX_VELD_LENGTE)}…`;
  }
  return waarde;
}

export function maakLogger(niveau: LogNiveau, schrijf: LogSchrijver = standaardSchrijver): Logger {
  const drempel = VOLGORDE[niveau];
  const log = (n: LogNiveau, bericht: string, velden?: LogVelden): void => {
    if (VOLGORDE[n] > drempel) return;
    const regel: Record<string, LogWaarde> = {
      tijd: new Date().toISOString(),
      niveau: n,
      bericht: kap(bericht),
    };
    if (velden) {
      for (const [sleutel, waarde] of Object.entries(velden)) {
        if (sleutel in regel) continue;
        // Runtime-vangnet voor aanroepen die het type omzeilen.
        if (waarde !== null && typeof waarde === 'object') continue;
        regel[sleutel] = kap(waarde);
      }
    }
    schrijf(JSON.stringify(regel));
  };
  return {
    fout: (b, v) => log('fout', b, v),
    waarschuwing: (b, v) => log('waarschuwing', b, v),
    info: (b, v) => log('info', b, v),
    debug: (b, v) => log('debug', b, v),
  };
}

function standaardSchrijver(regel: string): void {
  process.stdout.write(`${regel}\n`);
}

/** Een logger die niets doet, voor tests die de uitvoer niet nodig hebben. */
export const stilleLogger: Logger = maakLogger('fout', () => undefined);
