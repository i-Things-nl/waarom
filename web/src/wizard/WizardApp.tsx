import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { Gezin, NieuwKind, OuderApi } from '../gemeen/ouder-api.ts';
import type { WizardApi, WizardStand } from '../gemeen/wizard-api.ts';
import { AiLimiet, AiUitleg, LEGE_CONCEPT, Onboarding, Toestemming } from '../ouder/onboarding.tsx';
import { HerstelKaart, HerstelUitleg } from '../ouder/herstelkaart.tsx';
import { Balk, BackupPagina, HttpsStap, Klaar, PasskeyStap } from './stappen.tsx';

export type WizardScherm =
  | 'laden'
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
  laden: 1, https: 1, passkey: 2, 'herstel-uitleg': 3, 'herstel-kaart': 3, toestemming: 4, 'ai-uitleg': 4, 'ai-limiet': 4, kind: 5, backup: 6, klaar: 6, 'backup-pagina': 6,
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
  const volgende = () => void ververs().then(([s, g]) => zetScherm(startStap(s, g)));

  useEffect(() => {
    void ververs().then(([s, g]) => {
      if (p.alleenBackup) return zetScherm('backup-pagina');
      zetScherm(p.begin ?? startStap(s, g));
    });
  }, []);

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
