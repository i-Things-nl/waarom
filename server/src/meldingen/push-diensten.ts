/**
 * Review-r2 M1 (SSRF): de server POST alleen naar bekende pushdiensten. Een abonnement moet een
 * https-URL zijn op poort 443, met een hostnaam (geen IP-adres) die gelijk is aan of eindigt op
 * een van de diensten hieronder. Instelbaar met WAAROM_PUSH_DIENSTEN (komma-gescheiden).
 */
export const STANDAARD_PUSH_DIENSTEN: readonly string[] = [
  'fcm.googleapis.com', // Chrome, Edge op Android, Samsung
  'updates.push.services.mozilla.com', // Firefox
  'push.apple.com', // Safari (web.push.apple.com)
  'notify.windows.com', // Edge op Windows (*.notify.windows.com)
];

/** Geldige dienstnaam voor de configuratie: kleine letters, punten, minstens twee delen. */
export function isDienstnaam(x: string): boolean {
  return /^(?=.{3,253}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(x) && !/^[\d.]+$/.test(x);
}

export function pushEndpointToegestaan(endpoint: string, diensten: readonly string[] = STANDAARD_PUSH_DIENSTEN): boolean {
  if (endpoint.length > 1000) return false;
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:' || url.username || url.password) return false;
  if (url.port !== '' && url.port !== '443') return false;
  const host = url.hostname.toLowerCase();
  // Geen IP-literals: IPv6 tussen [], IPv4 (ook kort of hex), of een host die eindigt op een cijfer.
  if (host.startsWith('[') || /^[\d.]+$/.test(host) || /^0x/i.test(host) || /\.\d+$/.test(host)) return false;
  return diensten.some((d) => host === d || host.endsWith(`.${d}`));
}
