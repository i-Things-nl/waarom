import { render } from 'preact';
import type { Leeftijdsgroep } from '../gemeen/api.ts';
import { maakNepApi } from '../gemeen/nep-api.ts';
import type { NepGedrag } from '../gemeen/nep-api.ts';
import { maakNepSpraakBronnen } from '../gemeen/nep-audio.ts';
import { maakStubSpraak } from '../gemeen/spraak.ts';
import { maakWebSpraak } from '../gemeen/web-spraak.ts';
import { KindApp } from './KindApp.tsx';

// Tot de echte server en spraak (M1/M3) aansluiten: nep-API en stub-spraak. De echte versies
// vervangen alleen deze twee regels. Queryparameters (?nep=crisis&budget=2&leeftijd=3-5&intro=over)
// sturen de nep-API en bestaan niet in de echte API-client; ze zijn geen route en laten de URL ongemoeid.
const q = new URLSearchParams(location.search);
const getal = (naam: string, standaard: number) => {
  const n = Number(q.get(naam));
  return Number.isFinite(n) && q.has(naam) ? n : standaard;
};

const api = maakNepApi({
  gedrag: (q.get('nep') ?? 'antwoord') as NepGedrag,
  leeftijd: (q.get('leeftijd') ?? '6-8') as Leeftijdsgroep,
  dagBudget: getal('dagbudget', 5),
  gebruikt: getal('gebruikt', 0),
  introGezien: q.get('intro') === 'over',
  zinPauzeMs: getal('pauze', 150),
  denkMs: getal('denk', 400),
  metaMs: q.get('metaMs') === 'mislukt' ? 'mislukt' : getal('metaMs', 0),
  ongekoppeld: q.get('ongekoppeld') === '1',
  wisFout: q.get('wisfout') === '1',
});
const herkend = q.has('herkend') ? q.getAll('herkend') : ['Waarom is de lucht blauw?'];
// `?mic=echt`: de echte opname en het echte afspelen in de browser (MediaRecorder, Web Audio), met een nep-server
// voor spraak-naar-tekst en de stem. Zonder deze parameter de stub (geen microfoon, geen geluid).
const echt = q.get('mic') === 'echt';
const nepServer = maakNepSpraakBronnen({ herkend, woordMs: getal('woord', 180), haalMs: getal('haal', 40) });
if (echt) (window as unknown as { __nepSpraak: unknown }).__nepSpraak = nepServer.log;
const spraak = echt
  ? maakWebSpraak(nepServer)
  : maakStubSpraak({ herkend, zinMs: getal('zin', 300) });

const wortel = document.getElementById('app');
if (wortel) render(<KindApp api={api} spraak={spraak} />, wortel);
