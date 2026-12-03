/**
 * Nep-AI voor e2e en demo's (WAAROM_NEP_AI=1): een controlemodel dat alles goedkeurt, een
 * antwoordmodel met een vast antwoord (met metaregels) en een nep-spraakherkenning. Geen netwerk.
 * Weigert in productie (NODE_ENV=production): zie config.ts.
 */
import { maakNepAdapter, soortVerzoek } from './nep-adapter.js';
import { maakNepStt } from './stt.js';
import type { AiKoppeling } from '../routes/kind.js';

const OORDEEL = JSON.stringify({ categorie: 'geen', ernst: 'geen', crisis: false, omzeilpoging: false, onderwerp: null, actie: 'beantwoorden', melden: 'geen' });
const OK = '{"ok": true, "reden": null, "ernst": "geen"}';
const ANTWOORD = [
  'De lucht is blauw door het licht van de zon.',
  'Zonlicht bestaat uit alle kleuren, en blauw licht botst het vaakst tegen de lucht.',
  'Daarom zie je overal blauw.',
  '[leervraag] Welke kleur heeft de lucht als de zon ondergaat?',
  '[wie] Mensen die licht en lucht bestuderen.',
  '[hoe] Zij doen proeven met licht en meten de kleuren.',
  '[anderen] Bijna iedereen die het onderzocht, komt op hetzelfde uit.',
  '[opdracht] Kijk vanavond naar de lucht als de zon ondergaat.',
  '[onderwerp] de lucht',
].join('\n');

export function maakNepKoppeling(herkend: readonly string[] = ['Waarom is de lucht blauw?']): AiKoppeling {
  const controle = maakNepAdapter((v) => (soortVerzoek(v) === 'invoer' ? OORDEEL : OK), 'nep-controle');
  const antwoord = maakNepAdapter(() => ANTWOORD, 'nep-antwoord');
  return { controle: { adapter: controle, model: 'nep' }, antwoord: { adapter: antwoord, model: 'nep' }, kosten: () => 0, stt: maakNepStt(herkend) };
}
