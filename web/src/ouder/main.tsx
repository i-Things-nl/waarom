import { render } from 'preact';
import type { NepOuderOpties } from '../gemeen/nep-ouder-api.ts';
import type { NepPartnerOpties, NepPostvak } from '../gemeen/nep-partner-api.ts';
import { maakServerOuderApi, verwerkAiTerugkeer } from '../gemeen/server-ouder-api.ts';
import { OuderApp } from './OuderApp.tsx';
import { WizardTerug } from './wizard-terug.tsx';
import { Toegang } from './toegang.tsx';
import './ouder.css';

// Standaard: de echte server (M4). De nep-API draait alleen met een van de nep-parameters hieronder
// (ontwerp-e2e en demo's), en alleen in dev en de testbouw: de productiebundel heeft hem niet (__NEP__):
//   ?gezin=nieuw  leeg gezin (onboarding)   ?melding=generiek  zorgsignaal zonder onderwerp
//   ?limiet=geen  geen daglimiet, geen maandmaximum en alleen de leeftijdsgroep
//   ?rol=beheerder|ouder|verzorger   ?ai=weg|laag-tegoed|geen   ?privacy=nieuw   ?pauze=0  geen vertraging in het proefgesprek
//   ?sessie=uit|installatie   ?push=uit|geweigerd|niet-mogelijk   ?pushweigert=1   ?authfout=1
//   ?backup=mislukt|uitgebleven|uit|geen  back-upstand in het gezin
//   ?koppelfout=1  melding "Koppelen is niet gelukt" op de AI-uitleg   ?nep  nep zonder verdere opties
// Partnermodus (M7, alleen nep): ?modus=partner  met  ?account=nieuw|bekend  ?passkey=niet  ?wacht=<seconden>  ?partnernaam=<naam>
//   ?demo=1  demomelding op het welkomstscherm   ?bron=<https-adres>  link naar de broncode
// OpenRouter komt na "AI koppelen" terug met ?code=…&state=…: dat is géén nep-parameter.
const q = new URLSearchParams(location.search);
const NEP_PARAMS = ['nep', 'gezin', 'melding', 'ai', 'rol', 'limiet', 'pauze', 'koppelfout', 'sessie', 'push', 'pushweigert', 'authfout', 'toestemmingfout', 'nietverstuurd', 'backup', 'modus', 'privacy', 'account', 'partnernaam', 'wacht', 'beveiliging'];
const metNep = __NEP__ && NEP_PARAMS.some((p) => q.has(p));
const partnerNep = metNep && q.get('modus') === 'partner';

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
  if (q.get('privacy') === 'nieuw') opties.privacy = 'nieuw';
  const sessie = q.get('sessie');
  if (sessie === 'uit' || sessie === 'installatie') opties.sessie = sessie;
  const push = q.get('push');
  if (push === 'uit' || push === 'geweigerd' || push === 'niet-mogelijk') opties.push = push;
  if (q.get('pushweigert') === '1') opties.pushWeigert = true;
  if (q.get('authfout') === '1') opties.authFout = true;
  if (q.get('toestemmingfout') === '1') opties.toestemmingFout = true;
  if (q.get('nietverstuurd') === '1') opties.nietVerstuurd = true;
  if (q.get('beveiliging') === '1') opties.beveiliging = true;
  if (q.get('beveiliging') === 'elders') opties.beveiliging = 'elders';
  if (q.get('passkey') === 'niet') opties.zonderPasskey = true;
  const backup = q.get('backup');
  if (backup === 'ok' || backup === 'mislukt' || backup === 'uitgebleven' || backup === 'uit' || backup === 'geen') opties.backup = backup;
  const pauze = Number(q.get('pauze'));
  if (q.has('pauze') && Number.isFinite(pauze)) opties.pauzeMs = pauze;
  if (partnerNep) {
    opties.modus = 'partner';
    opties.gezin = q.get('account') === 'bekend' ? 'bestaand' : 'nieuw';
    if (opties.gezin === 'nieuw') opties.ai = 'geen';
  }
  return maakNepOuderApi(opties);
}

/** Partnermodus (M7): de nep-login met magic link; alleen in dev en de testbouw. */
async function nepPartner() {
  const { maakNepPartnerAuth, maakNepSleutelApi } = await import('../gemeen/nep-partner-api.ts');
  const partnerOpties: Partial<NepPartnerOpties> = { account: q.get('account') === 'bekend' ? 'bekend' : 'nieuw' };
  if (q.get('passkey') === 'niet') partnerOpties.passkey = 'niet-beschikbaar';
  const naam = q.get('partnernaam');
  const bron = q.get('bron');
  partnerOpties.partner = { naam: naam ?? 'Bibliotheek Voorbeeld', logo: null, ...(q.get('demo') === '1' ? { demo: true } : {}), ...(bron?.startsWith('https://') ? { bron } : {}) };
  // De nep-mailer: alleen voor tests, zodat een e2e de inloglink kan "openen".
  const postvak: NepPostvak = { berichten: [] };
  (window as unknown as { __nepPostvak: NepPostvak }).__nepPostvak = postvak;
  const auth = maakNepPartnerAuth(partnerOpties, postvak);
  const wacht = Number(q.get('wacht'));
  const info = await auth.partner();
  // Een bekend gezin heeft al een kaart; `?kaart=nee`: deze telefoon heeft S nog niet (de kaart intypen).
  const bekend = q.get('account') === 'bekend';
  const sleutel = maakNepSleutelApi({ opServer: bekend, opTelefoon: bekend && q.get('kaart') !== 'nee' });
  return { auth, sleutel, info, wachtS: q.has('wacht') && Number.isFinite(wacht) ? wacht : 60 };
}

/** Draait de server in partnermodus? Alleen dan bestaat /api/partner/info (in Thuis is het 404). */
async function serverIsPartner(): Promise<boolean> {
  try {
    return (await fetch('/api/partner/info', { credentials: 'same-origin' })).ok;
  } catch {
    return false;
  }
}

async function start() {
  const wortel = document.getElementById('app');
  if (!wortel) return;
  if (partnerNep) {
    const api = await nepApi();
    render(<OuderApp api={api} partner={await nepPartner()} />, wortel);
    return;
  }
  const koppelFout = metNep ? q.get('koppelfout') === '1' : await verwerkAiTerugkeer();
  const api = metNep ? await nepApi() : maakServerOuderApi();
  if (!metNep && (await serverIsPartner())) {
    // Partnermodus: de ouder-app regelt het inloggen zelf (magic link, passkey) onder de naam van de partner.
    const [{ maakServerPartnerAuth }, { maakServerSleutelApi }] = await Promise.all([import('../gemeen/server-partner-api.ts'), import('../gemeen/partner-sleutel.ts')]);
    const auth = maakServerPartnerAuth('ouder');
    const sleutel = await maakServerSleutelApi();
    const { metBackups } = await import('../gemeen/partner-ouder-api.ts');
    render(<OuderApp api={metBackups(api, sleutel)} partner={{ auth, sleutel, info: await auth.partner(), wachtS: 60 }} {...(koppelFout ? { koppelFout: true } : {})} />, wortel);
    return;
  }
  render(<Toegang api={api}>{!metNep && <WizardTerug api={api} />}<OuderApp api={api} {...(koppelFout ? { koppelFout: true } : {})} /></Toegang>, wortel);
}
void start();
