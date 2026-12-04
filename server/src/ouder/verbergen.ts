/**
 * Review-r1 B1: crisis- en hulplijnbeurten die van vóór de kolom `verborgen` zijn, alsnog verbergen.
 * Bij het starten: elke nog zichtbare Waarom-beurt ontsleutelen en exact vergelijken met de vaste
 * crisis-, crisis-vervolg- en hulplijnteksten (met de `ouders` van elk kind en zonder). Bij een
 * treffer gaan die beurt en de kindbeurt ervoor dicht. Gooit nooit: een fout komt in het log.
 */
import type { Prompts } from '../ai/prompts.js';
import { ontsleutelTekst } from '../kluis.js';
import type { Logger } from '../logger.js';
import type { GezinOpslag } from '../opslag/types.js';
import { noemtHulplijn } from './hulplijn.js';
import { vasteTekst } from '../veiligheid/pijplijn.js';

const IDS = ['crisis', 'crisis-3-6', 'crisis-vervolg', 'hulplijn'] as const;

export function verbergOudeCrisisbeurten(g: GezinOpslag, sleutel: Uint8Array, prompts: Prompts, logger: Logger): number {
  const gs = g.gesprekken;
  if (!gs) return 0;
  const oudersWaarden = new Set<string>();
  for (const k of g.kinderen.lijst()) {
    const o = g.instellingen.haal(k.id)['ouders'];
    if (typeof o === 'string' && o) oudersWaarden.add(o);
  }
  const vast = new Set<string>();
  for (const id of IDS) {
    vast.add(vasteTekst(prompts, id));
    for (const ouders of oudersWaarden) vast.add(vasteTekst(prompts, id, { ouders }));
  }
  let aantal = 0;
  for (const b of gs.zichtbareWaaromBeurten()) {
    let tekst: string;
    try {
      tekst = ontsleutelTekst(sleutel, b.inhoud, `${g.gezinId}|${b.gesprekId}|waarom`);
    } catch {
      continue;
    }
    if (vast.has(tekst) || noemtHulplijn(tekst)) {
      gs.verbergPaar(b.id);
      aantal++;
    }
  }
  // Review-r1 B2: alles daarna in hetzelfde gesprek ook (het antwoordmodel had de onthulling als context).
  const daarna = gs.verbergNaEersteVerborgen();
  if (aantal + daarna > 0) logger.info('oude crisis- en hulplijnbeurten verborgen voor ouders', { aantal, daarna });
  return aantal + daarna;
}
