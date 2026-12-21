// Simpel of geavanceerd: hoeveel knoppen de ouder ziet. Alleen een weergavekeuze op dit toestel (localStorage); de
// server en de veiligheid veranderen er niet door. Simpel is de standaard.
import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';

export type Modus = 'simpel' | 'geavanceerd';
const SLEUTEL = 'waarom-ouder-modus';
const GEBEURTENIS = 'waarom-modus';

export function leesModus(): Modus {
  try {
    return localStorage.getItem(SLEUTEL) === 'geavanceerd' ? 'geavanceerd' : 'simpel';
  } catch {
    return 'simpel';
  }
}

export function zetModus(m: Modus): void {
  try {
    localStorage.setItem(SLEUTEL, m);
  } catch {
    /* privé-venster: dan alleen voor nu */
  }
  window.dispatchEvent(new CustomEvent(GEBEURTENIS, { detail: m }));
}

/** De modus, en hij volgt mee als hij ergens anders in de app verandert. */
export function useModus(): [Modus, (m: Modus) => void] {
  const [m, zet] = useState<Modus>(leesModus);
  useEffect(() => {
    const bij = () => zet(leesModus());
    window.addEventListener(GEBEURTENIS, bij);
    return () => window.removeEventListener(GEBEURTENIS, bij);
  }, []);
  return [m, zetModus];
}

export function ModusSchakel(): JSX.Element {
  const [m, zet] = useModus();
  return (
    <div class="modus-schakel" role="radiogroup" aria-label="Weergave" data-testid="modus-schakel">
      <button type="button" role="radio" aria-checked={m === 'simpel'} class={m === 'simpel' ? 'aan' : ''} data-testid="modus-simpel" onClick={() => zet('simpel')}>Simpel</button>
      <button type="button" role="radio" aria-checked={m === 'geavanceerd'} class={m === 'geavanceerd' ? 'aan' : ''} data-testid="modus-geavanceerd" onClick={() => zet('geavanceerd')}>Geavanceerd</button>
    </div>
  );
}
