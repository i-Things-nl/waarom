/**
 * De dagelijkse back-up (Thuis, M5): elke tik van de taakplanner kijkt of het tijdstip van vandaag
 * (lokale tijd) voorbij is en er vandaag nog geen back-up is gemaakt. Een mislukte back-up wordt niet
 * dezelfde dag herhaald (dat zou de schijf kunnen volschrijven).
 *
 * Honest errors (M5-aanvulling): een mislukte of uitgebleven back-up (> 36 uur) krijgt een melding aan
 * de beheerder en de ouders (niet de verzorger; vaste tekst, zonder inhoud), herhaald hooguit één keer
 * per dag zolang het zo blijft. Het dashboard en de gezondheidscheck tonen de stand tot er weer een
 * geslaagde back-up is.
 */
import { backupGezondheid, bewaarStand, leesStand, maakBackup, metRun } from '../backup/backup.js';
import type { Logger } from '../logger.js';
import type { Bezorger } from '../meldingen/bezorging.js';
import type { Opslag } from '../opslag/types.js';
import { wikkels } from '../routes/wizard.js';
import { lokaalMoment } from '../budget/regels.js';

export const HERHAAL_MELDING_MS = 24 * 3_600_000;

export const BACKUP_MELDING = {
  mislukt: 'De back-up van Waarom is mislukt. Open Waarom en kijk bij Instellingen, Back-up beheren. Zonder back-up ben je bij een kapotte schijf alles kwijt.',
  uitgebleven: 'Waarom heeft al meer dan anderhalve dag geen back-up gemaakt. Open Waarom en kijk bij Instellingen, Back-up beheren.',
} as const;

export function backupTik(a: { opslag: Opslag; dataMap: string; serversleutel: Uint8Array; nu: () => Date; tijdzone: string; logger: Logger }): boolean {
  const b = leesStand(a.dataMap);
  if (!b.pad) return false;
  const m = lokaalMoment(a.nu(), a.tijdzone);
  if (m.tijd < b.uur || b.laatsteDag === m.dag) return false;
  const r = maakBackup({ opslag: a.opslag, dataMap: a.dataMap, pad: b.pad, serversleutel: a.serversleutel, bewaar: b.bewaar, nu: a.nu(), wikkels: wikkels(a.opslag) });
  bewaarStand(a.dataMap, { ...metRun(b, r), laatsteDag: m.dag });
  if (r.ok) a.logger.info('back-up gemaakt', { mb: r.grootteMb ?? 0 });
  else a.logger.fout('back-up mislukt', { fout: r.fout ?? '' });
  return true;
}

/**
 * Meldt een back-up die niet werkt. Geeft terug wat er gebeurde ('gemeld' | 'hersteld' | null).
 * `gemeldOp` wordt vóór het versturen bewaard: twee tikken tegelijk sturen dus niet twee meldingen.
 */
export async function backupWacht(a: { opslag: Opslag; dataMap: string; bezorger: Bezorger; nu: () => Date; logger: Logger }): Promise<'gemeld' | 'hersteld' | null> {
  if (a.opslag.modus !== 'thuis') return null;
  const gezinId = a.opslag.gezinnen.enige();
  if (!gezinId) return null;
  const b = leesStand(a.dataMap);
  const h = backupGezondheid(b, a.nu());
  if (h.status === 'ok' || h.status === 'uit') {
    if (!b.gemeldOp) return null;
    bewaarStand(a.dataMap, { ...b, gemeldOp: null });
    a.logger.info('back-up werkt weer');
    return 'hersteld';
  }
  if (b.gemeldOp && a.nu().getTime() - Date.parse(b.gemeldOp) < HERHAAL_MELDING_MS) return null;
  bewaarStand(a.dataMap, { ...b, gemeldOp: a.nu().toISOString() });
  a.logger.waarschuwing('back-up werkt niet: ouders gemeld', { status: h.status, fout: h.fout ?? '' });
  await a.bezorger.systeem(gezinId, BACKUP_MELDING[h.status]);
  return 'gemeld';
}
