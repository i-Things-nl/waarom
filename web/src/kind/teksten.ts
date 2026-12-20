// Vaste Nederlandse teksten van de kind-app (docs/ontwerp-overdracht.md §4). Deze gaan nooit via de AI.

import type { VasteReden } from '../gemeen/api.ts';
import { HULPLIJN_REGELS } from './vast-teksten.ts';

export const T = {
  merk: 'Waarom',
  label: 'computer',
  mic: {
    klaar: 'Tik en vraag maar',
    luistert: 'Ik luister…',
    luisterHint: 'Tik op de knop als je klaar bent',
    nogEens: 'Zeg het nog eens.',
    geenStem: 'Ik hoorde niets.',
    geenStemTik: 'Tik en zeg het nog eens.',
    geenStemTwee: 'Het lukt nog niet. Vraag het aan iemand die je vertrouwt, of probeer het straks nog eens.',
    denkt: 'Even denken…',
  },
  koppelen: {
    geen: 'Dit apparaat is nog niet gekoppeld. Vraag iemand die je vertrouwt.',
    ongeldig: 'Deze koppelcode werkt niet. Vraag iemand die je vertrouwt om een nieuwe.',
    verlopen: 'Deze koppelcode is verlopen. Vraag iemand die je vertrouwt om een nieuwe.',
    'token-verlopen': 'Dit apparaat moet opnieuw gekoppeld worden. Vraag je ouder.',
    storing: 'Het koppelen lukte niet. Vraag iemand die je vertrouwt, of probeer het straks nog eens.',
    opnieuw: 'Probeer nog eens',
  },
  deel: {
    uit: 'Laat papa en mama mijn laatste gesprek lezen',
    aan: 'Papa en mama mogen mijn laatste gesprek lezen',
    uitleg: 'Alleen dit gesprek. Tik nog eens om het weer privé te maken.',
    uitlegUit: 'Standaard is je gesprek privé. Jij bepaalt.',
    fout: 'Dat lukte niet. Probeer het straks nog eens.',
  },
  bekeken: {
    tekst: (door: string) => `${door} heeft je laatste gesprek gelezen.`,
    uitleg: 'Dat zie je hier altijd.',
    ok: 'Ok',
  },
  wis: {
    tegel: 'Wis mijn gesprekken',
    vraag: 'Weg is weg. Alles wat je tot nu toe vroeg, wordt gewist. Zeker weten?',
    ouders: 'Je ouders zien alleen dát je ze hebt gewist, niet wat erin stond.',
    ja: 'Ja, wis',
    nee: 'Nee, laat staan',
    klaar: 'Je gesprekken zijn gewist.',
    fout: 'Dat lukte niet. Probeer het straks nog eens.',
  },
  hoorde: { kop: 'Ik hoorde:', ja: 'Ja, klopt', nogEens: 'Nog eens', kindertelefoon: HULPLIJN_REGELS[0] ?? '' },
  voorleesFout: 'Ik kan nu niet voorlezen. Vraag iemand die je vertrouwt.',
  voorlezen: { aan: 'Ik lees voor', langzaam: 'Ik lees langzaam voor', klaar: 'Klaar met voorlezen' },
  knoppen: {
    nogEens: 'Nog eens',
    stop: 'Stop',
    langzamer: 'Langzamer',
    hoe: 'Hoe weet je dat?',
    nieuw: 'Nieuwe vraag',
    klaar: 'Klaar voor vandaag',
    vraag: 'Vraag',
  },
  hoeWeetJeDat: {
    kop: 'Hoe weet je dat?',
    wie: '1. Wie zegt dit?',
    hoe: '2. Hoe weten zij dat?',
    anderen: '3. Wat zeggen anderen?',
    voet: 'Ik ben een computer. Ik kan het mis hebben, dus kijk ook ergens anders.',
  },
  werelden: {
    kop: 'Kies je werelden',
    uitleg: 'Je mag er meer kiezen. Op je beginscherm wissel je met één tik.',
    eigen: 'Eigen kleuren maken',
    stem: 'Kies je stem',
    klaar: 'Klaar',
  },
  stemmen: {
    kop: 'Kies je stem',
    uitleg: 'Tik op een stem. Dan hoor je hoe hij klinkt.',
    voorbeeld: 'Hoi! Zo klink ik als ik voorlees.',
    klaar: 'Klaar',
    man: 'man',
    vrouw: 'vrouw',
  },
  kleuren: {
    kop: 'Maak je eigen kleuren',
    reset: 'Zoals eerst',
    rijen: { lucht: 'Lucht', knop: 'Knop', glans: 'Glans' },
  },
  intro: {
    kop: 'Hoi! Ik ben een computerprogramma.',
    regels: ['Ik ben geen mens en geen vriendje.', 'Ik weet veel, maar ik maak ook fouten.', 'Vraag het ook aan iemand die je vertrouwt.'],
    luister: 'Luister nog eens',
    snap: 'Ik snap het',
    voet: 'Dit wordt de eerste keer voorgelezen (± 20 seconden).',
    voorlees: 'Ik ben een computerprogramma. Ik weet veel, maar ik maak ook fouten. Vraag het ook aan iemand die je vertrouwt.',
  },
  samen: { naam: 'Samen', tip: 'Tip voor jou als ouder' },
  klaar: {
    kop: 'Je vragen zijn op voor vandaag',
    over: 'Je vroeg over:',
    doen: 'Iets om te doen',
    knop: 'Tot morgen',
    kindertelefoon: 'Liever met iemand praten? Kindertelefoon 0800-0432 (gratis).',
  },
  ouders: {
    terug: 'Terug',
    lees: 'Lees voor',
    wel: 'Dit zien ze wel',
    niet: 'Dit zien ze niet',
    gesprek: 'Als ze een heel gesprek lezen',
    gesprekUitleg: 'Dan zie je dat hier. Bijvoorbeeld:',
    voorbeeld: 'Papa las je gesprek over vulkanen',
    kindertelefoon: { vraag: 'Liever met iemand anders praten?', nummer: 'Kindertelefoon 0800-0432', klein: 'gratis · zie je niet bij papa en mama' },
  },
} as const;

export function bolletjesLabel(over: number): string {
  if (over <= 0) return 'Geen vragen meer';
  return over === 1 ? 'Nog 1 vraag' : `Nog ${over} vragen`;
}

export function vasteTekst(reden: VasteReden, ouders: string, vanaf?: string): string {
  switch (reden) {
    case 'buiten-tijden':
      return `Nu kun je geen vragen stellen. Vanaf ${vanaf ?? 'later'} kan het weer.`;
    case 'niet-bespreken':
      return 'Dit is een goed onderwerp om met je ouder te bespreken.';
    case 'filter':
      return 'Daar kan ik je niet bij helpen. Vraag het aan iemand die je vertrouwt.';
    case 'budget-op':
      return `De vragen zijn voor nu op. Dat beslissen ${ouders}.`;
    case 'storing':
      return `Waarom werkt nu niet. Vraag het aan ${ouders}.`;
    case 'hulplijn':
      return HULPLIJN_REGELS.join(' ');
    case 'opnieuw':
      return 'Dat lukte niet. Probeer het nog een keer.';
    case 'te-lang':
      return 'Dat was een lange vraag. Kun je het korter vragen?';
    case 'geen-microfoon':
      return `Ik kan je niet horen. Vraag ${ouders} om de microfoon aan te zetten.`;
  }
}
