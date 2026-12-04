/**
 * QA-B1 (M5-nawerk): de server deelt het netwerk van de tailscale-container (`network_mode:
 * service:tailscale`). Herstart die container (update, crash, Docker-herstart), dan blijft de server in
 * het oude netwerk achter: daar is alleen nog `lo`, de wizard en het veilige adres zijn onbereikbaar,
 * maar de server ziet zichzelf en Docker zegt "healthy".
 *
 * Daarom: is er twee keer achter elkaar geen enkele netwerkkaart behalve loopback, dan stopt de server
 * met een fout. `restart: unless-stopped` start hem opnieuw, en dan sluit hij aan bij het nieuwe
 * netwerk van tailscale (met de echte containers nagegaan).
 */
import { networkInterfaces } from 'node:os';
import type { Logger } from '../logger.js';

export type Kaarten = () => Record<string, unknown[] | undefined>;

/** true als er minstens één netwerkkaart is die geen loopback is. */
export function heeftNetwerk(kaarten: Kaarten = networkInterfaces): boolean {
  return Object.entries(kaarten()).some(([naam, adressen]) => naam !== 'lo' && (adressen?.length ?? 0) > 0);
}

export function bewaakNetwerk(a: { logger: Logger; stop: (code: number) => void; kaarten?: Kaarten; intervalMs?: number }): { stop(): void; tik(): void } {
  let mis = 0;
  const tik = () => {
    if (heeftNetwerk(a.kaarten)) {
      mis = 0;
      return;
    }
    mis++;
    if (mis >= 2) {
      a.logger.fout('netwerk van tailscale is weg (tailscale-container herstart?); de server stopt en Docker start hem opnieuw', {});
      a.stop(1);
    }
  };
  const timer = setInterval(tik, a.intervalMs ?? 5_000);
  timer.unref();
  return { stop: () => clearInterval(timer), tik };
}
