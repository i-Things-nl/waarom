import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { Herstelkaart as KaartData, OuderApi } from '../gemeen/ouder-api.ts';
import { Bovenrij, QrPlaceholder } from './onderdelen.tsx';

// Herstelkaart voor de installatiewizard (uitleg, kaart, controle van groep 3 en 6). De ouder-app zelf gebruikt
// `Herstelkaart` in toegang.tsx (met de herstelcode uit de installatie); de wizard haalt de kaart bij de server.

/** Stap 1 van de herstelkaart: "kwijt is kwijt" vóór de kaart wordt getoond. */
export function HerstelUitleg(p: { aanbieder: string; onTerug?: () => void; onVerder: () => void }): JSX.Element {
  const [begrepen, zetBegrepen] = useState(false);
  return (
    <div class="telefoon" data-testid="scherm-herstel-uitleg">
      {p.onTerug && <Bovenrij onTerug={p.onTerug} tekst="Herstelkaart" />}
      <h1>Bewaar je herstelkaart goed</h1>
      <p class="uitleg">Je gesprekken staan versleuteld. {p.aanbieder} kan ze niet lezen en dus ook niet terughalen. <b>Raak je alle apparaten kwijt, dan is alleen deze kaart je herstel.</b> De kaart is ook de sleutel van je back-ups: wie hem heeft, samen met een back-up, kan alles lezen. Bewaar hem dus ergens anders dan de USB-stick met de back-ups.</p>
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

/** Stap 2 en 3: de kaart (printbaar) en een controle. Geen kopieerknop. */
export function HerstelKaart(p: { api: OuderApi; onKlaar: () => void }): JSX.Element {
  const [k, zetK] = useState<KaartData | null>(null);
  const [g3, zetG3] = useState('');
  const [g6, zetG6] = useState('');
  const [fout, zetFout] = useState(false);
  useEffect(() => {
    void p.api.herstelkaart().then(zetK);
  }, [p.api]);
  if (!k) return <div class="telefoon" role="status">Laden…</div>;
  const goed = (i: number, w: string) => w.trim().toUpperCase().replace(/\s/g, '') === k.sleutel[i];
  const controleer = () => {
    if (goed(2, g3) && goed(5, g6)) void p.api.bevestigHerstelkaart().then(p.onKlaar);
    else zetFout(true);
  };
  return (
    <div class="telefoon" data-testid="scherm-herstelkaart">
      <section class="kaart herstelkaart" data-testid="kaart">
        <b style={{ fontSize: '17px' }}>Herstelkaart Waarom · {k.gezinsnaam}</b>
        <div class="sleutel" data-testid="herstelsleutel" aria-label="Herstelsleutel">
          {k.sleutel.map((g, i) => <span key={i}>{g}</span>)}
        </div>
        <QrPlaceholder code={k.sleutel.join('')} />
        <span class="klein">{k.datum}. Bewaar op een veilige plek, niet bij de back-up. Geef hem niemand.</span>
      </section>
      <div class="rij noprint">
        <button type="button" class="hoofdknop" data-testid="print" onClick={() => window.print()}>Afdrukken</button>
        <button type="button" class="knop" style={{ flex: 'none' }} data-testid="bewaar-pdf" onClick={() => window.print()}>Bewaar als pdf</button>
      </div>
      <section class="kaart noprint">
        <b>Controleer je kaart</b>
        <span class="klein">Typ de 4 tekens van groep 3 en groep 6 over. Het kleine nummer op de kaart staat voor de groep.</span>
        <div class="veld"><label for="g3">Groep 3</label><input id="g3" type="text" autoComplete="off" autoCapitalize="characters" maxLength={5} data-testid="groep3" value={g3} onInput={(e) => { zetG3(e.currentTarget.value); zetFout(false); }} /></div>
        <div class="veld"><label for="g6">Groep 6</label><input id="g6" type="text" autoComplete="off" autoCapitalize="characters" maxLength={5} data-testid="groep6" value={g6} onInput={(e) => { zetG6(e.currentTarget.value); zetFout(false); }} /></div>
        {fout && <div class="fout" role="alert" data-testid="herstel-fout">Dat klopt niet met de kaart. Kijk nog eens goed.</div>}
        <button type="button" class="hoofdknop" disabled={!g3.trim() || !g6.trim()} data-testid="bewaard-kaart" onClick={controleer}>Ik heb hem bewaard</button>
      </section>
    </div>
  );
}
