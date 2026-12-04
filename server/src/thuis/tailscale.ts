/**
 * Tailscale in Thuis (M5): de sidecar-container `tailscale` (docker-compose.yml) draait tailscaled; de
 * server deelt zijn netwerk en praat er op twee manieren mee, allebei zonder rootrechten:
 *
 * - **Lezen** via de LocalAPI over de gedeelde Unix-socket (`GET /localapi/v0/status`): ingelogd?
 *   inlog-URL? DNS-naam? mag dit apparaat HTTPS en Funnel?
 * - **Schrijven** via het serve-bestand (`TS_SERVE_CONFIG` van containerboot): de server schrijft
 *   `serve.json` in een gedeelde map; containerboot ziet de wijziging en past hem toe. Atomair (tijdelijk
 *   bestand + rename): een half bestand laat containerboot stoppen.
 *
 * Schrijven via de LocalAPI zou rootrechten in de server vragen; dat willen we niet (cap_drop ALL).
 */
import { request } from 'node:http';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export interface TailscaleStatus {
  /** niet-ingelogd: tailscaled wacht op een login · bezig: start op · draait: verbonden · onbereikbaar: geen socket of geen antwoord */
  readonly staat: 'niet-ingelogd' | 'goedkeuring-nodig' | 'bezig' | 'draait' | 'onbereikbaar';
  /** Alleen een https-adres van Tailscale zelf. */
  readonly inlogUrl?: string;
  /** Zonder punt aan het eind, kleine letters: naam.tail1234.ts.net */
  readonly dnsNaam?: string;
  readonly httpsToegestaan: boolean;
  readonly funnelToegestaan: boolean;
}

export interface Tailscale {
  status(): Promise<TailscaleStatus>;
  /** Schrijft de serve-config: HTTPS op 443 → deze server, Funnel aan. */
  zetFunnel(): void;
  funnelGeschreven(): boolean;
}

export const SERVE_BESTAND = 'serve.json';

/** De serve-config die containerboot leest; ${TS_CERT_DOMAIN} vult containerboot zelf in. */
export function serveConfig(poort: number): string {
  const host = '${TS_CERT_DOMAIN}:443';
  return `${JSON.stringify(
    {
      TCP: { '443': { HTTPS: true } },
      Web: { [host]: { Handlers: { '/': { Proxy: `http://127.0.0.1:${poort}` } } } },
      AllowFunnel: { [host]: true },
    },
    null,
    2,
  )}\n`;
}

const INLOG = /^https:\/\/(?:login\.tailscale\.com|[a-z0-9-]+\.tailscale\.com)\//i;

/** Leest een LocalAPI-status (JSON) naar wat de wizard nodig heeft. Onbekende vormen: onbereikbaar. */
export function leesStatus(json: unknown): TailscaleStatus {
  const s = json as { BackendState?: unknown; AuthURL?: unknown; Self?: { DNSName?: unknown; CapMap?: unknown; Capabilities?: unknown }; CertDomains?: unknown };
  const staat = s?.BackendState;
  const capMap = s?.Self?.CapMap && typeof s.Self.CapMap === 'object' ? Object.keys(s.Self.CapMap) : [];
  const caps = Array.isArray(s?.Self?.Capabilities) ? s.Self.Capabilities.filter((x): x is string => typeof x === 'string') : [];
  const heeft = (cap: string) => capMap.includes(cap) || caps.includes(cap);
  const dns = typeof s?.Self?.DNSName === 'string' ? s.Self.DNSName.replace(/\.$/, '').toLowerCase() : '';
  const certDomeinen = Array.isArray(s?.CertDomains) ? s.CertDomains : [];
  const basis = {
    httpsToegestaan: heeft('https') && certDomeinen.length > 0,
    funnelToegestaan: heeft('funnel'),
    ...(/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(dns) ? { dnsNaam: dns } : {}),
  };
  if (staat === 'Running') return { staat: 'draait', ...basis };
  // Ontwerpreview A: ingelogd, maar de beheerder van het tailnet moet deze computer nog goedkeuren.
  if (staat === 'NeedsMachineAuth') return { staat: 'goedkeuring-nodig', httpsToegestaan: false, funnelToegestaan: false };
  if (staat === 'NeedsLogin') {
    const url = typeof s.AuthURL === 'string' && INLOG.test(s.AuthURL) ? s.AuthURL : undefined;
    return { staat: 'niet-ingelogd', httpsToegestaan: false, funnelToegestaan: false, ...(url ? { inlogUrl: url } : {}) };
  }
  if (staat === 'Starting' || staat === 'NoState' || staat === 'Stopped') return { staat: 'bezig', httpsToegestaan: false, funnelToegestaan: false };
  return { staat: 'onbereikbaar', httpsToegestaan: false, funnelToegestaan: false };
}

function haalStatus(socket: string, timeoutMs: number): Promise<unknown> {
  return new Promise((klaar, mis) => {
    const req = request(
      { socketPath: socket, path: '/localapi/v0/status', method: 'GET', headers: { Host: 'local-tailscaled.sock', 'Sec-Tailscale': 'localapi' }, timeout: timeoutMs },
      (res) => {
        const delen: Buffer[] = [];
        let grootte = 0;
        res.on('data', (d: Buffer) => {
          grootte += d.length;
          if (grootte > 2_000_000) req.destroy(new Error('te groot'));
          else delen.push(d);
        });
        res.on('end', () => {
          if (res.statusCode !== 200) return mis(new Error(`status ${res.statusCode}`));
          try {
            klaar(JSON.parse(Buffer.concat(delen).toString('utf8')));
          } catch (e) {
            mis(e);
          }
        });
      },
    );
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', mis);
    req.end();
  });
}

export function maakTailscale(a: { socket: string; serveMap: string; poort: number; timeoutMs?: number }): Tailscale {
  const pad = join(a.serveMap, SERVE_BESTAND);
  const inhoud = serveConfig(a.poort);
  return {
    async status() {
      try {
        return leesStatus(await haalStatus(a.socket, a.timeoutMs ?? 3000));
      } catch {
        return { staat: 'onbereikbaar', httpsToegestaan: false, funnelToegestaan: false };
      }
    },
    zetFunnel() {
      if (existsSync(pad) && readFileSync(pad, 'utf8') === inhoud) return;
      mkdirSync(a.serveMap, { recursive: true });
      const tijdelijk = `${pad}.${process.pid}.tmp`;
      writeFileSync(tijdelijk, inhoud, { mode: 0o644 });
      renameSync(tijdelijk, pad);
    },
    funnelGeschreven() {
      return existsSync(pad) && readFileSync(pad, 'utf8') === inhoud;
    },
  };
}
