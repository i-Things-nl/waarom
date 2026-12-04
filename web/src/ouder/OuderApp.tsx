import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { Gezin, NieuwKind, OuderApi } from '../gemeen/ouder-api.ts';
import { Dashboard, Kopbalk } from './dashboard.tsx';
import { Gezinslaag, Proefgesprek, Volledig } from './gezinslaag.tsx';
import { Gesprek } from './gesprek.tsx';
import { Instellingen } from './instellingen.tsx';
import { Melding } from './melding.tsx';
import { MeldingenRegel, PushUitleg } from './meldingen.tsx';
import { AiLimiet, AiUitleg, LEGE_CONCEPT, Onboarding, Toestemming } from './onboarding.tsx';

type Scherm =
  | { s: 'toestemming' }
  | { s: 'ai-uitleg' }
  | { s: 'ai-limiet' }
  | { s: 'onboarding'; stap: number }
  | { s: 'dashboard' }
  | { s: 'melding'; id: string }
  | { s: 'gesprek'; id: string }
  | { s: 'gezinslaag' }
  | { s: 'proef' }
  | { s: 'instructie' }
  | { s: 'instellingen' }
  | { s: 'push' };

/** Eerste scherm volgens de stand van het gezin: toestemming → AI → eerste kind → dashboard. */
function startScherm(g: Gezin): Scherm {
  if (!g.toestemmingVersie) return { s: 'toestemming' };
  if (g.ai.status === 'geen') return { s: 'ai-uitleg' };
  if (g.kinderen.length === 0) return { s: 'onboarding', stap: 1 };
  return { s: 'dashboard' };
}

/** `koppelFout`: de ouder kwam van OpenRouter terug zonder gelukte koppeling; main.tsx geeft dat door. */
export function OuderApp({ api, koppelFout }: { api: OuderApi; koppelFout?: boolean }): JSX.Element {
  const [gezin, zetGezin] = useState<Gezin | null>(null);
  const [scherm, zetScherm] = useState<Scherm>({ s: 'dashboard' });
  const [kindId, zetKindId] = useState<string | null>(null);
  const [concept, zetConcept] = useState<NieuwKind>(LEGE_CONCEPT);
  const [pushTeller, zetPushTeller] = useState(0);

  const ververs = () => api.gezin().then((g) => { zetGezin(g); return g; });
  useEffect(() => {
    void ververs().then((g) => {
      zetScherm(startScherm(g));
      zetKindId(g.kinderen[0]?.id ?? null);
      // een tik op een pushmelding opent /ouder/#melding=<id>
      const m = /(?:^|[#&])melding=([^&]+)/.exec(location.hash);
      if (m?.[1] && g.kinderen.length > 0) {
        history.replaceState(null, '', location.pathname + location.search);
        zetScherm({ s: 'melding', id: decodeURIComponent(m[1]) });
      }
    });
  }, []);

  if (!gezin) return <div class="telefoon" role="status">Laden…</div>;
  const kind = gezin.kinderen.find((k) => k.id === kindId) ?? gezin.kinderen[0] ?? null;
  const naarDashboard = () => void ververs().then(() => zetScherm({ s: 'dashboard' }));
  const naarKind = (id: string) => { zetKindId(id); zetScherm({ s: 'dashboard' }); };

  switch (scherm.s) {
    case 'toestemming':
      return <Toestemming api={api} onKlaar={() => void ververs().then((g) => zetScherm(startScherm(g)))} />;
    case 'ai-uitleg':
      return <AiUitleg {...(gezin.kinderen.length > 0 ? { onTerug: naarDashboard } : {})} {...(koppelFout ? { koppelFout: true } : {})} onVerder={() => zetScherm({ s: 'ai-limiet' })} />;
    case 'ai-limiet':
      return <AiLimiet api={api} onTerug={() => zetScherm({ s: 'ai-uitleg' })} onKlaar={() => void ververs().then((g) => zetScherm(startScherm(g)))} />;
    case 'onboarding':
      return (
        <Onboarding
          api={api}
          stap={scherm.stap}
          concept={concept}
          zet={zetConcept}
          naar={(stap) => zetScherm({ s: 'onboarding', stap })}
          klaar={() => void ververs().then(async (g) => {
            zetConcept(LEGE_CONCEPT);
            zetKindId(g.kinderen[g.kinderen.length - 1]?.id ?? null);
            // push-uitleg na de laatste onboardingstap, alleen als de meldingen nog uit staan
            const st = await api.meldingenStatus().catch(() => 'aan' as const);
            zetScherm(st === 'uit' ? { s: 'push' } : { s: 'dashboard' });
          })}
        />
      );
    case 'push':
      return <PushUitleg api={api} apparaatNaam={`Telefoon ${gezin.ikBen.naam}`} onKlaar={() => { zetPushTeller((n) => n + 1); naarDashboard(); }} />;
    case 'gesprek':
      return kind ? <Gesprek api={api} kind={kind} id={scherm.id} onTerug={() => zetScherm({ s: 'dashboard' })} /> : <main class="telefoon">Geen kind.</main>;
    case 'melding':
      return <Melding api={api} id={scherm.id} onTerug={naarDashboard} />;
    case 'instellingen':
      return <Instellingen api={api} gezinNaam={gezin.naam} rol={gezin.ikBen.rol} onTerug={naarDashboard} />;
    case 'gezinslaag':
    case 'proef':
    case 'instructie': {
      if (!kind) return <main class="telefoon">Geen kind gekozen.</main>;
      const terugNaarLaag = () => zetScherm({ s: 'gezinslaag' });
      if (scherm.s === 'proef') return <Proefgesprek api={api} kind={kind} onTerug={terugNaarLaag} />;
      if (scherm.s === 'instructie') return <Volledig api={api} kind={kind} onTerug={terugNaarLaag} />;
      return <Gezinslaag api={api} kind={kind} onTerug={naarDashboard} onProef={() => zetScherm({ s: 'proef' })} onInstructie={() => zetScherm({ s: 'instructie' })} />;
    }
    case 'dashboard':
      if (!kind) return <main class="telefoon">Geen kind.</main>;
      return (
        <>
          <Kopbalk gezin={gezin} actief={kind.id} onKind={naarKind} onNieuwKind={() => { zetConcept(LEGE_CONCEPT); zetScherm({ s: 'onboarding', stap: 1 }); }} onInstellingen={() => zetScherm({ s: 'instellingen' })} />
          <Dashboard
            api={api}
            gezin={gezin}
            kind={kind}
            onMelding={(id) => zetScherm({ s: 'melding', id })}
            onGesprek={(id) => zetScherm({ s: 'gesprek', id })}
            onGezinslaag={() => zetScherm({ s: 'gezinslaag' })}
            onAi={() => zetScherm({ s: 'ai-uitleg' })}
            onGezinVernieuw={() => void ververs()}
            naMelding={<MeldingenRegel api={api} ververs={pushTeller} rol={gezin.ikBen.rol} onAanzetten={() => zetScherm({ s: 'push' })} />}
          />
        </>
      );
  }
}
