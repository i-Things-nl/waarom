import { render } from 'preact';
import { maakNepOuderApi, type NepOuderOpties } from '../gemeen/nep-ouder-api.ts';
import { maakNepPartnerAuth, type NepPartnerOpties, type NepPostvak } from '../gemeen/nep-partner-api.ts';
import { OuderApp } from './OuderApp.tsx';
import './ouder.css';

// Tot de echte server (M2/M4/M7) er is: nep-API, gestuurd met queryparameters:
//   ?gezin=nieuw  leeg gezin (onboarding)   ?melding=generiek  zorgsignaal zonder onderwerp
//   ?rol=beheerder|ouder|verzorger   ?ai=weg|laag-tegoed|geen   ?privacy=nieuw   ?pauze=0  geen vertraging in het proefgesprek
// Partnermodus: ?modus=partner  met  ?account=nieuw|bekend  ?passkey=niet  ?wacht=<seconden>  ?partnernaam=<naam>
const q = new URLSearchParams(location.search);
const opties: Partial<NepOuderOpties> = {};
if (q.get('gezin') === 'nieuw') opties.gezin = 'nieuw';
if (q.get('melding') === 'generiek') opties.melding = 'generiek';
const ai = q.get('ai');
if (ai === 'weg' || ai === 'laag-tegoed' || ai === 'geen' || ai === 'actief') opties.ai = ai;
const rol = q.get('rol');
if (rol === 'beheerder' || rol === 'ouder' || rol === 'verzorger') opties.rol = rol;
if (q.get('privacy') === 'nieuw') opties.privacy = 'nieuw';
const pauze = Number(q.get('pauze'));
if (q.has('pauze') && Number.isFinite(pauze)) opties.pauzeMs = pauze;

const wortel = document.getElementById('app');
if (wortel) {
  if (q.get('modus') === 'partner') {
    const partnerOpties: Partial<NepPartnerOpties> = { account: q.get('account') === 'bekend' ? 'bekend' : 'nieuw' };
    if (q.get('passkey') === 'niet') partnerOpties.passkey = 'niet-beschikbaar';
    const naam = q.get('partnernaam');
    if (naam) partnerOpties.partner = { naam, logo: null };
    opties.gezin = partnerOpties.account === 'bekend' ? 'bestaand' : 'nieuw';
    if (partnerOpties.account === 'nieuw') opties.ai = 'geen';
    // De nep-mailer: alleen voor tests, zodat een e2e de inloglink kan "openen".
    const postvak: NepPostvak = { berichten: [] };
    (window as unknown as { __nepPostvak: NepPostvak }).__nepPostvak = postvak;
    const auth = maakNepPartnerAuth(partnerOpties, postvak);
    const wacht = Number(q.get('wacht'));
    void auth.partner().then((info) => {
      render(<OuderApp api={maakNepOuderApi(opties)} partner={{ auth, info, wachtS: q.has('wacht') && Number.isFinite(wacht) ? wacht : 60 }} />, wortel);
    });
  } else {
    render(<OuderApp api={maakNepOuderApi(opties)} />, wortel);
  }
}
