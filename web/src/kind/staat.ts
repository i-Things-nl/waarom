// Toestandsmachine van de kind-app (één pagina). Zuiver en testbaar; async werk (spraak, API)
// zit in KindApp.tsx. Schermwissels lopen alleen via deze staat, nooit via URL of hash.

import type { Aanpassing, WereldId } from '../../thema/index.ts';
import type { AntwoordMeta, KindProfiel, Leeftijdsgroep, VasteReden } from '../gemeen/api.ts';

export type Scherm =
  | 'laden'
  | 'intro'
  | 'start'
  | 'ikHoorde'
  | 'antwoord'
  | 'werelden'
  | 'stemmen'
  | 'kleuren'
  | 'ouders'
  | 'afgerond'
  | 'crisis'
  | 'vast'
  | 'koppelen';

/** de vier standen van de microfoonknop (praat = het antwoord wordt voorgelezen) */
export type Stem = 'klaar' | 'luistert' | 'denkt' | 'praat';

export interface Staat {
  scherm: Scherm;
  stem: Stem;
  /** scherm waar "Terug" van werelden/ouders naartoe gaat */
  terugNaar: 'start' | 'antwoord' | 'vast';
  profiel: KindProfiel | null;
  /** 9+: laatste gesprek met de ouders gedeeld */
  gedeeld: boolean;
  /** 6–8: de ouder las een gesprek; wordt één keer getoond */
  bekeken: { door: string; tijd: string } | null;
  leeftijd: Leeftijdsgroep;
  vraag: string;
  geenStem: number;
  /** de gehoorde vraag klonk zorgwekkend (smalle crisis): rustige regel met de Kindertelefoon */
  smalCrisis: boolean;
  /** 3–5: het voorlezen lukte niet; vaste melding in plaats van stilte */
  voorleesFout: boolean;
  zinnen: string[];
  /** komt pas na de zinnen binnen (of nooit, als de server die niet kon maken) */
  meta: AntwoordMeta | null;
  /** er staat een inhoudelijk antwoord (de meta kan nog onderweg zijn) */
  antwoord: boolean;
  /** bolletjes die nog beschikbaar zijn */
  over: number;
  budget: number;
  langzaam: boolean;
  hoe: boolean;
  voorlezen: boolean;
  vast: { reden: VasteReden; vanaf?: string; tekst?: string } | null;
  /** tekst van de server bij een crisis; leeg = eigen terugvaltekst */
  crisisTekst: string | null;
  /** waarom het koppelscherm er staat */
  koppel: 'geen' | 'ongeldig' | 'verlopen' | 'token-verlopen' | 'storing';
  onderwerpen: string[];
  favorieten: WereldId[];
  actief: WereldId;
  eigen: Partial<Record<WereldId, Aanpassing>>;
  /** de gekozen voorleesstem en de stemmen van de server */
  stemKeuze: string;
  stemOpties: { waarde: string; titel: string; uitleg: string }[];
}

export const BEGINSTAAT: Staat = {
  scherm: 'laden',
  stem: 'klaar',
  terugNaar: 'start',
  profiel: null,
  gedeeld: false,
  bekeken: null,
  leeftijd: '6-8',
  vraag: '',
  geenStem: 0,
  smalCrisis: false,
  voorleesFout: false,
  zinnen: [],
  meta: null,
  antwoord: false,
  over: 0,
  budget: 5,
  langzaam: false,
  hoe: false,
  voorlezen: false,
  vast: null,
  crisisTekst: null,
  koppel: 'geen',
  onderwerpen: [],
  favorieten: ['ruimte'],
  actief: 'ruimte',
  eigen: {},
  stemKeuze: '',
  stemOpties: [],
};

export type Actie =
  | { t: 'profiel'; profiel: KindProfiel }
  /** Het profiel opnieuw opgehaald terwijl de tablet openstaat: alleen het budget en of hij weer open mag. */
  | { t: 'ververs'; profiel: KindProfiel }
  | { t: 'introKlaar' }
  | { t: 'luister' }
  | { t: 'gehoord'; tekst: string; smalCrisis?: boolean }
  | { t: 'voorleesFout' }
  | { t: 'voorleesFoutWeg' }
  | { t: 'geenStem' }
  | { t: 'stopLuisteren' }
  | { t: 'nogEens' }
  | { t: 'denk' }
  | { t: 'antwoordBegin' }
  | { t: 'meta'; meta: AntwoordMeta }
  | { t: 'gewist' }
  | { t: 'gedeeld'; aan: boolean }
  | { t: 'bekekenGezien' }
  | { t: 'nietGekoppeld'; reden: 'geen' | 'ongeldig' | 'verlopen' | 'token-verlopen' | 'storing' }
  | { t: 'zin'; zin: string }
  | { t: 'voorlezen'; aan: boolean }
  | { t: 'crisis'; tekst?: string }
  | { t: 'vast'; reden: VasteReden; vanaf?: string; tekst?: string }
  | { t: 'nieuweVraag' }
  | { t: 'afronden' }
  | { t: 'naarStart' }
  | { t: 'naar'; scherm: 'werelden' | 'kleuren' | 'stemmen' | 'ouders' }
  | { t: 'kiesStem'; stem: string }
  | { t: 'terug' }
  | { t: 'langzaam' }
  | { t: 'hoe' }
  | { t: 'kiesWereld'; id: WereldId }
  | { t: 'activeer'; id: WereldId }
  | { t: 'kleur'; sleutel: keyof Aanpassing; hex: Aanpassing[keyof Aanpassing] }
  | { t: 'resetKleuren' };

export function begin(profiel: KindProfiel): Staat {
  const over = Math.max(0, profiel.dagBudget - profiel.gebruikt);
  return {
    ...BEGINSTAAT,
    profiel,
    gedeeld: profiel.laatsteGesprekGedeeld,
    bekeken: profiel.bekekenDoorOuder,
    leeftijd: profiel.leeftijdsgroep,
    budget: profiel.dagBudget,
    over,
    favorieten: profiel.favorieteWerelden,
    actief: profiel.actieveWereld,
    eigen: profiel.eigenKleuren,
    stemKeuze: profiel.stem ?? '',
    stemOpties: profiel.stemmen ?? [],
    scherm: !profiel.introGezien ? 'intro' : over === 0 ? 'afgerond' : 'start',
  };
}

export function verwerk(s: Staat, a: Actie): Staat {
  switch (a.t) {
    case 'profiel':
      return begin(a.profiel);
    case 'ververs': {
      // Alleen in rust: tijdens denken of praten telt de server de vraag al, de app pas bij de eerste zin.
      if (s.stem !== 'klaar' || !s.profiel) return s;
      const over = Math.max(0, a.profiel.dagBudget - a.profiel.gebruikt);
      const n = { ...s, budget: a.profiel.dagBudget, over };
      const dicht = s.scherm === 'afgerond' || (s.scherm === 'vast' && (s.vast?.reden === 'budget-op' || s.vast?.reden === 'buiten-tijden'));
      // Een ouder gaf extra vragen of ruimere tijden: de tablet gaat vanzelf weer open.
      if (dicht && over > 0 && a.profiel.open !== false) return { ...n, scherm: 'start', vast: null };
      return s.scherm === 'start' || dicht ? n : s;
    }
    case 'introKlaar':
      return { ...s, scherm: s.over === 0 ? 'afgerond' : 'start', stem: 'klaar' };
    case 'luister':
      return s.stem === 'klaar' ? { ...s, scherm: 'start', stem: 'luistert' } : s;
    case 'gehoord':
      return { ...s, scherm: 'ikHoorde', stem: 'klaar', vraag: a.tekst, geenStem: 0, smalCrisis: a.smalCrisis === true };
    case 'voorleesFout':
      return { ...s, voorleesFout: true };
    case 'voorleesFoutWeg':
      return { ...s, voorleesFout: false };
    case 'stopLuisteren':
      return s.stem === 'luistert' ? { ...s, stem: 'klaar' } : s;
    case 'geenStem':
      return { ...s, scherm: 'start', stem: 'klaar', geenStem: s.geenStem + 1 };
    case 'nogEens':
      return { ...s, scherm: 'start', stem: 'luistert' };
    case 'denk':
      return { ...s, scherm: 'start', stem: 'denkt', zinnen: [], meta: null, antwoord: false, hoe: false, smalCrisis: false, voorleesFout: false };
    case 'antwoordBegin':
      // bolletje gaat pas af bij een inhoudelijk antwoord (besluit uit overdracht §2.1): bij de eerste zin
      return { ...s, scherm: 'antwoord', stem: 'praat', antwoord: true, meta: null, over: Math.max(0, s.over - 1) };
    case 'meta':
      return s.antwoord ? { ...s, meta: a.meta, onderwerpen: [...new Set([...s.onderwerpen, ...a.meta.onderwerpen])] } : s;
    case 'gedeeld':
      return { ...s, gedeeld: a.aan };
    case 'bekekenGezien':
      return { ...s, bekeken: null };
    case 'gewist':
      return { ...s, zinnen: [], meta: null, antwoord: false, vraag: '', onderwerpen: [], hoe: false, terugNaar: 'start', vast: null, gedeeld: false };
    case 'nietGekoppeld':
      return { ...s, scherm: 'koppelen', stem: 'klaar', koppel: a.reden };
    case 'zin':
      return { ...s, zinnen: [...s.zinnen, a.zin] };
    case 'voorlezen':
      return { ...s, voorlezen: a.aan, stem: a.aan ? 'praat' : s.scherm === 'antwoord' ? 'klaar' : s.stem };
    case 'crisis':
      return { ...s, scherm: 'crisis', stem: 'klaar', voorlezen: false, crisisTekst: a.tekst?.trim() ? a.tekst : null };
    case 'vast': {
      const vast: NonNullable<Staat['vast']> = { reden: a.reden };
      if (a.vanaf) vast.vanaf = a.vanaf;
      if (a.tekst?.trim()) vast.tekst = a.tekst;
      return { ...s, scherm: 'vast', stem: 'klaar', vast };
    }
    case 'nieuweVraag':
      return s.over > 0 ? { ...s, scherm: 'start', stem: 'klaar', hoe: false, voorlezen: false } : s;
    case 'naarStart':
      return { ...s, scherm: s.over === 0 ? 'afgerond' : 'start', stem: 'klaar', vast: null, smalCrisis: false, voorleesFout: false };
    case 'afronden':
      return { ...s, scherm: 'afgerond', stem: 'klaar', voorlezen: false };
    case 'naar':
      return { ...s, terugNaar: s.scherm === 'antwoord' ? 'antwoord' : s.scherm === 'vast' ? 'vast' : 'start', scherm: a.scherm };
    case 'terug': {
      if (s.scherm === 'kleuren' || s.scherm === 'stemmen') return { ...s, scherm: 'werelden' };
      if (s.terugNaar === 'vast' && s.vast) return { ...s, scherm: 'vast', stem: 'klaar' };
      if (s.terugNaar === 'antwoord' && s.antwoord) return { ...s, scherm: 'antwoord', stem: 'klaar' };
      return { ...s, scherm: s.over === 0 && s.antwoord ? 'afgerond' : 'start', stem: 'klaar' };
    }
    case 'kiesStem':
      return { ...s, stemKeuze: a.stem };
    case 'langzaam':
      return { ...s, langzaam: !s.langzaam };
    case 'hoe':
      return { ...s, hoe: !s.hoe };
    case 'kiesWereld': {
      const aan = s.favorieten.includes(a.id);
      if (aan) {
        if (s.favorieten.length === 1) return s; // minstens één blijft gekozen
        const favorieten = s.favorieten.filter((x) => x !== a.id);
        return { ...s, favorieten, actief: s.actief === a.id ? (favorieten[0] ?? s.actief) : s.actief };
      }
      return { ...s, favorieten: [...s.favorieten, a.id], actief: a.id };
    }
    case 'activeer':
      return s.favorieten.includes(a.id) ? { ...s, actief: a.id } : s;
    case 'kleur': {
      const huidig = s.eigen[s.actief] ?? {};
      return { ...s, eigen: { ...s.eigen, [s.actief]: { ...huidig, [a.sleutel]: a.hex } } };
    }
    case 'resetKleuren': {
      const eigen = { ...s.eigen };
      delete eigen[s.actief];
      return { ...s, eigen };
    }
  }
}
