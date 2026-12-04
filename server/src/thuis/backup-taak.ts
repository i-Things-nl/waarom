/**
 * De dagelijkse back-up (Thuis, M5): elke tik van de taakplanner kijkt of het tijdstip van vandaag
 * (lokale tijd) voorbij is en er vandaag nog geen back-up is gemaakt. Een mislukte back-up wordt niet
 * dezelfde dag herhaald (dat zou de schijf kunnen volschrijven); de uitkomst staat in de wizard en
 * in het log.
 */
import { bewaarStand, leesStand, maakBackup } from '../backup/backup.js';
import type { Logger } from '../logger.js';
import type { Opslag } from '../opslag/types.js';
import { wikkels } from '../routes/wizard.js';
import { lokaalMoment } from '../budget/regels.js';

export function backupTik(a: { opslag: Opslag; dataMap: string; serversleutel: Uint8Array; nu: () => Date; tijdzone: string; logger: Logger }): boolean {
  const b = leesStand(a.dataMap);
  if (!b.pad) return false;
  const m = lokaalMoment(a.nu(), a.tijdzone);
  if (m.tijd < b.uur || b.laatsteDag === m.dag) return false;
  const r = maakBackup({ opslag: a.opslag, dataMap: a.dataMap, pad: b.pad, serversleutel: a.serversleutel, bewaar: b.bewaar, nu: a.nu(), wikkels: wikkels(a.opslag) });
  bewaarStand(a.dataMap, { ...b, laatste: r, laatsteDag: m.dag });
  if (r.ok) a.logger.info('back-up gemaakt', { mb: r.grootteMb ?? 0 });
  else a.logger.fout('back-up mislukt', { fout: r.fout ?? '' });
  return true;
}
