import { render } from 'preact';
import type { NepOuderOpties } from '../gemeen/nep-ouder-api.ts';
import { maakServerOuderApi, verwerkAiTerugkeer } from '../gemeen/server-ouder-api.ts';
import { OuderApp } from './OuderApp.tsx';
import { WizardTerug } from './wizard-terug.tsx';
import { Toegang } from './toegang.tsx';
import './ouder.css';

// Standaard: de echte server (M4). De nep-API draait alleen met een van de nep-parameters hieronder
// (ontwerp-e2e en demo's), en alleen in dev en de testbouw: de productiebundel heeft hem niet (__NEP__):
//   ?gezin=nieuw  leeg gezin (onboarding)   ?melding=generiek  zorgsignaal zonder onderwerp
//   ?limiet=geen  geen daglimiet, geen maandmaximum en alleen de leeftijdsgroep
//   ?rol=beheerder|ouder|verzorger   ?ai=weg|laag-tegoed|geen                 ?pauze=0  geen vertraging in het proefgesprek
//   ?sessie=uit|installatie   ?push=uit|geweigerd|niet-mogelijk   ?pushweigert=1   ?authfout=1
//   ?backup=mislukt|uitgebleven|uit|geen  back-upstand in het gezin
//   ?koppelfout=1  melding "Koppelen is niet gelukt" op de AI-uitleg   ?nep  nep zonder verdere opties
// OpenRouter komt na "AI koppelen" terug met ?code=…&state=…: dat is géén nep-parameter.
const q = new URLSearchParams(location.search);
const NEP_PARAMS = ['nep', 'gezin', 'melding', 'ai', 'rol', 'limiet', 'pauze', 'koppelfout', 'sessie', 'push', 'pushweigert', 'authfout', 'toestemmingfout', 'nietverstuurd', 'backup'];
const metNep = __NEP__ && NEP_PARAMS.some((p) => q.has(p));

async function nepApi() {
  const { maakNepOuderApi } = await import('../gemeen/nep-ouder-api.ts');
  const opties: Partial<NepOuderOpties> = {};
  if (q.get('gezin') === 'nieuw') opties.gezin = 'nieuw';
  if (q.get('melding') === 'generiek') opties.melding = 'generiek';
  const ai = q.get('ai');
  if (ai === 'weg' || ai === 'laag-tegoed' || ai === 'geen' || ai === 'actief') opties.ai = ai;
  const rol = q.get('rol');
  if (rol === 'beheerder' || rol === 'ouder' || rol === 'verzorger') opties.rol = rol;
  if (q.get('limiet') === 'geen') opties.limiet = 'geen';
  const sessie = q.get('sessie');
  if (sessie === 'uit' || sessie === 'installatie') opties.sessie = sessie;
  const push = q.get('push');
  if (push === 'uit' || push === 'geweigerd' || push === 'niet-mogelijk') opties.push = push;
  if (q.get('pushweigert') === '1') opties.pushWeigert = true;
  if (q.get('authfout') === '1') opties.authFout = true;
if (q.get('toestemmingfout') === '1') opties.toestemmingFout = true;
if (q.get('nietverstuurd') === '1') opties.nietVerstuurd = true;
  const backup = q.get('backup');
  if (backup === 'ok' || backup === 'mislukt' || backup === 'uitgebleven' || backup === 'uit' || backup === 'geen') opties.backup = backup;
  const pauze = Number(q.get('pauze'));
  if (q.has('pauze') && Number.isFinite(pauze)) opties.pauzeMs = pauze;
  return maakNepOuderApi(opties);
}

async function start() {
  const koppelFout = metNep ? q.get('koppelfout') === '1' : await verwerkAiTerugkeer();
  const api = metNep ? await nepApi() : maakServerOuderApi();
  const wortel = document.getElementById('app');
  if (wortel) render(<Toegang api={api}>{!metNep && <WizardTerug api={api} />}<OuderApp api={api} {...(koppelFout ? { koppelFout: true } : {})} /></Toegang>, wortel);
}
void start();
