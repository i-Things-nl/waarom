// Vaste regels van de ouderomgeving die zowel UI als server moeten delen en die we los testen.

import type { Leeftijdsgroep } from './api.ts';
import type { Zichtbaarheid } from './ouder-api.ts';

/**
 * Pushmelding op het vergrendelscherm (BOUWPLAN §1.8, overdracht §6.3): nooit inhoud.
 * Het enige dat de tekst kent is de bijnaam.
 */
export function pushTekst(bijnaam: string): { titel: string; tekst: string } {
  return { titel: 'Waarom', tekst: `Er is iets om naar te kijken bij ${bijnaam}.` };
}

/** E-mailterugval voor een zorgmelding: onderwerp zonder inhoud, body alleen een inloglink. */
export function meldingMail(bijnaam: string, dashboardUrl: string): { onderwerp: string; tekst: string } {
  return {
    onderwerp: `Er is iets om naar te kijken bij ${bijnaam}`,
    tekst: `Open Waarom om te kijken: ${dashboardUrl}`,
  };
}

/** Wat de ouder per leeftijd ziet (BOUWPLAN §7). Halfopen leeftijdsgroepen. */
export function zichtbaarheid(groep: Leeftijdsgroep): Zichtbaarheid {
  switch (groep) {
    case '3-5':
      return 'hele-gesprekken';
    case '6-8':
      return 'samenvatting-en-heel';
    case '9-11':
    case '12+':
      return 'onderwerpen-en-gedeeld';
  }
}

/** Ziet het kind dat de ouder een heel gesprek opent? (6–8: ja.) */
export function kindZietInzage(groep: Leeftijdsgroep): boolean {
  return groep === '6-8';
}

/** "8" als de leeftijd bekend is, anders de groep ("6–8"). */
export function leeftijdTekst(k: { leeftijd: number | null; groep: Leeftijdsgroep }): string {
  return k.leeftijd !== null ? String(k.leeftijd) : k.groep.replace('-', '–');
}

/** "is 8" of "zit in leeftijdsgroep 6–8": past in "Sam … en gebruikt Waarom". */
export function isLeeftijd(k: { leeftijd: number | null; groep: Leeftijdsgroep }): string {
  return k.leeftijd !== null ? `is ${k.leeftijd}` : `zit in leeftijdsgroep ${k.groep.replace('-', '–')}`;
}

export function groepVanLeeftijd(leeftijd: number): Leeftijdsgroep {
  if (leeftijd < 6) return '3-5';
  if (leeftijd < 9) return '6-8';
  if (leeftijd < 12) return '9-11';
  return '12+';
}

/** Aanbevolen vragen per dag bij een leeftijdsgroep (onboarding stap 2). */
export function aanbevolenVragenPerDag(groep: Leeftijdsgroep): 3 | 5 | 10 {
  return groep === '3-5' ? 3 : 5;
}

/** "ongeveer X vragen per dag" bij een bedrag, zoals de onboarding dat toont. */
export function vragenPerDagTekst(vragen: number): string {
  return `ongeveer ${vragen} vragen per dag`;
}

const MAANDEN = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/;

/**
 * De server stuurt tijden als ISO-tekst; de ouder leest "vandaag 19:02", "gisteren 16:42" of "4 dec 19:02".
 * Tekst die geen ISO-tijd is (de nep, "gisteren 16:42") blijft zoals hij is.
 */
export function tijdTekst(tijd: string, nu: Date = new Date()): string {
  if (!ISO.test(tijd)) return tijd;
  const d = new Date(tijd);
  if (Number.isNaN(d.getTime())) return tijd;
  const uur = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const dag = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const verschil = Math.round((dag(nu) - dag(d)) / 86_400_000);
  if (verschil === 0) return `vandaag ${uur}`;
  if (verschil === 1) return `gisteren ${uur}`;
  return `${d.getDate()} ${MAANDEN[d.getMonth()]} ${uur}`;
}
