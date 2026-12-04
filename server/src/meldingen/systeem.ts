/** Systeemmeldingen per kind (apparaat lang stil, tablet ontkoppeld): vaste tekst, versleuteld zoals elke melding. */
import { versleutelTekst } from '../kluis.js';
import { gezinssleutel } from '../opslag/gezinssleutel.js';
import { meldingBoxInhoud, verzegelMelding } from '../partner/sleutels.js';
import type { GezinOpslag, KindId } from '../opslag/types.js';

export type SysteemCategorie = 'apparaat_stil' | 'apparaat_ontkoppeld';

/** Partner (M7 punt 4): de categorie van een melding uit de pijplijn staat alleen in de sealed box. */
export const VERZEGELD = 'verzegeld';

/** `pk` (Partner): de tekst gaat in een sealed box; de categorie (apparaat_*) blijft leesbaar, die komt van de server zelf. */
export function systeemMelding(g: GezinOpslag, serversleutel: Uint8Array, kindId: KindId, categorie: SysteemCategorie, ernst: 'laag' | 'middel', tekst: string, pk?: Uint8Array): string {
  const sleutel = pk ? undefined : gezinssleutel(g, serversleutel);
  const samenvatting = sleutel
    ? versleutelTekst(sleutel, JSON.stringify({ tekst, gesprekstip: null }), `${g.gezinId}|melding`)
    : pk
      ? verzegelMelding(pk, meldingBoxInhoud({ categorie, ernst, tekst, gesprekstip: null }))
      : null;
  return g.meldingen.voegToe({ kindId, categorie, ernst, gesprekId: null, samenvatting });
}
