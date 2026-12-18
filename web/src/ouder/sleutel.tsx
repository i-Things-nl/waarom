import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { SleutelApi } from '../gemeen/partner-api.ts';
import { Bovenrij, Qr } from './onderdelen.tsx';

// De gezinssleutel in Partner (M7 punt 4A): S ontstaat op de telefoon van de beheerder, staat daarna op de telefoons
// van de ouders en op de herstelkaart, en komt nooit op een tablet of bij de server (die krijgt alleen pk).

/** Stap 1 van de herstelkaart: "kwijt is kwijt" vóór de kaart wordt getoond. */
export function HerstelUitleg(p: { aanbieder: string; onTerug?: () => void; onVerder: () => void }): JSX.Element {
  const [begrepen, zetBegrepen] = useState(false);
  return (
    <div class="telefoon" data-testid="scherm-herstel-uitleg">
      {p.onTerug && <Bovenrij onTerug={p.onTerug} tekst="Herstelkaart" />}
      <h1>Bewaar je herstelkaart goed</h1>
      <p class="uitleg">Je gesprekken staan versleuteld. {p.aanbieder} kan ze niet lezen en dus ook niet terughalen. <b>Raak je alle apparaten kwijt, dan is alleen deze kaart je herstel.</b></p>
      <div class="waarsch" style={{ fontSize: '20px', fontWeight: 700, textAlign: 'center' }} data-testid="kwijt-is-kwijt">Kwijt is kwijt.</div>
      <label class="schakel">
        <input type="checkbox" checked={begrepen} onChange={(e) => zetBegrepen(e.currentTarget.checked)} data-testid="vink-kwijt" />
        <span>Ik begrijp dat {p.aanbieder} mijn gesprekken niet kan terughalen.</span>
      </label>
      <div style={{ marginTop: 'auto' }}>
        <button type="button" class="hoofdknop" disabled={!begrepen} data-testid="herstel-verder" onClick={p.onVerder}>Toon mijn herstelkaart</button>
      </div>
    </div>
  );
}

/**
 * De kaart (printbaar) met een controle. `nieuw`: S is net gemaakt en wordt pas bewaard (en pk pas bij de server gezet)
 * nadat de ouder groep 3 en 6 goed overtypte. Zonder `nieuw`: de bestaande kaart opnieuw tonen; er komt nooit een
 * nieuwe S bij het bekijken. Geen kopieerknop.
 */
export function HerstelKaart(p: { sleutel: SleutelApi; gezinsnaam: string; nieuw: boolean; vernieuw?: boolean; onKlaar: () => void }): JSX.Element {
  const [groepen, zetGroepen] = useState<string[] | null>(null);
  const [g3, zetG3] = useState('');
  const [g6, zetG6] = useState('');
  const [fout, zetFout] = useState<string | null>(null);
  const [bezig, zetBezig] = useState(false);
  const [leeg, zetLeeg] = useState(false);
  useEffect(() => {
    void (p.nieuw ? p.sleutel.nieuweKaart().then((k) => k.groepen) : p.sleutel.bestaandeKaart()).then((g) => (g ? zetGroepen(g) : zetLeeg(true)));
  }, [p.sleutel, p.nieuw]);
  if (leeg) return <div class="telefoon" role="alert" data-testid="geen-kaart">Op deze telefoon staat geen herstelkaart. Typ hem in via het inlogscherm.</div>;
  if (!groepen) return <div class="telefoon" role="status">Laden…</div>;
  const goed = (i: number, w: string) => w.trim().toUpperCase().replace(/\s/g, '') === groepen[i];
  const controleer = () => {
    if (!(goed(2, g3) && goed(5, g6))) return zetFout('Dat klopt niet met de kaart. Kijk nog eens goed.');
    if (!p.nieuw) return p.onKlaar();
    zetBezig(true);
    (p.vernieuw ? p.sleutel.bewaarVernieuwdeS().then(() => undefined) : p.sleutel.bewaarNieuweS()).then(
      () => {
        void p.sleutel.vraagBlijvendeOpslag();
        p.onKlaar();
      },
      (e: unknown) => {
        zetBezig(false);
        zetFout(e instanceof Error && e.message ? e.message : 'Opslaan lukte niet. Probeer het nog eens.');
      },
    );
  };
  return (
    <div class="telefoon" data-testid="scherm-herstelkaart">
      <section class="kaart herstelkaart" data-testid="kaart">
        <b style={{ fontSize: '17px' }}>Herstelkaart Waarom · {p.gezinsnaam}</b>
        <div class="sleutel" data-testid="herstelsleutel" aria-label="Herstelsleutel">
          {groepen.map((g, i) => <span key={i}>{g}</span>)}
        </div>
        <Qr code={groepen.join('')} />
        <span class="klein">Bewaar op een veilige plek, niet bij je telefoon. Geef hem niemand.</span>
      </section>
      <div class="rij noprint">
        <button type="button" class="hoofdknop" data-testid="print" onClick={() => window.print()}>Afdrukken</button>
        <button type="button" class="knop" style={{ flex: 'none' }} data-testid="bewaar-pdf" onClick={() => window.print()}>Bewaar als pdf</button>
      </div>
      <section class="kaart noprint">
        <b>Controleer je kaart</b>
        <span class="klein">Typ de 4 tekens van groep 3 en groep 6 over. Het kleine nummer op de kaart staat voor de groep.</span>
        <div class="veld"><label for="g3">Groep 3</label><input id="g3" type="text" autoComplete="off" autoCapitalize="characters" maxLength={5} data-testid="groep3" value={g3} onInput={(e) => { zetG3(e.currentTarget.value); zetFout(null); }} /></div>
        <div class="veld"><label for="g6">Groep 6</label><input id="g6" type="text" autoComplete="off" autoCapitalize="characters" maxLength={5} data-testid="groep6" value={g6} onInput={(e) => { zetG6(e.currentTarget.value); zetFout(null); }} /></div>
        {fout && <div class="fout" role="alert" data-testid="herstel-fout">{fout}</div>}
        <button type="button" class="hoofdknop" disabled={!g3.trim() || !g6.trim() || bezig} data-testid="bewaard-kaart" onClick={controleer}>{p.nieuw ? 'Ik heb hem bewaard' : 'Klaar'}</button>
      </section>
    </div>
  );
}

/** Tweede telefoon: de herstelkaart intypen. De app controleert dat hij bij dit gezin hoort (pk). */
export function KaartInvoer(p: { sleutel: SleutelApi; aanbieder: string; onKlaar: () => void; onUit?: () => void; onKwijt?: () => void; onUitloggen?: () => void }): JSX.Element {
  const [tekst, zetTekst] = useState('');
  const [fout, zetFout] = useState<string | null>(null);
  const [bezig, zetBezig] = useState(false);
  const ga = () => {
    zetBezig(true);
    p.sleutel.voerKaartIn(tekst).then(
      (u) => {
        zetBezig(false);
        if (u === 'ok') return p.onKlaar();
        zetFout(
          u === 'ongeldig'
            ? 'Dat is geen herstelkaart. Typ alle 8 groepen van 4 tekens (hoofdletters en cijfers).'
            : u === 'andere-kaart'
              ? 'Deze kaart hoort niet bij dit gezin. Kijk of je de goede kaart hebt.'
              : 'Dit gezin heeft nog geen herstelkaart. Vraag de beheerder.',
        );
      },
      () => {
        zetBezig(false);
        zetFout('Controleren lukte niet. Probeer het nog eens.');
      },
    );
  };
  return (
    <div class="telefoon" data-testid="scherm-kaart-invoer">
      <h1>Typ je herstelkaart</h1>
      <p class="uitleg">Zonder de kaart op deze telefoon kun je de gesprekken, meldingen en back-ups van {p.aanbieder} niet lezen. De kaart gaat nergens heen: hij blijft op deze telefoon.</p>
      <div class="veld">
        <label for="kaart-tekst">Herstelkaart (8 groepen van 4)</label>
        <input id="kaart-tekst" type="text" autoComplete="off" autoCapitalize="characters" spellcheck={false} data-testid="kaart-tekst" value={tekst} onInput={(e) => { zetTekst(e.currentTarget.value); zetFout(null); }} />
      </div>
      {fout && <div class="fout" role="alert" data-testid="kaart-fout">{fout}</div>}
      <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <button type="button" class="hoofdknop" disabled={tekst.trim().length < 8 || bezig} data-testid="kaart-ok" onClick={ga}>Controleren</button>
        {p.onUit && <button type="button" class="knop" data-testid="kaart-later" onClick={p.onUit}>Later</button>}
        {p.onKwijt && <button type="button" class="knop" data-testid="kaart-kwijt" onClick={p.onKwijt}>Ik heb mijn herstelkaart niet</button>}
        {p.onUitloggen && <button type="button" class="knop" data-testid="kaart-uitloggen" onClick={p.onUitloggen}>Uitloggen</button>}
      </div>
    </div>
  );
}

/**
 * Herstelkaart kwijt. Eerst de zachte weg (een andere telefoon die nog werkt toont de kaart), dan voor de beheerder
 * een nieuwe kaart met duidelijke gevolgen. Een ouder of verzorger kan dat niet zelf: die vraagt het de beheerder.
 */
export function KaartKwijt(p: { aanbieder: string; beheerder: boolean; onTerug: () => void; onVernieuw: () => void; onUitloggen: () => void }): JSX.Element {
  const [begrepen, zetBegrepen] = useState(false);
  return (
    <div class="telefoon" data-testid="scherm-kaart-kwijt">
      <Bovenrij onTerug={p.onTerug} tekst="Herstelkaart" />
      <h1>Herstelkaart kwijt?</h1>
      <section class="kaart">
        <b>Werkt Waarom nog op een andere telefoon?</b>
        <span class="klein">Van jou of van een andere ouder in je gezin: open daar <b>Instellingen → Herstelkaart bekijken</b>. Daar staat je kaart. Typ hem hier over.</span>
      </section>
      {p.beheerder ? (
        <section class="kaart" data-testid="vernieuw-blok">
          <b>Geen telefoon meer? Maak een nieuwe herstelkaart</b>
          <span class="klein">Je kunt daarna gewoon verder, maar:</span>
          <ul class="punten klein">
            <li>Oude meldingen en back-ups van gesprekken kun je niet meer lezen. {p.aanbieder} kan ze ook niet terughalen.</li>
            <li>Alle tablets worden ontkoppeld. Koppel ze daarna opnieuw met een QR-code.</li>
            <li>Andere ouders typen de nieuwe kaart in op hun telefoon.</li>
            <li>Iedereen in je gezin krijgt hier bericht van.</li>
          </ul>
          <label class="schakel">
            <input type="checkbox" checked={begrepen} onChange={(e) => zetBegrepen(e.currentTarget.checked)} data-testid="vink-vernieuw" />
            <span>Ik begrijp dat oude meldingen en back-ups weg zijn.</span>
          </label>
          <button type="button" class="hoofdknop" disabled={!begrepen} data-testid="vernieuw-kaart" onClick={p.onVernieuw}>Nieuwe herstelkaart maken</button>
        </section>
      ) : (
        <section class="kaart" data-testid="vraag-beheerder">
          <b>Vraag de beheerder van je gezin</b>
          <span class="klein">Alleen de beheerder kan een nieuwe herstelkaart maken. Daarna typ jij die nieuwe kaart hier in.</span>
        </section>
      )}
      <div style={{ marginTop: 'auto' }}>
        <button type="button" class="knop" data-testid="kwijt-uitloggen" onClick={p.onUitloggen}>Uitloggen</button>
      </div>
    </div>
  );
}

/** Een ouder (geen beheerder) kan niet zelf een kaart maken: de beheerder moet eerst beginnen. */
export function WachtOpBeheerder(p: { aanbieder: string; onUitloggen?: () => void }): JSX.Element {
  return (
    <div class="telefoon" data-testid="scherm-wacht-beheerder">
      <h1>Even wachten</h1>
      <p class="uitleg">De beheerder van dit gezin moet eerst de herstelkaart maken. Daarna kun je verder. Vraag het aan de beheerder, of kom later terug.</p>
      <span class="klein">{p.aanbieder}</span>
      {p.onUitloggen && <div style={{ marginTop: 'auto' }}><button type="button" class="knop" data-testid="wacht-uitloggen" onClick={p.onUitloggen}>Uitloggen</button></div>}
    </div>
  );
}

