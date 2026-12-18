import type { ComponentChildren, JSX } from 'preact';
import { encode } from 'uqr';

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

/** Een echte QR-code (uqr, MIT); een telefooncamera leest hem en opent de link. Foutcorrectie M. */
export function Qr({ code }: { code: string }): JSX.Element {
  const { data, size } = encode(code, { ecc: 'M', border: 2 });
  let pad = '';
  data.forEach((rij, y) => rij.forEach((zwart, x) => {
    if (zwart) pad += `M${x} ${y}h1v1h-1z`;
  }));
  return (
    <svg class="qr" role="img" aria-label="QR-code" data-testid="qr" data-inhoud={code} viewBox={`0 0 ${size} ${size}`} shape-rendering="crispEdges">
      <rect width={size} height={size} fill="#fff" />
      <path d={pad} fill="#000" />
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
