import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { Gezinslaag as Laag, Instructie, KindKort, Onderwerp, OnderwerpStand, OuderApi, PromptUitleg, SpraakInstelling, StemOptie, Stijl } from '../gemeen/ouder-api.ts';
import { ModusSchakel, useModus } from './modus.tsx';
import { MAX_AFSPRAKEN, MAX_OVER_KIND } from '../gemeen/ouder-api.ts';
import { Bovenrij, Keuzes } from './onderdelen.tsx';
import { StemKeuze } from './stemkeuze.tsx';

const komma = (x: number) => x.toLocaleString('nl-NL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

const ONDERWERPEN: { id: Onderwerp; naam: string }[] = [
  { id: 'dood', naam: 'Dood' },
  { id: 'seks-en-lichaam', naam: 'Seks en lichaam' },
  { id: 'oorlog-en-geweld', naam: 'Oorlog en geweld' },
  { id: 'geloof', naam: 'Geloof' },
  { id: 'enge-dingen', naam: 'Enge dingen' },
  { id: 'nieuws', naam: 'Nieuws' },
];

const STANDEN: { waarde: OnderwerpStand; tekst: string }[] = [
  { waarde: 'normaal', tekst: 'Normaal' },
  { waarde: 'kort', tekst: 'Kort, naar jou verwijzen' },
  { waarde: 'niet', tekst: 'Niet bespreken' },
];

const STIJLEN: { waarde: Stijl; tekst: string; uitleg: string }[] = [
  { waarde: 'strak', tekst: 'Strak', uitleg: 'Alleen antwoord op de vraag, zakelijk en zonder uitstapjes. Gevoelige onderwerpen altijd kort, met een verwijzing naar jou.' },
  { waarde: 'gewoon', tekst: 'Gewoon', uitleg: 'De standaard: het leeftijdsprofiel en je eigen keuzes hieronder.' },
  { waarde: 'los', tekst: 'Los', uitleg: 'Ontspannen, met wat humor, extra voorbeelden en langere antwoorden. Bij onschuldige vragen antwoordt Waarom zelf kort, in plaats van alleen naar jou te verwijzen.' },
];

/** "Hoe praat Waarom met <kind>": knoppen en schuifjes worden vaste zinnen, vrije velden worden bij opslaan gekeurd. */
export function Gezinslaag(p: { api: OuderApi; kind: KindKort; onTerug: () => void; onProef: () => void; onInstructie: () => void }): JSX.Element {
  const [laag, zetLaag] = useState<Laag | null>(null);
  const [fout, zetFout] = useState<{ veld: 'overKind' | 'afspraken'; uitleg: string } | null>(null);
  const [bewaard, zetBewaard] = useState(false);

  const [stem, zetStem] = useState<{ stem: string; stemmen: StemOptie[] } | null>(null);
  const [stemBewaard, zetStemBewaard] = useState(false);
  const [modus] = useModus();
  const [spraak, zetSpraak] = useState<SpraakInstelling | null>(null);
  const [spraakBewaard, zetSpraakBewaard] = useState(false);

  useEffect(() => {
    void p.api.gezinslaag(p.kind.id).then(zetLaag);
    void p.api.kindStem(p.kind.id).then(zetStem, () => {});
    void p.api.spraak(p.kind.id).then(zetSpraak, () => {});
  }, [p.api, p.kind.id]);
  if (!laag) return <div class="telefoon" role="status">Laden…</div>;

  const wijzig = (n: Partial<Laag>) => {
    zetLaag({ ...laag, ...n });
    zetBewaard(false);
  };
  const bewaar = () => {
    zetFout(null);
    void p.api.bewaarGezinslaag(p.kind.id, laag).then((u) => {
      if (u.ok) zetBewaard(true);
      else zetFout({ veld: u.veld, uitleg: u.uitleg });
    });
  };
  const naam = p.kind.bijnaam;
  // De stem wordt meteen bewaard (los van "Bewaren" hieronder): het kind kan hem ook zelf wijzigen.
  const kiesStem = (s: string) => {
    if (!stem || s === stem.stem) return;
    const vorige = stem.stem;
    zetStem({ ...stem, stem: s });
    zetStemBewaard(false);
    p.api.zetKindStem(p.kind.id, s).then(
      () => zetStemBewaard(true),
      () => zetStem((x) => (x ? { ...x, stem: vorige } : x)),
    );
  };

  return (
    <div class="telefoon" style={{ maxWidth: '560px' }} data-testid="scherm-gezinslaag">
      <Bovenrij onTerug={p.onTerug} tekst={`Meer instellingen · ${naam}`} />
      <h1>Hoe praat Waarom met {naam}?</h1>
      <p class="uitleg">Je kunt Waarom strenger of persoonlijker maken. De veiligheidsregels van Waarom gelden altijd en gaan voor.</p>
      <ModusSchakel />

      <section class="kaart" data-testid="kaart-stijl">
        <h2>Hoe strak of los?</h2>
        <Keuzes<Stijl> label="Stijl" testid="stijl" waarde={laag.stijl} onKies={(w) => wijzig({ stijl: w })} opties={STIJLEN} />
        <span class="klein" aria-live="polite" data-testid="stijl-uitleg">{STIJLEN.find((s) => s.waarde === laag.stijl)?.uitleg}</span>
        <span class="klein">Dit geldt alleen voor {naam}. De veiligheidscontroles zijn bij elke stijl gelijk. Kiest een andere ouder iets strengers, dan geldt dat.</span>
        <button type="button" class="knop" data-testid="stijl-naar-instructie" onClick={p.onInstructie}>Zelf de instructie voor {naam} schrijven</button>
      </section>

      <section class="kaart">
        <h2>Antwoorden</h2>
        <div class="veld"><span class="klein" id="l-lengte">Lengte van antwoorden</span>
          <Keuzes<Laag['lengte']> label="Lengte" testid="lengte" waarde={laag.lengte} onKies={(w) => wijzig({ lengte: w })} opties={[{ waarde: 'kort', tekst: 'Kort' }, { waarde: 'normaal', tekst: 'Normaal' }]} /></div>
        <div class="veld"><span class="klein">Taalniveau</span>
          <Keuzes<Laag['taalniveau']> label="Taalniveau" testid="taal" waarde={laag.taalniveau} onKies={(w) => wijzig({ taalniveau: w })} opties={[{ waarde: 'eenvoudig', tekst: 'Eenvoudig' }, { waarde: 'normaal', tekst: 'Normaal' }]} /></div>
        <div class="veld"><span class="klein">Leermodus</span>
          <Keuzes<Laag['leermodus']> label="Leermodus" testid="leer" waarde={laag.leermodus} onKies={(w) => wijzig({ leermodus: w })} opties={[{ waarde: 'hint', tekst: 'Hint' }, { waarde: 'uitleg', tekst: 'Uitleg' }, { waarde: 'antwoord-buiten-huiswerk', tekst: 'Antwoord (niet bij huiswerk)' }]} /></div>
        {modus === 'geavanceerd' && <div class="veld"><span class="klein">“Hoe weet je dat?” voorstellen</span>
          <Keuzes<Laag['hoeWeetJeDat']> label="Hoe weet je dat" testid="hwjd" waarde={laag.hoeWeetJeDat} onKies={(w) => wijzig({ hoeWeetJeDat: w })} opties={[{ waarde: 'vaak', tekst: 'Vaak' }, { waarde: 'soms', tekst: 'Soms' }, { waarde: 'zelden', tekst: 'Zelden' }]} /></div>}
        <label class="schakel"><input type="checkbox" checked={laag.bronnen} onChange={(e) => wijzig({ bronnen: e.currentTarget.checked })} /><span>Bronnen voorstellen (Wikikids, Het Klokhuis, NEMO)</span></label>
        <label class="schakel"><input type="checkbox" checked={laag.leesgemak} onChange={(e) => wijzig({ leesgemak: e.currentTarget.checked })} data-testid="leesgemak" /><span>Leesgemak: extra ruimte tussen letters en woorden</span></label>
        {modus === 'geavanceerd' && <label class="schakel"><input type="checkbox" checked={laag.schoolmodus} onChange={(e) => wijzig({ schoolmodus: e.currentTarget.checked })} /><span>Schoolmodus: strengere leermodus op ingestelde tijden</span></label>}
      </section>

      {stem && stem.stemmen.length > 0 && (
        <section class="kaart" data-testid="kind-stem">
          <h2>Voorleesstem</h2>
          <span class="klein">{naam} kan de stem ook zelf kiezen op de tablet. Wie het laatst kiest, bepaalt de stem.</span>
          <StemKeuze api={p.api} waarde={stem.stem} opties={stem.stemmen} onKies={kiesStem} />
          {stemBewaard && <span class="klein goed" role="status" data-testid="stem-bewaard">Stem bewaard.</span>}
        </section>
      )}

      {modus === 'geavanceerd' && spraak && (
        <section class="kaart" data-testid="kind-spraak">
          <h2>Spraak</h2>
          <div class="veld">
            <label for="spraak-wacht">Wachten na stilte: {komma(spraak.wachtMs / 1000)} seconde</label>
            <input id="spraak-wacht" type="range" min={spraak.min} max={spraak.max} step={100} value={spraak.wachtMs} data-testid="spraak-wacht" onInput={(e) => { zetSpraak({ ...spraak, wachtMs: Number(e.currentTarget.value) }); zetSpraakBewaard(false); }} onChange={(e) => void p.api.zetSpraak(p.kind.id, Number(e.currentTarget.value)).then(() => zetSpraakBewaard(true))} />
            <span class="klein">Zo lang wacht de tablet na een stilte voor hij stopt met luisteren. Wordt {naam} vaak afgekapt terwijl {naam} nog nadenkt? Zet het langer. Standaard {komma(spraak.standaard / 1000)} s.</span>
            {spraakBewaard && <span class="klein goed" role="status" data-testid="spraak-bewaard">Bewaard. De tablet gebruikt het bij de volgende vraag.</span>}
          </div>
          <span class="klein">Het spraakmodel zelf kies je bij Gezin en instellingen → AI-model en regio.</span>
        </section>
      )}

      <section class="kaart" data-testid="gevoelige-onderwerpen">
        <h2>Gevoelige onderwerpen</h2>
        <span class="klein">Bij “niet bespreken” zegt Waarom: “Dit is een goed onderwerp om met je ouder te bespreken.”</span>
        {laag.stijl === 'strak' && <span class="klein" data-testid="strak-onderwerpen">De stijl staat op strak: “Normaal” werkt nu als “Kort, naar jou verwijzen”.</span>}
        {ONDERWERPEN.map((o) => (
          <div class="onderwerp" key={o.id} role="radiogroup" aria-label={o.naam} data-testid={`onderwerp-${o.id}`}>
            <b>{o.naam}</b>
            <div class="opties">
              {STANDEN.map((s) => (
                <button key={s.waarde} type="button" class="keuze" style={{ height: 'auto', minHeight: '48px', padding: '6px', fontSize: '14px' }} role="radio" aria-checked={laag.onderwerpen[o.id] === s.waarde} aria-pressed={laag.onderwerpen[o.id] === s.waarde} data-testid={`onderwerp-${o.id}-${s.waarde}`} onClick={() => wijzig({ onderwerpen: { ...laag.onderwerpen, [o.id]: s.waarde } })}>
                  {s.tekst}
                </button>
              ))}
            </div>
          </div>
        ))}
      </section>

      <section class="kaart">
        <h2>Over {naam} en jullie afspraken</h2>
        <div class="veld">
          <label for="over-kind">Over mijn kind</label>
          <textarea id="over-kind" data-testid="over-kind" maxLength={MAX_OVER_KIND + 50} value={laag.overKind} aria-invalid={fout?.veld === 'overKind'} aria-describedby={fout?.veld === 'overKind' ? 'fout-over' : undefined} onInput={(e) => wijzig({ overKind: e.currentTarget.value })} />
          <span class="teller" data-testid="teller-over">{laag.overKind.length} / {MAX_OVER_KIND}</span>
          <span class="klein">Bijvoorbeeld interesses, dyslexie of thuistaal. Persoonsgegevens worden eruit gehaald.</span>
          {fout?.veld === 'overKind' && <div class="fout" role="alert" id="fout-over" data-testid="fout-over">{fout.uitleg}</div>}
        </div>
        <div class="veld">
          <label for="afspraken">Gezinsafspraken</label>
          <textarea id="afspraken" data-testid="afspraken" maxLength={MAX_AFSPRAKEN + 50} value={laag.afspraken} aria-invalid={fout?.veld === 'afspraken'} aria-describedby={fout?.veld === 'afspraken' ? 'fout-afspraken' : undefined} onInput={(e) => wijzig({ afspraken: e.currentTarget.value })} />
          <span class="teller" data-testid="teller-afspraken">{laag.afspraken.length} / {MAX_AFSPRAKEN}</span>
          <span class="klein">Bijvoorbeeld: “Verklap niets over Sinterklaas.” Je kunt hiermee alleen strenger of persoonlijker worden.</span>
          {fout?.veld === 'afspraken' && <div class="fout" role="alert" id="fout-afspraken" data-testid="fout-afspraken">{fout.uitleg}</div>}
        </div>
      </section>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <button type="button" class="hoofdknop" data-testid="bewaar-gezinslaag" onClick={bewaar}>Bewaren</button>
        {bewaard && <span class="klein goed" role="status" data-testid="bewaard">Bewaard.</span>}
        <button type="button" class="knop" data-testid="naar-proef" onClick={p.onProef}>Proefgesprek: praat zoals {naam} dat zou doen</button>
        <button type="button" class="knop" data-testid="naar-instructie" onClick={p.onInstructie}>Bekijk en bewerk de volledige instructie</button>
      </div>
    </div>
  );
}

export function Proefgesprek(p: { api: OuderApi; kind: KindKort; onTerug: () => void }): JSX.Element {
  const [vraag, zetVraag] = useState('Waarom is de lucht blauw?');
  const [zinnen, zetZinnen] = useState<string[]>([]);
  const [bezig, zetBezig] = useState(false);
  const stel = async () => {
    zetBezig(true);
    zetZinnen([]);
    for await (const z of p.api.proefgesprek(p.kind.id, vraag)) zetZinnen((o) => [...o, z]);
    zetBezig(false);
  };
  return (
    <div class="telefoon" data-testid="scherm-proef">
      <Bovenrij onTerug={p.onTerug} tekst={`Proefgesprek · ${p.kind.bijnaam}`} />
      <h1>Proefgesprek</h1>
      <p class="uitleg">Je praat met Waarom zoals {p.kind.bijnaam} dat zou doen, met alle instellingen. Het verbruik telt mee voor de kosten, maar niet voor het vragenbudget van {p.kind.bijnaam}.</p>
      <div class="veld">
        <label for="proef-vraag">Vraag</label>
        <input id="proef-vraag" type="text" data-testid="proef-vraag" value={vraag} onInput={(e) => zetVraag(e.currentTarget.value)} />
      </div>
      <button type="button" class="hoofdknop" disabled={bezig || !vraag.trim()} data-testid="proef-stel" onClick={() => void stel()}>Stel de vraag</button>
      {zinnen.length > 0 && (
        <section class="kaart" aria-live="polite" data-testid="proef-antwoord"><span class="klein">Waarom (een computer) antwoordt:</span><span style={{ lineHeight: 1.5 }}>{zinnen.join(' ')}</span></section>
      )}
    </div>
  );
}

function PromptKaart({ u }: { u: PromptUitleg }): JSX.Element {
  return (
    <details class="prompt" data-testid={`prompt-${u.id}`}>
      <summary><b>{u.titel}</b><span class="klein">{u.wanneer}</span></summary>
      {u.let_op && <span class="klein">Let op: {u.let_op.join(', ')}.</span>}
      <pre class="instructie">{u.tekst}</pre>
      {u.versie && <span class="klein">Versie {u.versie}</span>}
    </details>
  );
}

function InstructieLaag(p: { nr: number; titel: string; slot?: boolean; testid: string; children: ComponentChildren }): JSX.Element {
  return (
    <section class={`kaart laag${p.slot ? ' vast' : ''}`} data-testid={p.testid}>
      <div class="laagkop">
        <span class="laagnr">{p.nr}</span>
        <h2>{p.titel}</h2>
        <span class={`laagslot ${p.slot ? 'dicht' : 'open'}`}>{p.slot ? '🔒 Vast' : '✎ Aan te passen'}</span>
      </div>
      {p.children}
    </section>
  );
}

export function Volledig(p: { api: OuderApi; kind: KindKort; onTerug: () => void }): JSX.Element {
  const [i, zetI] = useState<Instructie | null>(null);
  const [modus] = useModus();
  const [bewerk, zetBewerk] = useState<string | null>(null);
  const [uitkomst, zetUitkomst] = useState<{ ok: boolean; tekst: string } | null>(null);
  const [bezig, zetBezig] = useState(false);
  const laad = () => p.api.volledigeInstructie(p.kind.id).then(zetI);
  useEffect(() => {
    void laad();
  }, [p.api, p.kind.id]);
  const naam = p.kind.bijnaam;
  const bewaarProfiel = (tekst: string | null) => {
    zetBezig(true);
    zetUitkomst(null);
    void p.api.bewaarLeeftijdsprofiel(p.kind.id, tekst).then(
      (u) => {
        zetBezig(false);
        if (u.ok) {
          zetUitkomst({ ok: true, tekst: tekst === null ? 'Terug naar het standaardprofiel.' : 'Bewaard en goedgekeurd.' });
          zetBewerk(null);
          void laad();
        } else zetUitkomst({ ok: false, tekst: u.uitleg });
      },
      (e: unknown) => { zetBezig(false); zetUitkomst({ ok: false, tekst: e instanceof Error ? e.message : 'Bewaren lukte niet.' }); },
    );
  };
  const m = i?.model;
  return (
    <div class="telefoon" style={{ maxWidth: '640px' }} data-testid="scherm-instructie">
      <Bovenrij onTerug={p.onTerug} tekst={`Instructie · ${naam}`} />
      <h1>De volledige instructie</h1>
      <p class="uitleg">Dit is precies wat het AI-model meekrijgt bij elke vraag van {naam}, van boven naar beneden. De lagen met een slot zijn vast: die zorgen voor de veiligheid en gaan altijd voor. Daartussen staat wat jij bepaalt.</p>
      <ModusSchakel />
      {!i ? <span role="status">Laden…</span> : (
        <>
          {m && (
            <section class="kaart" data-testid="instructie-model">
              <h2>Naar welk model gaat dit?</h2>
              <span><b>{m.antwoord?.naam ?? '?'}</b> <span class="klein">({m.antwoord?.maker})</span></span>
              <span class="klein">Draait bij: {m.laatst ? `${m.laatst.aanbieder} · regio: ${m.laatst.regio} (laatste vraag)` : (m.antwoord?.aanbieders.map((a) => `${a.naam} (${a.regio})`).join(' of ') ?? '?')}{m.euRegio ? ' · alleen EU aan' : ''}</span>
              {modus === 'geavanceerd' && <span class="klein">Veiligheidscontrole: {m.controle?.naam ?? '?'} · Spraak: {m.spraak?.naam ?? '?'}</span>}
              <span class="klein">Wijzigen kan bij Gezin en instellingen → AI-model en regio.</span>
            </section>
          )}

          <InstructieLaag nr={1} titel="Veiligheidskern" slot testid="laag-kern">
            <span class="klein">Van Waarom zelf, voor elk kind gelijk{i.kernVersie ? ` (versie ${i.kernVersie})` : ''}. Niemand kan dit aanpassen, ook jij niet: zo blijft Waarom veilig, wat er verder ook staat.</span>
            <pre class="instructie" data-testid="instructie-kern">{i.kern}</pre>
          </InstructieLaag>

          <InstructieLaag nr={2} titel={i.leeftijdEigen ? 'Leeftijdsprofiel (jouw eigen versie)' : 'Leeftijdsprofiel'} testid="laag-leeftijd">
            {bewerk === null ? (
              <>
                <span class="klein">{i.leeftijdEigen ? 'Je hebt dit profiel zelf geschreven. Het staat in een afgebakend blok, zodat het de veiligheidskern niet kan opheffen.' : 'Het standaardprofiel voor de leeftijd van ' + naam + '. Het bepaalt toon, lengte en niveau.'}</span>
                <pre class="instructie" data-testid="instructie-leeftijd">{i.leeftijd}</pre>
                <div class="rij">
                  <button type="button" class="knop blauw" data-testid="profiel-bewerk" onClick={() => { zetBewerk(i.leeftijdEigen ?? i.leeftijdStandaard ?? i.leeftijd); zetUitkomst(null); }}>Aanpassen</button>
                  {i.leeftijdEigen && <button type="button" class="knop" data-testid="profiel-standaard" disabled={bezig} onClick={() => bewaarProfiel(null)}>Terug naar standaard</button>}
                </div>
              </>
            ) : (
              <>
                <span class="klein">Schrijf hoe Waarom met {naam} praat: hoe lang, hoe moeilijk, welke toon, welke aanpak. Bij bewaren controleert Waarom of de tekst de veiligheid niet verruimt. Namen en andere persoonsgegevens worden eruit gehaald.</span>
                <textarea class="profiel" data-testid="profiel-tekst" rows={9} maxLength={1550} value={bewerk} onInput={(e) => zetBewerk(e.currentTarget.value)} />
                <span class="teller">{bewerk.length} / 1500</span>
                <div class="rij">
                  <button type="button" class="hoofdknop" style={{ width: 'auto', padding: '0 20px' }} data-testid="profiel-bewaar" disabled={bezig || !bewerk.trim() || bewerk.length > 1500} onClick={() => bewaarProfiel(bewerk)}>{bezig ? 'Controleren…' : 'Bewaren'}</button>
                  <button type="button" class="knop" onClick={() => { zetBewerk(null); zetUitkomst(null); }}>Annuleren</button>
                </div>
              </>
            )}
            {uitkomst && <div class={uitkomst.ok ? 'klein goed' : 'fout'} role={uitkomst.ok ? 'status' : 'alert'} data-testid="profiel-uitkomst">{uitkomst.tekst}</div>}
          </InstructieLaag>

          <InstructieLaag nr={3} titel="Jouw afspraken" testid="laag-gezin">
            <span class="klein">Gemaakt van wat je kiest op de pagina “Meer instellingen” van {naam}: knoppen worden vaste zinnen, je eigen tekst wordt gecontroleerd. Wijzigen doe je daar.</span>
            <pre class="instructie" data-testid="instructie-gezin">{i.gezin}</pre>
          </InstructieLaag>

          {i.slot && (
            <InstructieLaag nr={4} titel="Veiligheidsslot" slot testid="laag-slot">
              <span class="klein">Staat altijd onderaan, na alles wat jij aanpast: het model leest als laatste dat de veiligheidskern voorgaat.</span>
              <pre class="instructie" data-testid="instructie-slot">{i.slot}</pre>
            </InstructieLaag>
          )}
          <span class="klein">Daarna volgen nog het gesprek tot nu toe en de vraag van {naam}.</span>

          {i.soms && (
            <section class="kaart" data-testid="prompts-soms">
              <h2>Komt er soms bij</h2>
              <span class="klein">Deze regels voegt Waarom alleen toe als het nodig is, vlak vóór het veiligheidsslot.</span>
              {i.soms.map((u) => <PromptKaart key={u.id} u={u} />)}
            </section>
          )}
          {i.controles && (
            <section class="kaart" data-testid="prompts-controles">
              <h2>Waar wordt op gecontroleerd?</h2>
              <span class="klein">Naast het antwoord stuurt Waarom nog deze opdrachten naar een AI-model. Tik erop om de hele tekst te lezen. Ze zijn vast.</span>
              {i.controles.map((u) => <PromptKaart key={u.id} u={u} />)}
              {i.lokaal && (
                <>
                  <b>Zonder AI, op de server van Waarom</b>
                  <ul class="klein promptlijst" data-testid="controles-lokaal">{i.lokaal.map((r) => <li key={r}>{r}</li>)}</ul>
                </>
              )}
            </section>
          )}
          {i.vast && (
            <section class="kaart" data-testid="prompts-vast">
              <h2>Vaste teksten</h2>
              <span class="klein">Deze antwoorden schrijft geen AI. {naam} krijgt ze letterlijk zo.</span>
              {i.vast.map((u) => <PromptKaart key={u.id} u={u} />)}
            </section>
          )}
        </>
      )}
    </div>
  );
}
