import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { Dashboard, KindRegelUi, OuderApi } from '../gemeen/ouder-api.ts';
import { KaartKop, Keuzes } from './onderdelen.tsx';

type Venster = 'doordeweeks' | 'weekend';
const VENSTERS: { k: Venster; titel: string; dagen: string }[] = [
  { k: 'doordeweeks', titel: 'Doordeweeks', dagen: 'ma – vr' },
  { k: 'weekend', titel: 'Weekend', dagen: 'za – zo' },
];
const STANDAARD_TIJDEN: NonNullable<KindRegelUi['tijden']> = { doordeweeks: ['15:00', '18:30'], weekend: ['09:00', '18:30'] };

/** "15:00" → minuten sinds middernacht */
const minuten = (t: string): number => {
  const [u, m] = t.split(':').map(Number);
  return (u ?? 0) * 60 + (m ?? 0);
};

/** Een dagbalk van 0 tot 24 uur met het open venster ingekleurd. */
function Dagbalk({ venster }: { venster: [string, string] }): JSX.Element {
  const van = minuten(venster[0]);
  const tot = minuten(venster[1]);
  const leeg = tot <= van;
  return (
    <div class="dagbalk" role="img" aria-label={leeg ? 'De hele dag dicht' : `Open van ${venster[0]} tot ${venster[1]}`}>
      {!leeg && <div style={{ left: `${(van / 1440) * 100}%`, width: `${((tot - van) / 1440) * 100}%` }} />}
      <span style={{ left: '25%' }} /><span style={{ left: '50%' }} /><span style={{ left: '75%' }} />
    </div>
  );
}

/**
 * "Wanneer werkt Waarom": de tijden en het aantal vragen per dag, met "Aanpassen". De ouder bewerkt zijn eigen regel;
 * stellen meer ouders iets in, dan geldt de strengste (dat zegt de kaart erbij).
 */
export function TijdenKaart(p: { api: OuderApi; kindId: string; naam: string; d: Dashboard; leermodus: string; onBewaard: () => void }): JSX.Element {
  const { d } = p;
  const geldend = d.regel;
  const [bewerk, zetBewerk] = useState<KindRegelUi | null>(null);
  const [fout, zetFout] = useState<string | null>(null);
  const [bewaard, zetBewaard] = useState(false);
  useEffect(() => { zetBewerk(null); zetFout(null); zetBewaard(false); }, [p.kindId]);

  const begin = () => {
    const basis = d.mijnRegel ?? geldend ?? { vragenPerDag: 5, maxPerMaandEuro: null, tijden: STANDAARD_TIJDEN };
    zetBewerk(structuredClone(basis));
    zetFout(null);
    zetBewaard(false);
  };

  const bewaar = () => {
    if (!bewerk) return;
    if (bewerk.tijden && VENSTERS.some(({ k }) => bewerk.tijden && minuten(bewerk.tijden[k][1]) <= minuten(bewerk.tijden[k][0]))) {
      zetFout('De eindtijd moet na de begintijd liggen.');
      return;
    }
    void p.api.bewaarRegels(p.kindId, bewerk).then(
      () => { zetBewerk(null); zetBewaard(true); p.onBewaard(); },
      (x) => zetFout(x instanceof Error ? x.message : 'Bewaren lukte niet. Probeer het opnieuw.'),
    );
  };

  if (bewerk) {
    const t = bewerk.tijden;
    const zetTijd = (k: Venster, i: 0 | 1, w: string) => {
      if (!t) return;
      const nieuw: [string, string] = [...t[k]];
      nieuw[i] = w;
      zetBewerk({ ...bewerk, tijden: { ...t, [k]: nieuw } });
      zetFout(null);
    };
    return (
      <section class="kaart accent-kaart" data-testid="tijden" data-bewerk="ja">
        <KaartKop titel="Tijden aanpassen" icoon="klok" kleur="blauw" />
        <label class="schakel">
          <input type="checkbox" data-testid="tijden-aan" checked={t !== null} onChange={(e) => zetBewerk({ ...bewerk, tijden: e.currentTarget.checked ? (t ?? STANDAARD_TIJDEN) : null })} />
          <span>Alleen op vaste tijden</span>
        </label>
        {t && VENSTERS.map(({ k, titel, dagen }) => (
          <div class="venster-bewerk" key={k}>
            <div class="kopregel"><b>{titel}</b><span class="klein">{dagen}</span></div>
            <div class="rij tijdrij">
              <input type="time" aria-label={`${titel} van`} value={t[k][0]} data-testid={`regel-${k}-van`} onInput={(e) => zetTijd(k, 0, e.currentTarget.value)} />
              <span class="klein">tot</span>
              <input type="time" aria-label={`${titel} tot`} value={t[k][1]} data-testid={`regel-${k}-tot`} onInput={(e) => zetTijd(k, 1, e.currentTarget.value)} />
            </div>
            <Dagbalk venster={t[k]} />
          </div>
        ))}
        {!t && <span class="klein">Waarom is de hele dag open. Het aantal vragen per dag blijft gelden.</span>}
        <div class="veld">
          <span class="veldlabel">Vragen per dag</span>
          <Keuzes<number> label="Vragen per dag" testid="regel-vragen" waarde={bewerk.vragenPerDag ?? 0} onKies={(w) => zetBewerk({ ...bewerk, vragenPerDag: w })} opties={[{ waarde: 3, tekst: '3' }, { waarde: 5, tekst: '5' }, { waarde: 10, tekst: '10' }, { waarde: 15, tekst: '15' }, { waarde: 20, tekst: '20' }, { waarde: 30, tekst: '30' }]} />
        </div>
        {fout && <div class="fout" role="alert" data-testid="regel-fout">{fout}</div>}
        <div class="rij">
          <button type="button" class="knop blauw" data-testid="regel-bewaar" onClick={bewaar}>Bewaren</button>
          <button type="button" class="knop" data-testid="regel-annuleer" onClick={() => { zetBewerk(null); zetFout(null); }}>Annuleren</button>
        </div>
        {d.anderenRegels && <span class="klein">Stelt een andere ouder strengere tijden of minder vragen in, dan geldt die strengste regel.</span>}
      </section>
    );
  }

  return (
    <section class="kaart" data-testid="tijden">
      <KaartKop titel="Tijden" icoon="klok" kleur="blauw">
        {geldend && <button type="button" class="knop klein-knop" data-testid="tijden-aanpassen" onClick={begin}>Aanpassen</button>}
      </KaartKop>
      {geldend?.tijden ? (
        VENSTERS.map(({ k, titel, dagen }) => {
          const v = geldend.tijden?.[k] ?? ['00:00', '00:00'];
          return (
            <div class="venster" key={k} data-testid={`venster-${k}`}>
              <div class="kopregel"><b>{titel} <span class="klein">{dagen}</span></b><span class="tijdlabel">{minuten(v[1]) <= minuten(v[0]) ? 'dicht' : `${v[0]} – ${v[1]}`}</span></div>
              <Dagbalk venster={v} />
            </div>
          );
        })
      ) : geldend ? (
        <span class="tijdlabel" style={{ alignSelf: 'flex-start' }}>Altijd open</span>
      ) : (
        d.tijden.map((t) => <span key={t} style={{ color: '#3f3e3a' }}>{t}</span>)
      )}
      <div class="feitjes">
        {geldend && <span><b>{geldend.vragenPerDag ?? '∞'}</b> vragen per dag</span>}
        <span>Leermodus: <b>{p.leermodus.replace(/^Leermodus:\s*/i, '')}</b></span>
      </div>
      {bewaard && <span class="klein goed" role="status" data-testid="regel-bewaard">Bewaard. {p.naam} ziet de nieuwe tijden meteen.</span>}
    </section>
  );
}

/** "Vandaag": de bolletjes en extra vragen geven (1, 5 of 10), binnen het plafond per dag. */
export function VandaagKaart(p: { api: OuderApi; kindId: string; naam: string; d: Dashboard; onGegeven: () => void }): JSX.Element {
  const { vandaag, extra } = p.d;
  const [fout, zetFout] = useState<string | null>(null);
  const [gegeven, zetGegeven] = useState<number | null>(null);
  useEffect(() => { zetFout(null); zetGegeven(null); }, [p.kindId]);
  const stappen = extra?.stappen ?? [1, 5, 10];
  const over = extra ? Math.max(0, extra.max - extra.gegeven) : null;
  const geef = (n: number) => {
    zetFout(null);
    void p.api.geefExtraVraag(p.kindId, n).then(
      () => { zetGegeven(n); p.onGegeven(); },
      (x) => zetFout(x instanceof Error ? x.message : 'Dat lukte niet.'),
    );
  };

  return (
    <section class="kaart" data-testid="vandaag">
      <KaartKop titel="Vandaag" icoon="week" kleur="oranje" />
      {vandaag.totaal === null ? (
        <span style={{ color: '#3f3e3a' }} data-testid="vandaag-tekst">{vandaag.gebruikt} {vandaag.gebruikt === 1 ? 'vraag' : 'vragen'} vandaag · geen daglimiet</span>
      ) : (
        <>
          <div class="teller-groot">
            <span class="getal">{Math.max(0, vandaag.totaal - vandaag.gebruikt)}</span>
            <span class="klein">{Math.max(0, vandaag.totaal - vandaag.gebruikt) === 1 ? 'vraag over' : 'vragen over'}</span>
          </div>
          <div class="bolletjes" role="img" aria-label={`${vandaag.gebruikt} van ${vandaag.totaal} vragen gebruikt`}>
            {Array.from({ length: Math.min(vandaag.totaal, 20) }, (_, i) => <i key={i} class={i < vandaag.gebruikt ? '' : 'leeg'} />)}
          </div>
          <span class="klein" data-testid="vandaag-tekst">{vandaag.gebruikt} van {vandaag.totaal} vragen gebruikt</span>
          <div class="extra-blok">
            <span class="veldlabel">Vragen extra geven</span>
            <div class="extra-knoppen" role="group" aria-label="Vragen extra geven">
              {stappen.map((n) => (
                <button key={n} type="button" class="extra" data-testid={n === 1 ? 'extra-vraag' : `extra-vraag-${n}`} disabled={over !== null && n > over} onClick={() => geef(n)}>
                  <b>+{n}</b><span>{n === 1 ? 'vraag' : 'vragen'}</span>
                </button>
              ))}
            </div>
            {extra && <span class="klein" data-testid="extra-over">{over === 0 ? `Vandaag kan er niets meer bij (maximaal ${extra.max} extra per dag).` : `Vandaag nog ${over} extra mogelijk (maximaal ${extra.max} per dag).`}</span>}
            {gegeven !== null && <span class="klein goed" role="status" data-testid="extra-gegeven">{p.naam} kreeg {gegeven === 1 ? 'één vraag' : `${gegeven} vragen`} extra.</span>}
            {fout && <span class="klein let-op" role="alert" data-testid="extra-fout">{fout}</span>}
          </div>
        </>
      )}
    </section>
  );
}

