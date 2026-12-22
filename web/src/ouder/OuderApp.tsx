import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Gezin, NieuwKind, OuderApi } from '../gemeen/ouder-api.ts';
import type { PartnerAuthApi, PartnerInfo, SleutelApi } from '../gemeen/partner-api.ts';
import { Dashboard, Kopbalk } from './dashboard.tsx';
import { Gezinslaag, Proefgesprek, Volledig } from './gezinslaag.tsx';
import { Gesprek } from './gesprek.tsx';
import { Instellingen } from './instellingen.tsx';
import { Melding } from './melding.tsx';
import { MeldingenRegel, PushUitleg } from './meldingen.tsx';
import { AiLimiet, AiUitleg, LEGE_CONCEPT, Onboarding, Toestemming } from './onboarding.tsx';
import { PartnerPrivacy, PartnerSleutel, privacyVersie } from './privacy.tsx';
import { CheckMail, Email, Ingelogd, LinkFout, Voornaam, Welkom } from './partner.tsx';
import { HerstelKaart as ThuisHerstelKaart, HerstelUitleg as ThuisHerstelUitleg } from './herstelkaart.tsx';
import { HerstelKaart, HerstelUitleg, KaartInvoer, KaartKwijt, WachtOpBeheerder } from './sleutel.tsx';

type Scherm =
  | { s: 'welkom' }
  | { s: 'email'; modus: 'beginnen' | 'inloggen' }
  | { s: 'check-mail'; email: string }
  | { s: 'link-fout'; fout: 'verlopen' | 'gebruikt' | 'geblokkeerd' }
  | { s: 'ingelogd' }
  | { s: 'voornaam' }
  | { s: 'toestemming' }
  | { s: 'kind-toestemming' }
  | { s: 'ai-uitleg' }
  | { s: 'ai-limiet' }
  | { s: 'onboarding'; stap: number }
  | { s: 'kaart-invoer' }
  | { s: 'kaart-kwijt' }
  | { s: 'wacht-beheerder' }
  | { s: 'herstel-uitleg'; vernieuw?: boolean }
  | { s: 'herstel-kaart'; nieuw: boolean; vernieuw?: boolean }
  | { s: 'dashboard' }
  | { s: 'melding'; id: string }
  | { s: 'gesprek'; id: string }
  | { s: 'gezinslaag' }
  | { s: 'proef' }
  | { s: 'instructie'; van?: 'dashboard' }
  | { s: 'instellingen' }
  | { s: 'push' };

/** Partnermodus: inloggen met passkey of magic link, onder de naam van de partner. */
export interface PartnerContext {
  auth: PartnerAuthApi;
  sleutel: SleutelApi;
  info: PartnerInfo;
  /** wachttijd voor "Opnieuw sturen" in seconden */
  wachtS: number;
}

/** Wat de server en deze telefoon van de gezinssleutel weten (alleen in Partner). */
type SleutelStand = { opTelefoon: boolean; opServer: boolean };

/**
 * Eerste scherm volgens de stand van het gezin: toestemming → herstelkaart (Partner: S op deze telefoon, vóór het
 * eerste kind, want een tablet krijgt zijn sleutels van een telefoon) → AI → eerste kind → dashboard.
 */
function startScherm(g: Gezin, partner: boolean, sleutel: SleutelStand | null): Scherm {
  if (!g.toestemmingVersie) return { s: 'toestemming' };
  if (partner && sleutel && !sleutel.opTelefoon) {
    if (sleutel.opServer) return { s: 'kaart-invoer' };
    return g.ikBen.rol === 'beheerder' ? { s: 'herstel-uitleg' } : { s: 'wacht-beheerder' };
  }
  if (g.ai.status === 'geen') return { s: 'ai-uitleg' };
  if (g.kinderen.length === 0) return { s: 'onboarding', stap: 1 };
  return { s: 'dashboard' };
}

/** `koppelFout`: de ouder kwam van OpenRouter terug zonder gelukte koppeling; main.tsx geeft dat door. */
export function OuderApp(p: { api: OuderApi; koppelFout?: boolean; partner?: PartnerContext }): JSX.Element {
  const app = <OuderAppBinnen {...p} />;
  // In Partner tonen de privacyschermen de partner-verklaring met de gegevens van de beheerder.
  return p.partner ? (
    <PartnerPrivacy.Provider value={{ naam: p.partner.info.naam, ...(p.partner.info.privacy ? { gegevens: p.partner.info.privacy } : {}) }}>
      <PartnerSleutel.Provider value={p.partner.sleutel}>{app}</PartnerSleutel.Provider>
    </PartnerPrivacy.Provider>
  ) : (
    app
  );
}

function OuderAppBinnen({ api, koppelFout, partner }: { api: OuderApi; koppelFout?: boolean; partner?: PartnerContext }): JSX.Element {
  const [gezin, zetGezin] = useState<Gezin | null>(null);
  const [scherm, zetScherm] = useState<Scherm>(partner ? { s: 'welkom' } : { s: 'dashboard' });
  const [kindId, zetKindId] = useState<string | null>(null);
  const [concept, zetConcept] = useState<NieuwKind>(LEGE_CONCEPT);
  const [pushTeller, zetPushTeller] = useState(0);
  const [kindToestemming, zetKindToestemming] = useState<string | null>(null);
  const [startDaarna, zetStartDaarna] = useState(false);
  const aanbieder = partner?.info.naam ?? 'Waarom';

  // De stand van S op deze telefoon (alleen Partner; een verzorger krijgt S nooit en heeft hem niet nodig).
  const sleutelStand = useRef<SleutelStand | null>(null);
  const ververs = async () => {
    const g = await api.gezin();
    // Een verzorger krijgt S nooit; werd iemand later verzorger, dan gaat S van dit toestel af.
    if (partner && g.ikBen.rol === 'verzorger') await partner.sleutel.wisS().catch(() => undefined);
    sleutelStand.current = partner && g.ikBen.rol !== 'verzorger' ? await partner.sleutel.stand() : null;
    zetGezin(g);
    return g;
  };
  const naarStart = (g: Gezin) => {
    zetKindId((k) => k ?? g.kinderen[0]?.id ?? null);
    zetScherm(startScherm(g, Boolean(partner), sleutelStand.current));
  };

  useEffect(() => {
    void (async () => {
      // Partner: eerst de sessie. Zonder login halen we geen gezin op; het welkomstscherm blijft staan.
      if (partner && !(await partner.auth.sessie()).ingelogd) return;
      const g = await ververs();
      naarStart(g);
      // een tik op een pushmelding opent /ouder/#melding=<id>
      const m = /(?:^|[#&])melding=([^&]+)/.exec(location.hash);
      if (m?.[1] && g.kinderen.length > 0) {
        history.replaceState(null, '', location.pathname + location.search);
        zetScherm({ s: 'melding', id: decodeURIComponent(m[1]) });
      }
    })();
  }, []);

  // Terugkeer uit de mail (#inlog=…) of van OpenRouter (#oauth=…). Een hash gaat niet naar de server.
  useEffect(() => {
    if (!partner) return;
    const verwerk = () => {
      const h = new URLSearchParams(location.hash.slice(1));
      const token = h.get('inlog');
      const code = h.get('oauth');
      if (token === null && code === null) return;
      history.replaceState(null, '', location.pathname + location.search);
      if (token !== null) {
        void partner.auth.verifieerLink(token).then((u) => {
          if (!u.ok) return zetScherm({ s: 'link-fout', fout: u.fout });
          zetStartDaarna(u.nieuw);
          // nu er een sessie is, kan het gezin worden opgehaald
          void ververs().then(() => zetScherm({ s: 'ingelogd' }));
        });
      } else if (code !== null) {
        void partner.auth.rondOpenRouterAf(code).then((u) => {
          if (!u.ok) return zetScherm({ s: 'ai-uitleg' });
          zetScherm({ s: 'ai-limiet' });
        });
      }
    };
    verwerk();
    window.addEventListener('hashchange', verwerk);
    return () => window.removeEventListener('hashchange', verwerk);
  }, [partner]);

  if (partner) {
    switch (scherm.s) {
      case 'welkom':
        return <Welkom partner={partner.info} onBegin={() => zetScherm({ s: 'email', modus: 'beginnen' })} onInloggen={() => zetScherm({ s: 'email', modus: 'inloggen' })} />;
      case 'email':
        return <Email auth={partner.auth} modus={scherm.modus} onTerug={() => zetScherm({ s: 'welkom' })} onVerstuurd={(email) => zetScherm({ s: 'check-mail', email })} />;
      case 'check-mail':
        return <CheckMail auth={partner.auth} email={scherm.email} wachtS={partner.wachtS} onAnder={() => zetScherm({ s: 'email', modus: 'beginnen' })} />;
      case 'link-fout':
        return <LinkFout fout={scherm.fout} onNieuw={() => zetScherm({ s: 'email', modus: 'inloggen' })} />;
      case 'ingelogd':
        return <Ingelogd auth={partner.auth} onKlaar={() => (startDaarna ? zetScherm({ s: 'voornaam' }) : void ververs().then(naarStart))} />;
      default:
    }
  }
  if (!gezin) return <div class="telefoon" role="status">Laden…</div>;
  const kind = gezin.kinderen.find((k) => k.id === kindId) ?? gezin.kinderen[0] ?? null;
  const naarDashboard = () => void ververs().then(() => zetScherm({ s: 'dashboard' }));
  const naarKind = (id: string) => { zetKindId(id); zetScherm({ s: 'dashboard' }); };
  const verder = () => void ververs().then((g) => naarStart(g));
  const partnerInfo = partner ? { aanbieder } : {};
  const uitloggen = () => void api.uitloggen().catch(() => undefined).then(() => location.reload());

  switch (scherm.s) {
    case 'welkom':
    case 'email':
    case 'check-mail':
    case 'link-fout':
    case 'ingelogd':
      return <div />;
    case 'voornaam':
      return <Voornaam onKlaar={(naam) => void (naam ? api.zetNaam(naam) : Promise.resolve()).then(verder)} />;
    case 'toestemming':
      return <Toestemming api={api} {...partnerInfo} onKlaar={verder} />;
    case 'kind-toestemming':
      return <Toestemming api={api} {...partnerInfo} kind={{ bijnaam: concept.bijnaam.trim() }} onKlaar={() => { zetKindToestemming(privacyVersie(Boolean(partner))); zetScherm({ s: 'onboarding', stap: 2 }); }} />;
    case 'ai-uitleg':
      return (
        <AiUitleg
          {...partnerInfo}
          {...(gezin.kinderen.length > 0 ? { onTerug: naarDashboard } : {})}
          {...(koppelFout ? { koppelFout: true } : {})}
          onVerder={() => zetScherm({ s: 'ai-limiet' })}
        />
      );
    case 'ai-limiet':
      return <AiLimiet api={api} onTerug={() => zetScherm({ s: 'ai-uitleg' })} onKlaar={verder} />;
    case 'onboarding':
      return (
        <Onboarding
          api={api}
          stap={scherm.stap}
          concept={concept}
          zet={zetConcept}
          kindToestemming={kindToestemming}
          naar={(stap) => {
            // Partner: toestemming per kind (overdracht §8.7), zodra de bijnaam bekend is.
            if (partner && stap === 2 && scherm.stap === 1 && !kindToestemming) zetScherm({ s: 'kind-toestemming' });
            else zetScherm({ s: 'onboarding', stap });
          }}
          klaar={() => void ververs().then(async (g) => {
            zetConcept(LEGE_CONCEPT);
            zetKindToestemming(null);
            zetKindId(g.kinderen[g.kinderen.length - 1]?.id ?? null);
            // push-uitleg na de laatste onboardingstap, alleen als de meldingen nog uit staan
            const st = await api.meldingenStatus().catch(() => 'aan' as const);
            zetScherm(st === 'uit' ? { s: 'push' } : { s: 'dashboard' });
          })}
        />
      );
    case 'push':
      return <PushUitleg api={api} apparaatNaam={`Telefoon ${gezin.ikBen.naam}`} onKlaar={() => { zetPushTeller((n) => n + 1); naarDashboard(); }} />;
    case 'kaart-invoer':
      return partner ? <KaartInvoer sleutel={partner.sleutel} aanbieder={aanbieder} onKlaar={verder} onKwijt={() => zetScherm({ s: 'kaart-kwijt' })} onUitloggen={uitloggen} /> : <div />;
    case 'kaart-kwijt':
      return partner ? (
        <KaartKwijt
          aanbieder={aanbieder}
          beheerder={gezin.ikBen.rol === 'beheerder'}
          onTerug={() => (sleutelStand.current?.opTelefoon ? zetScherm({ s: 'instellingen' }) : zetScherm({ s: 'kaart-invoer' }))}
          onVernieuw={() => zetScherm({ s: 'herstel-uitleg', vernieuw: true })}
          onUitloggen={uitloggen}
        />
      ) : <div />;
    case 'wacht-beheerder':
      return <WachtOpBeheerder aanbieder={aanbieder} onUitloggen={uitloggen} />;
    case 'herstel-uitleg':
      return partner ? (
        <HerstelUitleg aanbieder={aanbieder} {...(scherm.vernieuw ? { onTerug: () => zetScherm({ s: 'kaart-kwijt' }) } : {})} onVerder={() => zetScherm({ s: 'herstel-kaart', nieuw: true, ...(scherm.vernieuw ? { vernieuw: true } : {}) })} />
      ) : (
        <ThuisHerstelUitleg aanbieder={aanbieder} {...(gezin.herstelkaartBevestigd ? { onTerug: naarDashboard } : {})} onVerder={() => zetScherm({ s: 'herstel-kaart', nieuw: true })} />
      );
    case 'herstel-kaart':
      return partner ? (
        <HerstelKaart sleutel={partner.sleutel} gezinsnaam={gezin.naam} nieuw={scherm.nieuw} {...(scherm.vernieuw ? { vernieuw: true } : {})} onKlaar={() => void ververs().then((g) => (scherm.nieuw ? naarStart(g) : naarDashboard()))} />
      ) : (
        <ThuisHerstelKaart api={api} onKlaar={naarDashboard} />
      );
    case 'gesprek':
      return kind ? <Gesprek api={api} kind={kind} id={scherm.id} onTerug={() => zetScherm({ s: 'dashboard' })} /> : <main class="telefoon">Geen kind.</main>;
    case 'melding':
      return <Melding api={api} id={scherm.id} onTerug={naarDashboard} />;
    case 'instellingen':
      return (
        <Instellingen
          api={api}
          gezinNaam={gezin.naam}
          rol={gezin.ikBen.rol}
          aanbieder={aanbieder}
          partner={Boolean(partner)}
          onHerstel={() => zetScherm(partner ? { s: 'herstel-kaart', nieuw: false } : { s: 'herstel-uitleg' })}
          {...(partner && gezin.ikBen.rol === 'beheerder' ? { onKaartVernieuw: () => zetScherm({ s: 'kaart-kwijt' }) } : {})}
          {...(partner ? { onPasskey: () => partner.auth.maakPasskey() } : {})}
          onUitloggen={uitloggen}
          onTerug={naarDashboard}
        />
      );
    case 'gezinslaag':
    case 'proef':
    case 'instructie': {
      if (!kind) return <main class="telefoon">Geen kind gekozen.</main>;
      const terugNaarLaag = () => zetScherm({ s: 'gezinslaag' });
      if (scherm.s === 'proef') return <Proefgesprek api={api} kind={kind} onTerug={terugNaarLaag} />;
      if (scherm.s === 'instructie') return <Volledig api={api} kind={kind} onTerug={scherm.van === 'dashboard' ? naarDashboard : terugNaarLaag} />;
      return <Gezinslaag api={api} kind={kind} onTerug={naarDashboard} onProef={() => zetScherm({ s: 'proef' })} onInstructie={() => zetScherm({ s: 'instructie' })} />;
    }
    case 'dashboard':
      if (!kind) return <main class="telefoon">Geen kind.</main>;
      return (
        <>
          <Kopbalk gezin={gezin} actief={kind.id} onKind={naarKind} onNieuwKind={() => { zetConcept(LEGE_CONCEPT); zetKindToestemming(null); zetScherm({ s: 'onboarding', stap: 1 }); }} onInstellingen={() => zetScherm({ s: 'instellingen' })} />
          <Dashboard
            api={api}
            gezin={gezin}
            kind={kind}
            onMelding={(id) => zetScherm({ s: 'melding', id })}
            onGesprek={(id) => zetScherm({ s: 'gesprek', id })}
            onGezinslaag={() => zetScherm({ s: 'gezinslaag' })}
            onInstructie={() => zetScherm({ s: 'instructie', van: 'dashboard' })}
            onAi={() => zetScherm({ s: 'ai-uitleg' })}
            onGezinVernieuw={() => void ververs()}
            naMelding={<MeldingenRegel api={api} ververs={pushTeller} rol={gezin.ikBen.rol} onAanzetten={() => zetScherm({ s: 'push' })} />}
          />
        </>
      );
  }
}
