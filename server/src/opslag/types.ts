import type { Herstelkaarten } from './herstelkaart-sqlite.js';
/**
 * Opslaginterface. Alle code buiten `opslag/` praat alleen hiermee, nooit rechtstreeks met SQL.
 *
 * Scheiding per gezin is structureel: gezinsgegevens zijn alleen bereikbaar via
 * `opslag.voorGezin(gezinId)`, en elke query daarachter filtert op dat gezin_id.
 * Er is geen methode die gegevens van meerdere gezinnen tegelijk teruggeeft, behalve tellingen
 * en gezinsmetadata voor het beheerscherm (M7), en dat bevat nooit inhoud.
 *
 * Twee modi:
 * - `thuis`: één gezin per server; gesprekken versleuteld op de server (`gesprekken` aanwezig).
 * - `partner`: veel gezinnen; géén gespreksinhoud op de server (`gesprekken` is `undefined`,
 *   en de tabellen bestaan niet eens).
 */
import type { Modus } from '../config.js';

declare const merk: unique symbol;
type Gemerkt<T, M extends string> = T & { readonly [merk]: M };

export type GezinId = Gemerkt<string, 'GezinId'>;
export type KindId = Gemerkt<string, 'KindId'>;
export type OuderId = Gemerkt<string, 'OuderId'>;
export type ApparaatId = Gemerkt<string, 'ApparaatId'>;
export type GesprekId = Gemerkt<string, 'GesprekId'>;

export const ROLLEN = ['beheerder', 'ouder', 'verzorger'] as const;
export type Rol = (typeof ROLLEN)[number];

export const LEEFTIJDSGROEPEN = ['3-6', '6-9', '9-12', '12+'] as const;
export type Leeftijdsgroep = (typeof LEEFTIJDSGROEPEN)[number];

export interface Gezin {
  readonly id: GezinId;
  readonly naam: string;
  readonly gemaaktOp: string;
  readonly geblokkeerdOp: string | null;
}

export interface Kind {
  readonly id: KindId;
  readonly gezinId: GezinId;
  readonly bijnaam: string;
  readonly leeftijdsgroep: Leeftijdsgroep;
  readonly gemaaktOp: string;
}

export interface NieuwKind {
  readonly bijnaam: string;
  readonly leeftijdsgroep: Leeftijdsgroep;
}

export interface Ouder {
  readonly id: OuderId;
  readonly gezinId: GezinId;
  readonly rol: Rol;
  readonly weergavenaam: string;
  readonly gemaaktOp: string;
  /** WebAuthn user.id (16 willekeurige bytes, base64url), vast per ouder. */
  readonly webauthnId: string;
  /** Voor de e-mailterugval van meldingen (M4); null = geen. */
  readonly email: string | null;
}

export interface Passkey {
  readonly credentialId: string;
  readonly ouderId: OuderId;
  readonly gezinId: GezinId;
  readonly publiekeSleutel: Uint8Array;
  readonly teller: number;
  readonly transports: readonly string[];
}

export interface Apparaat {
  readonly id: ApparaatId;
  readonly kindId: KindId;
  readonly naam: string;
  readonly gemaaktOp: string;
  readonly laatstGezien: string | null;
  readonly ingetrokkenOp: string | null;
}

/** "HH:MM"-venster; `van` < `tot`. */
export interface Venster {
  readonly van: string;
  readonly tot: string;
}

export interface Tijden {
  readonly doordeweeks: Venster;
  readonly weekend: Venster;
}

/** De regels van één ouder voor één kind. `null` = deze ouder stelt hier niets in. */
export interface KindRegel {
  readonly ouderId: OuderId;
  readonly vragenPerDag: number | null;
  readonly maxMaandMicroEur: number | null;
  readonly tijden: Tijden | null;
  readonly gewijzigdOp: string;
}

export interface DagVerbruik {
  readonly dag: string;
  readonly aantalVragen: number;
  readonly extraVragen: number;
  readonly kostenMicroEur: number;
}

export interface Wijziging {
  readonly ouderId: string | null;
  readonly kindId: string | null;
  readonly wat: string;
  readonly wanneer: string;
}

/** Ouder-sessie zoals de auth-laag hem vindt. */
export interface SessieRij {
  readonly gezinId: GezinId;
  readonly ouderId: OuderId;
  readonly soort: 'volledig' | 'herstel';
  readonly verlooptOp: string;
}

export interface UitnodigingRij {
  readonly gezinId: GezinId;
  readonly rol: Rol;
  readonly verlooptOp: string;
  readonly gebruiktOp: string | null;
}

export interface ApparaatRij {
  readonly gezinId: GezinId;
  readonly kindId: KindId;
  readonly apparaatId: ApparaatId;
  readonly ingetrokkenOp: string | null;
  /** Review-r2 O3: wanneer het huidige token is uitgegeven. */
  readonly tokenOp: string;
}

export class OpslagFout extends Error {
  override readonly name = 'OpslagFout';
}

/** Gezinnen aanmaken en tellen. Bevat nooit inhoud van een gezin. */
export interface Gezinnen {
  maak(naam: string): Gezin;
  haal(id: GezinId): Gezin | undefined;
  aantal(): number;
  /** Thuis: het enige gezin (of undefined vóór de installatie). In partnermodus altijd undefined. */
  enige(): GezinId | undefined;
  /** Blokkeren (partnerbeheer, M7) of weer vrijgeven. Een geblokkeerd gezin krijgt geen AI en geen ouderomgeving. */
  blokkeer(id: GezinId, geblokkeerd: boolean): boolean;
  /** Verwijdert het gezin met alles erop en eraan (cascade) en schrijft de WAL weg. */
  verwijder(id: GezinId): boolean;
  lijstIds(): GezinId[];
}

export interface Kinderen {
  voegToe(nieuw: NieuwKind): Kind;
  haal(id: KindId): Kind | undefined;
  lijst(): Kind[];
  wijzigBijnaam(id: KindId, bijnaam: string): boolean;
  verwijder(id: KindId): boolean;
}

/**
 * Gespreksopslag, alleen in Thuis. Inhoud is altijd al versleuteld (gezinssleutel) voordat hij
 * hier binnenkomt; deze laag ziet nooit leesbare tekst. Wordt in M1/M2 ingevuld.
 */
export interface Gesprekken {
  aantal(): number;
  /** Het lopende gesprek van dit kind: het nieuwste met een bericht op of na `na` (ISO). */
  lopend(kindId: KindId, na: string): GesprekId | undefined;
  start(kindId: KindId): GesprekId;
  /** `verborgen`: crisis- of hulplijnbeurt, nooit zichtbaar voor ouders (review-r1 B1). */
  voegToe(gesprekId: GesprekId, rol: 'kind' | 'waarom', inhoudVersleuteld: Uint8Array, verborgen?: boolean): void;
  /** De laatste `n` berichten van een gesprek, oudste eerst (nog versleuteld). */
  laatste(gesprekId: GesprekId, n: number): { rol: 'kind' | 'waarom'; inhoud: Uint8Array }[];
  /** Wist alle gesprekken van een kind en schrijft de WAL weg; geeft het aantal gesprekken. */
  wisVanKind(kindId: KindId): number;
  /** M4: gesprekken van een kind sinds `sinds` (nieuwste eerst), zonder inhoud. */
  lijst(kindId: KindId, sinds: string, max: number): GesprekRij[];
  haalGesprek(gesprekId: GesprekId): GesprekRij | undefined;
  /** Alle berichten van een gesprek, oudste eerst (versleuteld), met het versleutelde onderwerp. */
  /** Wat een ouder mag zien: zonder verborgen (crisis/hulplijn) beurten. */
  berichten(gesprekId: GesprekId): { rol: 'kind' | 'waarom'; inhoud: Uint8Array; label: string | null; tijd: string }[];
  /** Voor het herkennen van oude crisis/hulplijnbeurten bij het starten: alle nog zichtbare Waarom-beurten. */
  zichtbareWaaromBeurten(): { id: string; gesprekId: GesprekId; inhoud: Uint8Array }[];
  /** Verbergt een Waarom-beurt en de kindbeurt direct ervoor. */
  verbergPaar(waaromBerichtId: string): void;
  /** Review-r1 B2: heeft dit gesprek al een verborgen beurt? Dan is alles daarna ook verborgen. */
  heeftVerborgen(gesprekId: GesprekId): boolean;
  /** Review-r1 B2 (oude rijen): alles na de eerste verborgen beurt van elk gesprek verbergen. Geeft het aantal. */
  verbergNaEersteVerborgen(): number;
  /** Zet het (versleutelde, base64) onderwerp op het laatste Waarom-bericht van het gesprek. */
  zetOnderwerp(gesprekId: GesprekId, labelVersleuteld: string): void;
  /** Het nieuwste gesprek van het kind. */
  nieuwste(kindId: KindId): GesprekRij | undefined;
  zetGedeeld(gesprekId: GesprekId, gedeeld: boolean): void;
  /** 6–8: de ouder opent het hele gesprek; het kind ziet dat (eenmalig). */
  markeerBekeken(gesprekId: GesprekId, door: string, tijd: string): void;
  ongezienBekeken(kindId: KindId): { door: string; tijd: string } | undefined;
  bevestigBekeken(kindId: KindId): void;
  /** Bewaartermijn: gesprekken waarvan het laatste bericht ouder is dan `voor`. */
  verwijderOuderDan(voor: string): number;
  /** De gezinssleutel, versleuteld met de serversleutel. */
  sleutel(): Uint8Array | undefined;
  /** Zet de sleutel alleen als er nog geen is (twee verzoeken tegelijk: de eerste wint). */
  zetSleutelAlsLeeg(versleuteld: Uint8Array): void;
  /** Pakt de gezinssleutel opnieuw in (migratie), alleen als de oude er nog staat. */
  vervangSleutel(oud: Uint8Array, nieuw: Uint8Array): void;
}

export interface GesprekRij {
  readonly id: GesprekId;
  readonly kindId: KindId;
  readonly gestartOp: string;
  readonly laatsteOp: string;
  readonly gedeeld: boolean;
  readonly bekekenOp: string | null;
  readonly bekekenDoor: string | null;
}

export interface NieuweMelding {
  readonly kindId: KindId;
  readonly categorie: string;
  readonly ernst: 'laag' | 'middel' | 'hoog';
  readonly gesprekId: GesprekId | null;
  /** Versleuteld (Thuis: gezinssleutel); in partnermodus een sealed box naar pk (M7). */
  readonly samenvatting: Uint8Array | null;
  /** Review-r1 L1: een zorgsignaal (crisisroute). Ook leesbaar in Partner, waar de categorie verzegeld is. */
  readonly zorgsignaal?: boolean;
}

export interface MeldingRij {
  readonly id: string;
  readonly kindId: KindId;
  readonly categorie: string;
  readonly ernst: 'laag' | 'middel' | 'hoog';
  readonly tijd: string;
  readonly gesprekId: GesprekId | null;
  readonly samenvatting: Uint8Array | null;
  readonly terecht: boolean | null;
  readonly bezorging: string | null;
  readonly bezorgdOp: string | null;
  readonly zorgsignaal: boolean;
}

export interface Meldingen {
  /** Geeft het id terug. */
  voegToe(m: NieuweMelding): string;
  haal(id: string): MeldingRij | undefined;
  lijst(opties?: { kindId?: KindId; sinds?: string; max?: number }): MeldingRij[];
  /** "Was dit terecht?" van één ouder (review-r1 M3); false als de melding niet bestaat. */
  beoordeel(id: string, ouderId: OuderId, terecht: boolean): boolean;
  /** De beoordeling van deze ouder, of null. */
  beoordelingVan(id: string, ouderId: OuderId): boolean | null;
  /** Alle beoordelingen van een melding (export). */
  beoordelingen(id: string): { ouderId: OuderId; terecht: boolean }[];
  /** Nog niet bezorgd, van deze ernst (voor dag- en weekoverzicht). */
  onbezorgd(ernst: 'laag' | 'middel' | 'hoog'): MeldingRij[];
  /** Eenmalig; alleen 'geen' mag later nog een echt kanaal worden (QA-F4). */
  markeerBezorgd(ids: readonly string[], bezorging: 'push' | 'mail' | 'dagoverzicht' | 'weekoverzicht' | 'geen', tijd: string): void;
  verwijderOuderDan(voor: string): number;
  /** Hoogste crisismelding (`zorgsignaal`) in dit gesprek, voor het al-gemeld-niveau (review-r1 R4). */
  hoogsteZorgsignaal(gesprekId: GesprekId): 'middel' | 'hoog' | null;
  aantal(kindId: KindId): number;
}

export interface Ouders {
  /** `webauthnId`: de user.id die al bij de start van de registratie is gekozen. */
  voegToe(rol: Rol, weergavenaam: string, webauthnId?: string): Ouder;
  haal(id: OuderId): Ouder | undefined;
  lijst(): Ouder[];
  zetRol(id: OuderId, rol: Rol): boolean;
  /** Passkey van een ouder van dit gezin opslaan. */
  voegPasskeyToe(ouderId: OuderId, passkey: Omit<Passkey, 'ouderId' | 'gezinId'>): void;
  /** E-mail voor de terugval van meldingen; null wist. Uniek over alle gezinnen. */
  zetEmail(ouderId: OuderId, email: string | null): void;
  /** Eigen weergavenaam (1–40 tekens). */
  zetNaam(ouderId: OuderId, naam: string): void;
  passkeys(ouderId: OuderId): Passkey[];
  /** Zet de Argon2id-hash van de herstelcode (vervangt een oude). */
  zetHerstelcode(ouderId: OuderId, hash: string): void;
  herstelcodes(): { ouderId: OuderId; hash: string }[];
  /**
   * Vervangt de herstelcode alleen als de huidige nog `oudeHash` is (atomair). Zo wordt een code
   * pas verbruikt als de nieuwe passkey er is, en slaagt dat maar één keer (review-r2 M1).
   */
  vervangHerstelcode(ouderId: OuderId, oudeHash: string, nieuweHash: string): boolean;
  /** Herstel afronden in één transactie: code vervangen (CAS) én de nieuwe passkey opslaan. */
  herstelMetPasskey(ouderId: OuderId, oudeHash: string, nieuweHash: string, passkey: Omit<Passkey, 'ouderId' | 'gezinId'>): boolean;
}

export interface Apparaten {
  lijst(kindId?: KindId): Apparaat[];
  /** Trekt het apparaat in; daarna werkt het token niet meer. */
  trekIn(id: ApparaatId): boolean;
  /** Haalt een ingetrokken tablet weg uit het overzicht (met zijn back-up). Alleen als hij al ingetrokken is. */
  verwijder(id: ApparaatId): boolean;
}

export interface Regels {
  lijst(kindId: KindId): KindRegel[];
  zet(kindId: KindId, ouderId: OuderId, regel: Omit<KindRegel, 'ouderId' | 'gewijzigdOp'>): void;
}

export interface VerbruikOpslag {
  dag(kindId: KindId, dag: string): DagVerbruik;
  /** Kosten van alle dagen die met `maand` (JJJJ-MM) beginnen. */
  maandKosten(kindId: KindId, maand: string): number;
  /** Bewaartermijn verbruik: dagen vóór `dag` (JJJJ-MM-DD) weg. */
  verwijderOuderDan(dag: string): number;
  /** Kosten per kind voor de maand, voor het overzicht. */
  maandKostenPerKind(maand: string): { kindId: KindId; microEur: number }[];
  /**
   * Reserveert één vraag als er nog ruimte is: `aantal < limiet + extra`. Atomair, zodat twee
   * gelijktijdige vragen samen nooit over het budget gaan. `null` als limiet = geen limiet.
   */
  reserveer(kindId: KindId, dag: string, limiet: number | null): boolean;
  /** Geeft een gereserveerde vraag terug (vaste tekst: kost geen bolletje). */
  geefTerug(kindId: KindId, dag: string): void;
  telKosten(kindId: KindId, dag: string, microEur: number): void;
  /** Eén vraag extra, tot `max` per kind per dag (review-r2 M2); undefined = plafond bereikt. */
  /** `aantal` extra vragen (standaard 1), alleen als het totaal van vandaag dan binnen `max` blijft; anders undefined */
  extraVraag(kindId: KindId, dag: string, max: number, aantal?: number): DagVerbruik | undefined;
}

export interface Wijzigingen {
  /** `voorVerzorger`: alleen budget, tijden en apparaten (review-r2 L2); standaard niet. */
  log(wat: string, door: { ouderId?: OuderId; kindId?: KindId }, opties?: { voorVerzorger?: boolean }): void;
  /** `verzorger`: alleen de regels met de vlag voorVerzorger. */
  lijst(opties?: { kindId?: KindId; max?: number; verzorger?: boolean }): Wijziging[];
}

/** Instellingen per kind (JSON), bijv. hoe het kind zijn ouders noemt en het thema. */
export interface KindInstellingen {
  haal(kindId: KindId): Record<string, unknown>;
  zet(kindId: KindId, instellingen: Record<string, unknown>): void;
}

/** Instellingen van het hele gezin (JSON): toestemming, bewaartermijnen, push-uitleg gezien. */
export interface GezinInstellingenOpslag {
  haal(): Record<string, unknown>;
  zet(instellingen: Record<string, unknown>): void;
}

export interface KoppelingRij {
  readonly id: string;
  readonly soort: 'openrouter' | 'eigen_sleutel' | 'lokaal';
  readonly protocol: 'openai' | 'anthropic';
  readonly basisUrl: string | null;
  readonly sleutel: Uint8Array | null;
  readonly modelAntwoord: string | null;
  readonly modelControle: string | null;
  readonly vervaltOp: string | null;
  readonly limietMicroEur: number | null;
  readonly gemaaktOp: string;
}

export interface Koppelingen {
  /** De laatste niet-ingetrokken koppeling (ook als die verlopen is; de aanroeper kijkt naar vervaltOp). */
  actief(): KoppelingRij | undefined;
  /** Nieuwe koppeling; trekt de vorige in. */
  nieuw(rij: Omit<KoppelingRij, 'id' | 'gemaaktOp'>): KoppelingRij;
  trekIn(): void;
  /** Review-r2 nit: de sleutel opnieuw ingepakt (migratie), alleen als de oude blob er nog staat. */
  vervangSleutel(id: string, oud: Uint8Array, nieuw: Uint8Array): boolean;
}

export interface PushAbonnement {
  readonly id: string;
  readonly ouderId: OuderId;
  readonly endpoint: string;
  readonly p256dh: string;
  readonly auth: string;
}

export interface PushAbonnementen {
  /** Registreert (of vervangt) het abonnement van dit ouderapparaat. */
  /**
   * Hetzelfde endpoint opnieuw: het oude apparaat gaat weg (review-r2 L1a). 'ander-gezin': het
   * endpoint hoort bij een ander gezin (niets gewijzigd). 'te-veel': de ouder heeft er al `max`.
   */
  zet(ouderId: OuderId, a: { endpoint: string; p256dh: string; auth: string }, apparaatNaam: string, max?: number): 'ok' | 'ander-gezin' | 'te-veel';
  lijst(): PushAbonnement[];
  verwijder(endpoint: string): void;
  /** Ouderapparaat met zijn abonnement weg. */
  verwijderApparaat(id: ApparaatId): void;
  /** Ouderapparaten voor het dashboard. */
  apparaten(): { id: ApparaatId; ouderId: OuderId; naam: string; laatstGezien: string | null }[];
}

export interface GezinOpslag {
  readonly gezinId: GezinId;
  readonly gezin: Gezin;
  readonly kinderen: Kinderen;
  readonly ouders: Ouders;
  readonly apparaten: Apparaten;
  readonly regels: Regels;
  readonly verbruik: VerbruikOpslag;
  readonly wijzigingen: Wijzigingen;
  readonly instellingen: KindInstellingen;
  /** `undefined` in partnermodus: daar bestaat geen gespreksopslag op de server. */
  readonly gesprekken: Gesprekken | undefined;
  /** Alleen Thuis (M5): de herstelkaart per ouder, met de wikkel voor de back-up. */
  readonly herstelkaarten: Herstelkaarten | undefined;
  readonly meldingen: Meldingen;
  readonly gezinInstellingen: GezinInstellingenOpslag;
  readonly koppelingen: Koppelingen;
  readonly push: PushAbonnementen;
}

/**
 * Opzoeken over gezinnen heen, op een hash van een token of code. Alleen de auth-laag gebruikt
 * dit; het is de enige plek waar een `GezinId` uit iets van buiten ontstaat. Geeft nooit inhoud.
 * Alles met een einddatum of eenmalig gebruik is atomair (`gebruik…` werkt maar één keer).
 */
export interface Toegang {
  maakSessie(tokenHash: string, gezinId: GezinId, ouderId: OuderId, soort: SessieRij['soort'], verlooptOp: string): void;
  sessie(tokenHash: string): SessieRij | undefined;
  verwijderSessie(tokenHash: string): void;
  verwijderSessiesVanOuder(ouderId: OuderId): void;
  zetSessieSoort(tokenHash: string, soort: SessieRij['soort'], verlooptOp: string): void;

  passkey(credentialId: string): Passkey | undefined;
  werkPasskeyBij(credentialId: string, teller: number): void;

  maakUitnodiging(tokenHash: string, gezinId: GezinId, rol: Rol, door: OuderId, verlooptOp: string): void;
  uitnodiging(tokenHash: string): UitnodigingRij | undefined;
  /** Markeert als gebruikt als hij geldig en ongebruikt is; `false` anders (ook bij hergebruik). */
  gebruikUitnodiging(tokenHash: string, nu: string): UitnodigingRij | undefined;

  maakKoppelcode(codeHash: string, gezinId: GezinId, kindId: KindId, verlooptOp: string): void;
  /**
   * Eenmalig: maakt het apparaat aan en markeert de code als gebruikt, in één transactie.
   * `undefined` bij onbekend, verlopen of al gebruikt.
   */
  /** `'geblokkeerd'`: het gezin is geblokkeerd; de code blijft ongebruikt en er komt geen apparaat (review-r2 L3). */
  gebruikKoppelcode(codeHash: string, nu: string, apparaatTokenHash: string, naam: string): ApparaatRij | 'geblokkeerd' | undefined;
  /** Zelfde, met een plafond (Partner, review-r2 M2): zoveel actieve tablets per gezin; daarboven 'te-veel' (de code blijft geldig). */
  gebruikKoppelcodeBegrensd(codeHash: string, nu: string, apparaatTokenHash: string, naam: string, maxTablets: number): ApparaatRij | 'geblokkeerd' | 'te-veel' | undefined;
  koppelStatus(gezinId: GezinId, kindId: KindId, sinds: string): { apparaatId: ApparaatId; naam: string } | undefined;

  /** Op het huidige token, of op het vorige zolang dat na een vernieuwing nog geldt (`nu` < vorige_tot). */
  apparaat(tokenHash: string, nu?: string): ApparaatRij | undefined;
  /**
   * Review-r2 O3: nieuw token. Met het huidige token: dat wordt het vorige (geldig tot `vorigeTot`). Met het
   * vorige (het antwoord van een eerdere vernieuwing ging verloren): alleen het huidige wordt vervangen.
   */
  vernieuwApparaatToken(apparaatId: ApparaatId, oudeHash: string, nieuweHash: string, nu: string, vorigeTot: string): boolean;
  zieApparaat(apparaatId: ApparaatId, nu: string): void;
  /** Nachtelijke taak (review-r2 L1): verlopen sessies, uitnodigingen en koppelcodes weg. */
  ruimVerlopenOp(nu: string): number;
}

export interface Opslag {
  readonly modus: Modus;
  readonly gezinnen: Gezinnen;
  readonly toegang: Toegang;
  /** Toegang tot de gegevens van één gezin. Gooit `OpslagFout` als het gezin niet bestaat. */
  voorGezin(gezinId: GezinId): GezinOpslag;
  /** Schrijft de WAL weg (na wissen: gewiste pagina's ook uit waarom.db-wal). */
  checkpoint(): void;
  /** Consistente kopie van de hele database naar `pad` (bestaat nog niet), voor de back-up (M5). */
  kopieNaar(pad: string): void;
  sluit(): void;
  /** Alleen in partnermodus (M7): magic links, partnerinstellingen, beheer. */
  readonly partner?: import('./partner-sqlite.js').PartnerOpslag;
}
