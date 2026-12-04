/**
 * Echte Web Push (VAPID, RFC 8291/8292) via de bibliotheek `web-push`. De VAPID-sleutels staan in
 * `<dataMap>/vapid.json` (rechten 600), aangemaakt bij de eerste start.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { generateVAPIDKeys, sendNotification, WebPushError } from 'web-push';
import type { PushZender } from './bezorging.js';

export interface Vapid {
  readonly publicKey: string;
  readonly privateKey: string;
}

export function zorgVoorVapid(dataMap: string): { vapid: Vapid; nieuw: boolean } {
  const pad = join(dataMap, 'vapid.json');
  if (existsSync(pad)) {
    const v = JSON.parse(readFileSync(pad, 'utf8')) as Partial<Vapid>;
    if (typeof v.publicKey !== 'string' || typeof v.privateKey !== 'string') throw new Error(`${pad} is ongeldig.`);
    return { vapid: { publicKey: v.publicKey, privateKey: v.privateKey }, nieuw: false };
  }
  const v = generateVAPIDKeys();
  writeFileSync(pad, JSON.stringify({ publicKey: v.publicKey, privateKey: v.privateKey }), { mode: 0o600, flag: 'wx' });
  return { vapid: v, nieuw: true };
}

/** `onderwerp` = contact voor de pushdienst (mailto: of https-URL van deze server). */
export function maakWebPush(vapid: Vapid, onderwerp: string): PushZender {
  return {
    publiekeSleutel: vapid.publicKey,
    async stuur(a, bericht, dringend) {
      try {
        await sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, JSON.stringify(bericht), {
          vapidDetails: { subject: onderwerp, publicKey: vapid.publicKey, privateKey: vapid.privateKey },
          TTL: dringend ? 24 * 60 * 60 : 4 * 60 * 60,
          urgency: dringend ? 'high' : 'normal',
          timeout: 10_000,
        });
        return 'ok';
      } catch (f) {
        if (f instanceof WebPushError && (f.statusCode === 404 || f.statusCode === 410)) return 'weg';
        return 'fout';
      }
    },
  };
}
