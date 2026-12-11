import type { ComponentChildren, JSX } from 'preact';

export const Pijl = (): JSX.Element => (
  <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M15 5l-7 7 7 7" />
  </svg>
);

export const Symbool = ({ kleur = 'var(--o-accent)' }: { kleur?: string }): JSX.Element => (
  <svg aria-hidden="true" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={kleur} stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="12" cy="12" r="9" />
    <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7" />
    <circle cx="12" cy="17" r=".6" />
  </svg>
);

export const Waarschuwing = (): JSX.Element => (
  <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style={{ flexShrink: 0 }}>
    <path d="M12 3l9 16H3z" />
    <path d="M12 10v4M12 17v.5" />
  </svg>
);

export const Slot = (): JSX.Element => (
  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style={{ flexShrink: 0, marginTop: '2px' }}>
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </svg>
);

/** Terugknop 44 × 44 plus "Stap n van 5" of een titel. */
export function Bovenrij(p: { onTerug?: () => void; tekst: string }): JSX.Element {
  return (
    <div class="bovenrij">
      {p.onTerug && (
        <button type="button" class="terug" aria-label="Terug" data-testid="terug" onClick={p.onTerug}>
          <Pijl />
        </button>
      )}
      <span class="klein">{p.tekst}</span>
    </div>
  );
}

export function Voortgang({ stap }: { stap: number }): JSX.Element {
  return (
    <div class="voortgang" role="img" aria-label={`Stap ${stap} van 5`} data-testid="voortgang" data-stap={stap}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} class={n <= stap ? 'vol' : ''} />
      ))}
    </div>
  );
}

export interface RadioOptie<T> {
  waarde: T;
  titel: string;
  uitleg?: string;
}

/** Radiokaarten (overdracht §6.2): `role="radiogroup"`, `aria-checked`. */
export function Radios<T extends string | number>(p: {
  label: string;
  waarde: T;
  opties: RadioOptie<T>[];
  onKies: (w: T) => void;
  testid: string;
  /** Een eigen knop naast elke kaart (bijvoorbeeld een luidspreker); niet ín de radioknop. */
  naast?: (o: RadioOptie<T>) => JSX.Element;
}): JSX.Element {
  return (
    <div class="radios" role="radiogroup" aria-label={p.label} data-testid={p.testid}>
      {p.opties.map((o) => {
        const kaart = (
          <button key={String(o.waarde)} type="button" class="radio" role="radio" aria-checked={o.waarde === p.waarde} data-testid={`${p.testid}-${String(o.waarde)}`} onClick={() => p.onKies(o.waarde)}>
            <span class="rond" />
            <span class="t">
              <b>{o.titel}</b>
              {o.uitleg && <span>{o.uitleg}</span>}
            </span>
          </button>
        );
        return p.naast ? (
          <div class="radio-rij" key={String(o.waarde)}>
            {kaart}
            {p.naast(o)}
          </div>
        ) : (
          kaart
        );
      })}
    </div>
  );
}

export function Keuzes<T extends string | number>(p: {
  label: string;
  waarde: T;
  opties: { waarde: T; tekst: string }[];
  onKies: (w: T) => void;
  testid: string;
}): JSX.Element {
  return (
    <div class="keuzes" role="group" aria-label={p.label}>
      {p.opties.map((o) => (
        <button key={String(o.waarde)} type="button" class="keuze" aria-pressed={o.waarde === p.waarde} data-testid={`${p.testid}-${String(o.waarde)}`} onClick={() => p.onKies(o.waarde)}>
          {o.tekst}
        </button>
      ))}
    </div>
  );
}

/**
 * Placeholder voor de QR-code: een vast blokkenpatroon uit de code. GEEN scanbare QR; de echte
 * QR-inhoud (koppelcode, 5 min, eenmalig) komt van de server in M2.
 */
export function QrPlaceholder({ code }: { code: string }): JSX.Element {
  const n = 21;
  let h = 0;
  for (const c of code) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const cellen: JSX.Element[] = [];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const zoeker = (x < 7 && y < 7) || (x > n - 8 && y < 7) || (x < 7 && y > n - 8);
      h = (h * 1103515245 + 12345) >>> 0;
      if (zoeker ? (x % 6 === 0 || y % 6 === 0 || x % 6 === 6 || (x > 1 && x < 5 && y > 1 && y < 5) || (x > n - 6 && x < n - 2 && y > 1 && y < 5) || (x > 1 && x < 5 && y > n - 6 && y < n - 2)) : (h >>> 16) % 2 === 0) {
        cellen.push(<rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" />);
      }
    }
  }
  return (
    <svg class="qr" role="img" aria-label="QR-code (voorbeeld)" data-testid="qr" viewBox={`0 0 ${n} ${n}`} shape-rendering="crispEdges" fill="#1c1c1a">
      {cellen}
    </svg>
  );
}

export function Kaart(p: { titel?: string; groot?: boolean; children: ComponentChildren; testid?: string }): JSX.Element {
  return (
    <section class={p.groot ? 'kaart groot' : 'kaart'} data-testid={p.testid}>
      {p.titel && <h2>{p.titel}</h2>}
      {p.children}
    </section>
  );
}
