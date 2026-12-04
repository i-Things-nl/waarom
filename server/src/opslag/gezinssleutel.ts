/**
 * Gezinssleutel (Thuis): 32 willekeurige bytes, bij het eerste gebruik gemaakt en ingepakt met een
 * eigen subsleutel van de serversleutel (HKDF-SHA256, info 'waarom-gezinssleutel-v1'; review-r2 L2).
 * De serversleutel zelf versleutelt dus nooit rechtstreeks gezinsgegevens.
 *
 * Migratie: een sleutel uit M3 (rechtstreeks met de serversleutel ingepakt) wordt bij het eerste
 * openen opnieuw ingepakt met de subsleutel.
 *
 * Gooit KluisFout als de sleutel er is maar niet te openen is (andere serversleutel): de aanroeper
 * moet dat zichtbaar maken, niet stil doorgaan.
 */
import { hkdfSync, randomBytes } from 'node:crypto';
import { KluisFout, ontsleutel, versleutel } from '../kluis.js';
import type { GezinOpslag } from './types.js';

const INFO = 'waarom-gezinssleutel-v1';
const subsleutel = (serversleutel: Uint8Array) => new Uint8Array(hkdfSync('sha256', serversleutel, new Uint8Array(0), INFO, 32));
const context = (gezinId: string) => `gezinssleutel-v1|${gezinId}`;
const oudeContext = (gezinId: string) => `gezinssleutel|${gezinId}`;

export function gezinssleutel(g: GezinOpslag, serversleutel: Uint8Array, maakAan = true): Uint8Array | undefined {
  const gs = g.gesprekken;
  if (!gs) return undefined;
  const sub = subsleutel(serversleutel);
  if (!gs.sleutel() && maakAan) gs.zetSleutelAlsLeeg(versleutel(sub, randomBytes(32), context(g.gezinId)));
  const blob = gs.sleutel();
  if (!blob) return undefined;
  try {
    return ontsleutel(sub, blob, context(g.gezinId));
  } catch (fout) {
    if (!(fout instanceof KluisFout)) throw fout;
  }
  // Oude vorm (M3): openen met de serversleutel en meteen opnieuw inpakken.
  const sleutel = ontsleutel(serversleutel, blob, oudeContext(g.gezinId));
  gs.vervangSleutel(blob, versleutel(sub, sleutel, context(g.gezinId)));
  return sleutel;
}

/** Voor de gezondheidscheck: is de gezinssleutel (als die er is) te openen? Schrijft niets. */
export function gezinssleutelLeesbaar(g: GezinOpslag, serversleutel: Uint8Array): boolean {
  const blob = g.gesprekken?.sleutel();
  if (!blob) return true;
  for (const [sleutel, ctx] of [[subsleutel(serversleutel), context(g.gezinId)], [serversleutel, oudeContext(g.gezinId)]] as const) {
    try {
      ontsleutel(sleutel, blob, ctx);
      return true;
    } catch {
      /* volgende vorm */
    }
  }
  return false;
}

/** Voor het testen van een back-up (M5): is deze ingepakte gezinssleutel met deze serversleutel te openen? */
export function gezinssleutelBlobLeesbaar(blob: Uint8Array, gezinId: string, serversleutel: Uint8Array): boolean {
  for (const [sleutel, ctx] of [[subsleutel(serversleutel), context(gezinId)], [serversleutel, oudeContext(gezinId)]] as const) {
    try {
      ontsleutel(sleutel, blob, ctx);
      return true;
    } catch {
      /* volgende vorm */
    }
  }
  return false;
}
