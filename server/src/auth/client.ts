/**
 * Wie is de client, voor de remmen (review-r2 H1). Standaard het adres van de TCP-verbinding.
 * Staat de server achter een proxy (Tailscale Funnel/serve in M5, de reverse proxy van een partner
 * in M7), dan zet de beheerder die proxy in `WAAROM_VERTROUWDE_PROXIES`; alleen dan lezen we
 * X-Forwarded-For, van rechts naar links, tot het eerste adres dat geen vertrouwde proxy is.
 * Zonder instelling wordt X-Forwarded-For genegeerd (anders kiest een aanvaller zelf zijn sleutel).
 */
import { getConnInfo } from '@hono/node-server/conninfo';
import type { Context } from 'hono';

export type ClientAdres = (c: Context) => string;

/**
 * Remsleutel van een adres: IPv4 zoals het is, IPv6 als /64 (één aansluiting krijgt doorgaans een
 * hele /64; per adres remmen zou een aanvaller dan miljarden sleutels geven, review-r2).
 */
export function remSleutel(adres: string): string {
  const v4 = adres.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (v4?.[1]) return v4[1];
  if (!adres.includes(':')) return adres;
  const [kop = '', staart = ''] = adres.split('::');
  const delen = kop ? kop.split(':') : [];
  const rest = staart ? staart.split(':') : [];
  const vol = adres.includes('::') ? [...delen, ...Array<string>(Math.max(0, 8 - delen.length - rest.length)).fill('0'), ...rest] : delen;
  return `${vol
    .slice(0, 4)
    .map((x) => (x || '0').toLowerCase().replace(/^0+(?=.)/, ''))
    .join(':')}::/64`;
}

export function maakClientAdres(vertrouwd: readonly string[] = []): ClientAdres {
  const proxies = new Set(vertrouwd);
  return (c) => {
    let adres = 'onbekend';
    try {
      adres = getConnInfo(c).remote.address ?? 'onbekend';
    } catch {
      // Geen socket (bijv. app.request in tests): één gezamenlijke sleutel.
    }
    if (!proxies.has(adres)) return remSleutel(adres);
    const keten = (c.req.header('x-forwarded-for') ?? '')
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean);
    for (let i = keten.length - 1; i >= 0; i--) {
      const kandidaat = keten[i];
      if (kandidaat && !proxies.has(kandidaat)) return remSleutel(kandidaat.slice(0, 64));
    }
    return remSleutel(adres);
  };
}
