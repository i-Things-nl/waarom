/**
 * Verbruik → euro's (BOUWPLAN §3 "Kosten"). Bedragen in micro-euro (geheel getal), zoals in de
 * tabel `verbruik`.
 *
 * - OpenRouter meldt de kosten zelf (`usage.cost`, in USD). Die gebruiken we.
 * - Andere aanbieders melden alleen tokens; dan rekenen we met een prijstabel per model (USD per
 *   miljoen tokens). Staat het model er niet in, dan zijn de kosten onbekend (`null`); het budget
 *   telt dan alleen vragen.
 * - USD → EUR met een vaste koers uit de configuratie (geen wisselkoersdienst: geen phone-home).
 */
import type { Verbruik } from './types.js';

export interface ModelPrijs {
  /** USD per miljoen invoertokens. */
  readonly invoer: number;
  /** USD per miljoen uitvoertokens. */
  readonly uitvoer: number;
}

export interface KostenOpties {
  /** Euro per dollar. */
  readonly eurPerUsd: number;
  readonly prijzen?: Readonly<Record<string, ModelPrijs>>;
}

export const STANDAARD_EUR_PER_USD = 0.95;

export function kostenUsd(verbruik: Verbruik, model: string, opties: KostenOpties): number | null {
  if (verbruik.kostenUsd !== null) return verbruik.kostenUsd;
  const prijs = opties.prijzen?.[model];
  if (!prijs) return null;
  return (verbruik.invoerTokens * prijs.invoer + verbruik.uitvoerTokens * prijs.uitvoer) / 1_000_000;
}

/** Kosten in micro-euro, naar boven afgerond (liever iets te veel tellen dan te weinig). */
export function kostenMicroEur(verbruik: Verbruik, model: string, opties: KostenOpties): number | null {
  const usd = kostenUsd(verbruik, model, opties);
  if (usd === null) return null;
  if (!Number.isFinite(opties.eurPerUsd) || opties.eurPerUsd <= 0) throw new RangeError('eurPerUsd moet positief zijn.');
  return Math.ceil(usd * opties.eurPerUsd * 1_000_000 - 1e-9);
}

export function telVerbruik(a: Verbruik, b: Verbruik): Verbruik {
  return {
    invoerTokens: a.invoerTokens + b.invoerTokens,
    uitvoerTokens: a.uitvoerTokens + b.uitvoerTokens,
    kostenUsd: a.kostenUsd === null || b.kostenUsd === null ? null : a.kostenUsd + b.kostenUsd,
  };
}

export const GEEN_VERBRUIK: Verbruik = Object.freeze({ invoerTokens: 0, uitvoerTokens: 0, kostenUsd: 0 });
