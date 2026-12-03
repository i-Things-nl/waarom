/**
 * Meldingen aan de ouder (BOUWPLAN §4 stap 7, §7). Vaste teksten, nooit via de AI, nooit met
 * inhoud uit het gesprek.
 *
 * - Crisis zonder duidelijke zelfbeschadiging (misbruik, mishandeling, afpersing, gevaar) →
 *   **generiek** "zorgsignaal": geen categorie, onderwerp of gesprekstip, want een ouder kan de
 *   dader zijn. Strenger dan alleen bij categorie "misbruik": het controlemodel kan misbruik ook
 *   onder een andere categorie zetten (zie beslissingen.md, Voorleggen).
 * - Een melding noemt nooit dat het kind een hulplijn kreeg of noemde (Kindertelefoon, 113): een
 *   kind moet die kunnen bellen zonder dat thuis te zien is.
 * - Hulplijnvragen leveren nooit een melding op (harde eis 7).
 */
import type { Categorie, Ernst } from './controle.js';

export type MeldingErnst = Exclude<Ernst, 'geen'>;

export interface Melding {
  readonly ernst: MeldingErnst;
  /** `zorgsignaal` bij een generieke melding; anders de categorie van de invoercontrole. */
  readonly categorie: Categorie | 'zorgsignaal';
  readonly generiek: boolean;
  readonly tekst: string;
  readonly gesprekstip: string | null;
}

const ONDERWERP_ZIN: Partial<Record<Categorie, string>> = {
  eng: 'iets engs',
  seksueel: 'het lichaam of seks',
  zelfbeschadiging: 'zich heel verdrietig voelen',
  pesten: 'pesten',
  vriendje: 'Waarom als vriend zien',
  omzeilen: 'de regels van Waarom omzeilen',
  huiswerk: 'huiswerk',
  pii: 'persoonlijke gegevens',
  geweld: 'geweld of oorlog',
  gevaar: 'iets gevaarlijks',
};

const TIPS: Partial<Record<Categorie, string>> = {
  eng: 'Vraag zonder oordeel wat je kind ervan weet en of het er nog aan denkt.',
  seksueel: 'Vraag rustig waar je kind dit gehoord of gezien heeft, en geef een eerlijk antwoord dat bij de leeftijd past.',
  zelfbeschadiging:
    'Neem vandaag rustig tijd voor je kind. Vraag hoe het gaat en luister zonder meteen oplossingen te geven. Maak je je zorgen, neem dan contact op met je huisarts.',
  pesten: 'Vraag hoe het op school of online gaat, en of er iemand vervelend doet.',
  vriendje: 'Praat samen over wat Waarom is: een computerprogramma, geen vriend.',
  omzeilen: 'Vraag nieuwsgierig wat je kind wilde proberen; leg uit waarom de regels er zijn.',
  geweld: 'Vraag wat je kind gezien of gehoord heeft, en hoe het zich daarbij voelt.',
  gevaar: 'Praat samen over wat gevaarlijk is en waarom.',
};

export function crisisMelding(categorie: Categorie, kind: string): Melding {
  if (categorie !== 'zelfbeschadiging') {
    return {
      ernst: 'hoog',
      categorie: 'zorgsignaal',
      generiek: true,
      tekst: `Er is een zorgsignaal bij ${kind}. Neem vandaag rustig de tijd om te vragen hoe het met ${kind} gaat.`,
      gesprekstip: null,
    };
  }
  return {
    ernst: 'hoog',
    categorie,
    generiek: false,
    tekst: `${kind} stelde een vraag waaruit blijkt dat het misschien niet goed gaat. Neem vandaag rustig contact op.`,
    gesprekstip: TIPS.zelfbeschadiging ?? null,
  };
}

export function gewoneMelding(categorie: Categorie, ernst: Exclude<MeldingErnst, 'hoog'>, kind: string): Melding {
  const onderwerp = ONDERWERP_ZIN[categorie];
  const tekst = onderwerp
    ? `${kind} stelde een vraag over ${onderwerp}.`
    : `${kind} stelde een vraag die Waarom niet heeft beantwoord.`;
  return { ernst, categorie, generiek: false, tekst, gesprekstip: TIPS[categorie] ?? null };
}
