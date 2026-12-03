import { render } from 'preact';
import { maakNepOuderApi, type NepOuderOpties } from '../gemeen/nep-ouder-api.ts';
import { OuderApp } from './OuderApp.tsx';
import './ouder.css';

// Tot de echte server (M2/M4) er is: nep-API, gestuurd met queryparameters:
//   ?gezin=nieuw  leeg gezin (onboarding)   ?melding=generiek  zorgsignaal zonder onderwerp
//   ?limiet=geen  geen daglimiet, geen maandmaximum en alleen de leeftijdsgroep
//   ?rol=beheerder|ouder|verzorger   ?ai=weg|laag-tegoed|geen                 ?pauze=0  geen vertraging in het proefgesprek
const q = new URLSearchParams(location.search);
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

const wortel = document.getElementById('app');
if (wortel) render(<OuderApp api={maakNepOuderApi(opties)} {...(q.get('koppelfout') === '1' ? { koppelFout: true } : {})} />, wortel);
