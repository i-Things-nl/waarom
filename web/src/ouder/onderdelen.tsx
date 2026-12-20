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

export type KaartKleur = 'blauw' | 'oranje' | 'groen' | 'roze' | 'geel' | 'paars';

/** Kleine lijniconen voor de kaartkoppen (24×24, currentColor). */
const ICOON_PADEN: Record<string, JSX.Element> = {
  week: <><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  gesprek: <><path d="M4 5h16v11H9l-5 4z" /><path d="M8 9h8M8 12h5" /></>,
  euro: <><path d="M17 6a7 7 0 1 0 0 12" /><path d="M4 10h9M4 14h9" /></>,
  apparaat: <><rect x="6" y="2.5" width="12" height="19" rx="3" /><path d="M11 18h2" /></>,
  lijst: <><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1" /><circle cx="4.5" cy="12" r="1" /><circle cx="4.5" cy="18" r="1" /></>,
  slot: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
  bel: <><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" /><path d="M10 21h4" /></>,
  mensen: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6" /></>,
  wolk: <><path d="M7 18a5 5 0 1 1 1-9.9A6 6 0 0 1 19 10a4 4 0 0 1-1 8z" /><path d="M12 11v6M9.5 14.5L12 17l2.5-2.5" /></>,
  schild: <><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" /><path d="M9 12l2 2 4-4" /></>,
  kaart: <><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M7 11h4M7 14h7" /></>,
  sleutel: <><circle cx="8" cy="15" r="4" /><path d="M11 12l9-9M17 6l3 3" /></>,
  map: <><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></>,
  link: <><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></>,
  klok: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
};
export type IcoonNaam = keyof typeof ICOON_PADEN;

export function Icoon({ naam, maat = 20 }: { naam: IcoonNaam; maat?: number }): JSX.Element {
  return (
    <svg aria-hidden="true" width={maat} height={maat} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      {ICOON_PADEN[naam]}
    </svg>
  );
}

/** Kop van een kaart: gekleurd icoontje, titel en (optioneel) iets rechts, zoals een knop of een getal. */
export function KaartKop(p: { titel: string; icoon?: IcoonNaam; kleur?: KaartKleur; children?: ComponentChildren }): JSX.Element {
  return (
    <div class="kaartkop">
      {p.icoon && <span class={`kaarticoon ${p.kleur ?? 'blauw'}`}><Icoon naam={p.icoon} /></span>}
      <h2>{p.titel}</h2>
      {p.children}
    </div>
  );
}

export function Kaart(p: { titel?: string; groot?: boolean; icoon?: IcoonNaam; kleur?: KaartKleur; rechts?: ComponentChildren; children: ComponentChildren; testid?: string }): JSX.Element {
  return (
    <section class={p.groot ? 'kaart groot' : 'kaart'} data-testid={p.testid}>
      {p.titel && <KaartKop titel={p.titel} {...(p.icoon ? { icoon: p.icoon } : {})} {...(p.kleur ? { kleur: p.kleur } : {})}>{p.rechts}</KaartKop>}
      {p.children}
    </section>
  );
}
