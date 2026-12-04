/**
 * De installatie van Waarom Thuis (M5): wat de wizard heeft gedaan, in `<dataMap>/installatie.json`.
 *
 * - `adres`: het veilige adres (https://naam.tailnet.ts.net) zodra de proef via Funnel slaagde.
 *   Dat wordt de origin van de server (WebAuthn, cookies, CSRF).
 * - `funnelSinds`: wanneer de serve-config is geschreven; de eerste minuten na het aanzetten is
 *   een mislukte proef "certificaat-wacht", daarna "niet-bereikbaar".
 * - `klaar`: de beheerder rondde de wizard af; daarna is de wizard dicht.
 *
 * Het HTTPS-deel praat met Tailscale (tailscale.ts) en bewijst de route met een proef: de server
 * haalt zichzelf op via het Funnel-adres, met een eenmalig getal in een header, en kijkt hoe dat
 * verzoek binnenkwam (via de vertrouwde proxy, juiste host, https, een echt clientadres).
 */
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Logger } from '../logger.js';
import type { Tailscale } from './tailscale.js';

export type FunnelFout = 'tailscale-niet-ingelogd' | 'apparaat-goedkeuren' | 'https-niet-toegestaan' | 'funnel-niet-toegestaan' | 'niet-bereikbaar' | 'certificaat-wacht';
export type HttpsStand = { status: 'niet-gestart' } | { status: 'werkt'; adres: string } | { status: 'fout'; fout: FunnelFout; inlogUrl?: string };

export interface InstallatieBestand {
  readonly adres: string | null;
  readonly funnelSinds: string | null;
  readonly klaar: boolean;
}

const BESTAND = 'installatie.json';
const LEEG: InstallatieBestand = { adres: null, funnelSinds: null, klaar: false };
/** Zo lang na het aanzetten van Funnel is een mislukte proef nog "het certificaat wordt gemaakt". */
export const CERTIFICAAT_WACHT_MS = 10 * 60_000;

export function leesInstallatie(dataMap: string): InstallatieBestand {
  const pad = join(dataMap, BESTAND);
  if (!existsSync(pad)) return LEEG;
  const x = JSON.parse(readFileSync(pad, 'utf8')) as Partial<InstallatieBestand>;
  return {
    adres: typeof x.adres === 'string' && /^https:\/\/[a-z0-9.-]+$/.test(x.adres) ? x.adres : null,
    funnelSinds: typeof x.funnelSinds === 'string' ? x.funnelSinds : null,
    klaar: x.klaar === true,
  };
}

export function bewaarInstallatie(dataMap: string, x: InstallatieBestand): void {
  const pad = join(dataMap, BESTAND);
  writeFileSync(`${pad}.tmp`, `${JSON.stringify(x, null, 2)}\n`, { mode: 0o600 });
  renameSync(`${pad}.tmp`, pad);
}

/** Wat de proef-route zag van het verzoek dat via Funnel binnenkwam. */
export interface ProefWaarneming {
  /** binnengekomen via een vertrouwde proxy (tailscaled) */
  readonly viaProxy: boolean;
  /** X-Forwarded-Proto was https */
  readonly https: boolean;
  /** X-Forwarded-Host, kleine letters */
  readonly host: string;
  /** Tailscale-Funnel-Request: ?1 (van internet, niet uit de tailnet) */
  readonly funnel: boolean;
  /** het clientadres uit X-Forwarded-For is geen proxy-adres */
  readonly echteClient: boolean;
}

export type ProefUitkomst = 'ok' | 'mislukt' | 'verkeerd';

export interface Https {
  stand(): HttpsStand;
  /** Tailscale nakijken, Funnel aanzetten als dat mag, en de proef doen. */
  controleer(): Promise<HttpsStand>;
  /** Voor de proef-route: verwacht de server dit getal? Zo ja: de waarneming vastleggen. */
  neemWaar(getal: string, w: ProefWaarneming): boolean;
  adres(): string | null;
  klaar(): boolean;
  rondAf(): void;
}

export function maakHttps(a: {
  tailscale: Tailscale;
  dataMap: string;
  logger: Logger;
  nu?: () => Date;
  /** Haalt `${adres}/api/wizard/proef` op met de header `x-waarom-proef`; tests geven een nep. */
  haal?: (url: string, getal: string) => Promise<boolean>;
  /** Het veilige adres is (opnieuw) vastgesteld: de server neemt het over als origin. */
  opAdres?: (adres: string) => void;
}): Https {
  const nu = a.nu ?? (() => new Date());
  const haal =
    a.haal ??
    (async (url: string, getal: string) => {
      const r = await fetch(url, { headers: { 'x-waarom-proef': getal }, signal: AbortSignal.timeout(10_000), redirect: 'error' });
      return r.status === 204;
    });
  let laatste: HttpsStand | null = null;
  const proeven = new Map<string, ProefWaarneming | null>();

  const proef = async (adres: string, dnsNaam: string): Promise<ProefUitkomst> => {
    const getal = randomBytes(16).toString('hex');
    proeven.set(getal, null);
    try {
      const ok = await haal(`${adres}/api/wizard/proef`, getal);
      const w = proeven.get(getal);
      if (!ok || !w) return 'mislukt';
      if (!w.viaProxy || !w.https || w.host !== dnsNaam || !w.echteClient) return 'verkeerd';
      return 'ok';
    } catch {
      return 'mislukt';
    } finally {
      proeven.delete(getal);
    }
  };

  const zet = (s: HttpsStand): HttpsStand => {
    laatste = s;
    return s;
  };

  return {
    stand() {
      const b = leesInstallatie(a.dataMap);
      if (b.adres && a.tailscale.funnelGeschreven()) return { status: 'werkt', adres: b.adres };
      return laatste ?? { status: 'niet-gestart' };
    },
    async controleer() {
      const st = await a.tailscale.status();
      if (st.staat === 'onbereikbaar') {
        a.logger.waarschuwing('tailscale niet bereikbaar (draait de tailscale-container?)', {});
        return zet({ status: 'fout', fout: 'niet-bereikbaar' });
      }
      if (st.staat === 'bezig') return zet({ status: 'fout', fout: 'certificaat-wacht' });
      if (st.staat === 'niet-ingelogd') return zet({ status: 'fout', fout: 'tailscale-niet-ingelogd', ...(st.inlogUrl ? { inlogUrl: st.inlogUrl } : {}) });
      if (st.staat === 'goedkeuring-nodig') return zet({ status: 'fout', fout: 'apparaat-goedkeuren' });
      // Ontwerpreview B: HTTPS-certificaten (MagicDNS) en Funnel zijn twee aparte instellingen.
      if (!st.httpsToegestaan || !st.dnsNaam) {
        a.logger.waarschuwing('tailscale: https-certificaten staan uit voor dit tailnet', {});
        return zet({ status: 'fout', fout: 'https-niet-toegestaan' });
      }
      if (!st.funnelToegestaan) {
        a.logger.waarschuwing('tailscale: funnel niet toegestaan voor dit apparaat', {});
        return zet({ status: 'fout', fout: 'funnel-niet-toegestaan' });
      }
      a.tailscale.zetFunnel();
      let b = leesInstallatie(a.dataMap);
      if (!b.funnelSinds) {
        b = { ...b, funnelSinds: nu().toISOString() };
        bewaarInstallatie(a.dataMap, b);
      }
      const adres = `https://${st.dnsNaam}`;
      const uitkomst = await proef(adres, st.dnsNaam);
      if (uitkomst === 'ok') {
        if (b.adres !== adres) {
          bewaarInstallatie(a.dataMap, { ...b, adres });
          a.logger.info('veilig adres werkt', {});
          a.opAdres?.(adres);
        }
        return zet({ status: 'werkt', adres });
      }
      if (uitkomst === 'verkeerd') {
        // Het adres antwoordt, maar niet via de vertrouwde proxy met de juiste headers: dan klopt
        // WAAROM_VERTROUWDE_PROXIES of het netwerk van de compose-file niet.
        a.logger.fout('proef via Funnel kwam niet als veilig binnen; controleer WAAROM_VERTROUWDE_PROXIES', {});
        return zet({ status: 'fout', fout: 'niet-bereikbaar' });
      }
      const sinds = b.funnelSinds ? nu().getTime() - new Date(b.funnelSinds).getTime() : Infinity;
      return zet({ status: 'fout', fout: sinds < CERTIFICAAT_WACHT_MS ? 'certificaat-wacht' : 'niet-bereikbaar' });
    },
    neemWaar(getal, w) {
      if (!proeven.has(getal) || proeven.get(getal) !== null) return false;
      proeven.set(getal, w);
      return true;
    },
    adres() {
      return leesInstallatie(a.dataMap).adres;
    },
    klaar() {
      return leesInstallatie(a.dataMap).klaar;
    },
    rondAf() {
      bewaarInstallatie(a.dataMap, { ...leesInstallatie(a.dataMap), klaar: true });
    },
  };
}
