import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { Gezin, NieuwKind, OuderApi } from '../gemeen/ouder-api.ts';
import type { WizardApi, WizardStand } from '../gemeen/wizard-api.ts';
import { AiLimiet, AiUitleg, LEGE_CONCEPT, Onboarding, Toestemming } from '../ouder/onboarding.tsx';
import { HerstelKaart, HerstelUitleg } from '../ouder/herstelkaart.tsx';
import { Balk, BackupPagina, HttpsStap, Klaar, PasskeyStap } from './stappen.tsx';

export type WizardScherm =
  | 'laden'
  /** de installatie is al begonnen, maar deze browser is niet ingelogd (na terugzetten, nieuwe browser, verlopen sessie) */
  | 'inloggen'
  | 'laadfout'
  | 'https'
  | 'passkey'
  | 'herstel-uitleg'
  | 'herstel-kaart'
  | 'toestemming'
  | 'ai-uitleg'
  | 'ai-limiet'
  | 'kind'
  | 'backup'
  | 'klaar'
  | 'backup-pagina';

/** Welke stap hoort bij de staat van de installatie? De server bewaart de voortgang; herladen mag. */
export function startStap(s: WizardStand, g: Gezin | null): WizardScherm {
  if (s.https.status !== 'werkt' || !s.opVeiligAdres) return 'https';
  if (s.beheerder === 'geen') return 'passkey';
  if (!g) return 'herstel-uitleg';
  if (!g.herstelkaartBevestigd) return 'herstel-uitleg';
  if (!g.toestemmingVersie) return 'toestemming';
  if (g.ai.status === 'geen') return 'ai-uitleg';
  if (g.kinderen.length === 0) return 'kind';
  if (s.backup === 'open') return 'backup';
  return 'klaar';
}

const NUMMER: Record<WizardScherm, number> = {
  laden: 1, inloggen: 1, laadfout: 1, https: 1, passkey: 2, 'herstel-uitleg': 3, 'herstel-kaart': 3, toestemming: 4, 'ai-uitleg': 4, 'ai-limiet': 4, kind: 5, backup: 6, klaar: 6, 'backup-pagina': 6,
};

export interface WizardAppProps {
  wizard: WizardApi;
  ouder: OuderApi;
  /** naar het veilige adres gaan; de echte app navigeert, de nep verandert alleen de stand */
  ga: (adres: string) => void;
  /** naar de ouderomgeving */
  naarOuder: () => void;
  /** alleen een back-uppagina tonen (instellingen na de installatie) */
  alleenBackup?: boolean;
  /** vaste startstap voor de nep (?stap=) */
  begin?: WizardScherm;
}

export function WizardApp(p: WizardAppProps): JSX.Element {
  const [scherm, zetScherm] = useState<WizardScherm>('laden');
  const [stand, zetStand] = useState<WizardStand | null>(null);
  const [concept, zetConcept] = useState<NieuwKind>(LEGE_CONCEPT);
  const [kindStap, zetKindStap] = useState(1);

  const ververs = async (): Promise<[WizardStand, Gezin | null]> => {
    const s = await p.wizard.stand();
    zetStand(s);
    // pas na de beheerder bestaat er een gezin waar de ouder-API bij mag
    const g = s.https.status === 'werkt' && s.opVeiligAdres && s.beheerder !== 'geen' ? await p.ouder.gezin() : null;
    return [s, g];
  };
  // Geen sessie (401) of een fout van de server: een eigen scherm in plaats van eeuwig "Laden…".
  const naScherm = (f: (s: WizardStand, g: Gezin | null) => WizardScherm) =>
    void ververs().then(
      ([s, g]) => zetScherm(f(s, g)),
      (e: unknown) => zetScherm(e instanceof Error && e.name === 'NietIngelogd' ? 'inloggen' : 'laadfout'),
    );
  const volgende = () => naScherm(startStap);

  useEffect(() => {
    naScherm((s, g) => (p.alleenBackup ? 'backup-pagina' : (p.begin ?? startStap(s, g))));
  }, []);

  if (scherm === 'inloggen') {
    return (
      <div class="telefoon" data-testid="wizard-inloggen">
        <h1>Log eerst in</h1>
        <p class="uitleg">De installatie is al begonnen, maar deze browser is niet ingelogd. Dat gebeurt bijvoorbeeld na het terugzetten van een back-up op een nieuwe computer, of in een andere browser.</p>
        <section class="kaart">
          <b>Zo ga je verder</b>
          <ol class="uitleg" style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <li>Tik op “Inloggen” en log in met je passkey.</li>
            <li>Heb je geen passkey meer, bijvoorbeeld na het terugzetten? Kies daar “herstellen” en typ de herstelcode van je herstelkaart. Je maakt dan een nieuwe passkey.</li>
            <li>Kom daarna terug naar deze pagina en tik op “Opnieuw controleren”.</li>
          </ol>
        </section>
        <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <a class="hoofdknop" style={{ textAlign: 'center', textDecoration: 'none' }} href="/ouder/" data-testid="wizard-inloggen-ga">Inloggen</a>
          <button type="button" class="knop" data-testid="wizard-inloggen-opnieuw" onClick={() => { zetScherm('laden'); volgende(); }}>Opnieuw controleren</button>
        </div>
      </div>
    );
  }
  if (scherm === 'laadfout') {
    return (
      <div class="telefoon" data-testid="wizard-laadfout">
        <h1>Dit lukt nu niet</h1>
        <div class="waarsch" role="alert">Waarom kon de installatie niet laden. Meestal is de computer even bezig of is de verbinding weg.</div>
        <div style={{ marginTop: 'auto' }}>
          <button type="button" class="hoofdknop" data-testid="wizard-laadfout-opnieuw" onClick={() => { zetScherm('laden'); volgende(); }}>Opnieuw proberen</button>
        </div>
      </div>
    );
  }
  if (scherm === 'laden' || !stand) return <div class="telefoon" role="status">Laden…</div>;
  const nr = NUMMER[scherm];
  const inhoud = ((): JSX.Element => {
    switch (scherm) {
      case 'https':
        return <HttpsStap api={p.wizard} stand={stand.https} opVeiligAdres={stand.opVeiligAdres} installatiecode={stand.installatiecode} ga={(a) => { p.ga(a); volgende(); }} onKlaar={volgende} />;
      case 'passkey':
        return <PasskeyStap api={p.wizard} onKlaar={volgende} />;
      case 'herstel-uitleg':
        return (
          <>
            {stand.beheerder === 'herstelcode' && (
              <div class="waarsch wz-let-op" role="status" data-testid="herstelcode-inlog">Je logt in met de herstelcode op deze kaart. Verlies je hem, dan kom je niet meer binnen. De volgende keer dat je inlogt moet je een passkey maken, op een apparaat dat dat kan.</div>
            )}
            <HerstelUitleg aanbieder="Waarom" onVerder={() => zetScherm('herstel-kaart')} />
          </>
        );
      case 'herstel-kaart':
        return <HerstelKaart api={p.ouder} onKlaar={volgende} />;
      case 'toestemming':
        return <Toestemming api={p.ouder} onKlaar={volgende} />;
      case 'ai-uitleg':
        return <AiUitleg onVerder={() => zetScherm('ai-limiet')} />;
      case 'ai-limiet':
        return <AiLimiet api={p.ouder} onTerug={() => zetScherm('ai-uitleg')} onKlaar={volgende} />;
      case 'kind':
        return (
          <Onboarding
            api={p.ouder}
            stap={kindStap}
            concept={concept}
            zet={zetConcept}
            naar={zetKindStap}
            klaar={() => { zetConcept(LEGE_CONCEPT); zetKindStap(1); volgende(); }}
          />
        );
      case 'backup':
        return <BackupPagina api={p.wizard} wizard onKlaar={volgende} />;
      case 'backup-pagina':
        return <BackupPagina api={p.wizard} wizard={false} onKlaar={p.naarOuder} />;
      case 'klaar':
        return <Klaar adres={stand.https.status === 'werkt' ? stand.https.adres : null} heeftBackup={stand.backup === 'ingesteld'} onOpenOuder={() => void p.wizard.rondAf().then(p.naarOuder)} />;
      default:
        return <div class="telefoon" role="status">Laden…</div>;
    }
  })();

  return (
    <div class="wz">
      {scherm !== 'backup-pagina' && <Balk stap={nr} />}
      {inhoud}
    </div>
  );
}
