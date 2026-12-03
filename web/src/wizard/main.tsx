import { render } from 'preact';
import { maakNepOuderApi, type NepOuderOpties } from '../gemeen/nep-ouder-api.ts';
import { maakNepWizardApi, type NepWizardOpties } from '../gemeen/nep-wizard-api.ts';
import './wizard.css';
import { WizardApp, type WizardScherm } from './WizardApp.tsx';

// Tot de echte server (M5) er is: nep-API's, gestuurd met queryparameters:
//   ?stap=https|passkey|herstel-uitleg|toestemming|ai-uitleg|kind|backup|klaar  begin midden in de wizard
//   ?funnel=ok|fout|herstelt|wacht|login|blok     ?passkey=niet|annuleer     ?terugzet=kapot     ?backup=fout
//   ?pauze=0   geen vertraging        ?alleenbackup=1   alleen de back-uppagina (instellingen na de installatie)
const q = new URLSearchParams(location.search);
const STAPPEN: WizardScherm[] = ['https', 'passkey', 'herstel-uitleg', 'toestemming', 'ai-uitleg', 'kind', 'backup', 'klaar'];
const stap = STAPPEN.find((s) => s === q.get('stap'));

const w: Partial<NepWizardOpties> = {};
const funnel = q.get('funnel');
if (funnel === 'ok' || funnel === 'fout' || funnel === 'herstelt' || funnel === 'wacht' || funnel === 'login' || funnel === 'blok') w.funnel = funnel;
const passkey = q.get('passkey');
if (passkey === 'niet' || passkey === 'annuleer') w.passkey = passkey;
if (q.get('terugzet') === 'kapot') w.terugzet = 'kapot';
if (q.get('backup') === 'fout') w.backup = 'fout';
const pauze = Number(q.get('pauze'));
if (q.has('pauze') && Number.isFinite(pauze)) w.pauzeMs = pauze;
// Begin je later, dan is het eerdere werk al gedaan.
const nr = stap ? STAPPEN.indexOf(stap) : 0;
const alleen = q.get('alleenbackup') === '1';
if (nr >= 1 || alleen) w.voor = { https: true, beheerder: nr >= 2 || alleen ? 'passkey' : 'geen' };
if (nr >= 1 || alleen) w.opVeiligAdres = true;

const o: Partial<NepOuderOpties> = { gezin: 'nieuw', ai: 'geen', pauzeMs: 60 };
if (nr >= 4 || alleen) o.ai = 'actief';
if (nr >= 6) o.gezin = 'bestaand';

const wizard = maakNepWizardApi(w);
const wortel = document.getElementById('app');
if (wortel) {
  render(
    <WizardApp
      wizard={wizard}
      ouder={maakNepOuderApi(o)}
      ga={() => wizard.zetOpVeiligAdres()}
      naarOuder={() => { location.href = '/ouder/'; }}
      {...(stap ? { begin: stap } : {})}
      {...(alleen ? { alleenBackup: true } : {})}
    />,
    wortel,
  );
}
