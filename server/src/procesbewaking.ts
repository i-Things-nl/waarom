/**
 * Vangnet voor fouten buiten de requestketen: achtergrondtaken, een stream die na het begin van
 * het antwoord faalt, een vergeten `await`. Zonder dit vangnet schrijft Node de volledige melding
 * en stack naar stderr (en dus naar `docker logs`), en daarin kan inhoud staan.
 *
 * Regel: alleen het soort fout loggen (`fout.name`), nooit de melding of stack. Daarna stopt de
 * server (fail-closed): een proces in een onbekende toestand mag geen vragen van kinderen meer
 * verwerken. Docker start hem opnieuw (`restart: unless-stopped`).
 */
import { ConfigFout } from './config.js';
import { GeheimFout } from './geheim.js';
import type { LogVelden } from './logger.js';
import { MigratieFout, OpslagFout } from './opslag/index.js';

export type FoutLogger = (bericht: string, velden: LogVelden) => void;

const VEILIGE_NAAM = /^[A-Za-z][A-Za-z0-9_]{0,39}$/;

/**
 * Het soort fout, veilig om te loggen. `name` kan door een bibliotheek dynamisch gezet zijn;
 * alleen een korte identifier komt door, anders `Error`.
 */
export function soortFout(fout: unknown): string {
  if (fout instanceof Error) return VEILIGE_NAAM.test(fout.name) ? fout.name : 'Error';
  return typeof fout;
}

/** Maakt de afhandeling voor `uncaughtException` en `unhandledRejection`. */
export function maakFoutAfhandeling(log: FoutLogger, stop: (code: number) => void): (fout: unknown) => void {
  let bezig = false;
  return (fout) => {
    if (bezig) return;
    bezig = true;
    log('onverwachte fout buiten een verzoek; Waarom stopt', { soort: soortFout(fout) });
    stop(1);
  };
}

export function installeerProcesbewaking(log: FoutLogger, stop: (code: number) => void = (code) => process.exit(code)): void {
  const afhandeling = maakFoutAfhandeling(log, stop);
  process.on('uncaughtException', afhandeling);
  process.on('unhandledRejection', afhandeling);
}

/**
 * Melding bij een mislukte start. Onze eigen startfouten (configuratie, sleutel, database) hebben
 * meldingen die we zelf schreven en die de beheerder nodig heeft; van elke andere fout tonen we
 * alleen het soort.
 */
export function startfoutMelding(fout: unknown): string {
  const eigen = [ConfigFout, GeheimFout, MigratieFout, OpslagFout];
  if (eigen.some((klasse) => fout instanceof klasse)) return (fout as Error).message;
  return `Waarom start niet: onverwachte fout (${soortFout(fout)}).`;
}
