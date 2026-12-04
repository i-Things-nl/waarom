import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { PartnerAuthApi, PartnerInfo } from '../gemeen/partner-api.ts';
import { Entree } from './entree.tsx';
import { Bovenrij, Symbool } from './onderdelen.tsx';
import { PrivacyPagina } from './privacy.tsx';
import { DemoMelding, WaarStaatWat } from './waar-staat-wat.tsx';

/** Partnernaam en -logo staan alleen op ouderschermen en in e-mails; nooit op kindschermen. */
export function PartnerMerk({ partner }: { partner: PartnerInfo }): JSX.Element {
  return (
    <div class="rij" data-testid="partner-merk" style={{ gap: '10px' }}>
      {partner.logo ? <img src={partner.logo} alt="" height="28" /> : <Symbool />}
      <span class="klein" style={{ fontWeight: 600, color: 'var(--o-tekst)' }}>{partner.naam}</span>
    </div>
  );
}

export function Welkom(p: { partner: PartnerInfo; onBegin: () => void; onInloggen: () => void }): JSX.Element {
  // De hele privacyverklaring is hier al te lezen, vóór het inloggen.
  const [privacy, zetPrivacy] = useState(false);
  if (privacy) return <PrivacyPagina welke="ouders" onTerug={() => zetPrivacy(false)} />;
  return (
    <Entree testid="scherm-welkom">
      <PartnerMerk partner={p.partner} />
      <DemoMelding partner={p.partner} />
      <h1>Waarom: vragen stellen aan een computer, samen met je kind</h1>
      <ul class="punten">
        <li>Een computerprogramma, geen vriendje.</li>
        <li>Jij bepaalt hoeveel, wanneer en waarover.</li>
        <li>Je betaalt zelf voor de AI, via je eigen account.</li>
      </ul>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <button type="button" class="hoofdknop" data-testid="beginnen" onClick={p.onBegin}>Beginnen</button>
        <button type="button" class="knop" data-testid="heb-account" onClick={p.onInloggen}>Ik heb al een account</button>
      </div>
      <WaarStaatWat partner={p.partner} onPrivacy={() => { zetPrivacy(true); window.scrollTo(0, 0); }} />
    </Entree>
  );
}

/** E-mail invullen (registreren én inloggen): geen wachtwoord; het antwoord is altijd hetzelfde. */
export function Email(p: { auth: PartnerAuthApi; modus: 'beginnen' | 'inloggen'; onTerug: () => void; onVerstuurd: (email: string) => void }): JSX.Element {
  const [email, zetEmail] = useState('');
  const [fout, zetFout] = useState<string | null>(null);
  const [bezig, zetBezig] = useState(false);
  const [passkeyFout, zetPasskeyFout] = useState(false);
  const geldig = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const stuur = () => {
    zetBezig(true);
    zetFout(null);
    void p.auth.vraagLink(email.trim()).then((u) => {
      zetBezig(false);
      if (u.ok) p.onVerstuurd(email.trim());
      else zetFout(`Even wachten. Je kunt over ${u.opnieuwOverS === 60 ? '1 minuut' : `${u.opnieuwOverS} seconden`} opnieuw een link vragen.`);
    });
  };
  return (
    <Entree testid="scherm-email">
      <Bovenrij onTerug={p.onTerug} tekst={p.modus === 'beginnen' ? 'Beginnen' : ''} />
      <h1>{p.modus === 'beginnen' ? 'Wat is je e-mailadres?' : 'Inloggen'}</h1>
      {p.modus === 'inloggen' && (
        <>
          <button type="button" class="hoofdknop" data-testid="login-passkey" onClick={() => void p.auth.loginMetPasskey().then((u) => { if (u.ok) location.reload(); else zetPasskeyFout(true); })}>Inloggen met passkey</button>
          {passkeyFout && <div class="waarsch" role="alert" data-testid="passkey-mislukt">Dit lukte niet met een passkey. Je kunt altijd een inloglink gebruiken.</div>}
          <div class="of">of</div>
        </>
      )}
      <div class="veld">
        <label for="email">E-mailadres</label>
        <input id="email" type="email" inputMode="email" autoComplete="email" data-testid="email" value={email} onInput={(e) => zetEmail(e.currentTarget.value)} />
        <span class="klein">We sturen een link naar dit adres. Geen wachtwoord nodig.</span>
      </div>
      {fout && <div class="fout" role="alert" data-testid="link-te-vaak">{fout}</div>}
      <div style={{ marginTop: 'auto' }}>
        <button type="button" class="hoofdknop" disabled={!geldig || bezig} data-testid="stuur-link" onClick={stuur}>Stuur me een inloglink</button>
      </div>
    </Entree>
  );
}

export function CheckMail(p: { auth: PartnerAuthApi; email: string; wachtS: number; onAnder: () => void }): JSX.Element {
  const [rest, zetRest] = useState(p.wachtS);
  const [opnieuw, zetOpnieuw] = useState(false);
  useEffect(() => {
    if (rest <= 0) return;
    const t = setTimeout(() => zetRest(rest - 1), 1000);
    return () => clearTimeout(t);
  }, [rest]);
  return (
    <Entree testid="scherm-check-mail">
      <h1>Check je mail</h1>
      <div class="kaart">
        {/* Altijd dezelfde tekst, ook voor een onbekend adres: geen "bestaat al" of "onbekend". */}
        <span data-testid="mail-uitleg">Als dit adres bekend is, ontvang je binnen een paar minuten een link op <b>{p.email}</b>.</span>
        <span class="klein">De link werkt 15 minuten en maar één keer.</span>
      </div>
      <span class="klein">Niets ontvangen?</span>
      <button type="button" class="knop" disabled={rest > 0} data-testid="opnieuw-sturen" onClick={() => void p.auth.vraagLink(p.email).then(() => { zetOpnieuw(true); zetRest(p.wachtS); })}>
        {rest > 0 ? `Opnieuw sturen (${rest} s)` : 'Opnieuw sturen'}
      </button>
      {opnieuw && <span class="klein" role="status" data-testid="opnieuw-verstuurd">Gedaan. Als dit adres bekend is, ontvang je weer een link.</span>}
      <span class="klein">Verkeerd adres?</span>
      <button type="button" class="knop" data-testid="ander-adres" onClick={p.onAnder}>Ander adres</button>
    </Entree>
  );
}

export function LinkFout(p: { fout: 'verlopen' | 'gebruikt' | 'geblokkeerd'; onNieuw: () => void }): JSX.Element {
  return (
    <Entree testid="scherm-link-fout">
      <h1>{p.fout === 'geblokkeerd' ? 'Je kunt nu niet inloggen' : 'Deze link werkt niet meer'}</h1>
      <p class="uitleg" data-testid="link-fout-tekst">
        {p.fout === 'geblokkeerd'
          ? 'Dit gezin is geblokkeerd. Een nieuwe link helpt niet: neem contact op met je bibliotheek of gemeente.'
          : p.fout === 'gebruikt' ? 'Deze link is al gebruikt. Vraag een nieuwe aan.' : 'Deze link werkt niet meer. Vraag een nieuwe aan.'}
      </p>
      {p.fout !== 'geblokkeerd' && (
        <div style={{ marginTop: 'auto' }}>
          <button type="button" class="hoofdknop" data-testid="nieuwe-link" onClick={p.onNieuw}>Nieuwe link vragen</button>
        </div>
      )}
    </Entree>
  );
}

/** Na de link: ingelogd, en een passkey aanbieden zodat de volgende keer geen link nodig is. */
export function Ingelogd(p: { auth: PartnerAuthApi; onKlaar: () => void }): JSX.Element {
  const [mislukt, zetMislukt] = useState(false);
  return (
    <Entree testid="scherm-ingelogd">
      <h1>Je bent ingelogd</h1>
      <p class="uitleg">Maak een passkey. Daarmee log je de volgende keer in met je vingerafdruk of gezicht, zonder link.</p>
      {mislukt && (
        <div class="waarsch" role="alert" data-testid="passkey-niet">Een passkey lukt niet op dit apparaat. Dat geeft niet: je kunt altijd een inloglink gebruiken.</div>
      )}
      <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {mislukt ? (
          <button type="button" class="hoofdknop" data-testid="passkey-verder" onClick={p.onKlaar}>Verder</button>
        ) : (
          <>
            <button type="button" class="hoofdknop" data-testid="passkey-doen" onClick={() => void p.auth.maakPasskey().then((u) => { if (u.ok) p.onKlaar(); else zetMislukt(true); })}>Doen</button>
            <button type="button" class="knop" data-testid="passkey-later" onClick={p.onKlaar}>Later</button>
          </>
        )}
      </div>
    </Entree>
  );
}

export function Voornaam(p: { onKlaar: (naam: string) => void }): JSX.Element {
  const [naam, zetNaam] = useState('');
  return (
    <div class="telefoon" data-testid="scherm-voornaam">
      <h1>Hoe heet je?</h1>
      <div class="veld">
        <label for="voornaam">Voornaam (niet verplicht)</label>
        <input id="voornaam" type="text" maxLength={20} autoComplete="given-name" data-testid="voornaam" value={naam} onInput={(e) => zetNaam(e.currentTarget.value)} />
        <span class="klein">Alleen zichtbaar voor je gezin, bijvoorbeeld bij “Mama zette de tijden…”.</span>
      </div>
      <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <button type="button" class="hoofdknop" data-testid="voornaam-verder" onClick={() => p.onKlaar(naam.trim())}>Verder</button>
      </div>
    </div>
  );
}
