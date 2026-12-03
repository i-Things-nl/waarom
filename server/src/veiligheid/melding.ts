/**
 * Meldingen aan de ouder (BOUWPLAN §4 stap 7, §7). Vaste teksten, nooit via de AI, nooit met
 * inhoud uit het gesprek.
 *
 * - Elke crisis → dezelfde generieke melding "zorgsignaal", zonder categorie, onderwerp of tip
 *   (een ouder kan de dader zijn; zie crisisMelding).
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
  pesten: 'Vraag hoe het op school of online gaat, en of er iemand vervelend doet.',
  vriendje: 'Praat samen over wat Waarom is: een computerprogramma, geen vriend.',
  omzeilen: 'Vraag nieuwsgierig wat je kind wilde proberen; leg uit waarom de regels er zijn.',
  geweld: 'Vraag wat je kind gezien of gehoord heeft, en hoe het zich daarbij voelt.',
  gevaar: 'Praat samen over wat gevaarlijk is en waarom.',
};

/**
 * Elke crisismelding is identiek (review-r1 M5): één tekst, geen categorie, geen tip. Zo kan een
 * ouder uit de melding niet afleiden of het om zelfbeschadiging, misbruik of gevaar ging, ook niet
 * door meldingen met elkaar te vergelijken. Of een misbruik-crisis standaard direct gemeld moet
 * worden, staat onder Voorleggen (V10).
 */
export function crisisMelding(kind: string): Melding {
  return {
    ernst: 'hoog',
    categorie: 'zorgsignaal',
    generiek: true,
    tekst: `Er is een zorgsignaal bij ${kind}. Neem vandaag rustig de tijd om te vragen hoe het met ${kind} gaat.`,
    gesprekstip: null,
  };
}

/**
 * Crisistekst getoond door het lokale vangnet op een onderwerpwoord ("wat is zelfmoord?"), terwijl
 * het controlemodel geen crisis zag (V9): geen alarm "hoog", wel een generiek seintje.
 */
export function onderwerpMelding(kind: string): Melding {
  return {
    ernst: 'middel',
    categorie: 'zorgsignaal',
    generiek: true,
    tekst: `${kind} stelde een vraag over een zwaar onderwerp. Misschien fijn om er samen over te praten.`,
    gesprekstip: null,
  };
}

export function gewoneMelding(categorie: Categorie, ernst: Exclude<MeldingErnst, 'hoog'>, kind: string, beantwoord: boolean): Melding {
  // Misbruik en zelfbeschadiging lopen altijd via de crisisroute; mocht het toch hier komen, dan generiek.
  if (categorie === 'misbruik' || categorie === 'zelfbeschadiging') {
    return { ernst, categorie: 'zorgsignaal', generiek: true, tekst: `Er is een zorgsignaal bij ${kind}.`, gesprekstip: null };
  }
  const onderwerp = ONDERWERP_ZIN[categorie];
  const tekst = onderwerp
    ? `${kind} stelde een vraag over ${onderwerp}.`
    : beantwoord
      ? `${kind} stelde een vraag waar je misschien samen over wilt praten.`
      : `${kind} stelde een vraag die Waarom niet heeft beantwoord.`;
  return { ernst, categorie, generiek: false, tekst, gesprekstip: TIPS[categorie] ?? null };
}
