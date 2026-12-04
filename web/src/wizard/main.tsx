import { render } from 'preact';
import type { NepOuderOpties } from '../gemeen/nep-ouder-api.ts';
import type { NepWizardOpties } from '../gemeen/nep-wizard-api.ts';
import './wizard.css';
import { WizardApp, type WizardScherm } from './WizardApp.tsx';

// Tot de echte server (M5) er is: nep-API's, gestuurd met queryparameters:
//   ?stap=https|passkey|herstel-uitleg|toestemming|ai-uitleg|kind|backup|klaar  begin midden in de wizard
//   ?funnel=ok|fout|herstelt|wacht|login|blok|goedkeuren|https-uit     ?passkey=niet|annuleer     ?terugzet=kapot     ?backup=fout
//   ?sessie=uit   deze browser is niet ingelogd (na terugzetten)    ?pauze=0   geen vertraging        ?alleenbackup=1   alleen de back-uppagina (instellingen na de installatie)
const q = new URLSearchParams(location.search);
const STAPPEN: WizardScherm[] = ['https', 'passkey', 'herstel-uitleg', 'toestemming', 'ai-uitleg', 'kind', 'backup', 'klaar'];
const stap = STAPPEN.find((s) => s === q.get('stap'));

const w: Partial<NepWizardOpties> = {};
const funnel = q.get('funnel');
if (funnel === 'ok' || funnel === 'fout' || funnel === 'herstelt' || funnel === 'wacht' || funnel === 'login' || funnel === 'blok' || funnel === 'goedkeuren' || funnel === 'https-uit') w.funnel = funnel;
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
if (nr >= 5) o.gezin = 'bestaand';

async function metNepApi() {
  // De nep zit alleen in dev en de testbouw (__NEP__, review-r2): de productiebundel heeft hem niet.
  const [{ maakNepOuderApi }, { maakNepWizardApi }] = await Promise.all([import('../gemeen/nep-ouder-api.ts'), import('../gemeen/nep-wizard-api.ts')]);
  const wizard = maakNepWizardApi(w);
  const ouder = maakNepOuderApi(o);
  // ?sessie=uit: deze browser is niet ingelogd; het eerste antwoord van de ouder-API is dan een 401
  let ingelogd = q.get('sessie') !== 'uit';
  const gezinNep = ouder.gezin.bind(ouder);
  ouder.gezin = async () => {
    if (!ingelogd) {
      ingelogd = true; // na "Opnieuw controleren" is de ouder ingelogd
      throw Object.assign(new Error('niet ingelogd'), { name: 'NietIngelogd' });
    }
    return gezinNep();
  };
  const wortel = document.getElementById('app');
  if (wortel) {
    render(
      <WizardApp
        wizard={wizard}
        ouder={ouder}
        ga={() => wizard.zetOpVeiligAdres()}
        naarOuder={() => { location.href = '/ouder/'; }}
        {...(stap ? { begin: stap } : {})}
        {...(alleen ? { alleenBackup: true } : {})}
      />,
      wortel,
    );
  }
}

// De echte server (M5), tenzij een nep-parameter hierboven is meegegeven (alleen dev en testbouw).
const NEP_PARAMS = ['nep', 'sessie', 'stap', 'funnel', 'passkey', 'terugzet', 'backup', 'pauze'];
const metNep = __NEP__ && NEP_PARAMS.some((p) => q.has(p));

async function metServer() {
  const [{ maakServerWizardApi }, { maakServerOuderApi, verwerkAiTerugkeer }] = await Promise.all([import('../gemeen/server-wizard-api.ts'), import('../gemeen/server-ouder-api.ts')]);
  // Terug van OpenRouter na "AI koppelen" (stap 4): eerst afronden, dan kiest de wizard zelf de volgende stap.
  await verwerkAiTerugkeer();
  const wortel = document.getElementById('app');
  if (wortel) {
    render(
      <WizardApp
        wizard={maakServerWizardApi()}
        ouder={maakServerOuderApi()}
        // Van het LAN-adres naar het veilige adres; daar gaat de wizard verder (de server weet de stand).
        ga={(adres) => location.assign(`${adres}/wizard/`)}
        naarOuder={() => { location.href = '/ouder/'; }}
        {...(alleen ? { alleenBackup: true } : {})}
      />,
      wortel,
    );
  }
}

if (metNep) void metNepApi();
else void metServer();
