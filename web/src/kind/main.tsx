import { render } from 'preact';
import type { Leeftijdsgroep } from '../gemeen/api.ts';
import { maakNepApi } from '../gemeen/nep-api.ts';
import type { NepGedrag } from '../gemeen/nep-api.ts';
import { maakStubSpraak } from '../gemeen/spraak.ts';
import { KindApp } from './KindApp.tsx';
import { OuderPoort } from './ouderpoort.tsx';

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
});
const spraak = maakStubSpraak({
  herkend: q.has('herkend') ? q.getAll('herkend') : ['Waarom is de lucht blauw?'],
  zinMs: getal('zin', 300),
});

const wortel = document.getElementById('app');
// `?ouder=sleutel` is de ouderpoort voor de sleutelverdracht (M7); geen onderdeel van de kindschermen.
if (wortel) render(q.get('ouder') === 'sleutel' ? <OuderPoort /> : <KindApp api={api} spraak={spraak} />, wortel);
