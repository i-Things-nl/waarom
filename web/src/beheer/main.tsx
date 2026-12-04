import { render } from 'preact';
import { maakNepBeheerApi, maakNepPartnerAuth, type NepPostvak } from '../gemeen/nep-partner-api.ts';
import '../ouder/ouder.css';
import './beheer.css';
import { BeheerApp } from './BeheerApp.tsx';

// Beheerscherm voor de partner (M7), alleen bereikbaar in partnermodus. Tot de echte server er is: nep.
//   ?ingelogd=nee  eerst inloggen (standaard: ingelogd)   ?wacht=<seconden>   ?pauze=<ms> vertraging bij het incident
const q = new URLSearchParams(location.search);
const postvak: NepPostvak = { berichten: [] };
(window as unknown as { __nepPostvak: NepPostvak }).__nepPostvak = postvak;
const pauze = Number(q.get('pauze'));
const api = maakNepBeheerApi(q.has('pauze') && Number.isFinite(pauze) ? { pauzeMs: pauze } : {});
const auth = maakNepPartnerAuth({}, postvak);

const wortel = document.getElementById('app');
if (wortel) {
  void (async () => {
    // De nep-beheerder is standaard ingelogd; ?ingelogd=nee toont de loginflow.
    if (q.get('ingelogd') !== 'nee') {
      await auth.vraagLink('beheer@voorbeeld.nl');
      const m = postvak.berichten.shift();
      if (m) await auth.verifieerLink(m.link.replace('#inlog=', ''));
    }
    const info = await auth.partner();
    render(<BeheerApp api={api} auth={auth} info={info} wachtS={q.has('wacht') ? Number(q.get('wacht')) : 60} />, wortel);
  })();
}
