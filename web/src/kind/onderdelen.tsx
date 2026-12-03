import type { JSX } from 'preact';
import type { Stem } from './staat.ts';
import { Microfoon, Oog, Palet, Vraagteken } from './iconen.tsx';
import { T, bolletjesLabel } from './teksten.ts';

/** Vaste bovenbalk: identiteitspil met label "computer", vragen-bolletjes, tegels Wereld en Ouders (112 × 112). */
export function Bovenbalk(p: { over: number; budget: number; onWereld: () => void; onOuders: () => void }): JSX.Element {
  const label = bolletjesLabel(p.over);
  const bolletjes = p.budget <= 10 ? Array.from({ length: p.budget }, (_, i) => i < p.over) : [];
  return (
    <div class="balk" data-testid="bovenbalk">
      <div class="pil">
        <Vraagteken />
        <span class="merk">{T.merk}</span>
        {/* Vast label (AI Act art. 50, BOUWPLAN §1.6): nooit weg te thematiseren. */}
        <span class="label" data-testid="label-computer">{T.label}</span>
      </div>
      <div class="bol-blok" role="img" aria-label={label} data-testid="bolletjes" data-over={p.over}>
        {bolletjes.length > 0 && (
          <div class="bol-rij">
            {bolletjes.map((vol, i) => (
              <span key={i} class={vol ? 'bol' : 'bol leeg'} data-vol={vol ? '1' : '0'} />
            ))}
          </div>
        )}
        <span class="bol-tekst" data-testid="bolletjes-tekst">{label}</span>
      </div>
      <div class="tegels">
        <button type="button" class="tegel" data-testid="tegel-wereld" aria-label="Mijn wereld kiezen" onClick={p.onWereld}>
          <Palet />
          Wereld
        </button>
        <button type="button" class="tegel" data-testid="tegel-ouders" aria-label="Wat zien mijn ouders?" onClick={p.onOuders}>
          <Oog />
          Ouders
        </button>
      </div>
    </div>
  );
}

const HOOGTES = [70, 110, 90, 110, 70];

/**
 * De microfoonknop in vier standen; vorm én beweging verschillen (overdracht §2.2):
 * klaar = microfoon + ademende ring · luistert = vijf balkjes + pulserende ringen ·
 * denkt = drie draaiende stippen. (praat staat op het antwoordscherm.)
 */
export function MicKnop(p: { stem: Stem; onTik: () => void }): JSX.Element {
  const { stem } = p;
  const label = stem === 'luistert' ? 'Stop met luisteren' : 'Stel een vraag';
  return (
    <div class="mic-wrap" data-testid="mic" data-stand={stem}>
      <span class={stem === 'luistert' ? 'mic-ring wq-ring' : stem === 'klaar' ? 'mic-ring wq-breathe' : 'mic-ring'} />
      {stem === 'luistert' && <span class="mic-ring2 wq-ring" />}
      <button type="button" class="mic" data-testid="mic-knop" aria-label={label} disabled={stem === 'denkt'} onClick={p.onTik}>
        {stem === 'klaar' && <Microfoon />}
        {stem === 'luistert' && (
          <span class="balkjes" data-vorm="balkjes">
            {HOOGTES.map((h, i) => (
              <span key={i} class={`balkje wq-bar${i > 0 ? ` wq-bar${i + 1}` : ''}`} style={{ height: `${h}px` }} />
            ))}
          </span>
        )}
        {stem === 'denkt' && (
          <span class="stippen wq-spin" data-vorm="stippen">
            <span class="stip" style={{ left: '48px', top: '0' }} />
            <span class="stip" style={{ left: '4px', top: '76px', opacity: 0.7 }} />
            <span class="stip" style={{ right: '4px', top: '76px', opacity: 0.45 }} />
          </span>
        )}
      </button>
    </div>
  );
}
