import { render } from 'preact';
import { maakNepOuderApi, type NepOuderOpties } from '../gemeen/nep-ouder-api.ts';
import { maakServerOuderApi, verwerkAiTerugkeer } from '../gemeen/server-ouder-api.ts';
import { OuderApp } from './OuderApp.tsx';
import './ouder.css';

// Standaard: de echte server (M4). De nep-API draait alleen met een van de nep-parameters hieronder
// (ontwerp-e2e en demo's):
//   ?gezin=nieuw  leeg gezin (onboarding)   ?melding=generiek  zorgsignaal zonder onderwerp
//   ?limiet=geen  geen daglimiet, geen maandmaximum en alleen de leeftijdsgroep
//   ?rol=beheerder|ouder|verzorger   ?ai=weg|laag-tegoed|geen                 ?pauze=0  geen vertraging in het proefgesprek
//   ?koppelfout=1  melding "Koppelen is niet gelukt" op de AI-uitleg
// OpenRouter komt na "AI koppelen" terug met ?code=…&state=…: dat is géén nep-parameter.
const q = new URLSearchParams(location.search);
const NEP_PARAMS = ['nep', 'gezin', 'melding', 'ai', 'rol', 'limiet', 'pauze', 'koppelfout'];
const metNep = NEP_PARAMS.some((p) => q.has(p));

function nepApi() {
  const opties: Partial<NepOuderOpties> = {};
  if (q.get('gezin') === 'nieuw') opties.gezin = 'nieuw';
  if (q.get('melding') === 'generiek') opties.melding = 'generiek';
  const ai = q.get('ai');
  if (ai === 'weg' || ai === 'laag-tegoed' || ai === 'geen' || ai === 'actief') opties.ai = ai;
  const rol = q.get('rol');
  if (rol === 'beheerder' || rol === 'ouder' || rol === 'verzorger') opties.rol = rol;
  if (q.get('limiet') === 'geen') opties.limiet = 'geen';
  const pauze = Number(q.get('pauze'));
  if (q.has('pauze') && Number.isFinite(pauze)) opties.pauzeMs = pauze;
  return maakNepOuderApi(opties);
}

async function start() {
  const koppelFout = metNep ? q.get('koppelfout') === '1' : await verwerkAiTerugkeer();
  const api = metNep ? nepApi() : maakServerOuderApi();
  const wortel = document.getElementById('app');
  if (wortel) render(<OuderApp api={api} {...(koppelFout ? { koppelFout: true } : {})} />, wortel);
}
void start();
