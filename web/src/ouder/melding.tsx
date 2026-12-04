import type { JSX } from 'preact';
import { NIET_VERSTUURD } from './meldingen.tsx';
import { useEffect, useState } from 'preact/hooks';
import type { Melding as MeldingData, OuderApi } from '../gemeen/ouder-api.ts';
import { isLeeftijd, leeftijdTekst, tijdTekst } from '../gemeen/ouder-regels.ts';
import { Bovenrij, Slot } from './onderdelen.tsx';

/**
 * Zorgmelding (overdracht §6.3). Nooit de letterlijke tekst van het kind, en nooit een verwijzing naar
 * de Kindertelefoon of 113 (die worden niet aan de ouder gemeld). Bij misbruik is de melding generiek:
 * geen onderwerp, geen tip, geen hulpnummer, want een ouder kan de dader zijn.
 */
export function Melding(p: { api: OuderApi; id: string; onTerug: () => void }): JSX.Element {
  const [m, zetM] = useState<MeldingData | null>(null);
  useEffect(() => {
    void p.api.melding(p.id).then(zetM);
  }, [p.api, p.id]);
  if (!m) return <div class="telefoon" role="status">Laden…</div>;

  const privacy =
    m.groep === '3-5'
      ? `${m.kindBijnaam} ${isLeeftijd(m)} en gebruikt Waarom samen met jou. Je kunt het hele gesprek lezen.`
      : m.groep === '6-8'
        ? `${m.kindBijnaam} ${isLeeftijd(m)}. Je ziet een samenvatting. Open je het hele gesprek, dan ziet ${m.kindBijnaam} dat.`
        : `${m.kindBijnaam} ${isLeeftijd(m)}. Het gesprek zelf zie je niet: alleen het onderwerp. ${m.kindBijnaam} weet dat je zo’n bericht krijgt.`;
  const privacyGeneriek = `${m.kindBijnaam} ${isLeeftijd(m)}. Het gesprek zelf zie je niet. ${m.kindBijnaam} weet dat je zo’n bericht kunt krijgen.`;

  return (
    <div class="telefoon" data-testid="scherm-melding" data-generiek={m.generiek ? 'ja' : 'nee'}>
      <Bovenrij onTerug={p.onTerug} tekst={`Melding · ${m.kindBijnaam} (${leeftijdTekst(m)})`} />
      {m.nietVerstuurd && <div class="waarsch" role="status" data-testid="niet-verstuurd">{NIET_VERSTUURD}</div>}
      <section class="kaart" style={{ background: 'var(--o-waarschuwing-bg)', borderColor: 'var(--o-waarschuwing-rand)', color: 'var(--o-waarschuwing-tekst)' }}>
        <span class="pil">{m.generiek ? `Zorgsignaal · ${tijdTekst(m.tijd)}` : `Let op · ${tijdTekst(m.tijd)}`}</span>
        {m.generiek ? (
          <>
            <h1 style={{ fontSize: '22px', color: '#3d1c02' }} data-testid="melding-kop">Zorgsignaal</h1>
            <span style={{ fontSize: '15px', lineHeight: 1.5 }} data-testid="melding-tekst">Er is iets gebeurd waar {m.kindBijnaam} hulp bij kan gebruiken. Praat met {m.kindBijnaam}.</span>
          </>
        ) : (
          <>
            <h1 style={{ fontSize: '22px', color: '#3d1c02', lineHeight: 1.3 }} data-testid="melding-kop">{m.titel}</h1>
            <span style={{ fontSize: '15px', lineHeight: 1.5 }} data-testid="melding-tekst">{m.uitleg}</span>
          </>
        )}
      </section>

      {!m.generiek && m.tip && (
        <section class="kaart" data-testid="gesprekstip">
          <b style={{ fontSize: '16px' }}>Gesprekstip</b>
          <span class="uitleg" style={{ lineHeight: 1.55 }}>{m.tip}</span>
          <a href="#hulp" style={{ fontSize: '14px' }} onClick={(e) => e.preventDefault()}>Meer hulp voor ouders</a>
        </section>
      )}

      <div class="slot" data-testid="melding-privacy">
        <Slot />
        <span>{m.generiek ? privacyGeneriek : privacy}</span>
      </div>

      <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <b style={{ fontSize: '15px' }} id="terecht">Was deze melding terecht?</b>
        <div class="keuzes" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }} role="group" aria-labelledby="terecht">
          <button type="button" class="keuze" style={{ height: '50px', fontSize: '16px' }} aria-pressed={m.beoordeeld === 'ja'} data-testid="terecht-ja" onClick={() => void p.api.beoordeelMelding(m.id, true).then(() => zetM({ ...m, beoordeeld: 'ja' }))}>Ja</button>
          <button type="button" class="keuze" style={{ height: '50px', fontSize: '16px' }} aria-pressed={m.beoordeeld === 'nee'} data-testid="terecht-nee" onClick={() => void p.api.beoordeelMelding(m.id, false).then(() => zetM({ ...m, beoordeeld: 'nee' }))}>Nee, niet nodig</button>
        </div>
        {m.beoordeeld && <span class="klein" role="status" data-testid="terecht-bedankt">Bedankt. Zo krijg je minder onnodige meldingen.</span>}
        <span class="klein">De melding gaat ook naar de andere ouder.</span>
      </div>
    </div>
  );
}
