/** Systeemmeldingen per kind (apparaat lang stil, tablet ontkoppeld): vaste tekst, versleuteld zoals elke melding. */
import { versleutelTekst } from '../kluis.js';
import { gezinssleutel } from '../opslag/gezinssleutel.js';
import type { GezinOpslag, KindId } from '../opslag/types.js';

export type SysteemCategorie = 'apparaat_stil' | 'apparaat_ontkoppeld';

export function systeemMelding(g: GezinOpslag, serversleutel: Uint8Array, kindId: KindId, categorie: SysteemCategorie, ernst: 'laag' | 'middel', tekst: string): string {
  const sleutel = gezinssleutel(g, serversleutel);
  const samenvatting = sleutel ? versleutelTekst(sleutel, JSON.stringify({ tekst, gesprekstip: null }), `${g.gezinId}|melding`) : null;
  return g.meldingen.voegToe({ kindId, categorie, ernst, gesprekId: null, samenvatting });
}
