// Contract tussen kind-app en server. De echte server (M1/M3) implementeert KindApi; tot die tijd
// levert nep-api.ts vaste antwoorden. Eén wissel in main.tsx, geen UI-wijziging.

import type { Aanpassing, WereldId } from '../../thema/index.ts';

/** Halfopen leeftijdsgrenzen: [3,6) [6,9) [9,12) [12,…). Zie docs/ontwerp-overdracht.md §5. */
export type Leeftijdsgroep = '3-5' | '6-8' | '9-11' | '12+';

export interface KindProfiel {
  bijnaam: string;
  leeftijdsgroep: Leeftijdsgroep;
  /** vragen per dag (3, 5 of 10 via onboarding) */
  dagBudget: number;
  /** al gebruikt vandaag */
  gebruikt: number;
  /** Nu binnen de tijden en het maandbudget (los van het dagbudget). Ontbreekt bij een oude server. */
  open?: boolean;
  /** hoe het kind zijn ouders noemt; standaard "je ouders" (besluit 6) */
  ouders: string;
  favorieteWerelden: WereldId[];
  actieveWereld: WereldId;
  eigenKleuren: Partial<Record<WereldId, Aanpassing>>;
  /** extra letter- en woordafstand */
  leesgemak: boolean;
  introGezien: boolean;
  /** Hoe lang de opname na stilte doorloopt (ms); de ouder kan het langer zetten. Ontbreekt bij een oude server. */
  spraakWachtMs?: number;
  /** De voorleesstem; het kind kiest hem zelf (of de ouder). Ontbreekt bij een oude server. */
  stem?: string;
  /** De stemmen die de server heeft. */
  stemmen?: { waarde: string; titel: string; uitleg: string }[];
  /** 9–11/12+: heeft het kind zijn laatste gesprek met de ouders gedeeld? Privé is de standaard; een nieuw gesprek begint weer privé. */
  laatsteGesprekGedeeld: boolean;
  /** 6–8: de ouder opende een heel gesprek; het kind ziet dat één keer (daarna `bevestigBekeken`) */
  bekekenDoorOuder: { door: string; tijd: string } | null;
  /**
   * Thuis: een ouder die een heel gesprek opent, laat het kind dat zien (6–8). Partner: dat gebeurt niet (de server
   * weet niet wat de ouder opent). `false` = de eerlijke tekst "je ouders kunnen je hele gesprekken lezen". Ontbreekt = true.
   */
  ouderLeesMelding?: boolean;
}

export interface HoeWeetJeDat {
  wie: string;
  hoe: string;
  anderen: string;
}

export interface AntwoordMeta {
  /** alleen 3–5: korte tip voor de ouder, nooit voorgelezen */
  tipVoorOuder?: string;
  leervraag: string;
  hoeWeetJeDat: HoeWeetJeDat;
  /** doe-opdracht voor het afronden (scherm Klaar) */
  opdracht: string;
  onderwerpen: string[];
}

/**
 * Waarom er een vaste tekst staat. 'geen-microfoon' komt alleen van de app zelf (nooit van de server);
 * 'hulplijn', 'opnieuw' en 'te-lang' zijn er bij de server-aansluiting bijgekomen.
 */
export type VasteReden =
  | 'buiten-tijden'
  | 'niet-bespreken'
  | 'filter'
  | 'budget-op'
  | 'storing'
  | 'geen-microfoon'
  | 'hulplijn'
  | 'opnieuw'
  | 'te-lang';

export type VraagUitkomst =
  /**
   * De zinnen komen als stroom (voorlezen start bij de eerste). `meta` volgt pas na de zinnen, omdat die na het
   * antwoord wordt gemaakt en ook door de uitvoercontrole moet. Een mislukte `meta` breekt het antwoord niet.
   */
  | { soort: 'antwoord'; zinnen: AsyncIterable<string>; meta: Promise<AntwoordMeta> }
  /** vaste crisistekst van de server; geen AI, geen bolletje, nooit geblokkeerd. Leeg of weg: de app gebruikt de eigen tekst. */
  | { soort: 'crisis'; tekst: string }
  /** vaste tekst van de server zonder AI; kost geen bolletje. Leeg of weg: de app gebruikt de eigen tekst. */
  | { soort: 'vast'; reden: VasteReden; tekst: string; vanaf?: string };

/** Er is geen (geldig) apparaattoken: de tablet moet eerst door een ouder worden gekoppeld. */
export class NietGekoppeld extends Error {
  /** `token-verlopen`: de server zegt dat het apparaattoken te oud is (401 met `verlopen: true`) */
  readonly reden: 'geen' | 'token-verlopen';
  constructor(reden: 'geen' | 'token-verlopen' = 'geen') {
    super('niet-gekoppeld');
    this.reden = reden;
    this.name = 'NietGekoppeld';
  }
}

export type KoppelUitkomst = { ok: true } | { ok: false; reden: 'ongeldig' | 'verlopen' | 'storing' };

export interface KindApi {
  /** weigert met `NietGekoppeld` als de tablet nog niet is gekoppeld */
  profiel(): Promise<KindProfiel>;
  /** bewaart de keuze van werelden en eigen kleuren per kind (server en lokaal) */
  bewaarThema(t: Pick<KindProfiel, 'favorieteWerelden' | 'actieveWereld' | 'eigenKleuren'>): Promise<void>;
  markeerIntroGezien(): Promise<void>;
  /** het kind kiest zelf een voorleesstem (een van `profiel().stemmen`) */
  bewaarStem(stem: string): Promise<void>;
  /** de bevestigde vraagtekst (na "Ik hoorde: …" → Ja) */
  vraag(tekst: string): Promise<VraagUitkomst>;
  /**
   * Koppelt deze tablet met de code uit `#koppel=<code>`. De implementatie bewaart zelf het apparaattoken;
   * de UI raakt het nooit aan. Daarna weigert `profiel()` niet meer met `NietGekoppeld`.
   */
  koppel(code: string, relais?: string): Promise<KoppelUitkomst>;
  /** wist alle gesprekken van dit kind ("Wis mijn gesprekken"); weigert bij een fout */
  wisGesprekken(): Promise<void>;
  /** zet het laatste gesprek op gedeeld of weer privé (alleen 9–11/12+); weigert bij een fout */
  deelLaatsteGesprek(gedeeld: boolean): Promise<void>;
  /** het kind heeft de melding "ouder las je gesprek" gezien */
  bevestigBekeken(): Promise<void>;
}
