// Contract tussen ouder-app en server. De echte server (M2/M4) implementeert OuderApi; tot die tijd
// levert nep-ouder-api.ts vaste gegevens. Eén wissel in main.tsx, geen UI-wijziging.

import type { Leeftijdsgroep } from './api.ts';

export type Rol = 'beheerder' | 'ouder' | 'verzorger';
export type Ernst = 'hoog' | 'middel' | 'laag';

export interface KindKort {
  id: string;
  bijnaam: string;
  leeftijd: number;
  groep: Leeftijdsgroep;
  /** aantal openstaande zorgmeldingen */
  meldingen: number;
  /** toestemming van de ouder voor dit kind (versie van de privacyverklaring); ingetrokken = Waarom staat stil voor dit kind */
  toestemming: { versie: string | null; ingetrokken: boolean };
}

export interface OuderPersoon {
  id: string;
  naam: string;
  rol: Rol;
}

export interface Gezin {
  naam: string;
  ikBen: OuderPersoon;
  ouders: OuderPersoon[];
  kinderen: KindKort[];
  ai: { status: 'geen' | 'actief' | 'weg' | 'laag-tegoed'; limietEuro: number | null; vervaltOp: string | null };
  /** versie van de privacyverklaring waarvoor toestemming is gegeven (null = nog niet) */
  toestemmingVersie: string | null;
  /** huidige versie van de privacyverklaring; wijkt die af van toestemmingVersie, dan vraagt het dashboard om opnieuw te bevestigen */
  privacyVersieNu: string;
  herstelkaartBevestigd: boolean;
  /** de gezinssleutel staat op de telefoon van deze ouder (via QR van de tablet) */
  sleutelOpTelefoon: boolean;
  backup: boolean;
  /** onderwerp van de eerste zorgmelding die bovenaan moet staan (alleen kindId + id; geen inhoud) */
  meldingen: { id: string; kindId: string; kindBijnaam: string; tijd: string; ernst: Ernst; titel: string | null }[];
}

/** Wat de ouder per leeftijd van een gesprek ziet (docs/ontwerp-overdracht.md §6.1). */
export type Zichtbaarheid = 'hele-gesprekken' | 'samenvatting-en-heel' | 'onderwerpen-en-gedeeld';

export interface Gesprek {
  id: string;
  tijd: string;
  titel: string;
  samenvatting: string;
  /** 9–11/12+: alleen true als het kind het gedeeld heeft */
  gedeeld: boolean;
}

export interface Apparaat {
  id: string;
  naam: string;
  soort: 'kind' | 'ouder';
  wie: string;
  status: string;
  /** alleen ouderapparaten */
  meldingenWerken?: boolean;
}

export interface Dashboard {
  kind: KindKort;
  zichtbaarheid: Zichtbaarheid;
  periode: string;
  vragenDezeWeek: number;
  onderwerpen: { naam: string; aantal: number }[];
  opener: string;
  gesprekken: Gesprek[];
  vandaag: { gebruikt: number; totaal: number };
  kosten: { totaalEuro: number; maxEuro: number; perKind: { naam: string; euro: number }[] };
  tijden: string[];
  leermodus: string;
  apparaten: Apparaat[];
  wijzigingen: { wie: string; wat: string; wanneer: string }[];
}

export interface Melding {
  id: string;
  kindId: string;
  kindBijnaam: string;
  leeftijd: number;
  groep: Leeftijdsgroep;
  ernst: Ernst;
  tijd: string;
  /** misbruik: generiek zorgsignaal, zonder onderwerp, uitleg of tip (een ouder kan de dader zijn) */
  generiek: boolean;
  titel: string | null;
  uitleg: string | null;
  tip: string | null;
  beoordeeld: 'ja' | 'nee' | null;
}

export type Onderwerp = 'dood' | 'seks-en-lichaam' | 'oorlog-en-geweld' | 'geloof' | 'enge-dingen' | 'nieuws';
export type OnderwerpStand = 'normaal' | 'kort' | 'niet';

export interface Gezinslaag {
  lengte: 'kort' | 'normaal';
  taalniveau: 'eenvoudig' | 'normaal';
  leermodus: 'hint' | 'uitleg' | 'antwoord-buiten-huiswerk';
  hoeWeetJeDat: 'vaak' | 'soms' | 'zelden';
  bronnen: boolean;
  onderwerpen: Record<Onderwerp, OnderwerpStand>;
  /** vrij veld, max. 300 tekens */
  overKind: string;
  /** vrij veld, max. 500 tekens */
  afspraken: string;
  schoolmodus: boolean;
  /** extra letter- en woordafstand voor het kind */
  leesgemak: boolean;
}

export const MAX_OVER_KIND = 300;
export const MAX_AFSPRAKEN = 500;

export type BewaarUitkomst =
  | { ok: true }
  | { ok: false; veld: 'overKind' | 'afspraken'; uitleg: string };

export interface Instructie {
  kern: string;
  leeftijd: string;
  gezin: string;
}

export interface OuderInstellingen {
  bewaartermijn: { gesprekkenDagen: number; meldingenDagen: number; verbruikMaanden: number };
  ouders: OuderPersoon[];
}

export interface NieuwKind {
  bijnaam: string;
  groep: Leeftijdsgroep;
  /** hoe het kind jullie noemt; leeg = "je ouders" */
  ouders: string;
  vragenPerDag: number;
  maxPerMaandEuro: number;
  tijden: { doordeweeks: [string, string]; weekend: [string, string]; leermodusAltijd: boolean };
  stem: string;
}

export interface Herstelkaart {
  /** 8 groepen van 4 tekens */
  sleutel: string[];
  gezinsnaam: string;
  datum: string;
}

export interface OuderApi {
  zetNaam(naam: string): Promise<void>;
  toestemmingKind(kindId: string, versie: string): Promise<void>;
  trekToestemmingIn(kindId: string): Promise<void>;
  /** Gezinssleutel (BOUWPLAN M7 punt 4): ontstaat op de tablet, komt via QR bij de ouder, nooit via de server. */
  poortcode(): Promise<{ code: string; verlooptOpMs: number }>;
  koppelTelefoon(invoer: string): Promise<{ ok: boolean }>;
  herstelkaart(): Promise<Herstelkaart>;
  bevestigHerstelkaart(): Promise<void>;
  /** optionele back-up: sealed box die de server niet kan openen */
  maakBackup(): Promise<{ bestand: string }>;
  gezin(): Promise<Gezin>;
  /** voorlopig: toestemming vastleggen met de versie van de privacyverklaring */
  geefToestemming(versie: string): Promise<void>;
  koppelAi(opties: { limietEuro: number | null; vervalMaanden: number }): Promise<Gezin['ai']>;
  trekAiSleutelIn(): Promise<void>;
  maakKind(kind: NieuwKind): Promise<KindKort>;
  /** eenmalige code voor de QR (5 minuten); de nep levert een tekst, de echte server een echte QR-inhoud */
  koppelCode(): Promise<{ code: string; verlooptOpMs: number }>;
  wachtOpTablet(): Promise<{ apparaat: string }>;
  dashboard(kindId: string): Promise<Dashboard>;
  geefExtraVraag(kindId: string): Promise<{ gebruikt: number; totaal: number }>;
  trekApparaatIn(kindId: string, apparaatId: string): Promise<void>;
  melding(id: string): Promise<Melding>;
  beoordeelMelding(id: string, nuttig: boolean): Promise<void>;
  gezinslaag(kindId: string): Promise<Gezinslaag>;
  bewaarGezinslaag(kindId: string, laag: Gezinslaag): Promise<BewaarUitkomst>;
  proefgesprek(kindId: string, vraag: string): AsyncIterable<string>;
  volledigeInstructie(kindId: string): Promise<Instructie>;
  instellingen(): Promise<OuderInstellingen>;
  bewaarBewaartermijn(t: OuderInstellingen['bewaartermijn']): Promise<void>;
  zetRol(ouderId: string, rol: Rol): Promise<void>;
  nodigUit(rol: Rol): Promise<{ link: string; verlooptOpMs: number }>;
  exporteer(): Promise<{ bestand: string }>;
  verwijderGezin(bevestiging: string): Promise<{ ok: boolean }>;
}
