import type { JSX } from 'preact';
import { PRIVACY_VERSIE, PrivacyPagina, privacyVersie, type PrivacyKeuze } from './privacy.tsx';
import { useEffect, useState } from 'preact/hooks';
import type { Leeftijdsgroep } from '../gemeen/api.ts';
import type { NieuwKind, OuderApi } from '../gemeen/ouder-api.ts';
import { aanbevolenVragenPerDag, vragenPerDagTekst } from '../gemeen/ouder-regels.ts';
import { Bovenrij, Keuzes, Radios, Voortgang } from './onderdelen.tsx';
import { KoppelBlok } from './koppelblok.tsx';

export { PRIVACY_VERSIE };

export const LEGE_CONCEPT: NieuwKind = {
  bijnaam: '',
  groep: '6-8',
  ouders: '',
  vragenPerDag: 5,
  maxPerMaandEuro: 5,
  tijden: { doordeweeks: ['15:00', '18:30'], weekend: ['09:00', '18:30'], leermodusAltijd: true },
  stem: 'nl_NL-pim-medium',
};

/** Toestemming vóór de koppeling (overdracht §8.7): versie van de privacyverklaring wordt vastgelegd. */
export function Toestemming(p: { api: OuderApi; onKlaar: () => void; aanbieder?: string; kind?: { bijnaam: string } }): JSX.Element {
  const wie = p.aanbieder ?? 'Waarom';
  const kindNaam = p.kind?.bijnaam;
  const [gezag, zetGezag] = useState(false);
  const [toestemming, zetToestemming] = useState(false);
  const [bezig, zetBezig] = useState(false);
  const [fout, zetFout] = useState<string | null>(null);
  const [lees, zetLees] = useState<PrivacyKeuze | null>(null);
  const geef = () => {
    zetBezig(true);
    zetFout(null);
    p.api.geefToestemming(privacyVersie(Boolean(p.aanbieder))).then(p.onKlaar, (e: unknown) => {
      zetBezig(false);
      zetFout(e instanceof Error && e.message ? e.message : 'Dat lukte niet. Probeer het nog eens.');
    });
  };
  // De tekst opent in dit scherm; de vinkjes blijven staan als de ouder terugkomt.
  if (lees) return <PrivacyPagina welke={lees} onTerug={() => zetLees(null)} />;
  return (
    <div class="telefoon" data-testid="scherm-toestemming">
      <h1>{kindNaam ? `Toestemming voor ${kindNaam}` : 'Toestemming'}</h1>
      <p class="uitleg" data-testid="toestemming-tekst">{wie} verwerkt de vragen van {kindNaam ?? 'je kind'} om antwoorden te geven en je te waarschuwen als er iets is. Lees eerst de privacyverklaring.</p>
      <p class="uitleg">
        <a href="#privacy-ouders" data-testid="lees-privacy-ouders" onClick={(e) => { e.preventDefault(); zetLees('ouders'); }}>Privacyverklaring voor ouders</a>
        {' · '}
        <a href="#privacy-kind" data-testid="lees-privacy-kind" onClick={(e) => { e.preventDefault(); zetLees('kind'); }}>{kindNaam ? `Privacyverklaring voor ${kindNaam} (in kindertaal)` : 'Voor je kind, in kindertaal'}</a>
        <br />
        <span class="klein" data-testid="privacy-versie">versie {privacyVersie(Boolean(p.aanbieder))}</span>
      </p>
      <label class="schakel">
        <input type="checkbox" checked={gezag} onChange={(e) => zetGezag(e.currentTarget.checked)} data-testid="vink-gezag" />
        <span>Ik ben ouder of voogd van {kindNaam ?? 'mijn kind'} en mag toestemming geven.</span>
      </label>
      <label class="schakel">
        <input type="checkbox" checked={toestemming} onChange={(e) => zetToestemming(e.currentTarget.checked)} data-testid="vink-toestemming" />
        <span>Ik geef toestemming.</span>
      </label>
      {fout && <div class="waarsch" role="alert" data-testid="toestemming-fout">{fout}</div>}
      <div style={{ marginTop: 'auto' }}>
        <button type="button" class="hoofdknop" disabled={!(gezag && toestemming) || bezig} data-testid="toestemming-geven" onClick={() => (p.kind ? p.onKlaar() : geef())}>
          Toestemming geven
        </button>
      </div>
    </div>
  );
}

/** Uitlegscherm vóór OpenRouter (BOUWPLAN §3, partnerrapport §3): 18+, accounthouder, sleutel versleuteld. */
/** `koppelFout`: de ouder kwam terug van OpenRouter zonder dat het koppelen lukte (geweigerd, verlopen, geen code). */
export function AiUitleg(p: { onTerug?: () => void; onVerder: () => void; koppelFout?: boolean; aanbieder?: string }): JSX.Element {
  const wie = p.aanbieder ?? 'Waarom';
  const [gelezen, zetGelezen] = useState(false);
  return (
    <div class="telefoon" data-testid="scherm-ai-uitleg">
      {p.onTerug && <Bovenrij onTerug={p.onTerug} tekst="AI koppelen" />}
      {p.koppelFout && <div class="waarsch" role="alert" data-testid="ai-koppel-fout">Koppelen is niet gelukt. Probeer het nog eens.</div>}
      <h1>Je betaalt via je eigen OpenRouter-account</h1>
      <p class="uitleg">Waarom gebruikt een AI van jouw account om de vragen van je kind te beantwoorden. {wie} biedt geen AI aan en betaalt er niets voor.</p>
      <ul class="uitleg" style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <li><b>OpenRouter is alleen voor volwassenen.</b> Jij bent de accounthouder en verantwoordelijk voor het gebruik.</li>
        <li>{wie} bewaart je sleutel <b>versleuteld</b> en gebruikt hem alleen voor de vragen van je kinderen. De tablet krijgt hem nooit.</li>
        <li>De server stuurt bij elke vraag mee dat aanbieders <b>niets mogen bewaren of trainen</b>, ook als je account anders is ingesteld.</li>
        <li>Je kunt de sleutel <b>altijd intrekken</b>, hier met één knop of bij OpenRouter.</li>
        <li>Je kunt een grens instellen. Dat raden we sterk aan.</li>
      </ul>
      <details class="klein" data-testid="stappenplan">
        <summary style={{ minHeight: '44px', display: 'flex', alignItems: 'center' }}>Ik heb nog geen account</summary>
        <ol style={{ paddingLeft: '20px' }}>
          <li>Maak een account op openrouter.ai (je moet 18 zijn).</li>
          <li>Koop een klein tegoed, bijvoorbeeld € 10.</li>
          <li>Stel bij OpenRouter een maximum in (Guardrail).</li>
          <li>Kom terug en tik op “Verder naar OpenRouter”.</li>
        </ol>
      </details>
      <label class="schakel">
        <input type="checkbox" checked={gelezen} onChange={(e) => zetGelezen(e.currentTarget.checked)} data-testid="vink-ai-gelezen" />
        <span>Ik heb dit gelezen en ik ben de accounthouder.</span>
      </label>
      <div style={{ marginTop: 'auto' }}>
        <button type="button" class="hoofdknop" disabled={!gelezen} data-testid="ai-verder" onClick={p.onVerder}>Verder naar OpenRouter</button>
      </div>
    </div>
  );
}

export function AiLimiet(p: { api: OuderApi; onKlaar: () => void; onTerug: () => void }): JSX.Element {
  const [limiet, zetLimiet] = useState<number | 'geen'>(10);
  const [zonder, zetZonder] = useState(false);
  const [bezig, zetBezig] = useState(false);
  const [verval, zetVerval] = useState(12);
  const kies = (w: number | 'geen') => {
    zetLimiet(w);
    zetZonder(false);
  };
  const [fout, zetFout] = useState<string | null>(null);
  // Na de redirect naar OpenRouter lost koppelAi() niet op. Komt de ouder met de terugknop terug (bfcache), dan staat
  // de knop nog op "bezig": hier maken we hem weer vrij.
  useEffect(() => {
    const terug = (e: PageTransitionEvent) => {
      if (e.persisted) zetBezig(false);
    };
    window.addEventListener('pageshow', terug);
    return () => window.removeEventListener('pageshow', terug);
  }, []);
  const koppel = (eur: number | null) => {
    zetBezig(true);
    zetFout(null);
    p.api.koppelAi({ limietEuro: eur, vervalMaanden: verval }).then(p.onKlaar, (e: unknown) => {
      zetBezig(false);
      // De server zegt zelf wat er is, bijvoorbeeld "Koppelen met OpenRouter staat op deze server uit. Vraag de beheerder."
      zetFout(e instanceof Error && e.message ? e.message : 'Koppelen is niet gelukt. Probeer het nog eens.');
    });
  };
  return (
    <div class="telefoon" data-testid="scherm-ai-limiet">
      <Bovenrij onTerug={p.onTerug} tekst="AI koppelen" />
      <h1>Stel een grens in</h1>
      <p class="uitleg">Het maximum is een vangnet: daarboven stopt de AI, ook op je OpenRouter-account.</p>
      <Radios<string>
        label="Maximum per maand"
        testid="limiet"
        waarde={String(limiet)}
        onKies={(w) => kies(w === 'geen' ? 'geen' : Number(w))}
        opties={[
          { waarde: '5', titel: '€ 5 per maand' },
          { waarde: '10', titel: '€ 10 per maand', uitleg: 'Aangeraden' },
          { waarde: '20', titel: '€ 20 per maand' },
          { waarde: 'geen', titel: 'Geen limiet' },
        ]}
      />
      {limiet === 'geen' && (
        <div class="waarsch" role="alert" data-testid="geen-limiet-waarschuwing">
          Zonder limiet kan er op jouw OpenRouter-account meer worden uitgegeven dan je wilt. Kies liever een grens.
          <div class="rij" style={{ marginTop: '10px' }}>
            <button type="button" class="knop" data-testid="toch-zonder" onClick={() => zetZonder(true)}>Toch zonder limiet</button>
            <button type="button" class="knop blauw" onClick={() => kies(10)}>Kies een grens</button>
          </div>
        </div>
      )}
      <b>Hoe lang werkt de koppeling?</b>
      <Keuzes<number> label="Vervaldatum" testid="verval" waarde={verval} onKies={zetVerval} opties={[{ waarde: 6, tekst: '6 maanden' }, { waarde: 12, tekst: '1 jaar' }, { waarde: 24, tekst: '2 jaar' }]} />
      <p class="klein" data-testid="vervaldatum">Deze sleutel werkt tot {vervalTekst(verval)}. Daarna vraagt Waarom je opnieuw te koppelen.</p>
      <div style={{ marginTop: 'auto' }}>
        <button type="button" class="hoofdknop" data-testid="koppelen" disabled={bezig || (limiet === 'geen' && !zonder)} onClick={() => koppel(limiet === 'geen' ? null : limiet)}>
          Koppelen
        </button>
        {fout && <p class="klein" role="alert" data-testid="koppel-fout" style={{ color: 'var(--o-fout, #b3261e)' }}>{fout}</p>}
      </div>
    </div>
  );
}

function vervalTekst(maanden: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() + maanden);
  return d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' });
}

const GROEPEN: { waarde: Leeftijdsgroep; titel: string; uitleg: string }[] = [
  { waarde: '3-5', titel: '3–5 jaar', uitleg: 'Samen met jou: korte antwoorden, voorgelezen' },
  { waarde: '6-8', titel: '6–8 jaar', uitleg: 'Zelf, met icoontjes en voorlezen' },
  { waarde: '9-11', titel: '9–11 jaar', uitleg: 'Hints en terugvragen, privéhoekje' },
  { waarde: '12+', titel: '12 jaar en ouder', uitleg: 'Zelfstandiger, nooit een vriendje' },
];

export interface OnbProps {
  api: OuderApi;
  stap: number;
  concept: NieuwKind;
  zet: (c: NieuwKind) => void;
  naar: (stap: number) => void;
  klaar: () => void;
  /** partner: toestemming die per kind is gegeven; wordt bij het aanmaken van het kind vastgelegd */
  kindToestemming?: string | null;
}

function Luidspreker(): JSX.Element {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M11 5 6 9H2v6h4l5 4V5z" fill="currentColor" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7" />
      <path d="M19 5a10 10 0 0 1 0 14" />
    </svg>
  );
}

function StemKiezen(p: OnbProps & { kop: JSX.Element }): JSX.Element {
  const c = p.concept;
  const [speelt, zetSpeelt] = useState<string | null>(null);
  const [fout, zetFout] = useState<string | null>(null);
  const [audio] = useState(() => ({ el: null as HTMLAudioElement | null, url: '' }));
  const stop = () => {
    audio.el?.pause();
    if (audio.url) URL.revokeObjectURL(audio.url);
    audio.el = null;
    audio.url = '';
  };
  useEffect(() => stop, []);
  const luister = async (stem: string) => {
    p.zet({ ...c, stem });
    // De waarden zijn de stemnamen van de server (STEMMEN in server/src/spraak/piper.ts).
    if (!p.api.stemVoorbeeld) return;
    stop();
    zetFout(null);
    zetSpeelt(stem);
    try {
      const blob = await p.api.stemVoorbeeld(stem);
      audio.url = URL.createObjectURL(blob);
      audio.el = new Audio(audio.url);
      audio.el.onended = () => zetSpeelt(null);
      await audio.el.play();
    } catch (e) {
      zetSpeelt(null);
      zetFout(e instanceof Error && e.message ? e.message : 'De stem lukt nu niet.');
    }
  };
  const kanLuisteren = Boolean(p.api.stemVoorbeeld);
  return (
    <div class="telefoon" data-testid="onb-4">
      {p.kop}
      <h1>Kies een stem</h1>
      <p class="uitleg">Zo klinkt Waarom als het antwoord wordt voorgelezen. {kanLuisteren ? 'Tik op de luidspreker om te luisteren.' : 'Luister en kies.'}</p>
      <Radios<string>
        label="Stem"
        testid="stem"
        waarde={c.stem}
        onKies={(w) => p.zet({ ...c, stem: w })}
        opties={[
          { waarde: 'nl_NL-pim-medium', titel: 'Stem 1', uitleg: 'Man, Nederland' },
          { waarde: 'nl_BE-nathalie-medium', titel: 'Stem 2', uitleg: 'Vrouw, Vlaanderen' },
          { waarde: 'nl_NL-ronnie-medium', titel: 'Stem 3', uitleg: 'Man, Nederland' },
          { waarde: 'nl_BE-rdh-medium', titel: 'Stem 4', uitleg: 'Man, Vlaanderen' },
          { waarde: 'nl_NL-mls-medium-7432', titel: 'Stem 5', uitleg: 'Vrouw' },
          { waarde: 'nl_NL-mls-medium-880', titel: 'Stem 6', uitleg: 'Vrouw' },
          { waarde: 'nl_NL-mls-medium-10079', titel: 'Stem 7', uitleg: 'Vrouw' },
          { waarde: 'nl_NL-mls-medium-4174', titel: 'Stem 8', uitleg: 'Vrouw' },
        ]}
        {...(kanLuisteren
          ? {
              naast: (o) => (
                <button type="button" class="luidspreker" aria-label={`Luister naar ${o.titel}`} aria-busy={speelt === o.waarde} data-testid={`luister-${o.waarde}`} onClick={() => void luister(o.waarde)}>
                  <Luidspreker />
                </button>
              ),
            }
          : {})}
      />
      {fout && (
        <p class="waarsch" role="alert" data-testid="stem-fout">
          {fout}
        </p>
      )}
      <p class="klein">Je hoort een voorbeeldzin: “Hallo, ik ben een computerprogramma. Ik lees het antwoord voor.”</p>
      <div style={{ marginTop: 'auto' }}>
        <button type="button" class="hoofdknop" data-testid="onb-verder" onClick={() => p.naar(5)}>Verder: tablet of telefoon koppelen</button>
      </div>
    </div>
  );
}

export function Onboarding(p: OnbProps): JSX.Element {
  const { concept: c, stap } = p;
  const vorige = stap > 1 ? () => p.naar(stap - 1) : undefined;
  const kop = (
    <>
      <Bovenrij {...(vorige ? { onTerug: vorige } : {})} tekst={`Stap ${stap} van 5`} />
      <Voortgang stap={stap} />
    </>
  );

  if (stap === 1) {
    const naam = c.bijnaam.trim();
    return (
      <div class="telefoon" data-testid="onb-1">
        {kop}
        <h1>Wie gaat Waarom gebruiken?</h1>
        <div class="veld">
          <label for="bijnaam">Bijnaam</label>
          <input id="bijnaam" type="text" maxLength={20} autoComplete="off" value={c.bijnaam} data-testid="bijnaam" onInput={(e) => p.zet({ ...c, bijnaam: e.currentTarget.value })} />
          <span class="klein">Een bijnaam is genoeg. Gebruik geen achternaam.</span>
        </div>
        <Radios<Leeftijdsgroep>
          label="Leeftijdsgroep"
          testid="groep"
          waarde={c.groep}
          opties={GROEPEN}
          onKies={(g) => p.zet({ ...c, groep: g, vragenPerDag: aanbevolenVragenPerDag(g) })}
        />
        <div class="veld">
          <label for="ouders">Hoe noemt {naam || 'je kind'} jullie? (niet verplicht)</label>
          <input id="ouders" type="text" maxLength={30} placeholder="bijvoorbeeld: papa en mama" value={c.ouders} data-testid="ouders-naam" onInput={(e) => p.zet({ ...c, ouders: e.currentTarget.value })} />
          <span class="klein">Leeg laten betekent “je ouders”.</span>
        </div>
        <div style={{ marginTop: 'auto' }}>
          <button type="button" class="hoofdknop" disabled={naam.length === 0} data-testid="onb-verder" onClick={() => p.naar(2)}>Verder: vragen</button>
          <p class="klein" style={{ textAlign: 'center' }}>Alles is later te veranderen.</p>
        </div>
      </div>
    );
  }

  if (stap === 2) {
    const naam = c.bijnaam.trim() || 'je kind';
    return (
      <div class="telefoon" data-testid="onb-2">
        {kop}
        <h1>Hoeveel mag {naam} per dag vragen?</h1>
        <p class="uitleg">{naam} ziet dit als bolletjes. Als ze op zijn, sluit de app vriendelijk af.</p>
        <Radios<number>
          label="Vragen per dag"
          testid="vragen"
          waarde={c.vragenPerDag}
          onKies={(w) => p.zet({ ...c, vragenPerDag: w })}
          opties={[
            { waarde: 3, titel: '3 vragen', uitleg: 'Kort en rustig' },
            { waarde: 5, titel: '5 vragen', uitleg: c.groep === '3-5' ? 'Voor drukke weken' : `Aangeraden voor ${GROEPEN.find((g) => g.waarde === c.groep)?.titel ?? ''}` },
            { waarde: 10, titel: '10 vragen', uitleg: 'Voor drukke weken' },
          ]}
        />
        <div class="kaart">
          <b id="max-label">Maximaal per maand</b>
          <Keuzes<number> label="Maximaal per maand" testid="max" waarde={c.maxPerMaandEuro} onKies={(w) => p.zet({ ...c, maxPerMaandEuro: w })} opties={[{ waarde: 5, tekst: '€ 5' }, { waarde: 10, tekst: '€ 10' }, { waarde: 20, tekst: '€ 20' }]} />
          <span class="uitleg" data-testid="budget-uitleg">
            {c.vragenPerDag} vragen per dag kost meestal minder dan € 0,50 per maand ({vragenPerDagTekst(c.vragenPerDag)}). Het maximum is een vangnet: daarboven stopt de AI, ook op je OpenRouter-account.
          </span>
        </div>
        <div style={{ marginTop: 'auto' }}>
          <button type="button" class="hoofdknop" data-testid="onb-verder" onClick={() => p.naar(3)}>Verder: tijden</button>
          <p class="klein" style={{ textAlign: 'center' }}>Alles is later te veranderen.</p>
        </div>
      </div>
    );
  }

  if (stap === 3) {
    const t = c.tijden;
    const zet = (k: 'doordeweeks' | 'weekend', i: 0 | 1, w: string) => {
      const nieuw: [string, string] = [...t[k]];
      nieuw[i] = w;
      p.zet({ ...c, tijden: { ...t, [k]: nieuw } });
    };
    return (
      <div class="telefoon" data-testid="onb-3">
        {kop}
        <h1>Wanneer mag {c.bijnaam.trim() || 'je kind'} vragen stellen?</h1>
        <p class="uitleg">Buiten deze tijden is Waarom dicht. Je kind ziet dat vriendelijk.</p>
        {(['doordeweeks', 'weekend'] as const).map((k) => (
          <div class="kaart" key={k}>
            <b>{k === 'doordeweeks' ? 'Doordeweeks' : 'Weekend'}</b>
            <div class="rij">
              <input type="time" aria-label={`${k} van`} value={t[k][0]} data-testid={`tijd-${k}-van`} onInput={(e) => zet(k, 0, e.currentTarget.value)} style={{ flex: 1, height: '44px' }} />
              <span>tot</span>
              <input type="time" aria-label={`${k} tot`} value={t[k][1]} data-testid={`tijd-${k}-tot`} onInput={(e) => zet(k, 1, e.currentTarget.value)} style={{ flex: 1, height: '44px' }} />
            </div>
          </div>
        ))}
        <label class="schakel">
          <input type="checkbox" checked={t.leermodusAltijd} onChange={(e) => p.zet({ ...c, tijden: { ...t, leermodusAltijd: e.currentTarget.checked } })} />
          <span>Leermodus altijd aan</span>
        </label>
        <div style={{ marginTop: 'auto' }}>
          <button type="button" class="hoofdknop" data-testid="onb-verder" onClick={() => p.naar(4)}>Verder: stem</button>
        </div>
      </div>
    );
  }

  if (stap === 4) return <StemKiezen {...p} kop={kop} />;

  return <TabletKoppelen {...p} kop={kop} />;
}

function TabletKoppelen(p: OnbProps & { kop: JSX.Element }): JSX.Element {
  const [kindId, zetKindId] = useState<string | null>(null);
  const [apparaat, zetApparaat] = useState<string | null>(null);

  useEffect(() => {
    let leeft = true;
    void (async () => {
      const nieuw = await p.api.maakKind(p.concept);
      // Partner: toestemming per kind, vastgelegd zodra het kind bestaat
      if (p.kindToestemming) await p.api.toestemmingKind(nieuw.id, p.kindToestemming);
      if (leeft) zetKindId(nieuw.id);
    })();
    return () => {
      leeft = false;
    };
    // bewust één keer per bezoek aan deze stap
  }, []);

  return (
    <div class="telefoon" data-testid="onb-5">
      {p.kop}
      <h1>Koppel een tablet of telefoon</h1>
      {kindId && <KoppelBlok api={p.api} kindId={kindId} naam={p.concept.bijnaam.trim()} onGekoppeld={zetApparaat} />}
      <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <button type="button" class="hoofdknop" disabled={!apparaat} data-testid="onb-klaar" onClick={p.klaar}>Klaar</button>
        {!apparaat && (
          <>
            <button type="button" class="knop" data-testid="onb-later" onClick={p.klaar}>Later koppelen</button>
            <span class="klein" style={{ textAlign: 'center' }}>Geen tablet of telefoon bij de hand? Je koppelt hem later op het dashboard, bij Apparaten. Tot dan kan {p.concept.bijnaam.trim()} nog niets vragen.</span>
          </>
        )}
      </div>
    </div>
  );
}
