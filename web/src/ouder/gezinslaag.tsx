import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { Gezinslaag as Laag, Instructie, KindKort, Onderwerp, OnderwerpStand, OuderApi, StemOptie } from '../gemeen/ouder-api.ts';
import { MAX_AFSPRAKEN, MAX_OVER_KIND } from '../gemeen/ouder-api.ts';
import { Bovenrij, Keuzes } from './onderdelen.tsx';
import { StemKeuze } from './stemkeuze.tsx';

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

/** "Hoe praat Waarom met <kind>": knoppen en schuifjes worden vaste zinnen, vrije velden worden bij opslaan gekeurd. */
export function Gezinslaag(p: { api: OuderApi; kind: KindKort; onTerug: () => void; onProef: () => void; onInstructie: () => void }): JSX.Element {
  const [laag, zetLaag] = useState<Laag | null>(null);
  const [fout, zetFout] = useState<{ veld: 'overKind' | 'afspraken'; uitleg: string } | null>(null);
  const [bewaard, zetBewaard] = useState(false);

  const [stem, zetStem] = useState<{ stem: string; stemmen: StemOptie[] } | null>(null);
  const [stemBewaard, zetStemBewaard] = useState(false);

  useEffect(() => {
    void p.api.gezinslaag(p.kind.id).then(zetLaag);
    void p.api.kindStem(p.kind.id).then(zetStem, () => {});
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

      <section class="kaart">
        <h2>Antwoorden</h2>
        <div class="veld"><span class="klein" id="l-lengte">Lengte van antwoorden</span>
          <Keuzes<Laag['lengte']> label="Lengte" testid="lengte" waarde={laag.lengte} onKies={(w) => wijzig({ lengte: w })} opties={[{ waarde: 'kort', tekst: 'Kort' }, { waarde: 'normaal', tekst: 'Normaal' }]} /></div>
        <div class="veld"><span class="klein">Taalniveau</span>
          <Keuzes<Laag['taalniveau']> label="Taalniveau" testid="taal" waarde={laag.taalniveau} onKies={(w) => wijzig({ taalniveau: w })} opties={[{ waarde: 'eenvoudig', tekst: 'Eenvoudig' }, { waarde: 'normaal', tekst: 'Normaal' }]} /></div>
        <div class="veld"><span class="klein">Leermodus</span>
          <Keuzes<Laag['leermodus']> label="Leermodus" testid="leer" waarde={laag.leermodus} onKies={(w) => wijzig({ leermodus: w })} opties={[{ waarde: 'hint', tekst: 'Hint' }, { waarde: 'uitleg', tekst: 'Uitleg' }, { waarde: 'antwoord-buiten-huiswerk', tekst: 'Antwoord (niet bij huiswerk)' }]} /></div>
        <div class="veld"><span class="klein">“Hoe weet je dat?” voorstellen</span>
          <Keuzes<Laag['hoeWeetJeDat']> label="Hoe weet je dat" testid="hwjd" waarde={laag.hoeWeetJeDat} onKies={(w) => wijzig({ hoeWeetJeDat: w })} opties={[{ waarde: 'vaak', tekst: 'Vaak' }, { waarde: 'soms', tekst: 'Soms' }, { waarde: 'zelden', tekst: 'Zelden' }]} /></div>
        <label class="schakel"><input type="checkbox" checked={laag.bronnen} onChange={(e) => wijzig({ bronnen: e.currentTarget.checked })} /><span>Bronnen voorstellen (Wikikids, Het Klokhuis, NEMO)</span></label>
        <label class="schakel"><input type="checkbox" checked={laag.leesgemak} onChange={(e) => wijzig({ leesgemak: e.currentTarget.checked })} data-testid="leesgemak" /><span>Leesgemak: extra ruimte tussen letters en woorden</span></label>
        <label class="schakel"><input type="checkbox" checked={laag.schoolmodus} onChange={(e) => wijzig({ schoolmodus: e.currentTarget.checked })} /><span>Schoolmodus: strengere leermodus op ingestelde tijden</span></label>
      </section>

      {stem && stem.stemmen.length > 0 && (
        <section class="kaart" data-testid="kind-stem">
          <h2>Voorleesstem</h2>
          <span class="klein">{naam} kan de stem ook zelf kiezen op de tablet. Wie het laatst kiest, bepaalt de stem.</span>
          <StemKeuze api={p.api} waarde={stem.stem} opties={stem.stemmen} onKies={kiesStem} />
          {stemBewaard && <span class="klein goed" role="status" data-testid="stem-bewaard">Stem bewaard.</span>}
        </section>
      )}

      <section class="kaart" data-testid="gevoelige-onderwerpen">
        <h2>Gevoelige onderwerpen</h2>
        <span class="klein">Bij “niet bespreken” zegt Waarom: “Dit is een goed onderwerp om met je ouder te bespreken.”</span>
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
        <button type="button" class="knop" data-testid="naar-instructie" onClick={p.onInstructie}>Bekijk de volledige instructie</button>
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

export function Volledig(p: { api: OuderApi; kind: KindKort; onTerug: () => void }): JSX.Element {
  const [i, zetI] = useState<Instructie | null>(null);
  useEffect(() => {
    void p.api.volledigeInstructie(p.kind.id).then(zetI);
  }, [p.api, p.kind.id]);
  return (
    <div class="telefoon" data-testid="scherm-instructie">
      <Bovenrij onTerug={p.onTerug} tekst={`Instructie · ${p.kind.bijnaam}`} />
      <h1>De volledige instructie</h1>
      <p class="uitleg">Dit is precies wat Waarom meekrijgt bij elke vraag van {p.kind.bijnaam}. Alleen lezen.</p>
      {!i ? <span role="status">Laden…</span> : (
        <>
          <section class="kaart"><h2>1. Veiligheidskern (niet aan te passen)</h2><pre class="instructie" data-testid="instructie-kern">{i.kern}</pre></section>
          <section class="kaart"><h2>2. Leeftijdsprofiel</h2><pre class="instructie" data-testid="instructie-leeftijd">{i.leeftijd}</pre></section>
          <section class="kaart"><h2>3. Jouw afspraken</h2><pre class="instructie" data-testid="instructie-gezin">{i.gezin}</pre></section>
        </>
      )}
    </div>
  );
}
