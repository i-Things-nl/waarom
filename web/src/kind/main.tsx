import { render } from 'preact';
import type { Leeftijdsgroep } from '../gemeen/api.ts';
import { maakNepApi } from '../gemeen/nep-api.ts';
import type { NepGedrag } from '../gemeen/nep-api.ts';
import { maakNepSpraakBronnen } from '../gemeen/nep-audio.ts';
import { maakServerApi } from '../gemeen/server-api.ts';
import { maakStubSpraak } from '../gemeen/spraak.ts';
import { maakWebSpraak } from '../gemeen/web-spraak.ts';
import { KindApp } from './KindApp.tsx';

// Standaard: de echte server en de echte spraak (M3). De nep-API en stub-spraak draaien alleen als de URL een
// van de nep-parameters hieronder heeft (?nep=crisis&leeftijd=3-5&intro=over …): ontwerp-e2e en demo's. Echte
// tablets krijgen nooit een querystring (de koppellink gebruikt #koppel=), en de nep raakt de server niet.
const q = new URLSearchParams(location.search);
const NEP_PARAMS = ['denkhoud', 'bekekenfout', 'smal', 'leesfout', 'bekeken', 'deelfout', 'nep', 'leeftijd', 'dagbudget', 'gebruikt', 'intro', 'pauze', 'denk', 'metaMs', 'ongekoppeld', 'wisfout', 'herkend', 'mic', 'woord', 'haal', 'zin'];
const metNep = NEP_PARAMS.some((p) => q.has(p));
const getal = (naam: string, standaard: number) => {
  const n = Number(q.get(naam));
  return Number.isFinite(n) && q.has(naam) ? n : standaard;
};

const nepApi = () => maakNepApi({
  gedrag: (q.get('nep') ?? 'antwoord') as NepGedrag,
  leeftijd: (q.get('leeftijd') ?? '6-8') as Leeftijdsgroep,
  dagBudget: getal('dagbudget', 5),
  gebruikt: getal('gebruikt', 0),
  introGezien: q.get('intro') === 'over',
  zinPauzeMs: getal('pauze', 150),
  denkMs: getal('denk', 400),
  denkHoud: q.get('denkhoud') === '1',
  metaMs: q.get('metaMs') === 'mislukt' ? 'mislukt' : getal('metaMs', 0),
  ongekoppeld: q.get('ongekoppeld') === '1',
  wisFout: q.get('wisfout') === '1',
  metaLeeg: q.get('meta') === 'leeg',
  bekeken: q.get('bekeken') === '1',
  deelFout: q.get('deelfout') === '1',
  bekekenFout: q.get('bekekenfout') === '1',
});
const herkend = q.has('herkend') ? q.getAll('herkend') : ['Waarom is de lucht blauw?'];
// `?mic=echt`: de echte opname en het echte afspelen in de browser (MediaRecorder, Web Audio), met een nep-server
// voor spraak-naar-tekst en de stem. Zonder deze parameter de stub (geen microfoon, geen geluid).
const echt = q.get('mic') === 'echt';
const nepServer = maakNepSpraakBronnen({ herkend, woordMs: getal('woord', 180), haalMs: getal('haal', 40) });
if (echt) (window as unknown as { __nepSpraak: unknown }).__nepSpraak = nepServer.log;
const server = metNep ? null : maakServerApi();
const api = server ?? nepApi();
const spraak = server
  ? maakWebSpraak(server.spraak)
  : echt
    ? maakWebSpraak(nepServer)
    : maakStubSpraak({ herkend, zinMs: getal('zin', 300), smalCrisis: q.get('smal') === '1', leesFout: q.get('leesfout') === '1' });

const wortel = document.getElementById('app');
if (wortel) render(<KindApp api={api} spraak={spraak} />, wortel);
