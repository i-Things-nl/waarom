import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import type { Dashboard, KindKort } from '../gemeen/ouder-api.ts';
import { tijdTekst } from '../gemeen/ouder-regels.ts';
import { Icoon } from './onderdelen.tsx';

type Stap = { klaar: boolean; titel: string; uitleg: string; knop?: { tekst: string; testid: string; doe: () => void } };

/**
 * "Gesprekken van <kind> lezen": de vaste ingang bovenaan de pagina van een kind. Laat in stappen zien wat al klaar is
 * en wat nog moet (tablet koppelen, eerste back-up, wat je per leeftijd ziet), met een knop voor de volgende stap.
 * Ouders vonden niet waar en hoe ze de gesprekken van hun kind konden lezen (2026-12-20).
 */
export function GesprekkenGids(p: { d: Dashboard; kind: KindKort; onKoppel: () => void; onNaarGesprekken: () => void; onVernieuw: () => void }): JSX.Element {
  const { d, kind } = p;
  const naam = kind.bijnaam;
  const partner = d.overzicht !== undefined;
  const tablet = d.apparaten.some((a) => a.soort === 'kind' && !/ingetrokken/i.test(a.status));
  const sleutel = !(d.overzicht?.problemen.some((x) => x.soort === 'geen-sleutel') ?? false);
  const backup = !partner || d.overzicht?.laatsteBackup !== null;
  const gesprekken = d.gesprekken.length > 0;
  const [open, zetOpen] = useState(false);

  const stappen: Stap[] = [
    {
      klaar: tablet,
      titel: `Koppel de tablet of telefoon van ${naam}`,
      uitleg: tablet ? 'Gekoppeld.' : `Scan de QR-code met de tablet van ${naam}. Daarna praat ${naam} daar met Waarom.`,
      ...(tablet ? {} : { knop: { tekst: 'Nu koppelen (QR)', testid: 'gids-koppel', doe: p.onKoppel } }),
    },
    ...(partner
      ? [
          {
            klaar: sleutel,
            titel: 'Herstelkaart op deze telefoon',
            uitleg: sleutel ? 'Deze telefoon kan de gesprekken openen.' : 'Typ je herstelkaart in op deze telefoon (Instellingen › Herstelkaart). Zonder kaart kan niemand de gesprekken openen, wij ook niet.',
          },
          {
            klaar: backup,
            titel: `${naam} stelt een vraag op de tablet`,
            uitleg: backup && d.overzicht?.laatsteBackup
              ? `Laatst bijgewerkt: ${tijdTekst(d.overzicht.laatsteBackup)}.`
              : `Zodra ${naam} een vraag stelt en Waarom open laat staan, stuurt de tablet de gesprekken versleuteld door. Na ongeveer 10 minuten staan ze hier.`,
          },
        ]
      : [
          {
            klaar: gesprekken,
            titel: `${naam} stelt een vraag op de tablet`,
            uitleg: gesprekken ? 'Er staan gesprekken klaar.' : `Nog geen gesprekken deze week. Zodra ${naam} iets vraagt, staat het hier meteen.`,
          },
        ]),
  ];
  const klaar = stappen.every((s) => s.klaar);
  const volgende = stappen.find((s) => !s.klaar);
  const toon = open || !klaar;

  return (
    <section class={`kaart gids${klaar ? ' gids-klaar' : ''}`} data-testid="gesprekken-gids" data-klaar={klaar ? 'ja' : 'nee'}>
      <div class="kaartkop">
        <span class={`kaarticoon ${klaar ? 'groen' : 'blauw'}`}><Icoon naam="gesprek" /></span>
        <h2>Gesprekken van {naam} lezen</h2>
      </div>
      <p class="gids-stand" data-testid="gids-stand">
        {klaar
          ? gesprekken
            ? `Alles staat klaar. Je ziet ${d.gesprekken.length} ${d.gesprekken.length === 1 ? 'gesprek' : 'gesprekken'} van de afgelopen week.`
            : `Alles staat klaar. Deze week heeft ${naam} nog niets gevraagd.`
          : `Nog ${stappen.filter((s) => !s.klaar).length} ${stappen.filter((s) => !s.klaar).length === 1 ? 'stap' : 'stappen'}: ${volgende ? volgende.titel.charAt(0).toLowerCase() + volgende.titel.slice(1) : ''}.`}
      </p>
      <div class="rij gids-knoppen">
        {klaar && gesprekken && <button type="button" class="knop blauw" data-testid="gids-naar-gesprekken" onClick={p.onNaarGesprekken}>Gesprekken bekijken</button>}
        {volgende?.knop && <button type="button" class="knop blauw" data-testid={volgende.knop.testid} onClick={volgende.knop.doe}>{volgende.knop.tekst}</button>}
        {partner && tablet && <button type="button" class="knop" data-testid="gids-vernieuw" onClick={p.onVernieuw}>Vernieuwen</button>}
        {klaar && <button type="button" class="knop" aria-expanded={open} data-testid="gids-hoe" onClick={() => zetOpen(!open)}>{open ? 'Verberg uitleg' : 'Hoe werkt het?'}</button>}
      </div>
      {toon && (
        <>
          <ol class="stappen" data-testid="gids-stappen">
            {stappen.map((s, i) => (
              <li key={s.titel} class={s.klaar ? 'klaar' : s === volgende ? 'nu' : ''} data-testid={`gids-stap-${i + 1}`}>
                <span class="stapnr" aria-hidden="true">{s.klaar ? '✓' : i + 1}</span>
                <div>
                  <b>{s.titel}</b>
                  <span>{s.uitleg}</span>
                </div>
              </li>
            ))}
          </ol>
          <div class="slot gids-leeftijd" data-testid="gids-leeftijd">
            <Icoon naam="slot" />
            <span>
              {d.zichtbaarheid === 'hele-gesprekken'
                ? `Wat je ziet: alle gesprekken van ${naam}, helemaal.`
                : d.zichtbaarheid === 'samenvatting-en-heel'
                  ? `Wat je ziet: van elk gesprek het onderwerp en een samenvatting. Tik op "Heel gesprek" om alles te lezen.`
                  : `Wat je ziet: de onderwerpen. Een heel gesprek lees je alleen als ${naam} het deelt. Dat doet ${naam} op de tablet: rechtsboven "Wat zien mijn ouders?", dan "Laat … mijn laatste gesprek lezen". Privé is de standaard. Bij een zorgmelding krijg je altijd bericht.`}
            </span>
          </div>
          {partner && (
            <span class="klein">
              De gesprekken staan versleuteld op de tablet. Alleen telefoons met jullie herstelkaart kunnen ze openen, de server niet. Je leest ze dus altijd hier, op je eigen telefoon.
            </span>
          )}
        </>
      )}
    </section>
  );
}
