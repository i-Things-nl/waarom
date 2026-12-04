/**
 * Waar komt een verzoek vandaan (Thuis met Tailscale, M5)?
 *
 * - `veilig`: via tailscaled (een vertrouwde proxy, in compose 127.0.0.1 in hetzelfde netwerk), met
 *   X-Forwarded-Proto https en X-Forwarded-Host = het Funnel-adres. tailscaled zet die headers zelf
 *   en wist vervalste Tailscale-headers; een client op het LAN is geen vertrouwde proxy, dus zijn
 *   headers tellen niet.
 * - `lan`: rechtstreeks van een privé- of loopbackadres (de wizard op http://computer:8080) **en** met
 *   een Host die alleen thuis bestaat (IP-adres, één label zoals `raspberrypi`, of .local/.lan/
 *   .home.arpa/.internal). Review-r2 B1(a): zonder die Host-controle leest een webpagina via
 *   DNS-rebinding (Host = haar eigen domein, socket = het LAN) de installatiecode.
 * - `extern`: de rest (een openbaar adres rechtstreeks, een vreemde Host, of een vertrouwde proxy
 *   zonder geldige X-Forwarded-Host/-Proto: review-r2 B1(c), van de proxy is nooit 'lan').
 */
import { getConnInfo } from '@hono/node-server/conninfo';
import type { Context } from 'hono';

export type Herkomst = 'veilig' | 'lan' | 'extern';

export type SocketAdres = (c: Context) => string;

export const socketAdres: SocketAdres = (c) => {
  try {
    return getConnInfo(c).remote.address ?? '';
  } catch {
    return '';
  }
};

/** Privé, loopback of link-local (IPv4, IPv6 en IPv4-in-IPv6). */
export function isPrive(adres: string): boolean {
  const a = adres.toLowerCase();
  const v4 = a.match(/^(?:::ffff:)?(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (v4) {
    const [x, y] = [Number(v4[1]), Number(v4[2])];
    return x === 10 || x === 127 || (x === 172 && y >= 16 && y <= 31) || (x === 192 && y === 168) || (x === 169 && y === 254);
  }
  if (a === '::1') return true;
  return /^f[cd][0-9a-f]{2}:/.test(a) || /^fe[89ab][0-9a-f]:/.test(a);
}

/** Een Host-header (met of zonder poort) die alleen op het thuisnetwerk bestaat. */
export function isLokaleHost(host: string | undefined): boolean {
  if (!host) return false;
  const h = host.toLowerCase().trim();
  // [IPv6](:poort)
  const v6 = h.match(/^\[([0-9a-f:.]+)\](?::\d{1,5})?$/);
  if (v6) return true;
  const m = h.match(/^([a-z0-9.-]+)(?::\d{1,5})?$/);
  if (!m) return false;
  const naam = m[1]!.replace(/\.$/, '');
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(naam)) return true;
  if (!naam || naam.startsWith('.') || naam.includes('..')) return false;
  if (!naam.includes('.')) return /^[a-z0-9-]+$/.test(naam);
  return /\.(local|lan|home\.arpa|internal)$/.test(naam);
}

export function maakHerkomst(a: { vertrouwd: readonly string[]; adres: () => string | null; socket?: SocketAdres }): (c: Context) => Herkomst {
  const proxies = new Set(a.vertrouwd);
  const socket = a.socket ?? socketAdres;
  return (c) => {
    const van = socket(c);
    if (proxies.has(van)) {
      // Van tailscaled: veilig of extern, nooit 'lan' (ook niet zonder X-Forwarded-Host).
      const host = c.req.header('x-forwarded-host');
      const adres = a.adres();
      if (!adres || host === undefined) return 'extern';
      return c.req.header('x-forwarded-proto') === 'https' && `https://${host.toLowerCase()}` === adres ? 'veilig' : 'extern';
    }
    return isPrive(van) && isLokaleHost(c.req.header('host')) ? 'lan' : 'extern';
  };
}
