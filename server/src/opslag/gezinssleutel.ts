/**
 * Gezinssleutel (Thuis): bij het eerste gebruik gemaakt (32 willekeurige bytes) en versleuteld met
 * de serversleutel opgeslagen. Gedeeld door de kind-route (schrijven) en de ouder-routes (lezen).
 */
import { randomBytes } from 'node:crypto';
import { ontsleutel, versleutel } from '../kluis.js';
import type { GezinOpslag } from './types.js';

export function gezinssleutel(g: GezinOpslag, serversleutel: Uint8Array, maakAan = true): Uint8Array | undefined {
  const gs = g.gesprekken;
  if (!gs) return undefined;
  const context = `gezinssleutel|${g.gezinId}`;
  if (!gs.sleutel() && maakAan) gs.zetSleutelAlsLeeg(versleutel(serversleutel, randomBytes(32), context));
  const blob = gs.sleutel();
  if (!blob) return undefined;
  return ontsleutel(serversleutel, blob, context);
}
