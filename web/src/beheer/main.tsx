import { render } from 'preact';
import type { BeheerApi, PartnerAuthApi } from '../gemeen/partner-api.ts';
import '../ouder/ouder.css';
import './beheer.css';
import { BeheerApp } from './BeheerApp.tsx';

// Beheerscherm voor de partner (M7), alleen bereikbaar in partnermodus. Standaard de echte server
// (/api/beheer). De nep draait alleen in dev en de testbouw (__NEP__) en alleen met een van deze parameters:
//   ?nep  zonder verdere opties   ?ingelogd=nee  eerst inloggen (standaard: ingelogd)   ?wacht=<seconden>
//   ?pauze=<ms> vertraging bij het incident
const q = new URLSearchParams(location.search);
const metNep = __NEP__ && ['nep', 'ingelogd', 'wacht', 'pauze'].some((p) => q.has(p));

async function nepApis(): Promise<{ api: BeheerApi; auth: PartnerAuthApi }> {
  const { maakNepBeheerApi, maakNepPartnerAuth } = await import('../gemeen/nep-partner-api.ts');
  const postvak = { berichten: [] as { link: string }[] };
  (window as unknown as { __nepPostvak: typeof postvak }).__nepPostvak = postvak;
  const pauze = Number(q.get('pauze'));
  const api = maakNepBeheerApi(q.has('pauze') && Number.isFinite(pauze) ? { pauzeMs: pauze } : {});
  const auth = maakNepPartnerAuth({}, postvak as Parameters<typeof maakNepPartnerAuth>[1]);
  // De nep-beheerder is standaard ingelogd; ?ingelogd=nee toont de loginflow.
  if (q.get('ingelogd') !== 'nee') {
    await auth.vraagLink('beheer@voorbeeld.nl');
    const m = postvak.berichten.shift();
    if (m) await auth.verifieerLink(m.link.replace('#inlog=', ''));
  }
  return { api, auth };
}

async function start() {
  const wortel = document.getElementById('app');
  if (!wortel) return;
  let apis: { api: BeheerApi; auth: PartnerAuthApi };
  if (metNep) apis = await nepApis();
  else {
    const { maakServerBeheerApi, maakServerPartnerAuth } = await import('../gemeen/server-partner-api.ts');
    apis = { api: maakServerBeheerApi(), auth: maakServerPartnerAuth('beheer') };
  }
  const info = await apis.auth.partner();
  render(<BeheerApp api={apis.api} auth={apis.auth} info={info} wachtS={q.has('wacht') ? Number(q.get('wacht')) : 60} />, wortel);
}
void start();
