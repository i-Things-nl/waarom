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
  /** hoe het kind zijn ouders noemt; standaard "je ouders" (besluit 6) */
  ouders: string;
  favorieteWerelden: WereldId[];
  actieveWereld: WereldId;
  eigenKleuren: Partial<Record<WereldId, Aanpassing>>;
  /** extra letter- en woordafstand */
  leesgemak: boolean;
  introGezien: boolean;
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

export type VasteReden = 'buiten-tijden' | 'niet-bespreken' | 'filter' | 'budget-op' | 'storing' | 'geen-microfoon';

export type VraagUitkomst =
  | { soort: 'antwoord'; meta: AntwoordMeta; zinnen: AsyncIterable<string> }
  /** vaste crisistekst; geen AI, geen bolletje, nooit geblokkeerd */
  | { soort: 'crisis' }
  /** vaste tekst zonder AI; kost geen bolletje */
  | { soort: 'vast'; reden: VasteReden; vanaf?: string };

export interface KindApi {
  profiel(): Promise<KindProfiel>;
  /** bewaart de keuze van werelden en eigen kleuren per kind (server en lokaal) */
  bewaarThema(t: Pick<KindProfiel, 'favorieteWerelden' | 'actieveWereld' | 'eigenKleuren'>): Promise<void>;
  markeerIntroGezien(): Promise<void>;
  /** de bevestigde vraagtekst (na "Ik hoorde: …" → Ja) */
  vraag(tekst: string): Promise<VraagUitkomst>;
}
