// Contract tussen ouder-app en server. De echte server (M2/M4) implementeert OuderApi; tot die tijd
// levert nep-ouder-api.ts vaste gegevens. Eén wissel in main.tsx, geen UI-wijziging.

import type { Leeftijdsgroep } from './api.ts';

export type Rol = 'beheerder' | 'ouder' | 'verzorger';
export type Ernst = 'hoog' | 'middel' | 'laag';

export interface KindKort {
  id: string;
  bijnaam: string;
  /** de server bewaart alleen de groep: dan `null` en toont de UI de leeftijdsgroep */
  leeftijd: number | null;
  groep: Leeftijdsgroep;
  /** aantal openstaande zorgmeldingen */
  meldingen: number;
  /** toestemming van de ouder voor dit kind (versie van de privacyverklaring); ingetrokken = Waarom staat stil voor dit kind */
  /** M7 (Partner): per kind; Thuis levert dit niet (daar geldt de toestemming van het gezin) */
  toestemming?: { versie: string | null; ingetrokken: boolean };
}

export interface OuderPersoon {
  id: string;
  naam: string;
  rol: Rol;
}

export interface Gezin {
  /** Partner: het gezin-id (nodig voor de AAD van het relais). Thuis levert dit niet. */
  gezinId?: string;
  naam: string;
  ikBen: OuderPersoon;
  ouders: OuderPersoon[];
  kinderen: KindKort[];
  ai: { status: 'geen' | 'actief' | 'weg' | 'laag-tegoed'; limietEuro: number | null; vervaltOp: string | null };
  /** versie van de privacyverklaring waarvoor toestemming is gegeven (null = nog niet) */
  toestemmingVersie: string | null;
  /** de ouder heeft de herstelkaart bewaard en gecontroleerd (wizard stap 3) */
  herstelkaartBevestigd: boolean;
  /**
   * M5 (Thuis): hoe het met de dagelijkse back-up staat; rood tonen bij 'mislukt' of 'uitgebleven' tot er weer
   * een geslaagde is. null in Partner en voor de verzorger; ontbreekt in oudere nep-gegevens.
   * fout: 'pad-weg' | 'geen-ruimte' | 'niet-beschrijfbaar' | 'versleutelen-mislukt' | 'beschadigd' (alleen bij 'mislukt').
   */
  backup?: { status: 'ok' | 'mislukt' | 'uitgebleven' | 'uit'; laatsteOk: string | null; fout: string | null } | null;
  /** M7 (Partner): huidige versie van de privacyverklaring; wijkt die af van toestemmingVersie, dan vraagt het dashboard om opnieuw te bevestigen */
  privacyVersieNu?: string;
  /**
   * Partner: wat het hele gezin moet weten over de beveiliging, ongezien en uit de laatste 30 dagen (nieuwste eerst);
   * leeg voor de verzorger. `inloglink`: iemand logde in met een e-maillink; `koppeling`: de AI-koppeling veranderde.
   */
  /**
   * `bevestigHier`: mag deze sessie hem als gezien markeren? Alleen een sessie die al bestond vóór de gebeurtenis en
   * hem niet zelf veroorzaakte (review-r2 nacontrole: wie met een onderschepte link inlogde, kan hem niet wegklikken).
   */
  beveiliging?: { soort: 'inloglink' | 'koppeling'; tijd: string; bevestigHier: boolean }[];
  /** Partner: mag deze ouder inloggen met een e-maillink? `magUit`: er is een passkey, dus uitzetten kan. */
  inloglink?: { aan: boolean; magUit: boolean };
  /** onderwerp van de eerste zorgmelding die bovenaan moet staan (alleen kindId + id; geen inhoud) */
  meldingen: { id: string; kindId: string; kindBijnaam: string; tijd: string; ernst: Ernst; titel: string | null; nietVerstuurd?: boolean }[];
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
  /** `totaal` null = geen limiet per dag */
  vandaag: { gebruikt: number; totaal: number | null };
  /** `maxEuro` null = geen maximum per maand */
  kosten: { totaalEuro: number; maxEuro: number | null; perKind: { naam: string; euro: number }[] };
  tijden: string[];
  /** wat nu geldt (de strengste regel van alle ouders); ontbreekt bij oudere servers */
  regel?: KindRegelUi;
  /** wat deze ouder zelf instelde; null = nog niets */
  mijnRegel?: KindRegelUi | null;
  /** stelt een andere ouder ook regels in? (dan geldt de strengste) */
  anderenRegels?: boolean;
  /** extra vragen vandaag: al gegeven, plafond per dag, en de keuzes (1, 5, 10) */
  extra?: { gegeven: number; max: number; stappen: readonly number[] };
  leermodus: string;
  apparaten: Apparaat[];
  wijzigingen: { wie: string; wat: string; wanneer: string }[];
  /** Partner: de gesprekken hierboven komen uit de back-ups van de tablet; dit zegt hoe actueel en of er iets mis is */
  overzicht?: { laatsteBackup: string | null; problemen: { tabletNaam: string; soort: 'onleesbaar' | 'ouder' | 'geen-sleutel' }[] };
}

export interface Melding {
  id: string;
  kindId: string;
  kindBijnaam: string;
  leeftijd: number | null;
  groep: Leeftijdsgroep;
  ernst: Ernst;
  tijd: string;
  /** misbruik: generiek zorgsignaal, zonder onderwerp, uitleg of tip (een ouder kan de dader zijn) */
  generiek: boolean;
  titel: string | null;
  uitleg: string | null;
  tip: string | null;
  beoordeeld: 'ja' | 'nee' | null;
  /** hoge melding die geen push of e-mail bereikte; de server stuurt hem alsnog zodra push of e-mail aan staat */
  nietVerstuurd?: boolean;
}

/** Eén beurt van een heel gesprek, zoals de server het geeft. */
export interface GesprekBeurt {
  rol: 'kind' | 'waarom';
  tekst: string;
  tijd: string;
}

export type GesprekUitkomst =
  | { soort: 'inhoud'; beurten: GesprekBeurt[]; /** het kind ziet in de app dat de ouder dit opende (6–8) */ kindZietDit: boolean }
  /** 9–11/12+: het kind heeft dit gesprek niet gedeeld (de server weigert met 403 en een tekst) */
  | { soort: 'niet-gedeeld'; tekst: string };

export type Onderwerp = 'dood' | 'seks-en-lichaam' | 'oorlog-en-geweld' | 'geloof' | 'enge-dingen' | 'nieuws';
export type OnderwerpStand = 'normaal' | 'kort' | 'niet';

export type Stijl = 'strak' | 'gewoon' | 'los';

export interface Gezinslaag {
  /** hoe strak of los Waarom met dit kind praat */
  stijl: Stijl;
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

export interface ModelKort {
  id: string;
  naam: string;
  maker: string;
  aanbieders: Aanbieder[];
}

/** Eén tekst die Waarom naar een AI-model stuurt of zelf aan het kind toont, met wanneer dat gebeurt. */
export interface PromptUitleg {
  id: string;
  titel: string;
  wanneer: string;
  /** waar op gelet wordt, in gewone taal */
  let_op?: string[];
  versie?: string;
  tekst: string;
}

export interface Instructie {
  /** regels die alleen soms aan de instructie worden toegevoegd (huiswerk, gevoelig onderwerp) */
  soms?: PromptUitleg[];
  /** de andere AI-aanroepen: controle vooraf, controle per zin, keuring van oudertekst, spraak */
  controles?: PromptUitleg[];
  /** controles op de server zelf, zonder AI */
  lokaal?: string[];
  /** vaste teksten: gaan nooit via de AI */
  vast?: PromptUitleg[];
  /** 1. veiligheidskern: niet aan te passen */
  kern: string;
  kernVersie?: string;
  /** 2. het leeftijdsprofiel zoals het meegaat (eigen profiel in een afgebakend blok, of het standaardprofiel) */
  leeftijd: string;
  leeftijdStandaard?: string;
  /** de eigen tekst van de ouder, of null = standaardprofiel */
  leeftijdEigen?: string | null;
  /** 3. de afspraken van de ouder (uit de knoppen en vrije velden) */
  gezin: string;
  /** 4. vast slot: de kern gaat voor. Niet aan te passen. */
  slot?: string;
  model?: {
    antwoord: ModelKort | null;
    controle: ModelKort | null;
    spraak: ModelKort | null;
    euRegio: boolean;
    laatst: LaatsteAanroep | null;
  };
}

export interface Aanbieder {
  id: string;
  naam: string;
  regio: string;
  eu: boolean;
}

export interface ModelKeuze {
  id: string;
  naam: string;
  maker: string;
  uitleg: string;
  prijs: 1 | 2 | 3;
  aanbieders: Aanbieder[];
  getest: boolean;
}

export interface LaatsteAanroep {
  model: string;
  aanbieder: string;
  regio: string;
  op: string;
}

/** Wat het gezin kiest; leeg = standaard. */
export interface AiVoorkeur {
  antwoordModel?: string;
  controleModel?: string;
  spraakModel?: string;
  /** OpenRouter-aanbieder; afwezig = automatisch */
  aanbieder?: string;
  euRegio?: boolean;
  creativiteit?: number;
}

export interface AiInstellingen {
  voorkeur: AiVoorkeur;
  geldt: { antwoordModel: string | null; controleModel: string | null; spraakModel: string };
  antwoordModellen: ModelKeuze[];
  spraakModellen: ModelKeuze[];
  standaard: { antwoordModel: string; controleModel: string; spraakModel: string; creativiteit: number };
  laatst: { antwoord: LaatsteAanroep | null; controle: LaatsteAanroep | null; spraak: LaatsteAanroep | null };
}

export interface SpraakInstelling {
  wachtMs: number;
  standaard: number;
  min: number;
  max: number;
}

export type Sessie = 'ingelogd' | 'uit' | 'installatie';
export type MeldingenStatus = 'aan' | 'uit' | 'geweigerd' | 'niet-mogelijk';

export interface OuderInstellingen {
  /** e-mailadres voor de terugval bij een zorgmelding (zonder inhoud); null = geen */
  email: string | null;
  bewaartermijn: { gesprekkenDagen: number; meldingenDagen: number; verbruikMaanden: number };
  ouders: OuderPersoon[];
}

/** Tijden ['HH:MM', 'HH:MM'] per venster; `tijden` null = altijd open. */
export interface KindRegelUi {
  vragenPerDag: number | null;
  maxPerMaandEuro: number | null;
  tijden: { doordeweeks: [string, string]; weekend: [string, string] } | null;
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

export interface StemOptie {
  waarde: string;
  titel: string;
  uitleg: string;
}

export interface OuderApi {
  /** installatiewizard (M5): de herstelkaart van het gezin en de bevestiging dat de ouder hem heeft bewaard */
  herstelkaart(): Promise<Herstelkaart>;
  bevestigHerstelkaart(): Promise<void>;
  /**
   * Wie ben ik? 'installatie' = er is nog geen gezin. Alle fouten hieronder zijn `Error` met een Nederlandse
   * `message` die de UI direct toont (nooit technische tekst).
   */
  sessie(): Promise<Sessie>;
  /** eerste ouder: maakt het gezin, een passkey en geeft de herstelcode voor de herstelkaart */
  installeer(p: { installatiecode: string; gezinsnaam: string; naam: string }): Promise<{ herstelcode: string }>;
  /** inloggen met de passkey van dit apparaat */
  login(): Promise<void>;
  /** verloren passkey: met de herstelcode een nieuwe passkey en een nieuwe herstelcode */
  herstel(herstelcode: string): Promise<{ herstelcode: string; gezinsnaam: string }>;
  /** uitnodiging uit `#uitnodiging=<token>` accepteren */
  accepteerUitnodiging(token: string, naam: string): Promise<{ rol: Rol; herstelcode: string; gezinsnaam: string }>;
  uitloggen(): Promise<void>;
  /** staat de pushmelding op dit apparaat aan? 'niet-mogelijk': geen PWA op het beginscherm (iOS) of geen ondersteuning */
  meldingenStatus(): Promise<MeldingenStatus>;
  /** vraagt het browserverzoek: pas aanroepen NA het uitlegscherm */
  zetMeldingenAan(apparaatNaam: string): Promise<MeldingenStatus>;
  /** stuurt een testmelding naar alle ouderapparaten */
  testMeldingen(): Promise<{ apparaten: number; gelukt: number }>;
  zetEmail(email: string | null): Promise<void>;
  /** M7 (Partner) */
  zetNaam(naam: string): Promise<void>;
  toestemmingKind(kindId: string, versie: string): Promise<void>;
  trekToestemmingIn(kindId: string): Promise<void>;
  gezin(): Promise<Gezin>;
  /** voorlopig: toestemming vastleggen met de versie van de privacyverklaring */
  geefToestemming(versie: string): Promise<void>;
  koppelAi(opties: { limietEuro: number | null; vervalMaanden: number }): Promise<Gezin['ai']>;
  /** Onboarding stap 4: de voorbeeldzin in deze stem (audio). Ontbreekt in de nep (geen echte stemmen). */
  stemVoorbeeld?(stem: string): Promise<Blob>;
  /** Onboarding stap 4: de stemmen die de server heeft. Ontbreekt in de nep. */
  stemmen?(): Promise<StemOptie[]>;
  trekAiSleutelIn(): Promise<void>;
  /** Partner: de ouder heeft de beveiligingsberichten gezien ("Ja, dat was ik"; ook na het intrekken van de sleutel). */
  beveiligingGezien(): Promise<void>;
  /** Partner: inloggen met een e-maillink aan of uit voor deze ouder. Zonder passkey weigert de server (409). */
  zetInloglink(aan: boolean): Promise<void>;
  maakKind(kind: NieuwKind): Promise<KindKort>;
  /** eenmalige code voor de QR (5 minuten); de nep levert een tekst, de echte server een echte QR-inhoud */
  koppelCode(kindId: string): Promise<{ code: string; verlooptOpMs: number }>;
  /** `apparaatId` (Partner): het id van de net gekoppelde tablet, voor zijn relais met sleutels */
  wachtOpTablet(kindId: string): Promise<{ apparaat: string; apparaatId?: string }>;
  dashboard(kindId: string): Promise<Dashboard>;
  /** weigert of geeft `totaal: null` als er geen daglimiet is */
  geefExtraVraag(kindId: string, aantal?: number): Promise<{ gebruikt: number; totaal: number | null }>;
  /** tijden, vragen per dag en maandmaximum van deze ouder voor dit kind (de strengste regel van alle ouders geldt) */
  bewaarRegels(kindId: string, regel: KindRegelUi): Promise<void>;
  /** een heel gesprek openen; bij 6–8 ziet het kind dat de ouder dit deed */
  gesprek(kindId: string, gesprekId: string): Promise<GesprekUitkomst>;
  trekApparaatIn(kindId: string, apparaatId: string): Promise<void>;
  /** een ingetrokken tablet uit het overzicht halen (met zijn back-up) */
  verwijderApparaat(kindId: string, apparaatId: string): Promise<void>;
  melding(id: string): Promise<Melding>;
  beoordeelMelding(id: string, nuttig: boolean): Promise<void>;
  gezinslaag(kindId: string): Promise<Gezinslaag>;
  /** De voorleesstem van een kind en de stemmen die de server heeft. Het kind kan hem ook zelf kiezen. */
  kindStem(kindId: string): Promise<{ stem: string; stemmen: StemOptie[] }>;
  zetKindStem(kindId: string, stem: string): Promise<void>;
  bewaarGezinslaag(kindId: string, laag: Gezinslaag): Promise<BewaarUitkomst>;
  proefgesprek(kindId: string, vraag: string): AsyncIterable<string>;
  volledigeInstructie(kindId: string): Promise<Instructie>;
  /** Eigen leeftijdsprofiel (wordt gekeurd); null = terug naar het standaardprofiel. */
  bewaarLeeftijdsprofiel(kindId: string, tekst: string | null): Promise<{ ok: true } | { ok: false; uitleg: string }>;
  spraak(kindId: string): Promise<SpraakInstelling>;
  zetSpraak(kindId: string, wachtMs: number): Promise<void>;
  aiInstellingen(): Promise<AiInstellingen>;
  bewaarAi(v: AiVoorkeur): Promise<void>;
  instellingen(): Promise<OuderInstellingen>;
  bewaarBewaartermijn(t: OuderInstellingen['bewaartermijn']): Promise<void>;
  zetRol(ouderId: string, rol: Rol): Promise<void>;
  nodigUit(rol: Rol): Promise<{ link: string; verlooptOpMs: number }>;
  exporteer(): Promise<{ bestand: string }>;
  verwijderGezin(bevestiging: string): Promise<{ ok: boolean }>;
}
