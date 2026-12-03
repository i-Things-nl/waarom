import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { POORTCODE, TABLET_CODE, normaliseer } from '../gemeen/nep-sleutel.ts';
import { QrPlaceholder } from '../ouder/onderdelen.tsx';
import './ouderpoort.css';

/**
 * Tablet-kant van de sleutelverdracht (tablet → telefoon, M7 punt 4). Staat NIET in de kindschermen: de
 * route is `?ouder=sleutel`. De tablet toont de QR pas nadat de ouder de eenmalige code van zijn telefoon
 * heeft ingevoerd, zodat een kind nooit zomaar een sleutel te zien krijgt. Nep: vaste codes (nep-sleutel.ts).
 */
export function OuderPoort(p: { onTerug?: () => void }): JSX.Element {
  const [invoer, zetInvoer] = useState('');
  const [fout, zetFout] = useState(false);
  const [open, zetOpen] = useState(false);
  return (
    <main class="ouderpoort" data-testid="ouderpoort">
      {p.onTerug && <button type="button" class="poort-terug" data-testid="poort-terug" onClick={p.onTerug}>Terug naar Waarom</button>}
      <h1>Voor ouders</h1>
      {!open ? (
        <>
          <p>Dit scherm is voor ouders. Voer de code in die op je telefoon staat.</p>
          <label for="poort-in">Code van je telefoon</label>
          <input id="poort-in" type="text" inputMode="numeric" autoComplete="off" data-testid="poort-invoer" value={invoer} onInput={(e) => { zetInvoer(e.currentTarget.value); zetFout(false); }} />
          {fout && <p class="fout" role="alert" data-testid="poort-fout">Deze code klopt niet. Kijk op je telefoon voor een nieuwe code.</p>}
          <button type="button" data-testid="poort-open" onClick={() => (normaliseer(invoer) === POORTCODE ? zetOpen(true) : zetFout(true))}>Toon de QR-code</button>
        </>
      ) : (
        <>
          <p>Scan deze code met je telefoon. Hij werkt 5 minuten en maar één keer. Laat hem niet aan anderen zien.</p>
          <QrPlaceholder code={TABLET_CODE} />
          <span class="code" data-testid="tablet-code">{TABLET_CODE}</span>
          <button type="button" data-testid="poort-sluit" onClick={() => { zetOpen(false); zetInvoer(''); }}>Sluiten</button>
        </>
      )}
    </main>
  );
}
