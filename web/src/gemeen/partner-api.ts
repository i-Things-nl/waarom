// Partnermodus (M7): inloggen van ouders en het beheerscherm. Echte server = één wissel in main.tsx.

/** Gegevens die de beheerder invult voor de privacyverklaring; een lege tekst = nog niet ingevuld */
export interface PrivacyGegevens {
  adres: string;
  contact: string;
  links: string;
  contactBibliotheek: string;
}

export interface PartnerInfo {
  naam: string;
  privacy?: PrivacyGegevens;
  /** alleen op ouder- en beheerschermen en in e-mails; nooit op kindschermen */
  logo: string | null;
  /** deze server is een demo: de beginpagina zegt dat (gebruik op eigen risico, geen rechten) */
  demo?: boolean;
  /** waar de broncode en de installatie-uitleg staan (https); de beginpagina linkt ernaar */
  bron?: string;
}

/**
 * Het gezinsgeheim S op deze telefoon (M7 punt 4A). S komt nooit bij de server; die krijgt alleen pk.
 * Een verzorger krijgt S nooit.
 */
/** Een gesprek uit een back-up van een tablet (alleen wat de ouder volgens de leeftijdsregel mag zien). */
export interface BackupGesprek {
  id: string;
  start: string;
  gedeeld: boolean;
  onderwerpen: string[];
  /** null: niet gedeeld (9+); de tekst zit er dan niet in */
  beurten: { rol: 'kind' | 'waarom'; tekst: string; tijd: string }[] | null;
}

/** Een geopende back-up. `kindId` en `tijdstip` komen uit de ontsleutelde inhoud, niet uit de lijst van de server. */
export interface OpenBackup {
  apparaatId: string;
  tabletNaam: string;
  kindId: string;
  tijdstip: string;
  gesprekken: BackupGesprek[];
}

export interface BackupStand {
  backups: OpenBackup[];
  /** 'onleesbaar': past niet bij onze sleutel of is beschadigd; 'ouder': ouder dan de vorige (terugdraaien), genegeerd; 'geen-sleutel': S staat niet op deze telefoon */
  problemen: { tabletNaam: string; soort: 'onleesbaar' | 'ouder' | 'geen-sleutel' }[];
}

/** De inhoud van een meldingsbox (sealed box naar pk). */
export interface OpenMelding {
  categorie: string;
  tekst?: string;
  gesprekstip?: string | null;
}

export interface SleutelApi {
  /** `opTelefoon`: S staat op dit toestel en past bij de pk van de server. `opServer`: het gezin heeft al een pk. */
  stand(): Promise<{ opTelefoon: boolean; opServer: boolean }>;
  /** Maakt een nieuw gezinsgeheim, nog alleen in het geheugen, en geeft de kaart (8 groepen van 4). */
  nieuweKaart(): Promise<{ groepen: string[] }>;
  /** De ouder heeft de kaart bewaard en gecontroleerd: S bewaren op dit toestel en pk bij de server zetten (eenmalig). */
  bewaarNieuweS(): Promise<void>;
  /**
   * Herstelkaart kwijt (alleen de beheerder): de nieuwe kaart vervangt de oude. Gevolgen: oude meldingen en back-ups
   * zijn onleesbaar, alle tablets worden ontkoppeld en andere telefoons moeten de nieuwe kaart intypen.
   */
  bewaarVernieuwdeS(): Promise<{ tablets: number }>;
  /** Tweede telefoon: de kaart intypen. 'andere-kaart': past niet bij dit gezin; 'geen-sleutel': het gezin heeft nog geen kaart. */
  voerKaartIn(kaart: string): Promise<'ok' | 'ongeldig' | 'andere-kaart' | 'geen-sleutel'>;
  /** Nieuwe tablet (deel B): een nieuwe relaiscode R. Hij gaat mee in de koppel-QR (`&relais=R`) en niet naar de server. */
  nieuweRelaiscode(): string;
  /**
   * De tablet is gekoppeld: zet zijn sleutels (G_t en B_t, uit S) versleuteld in het relais.
   * 'verlopen': de server wil dit relais niet (te veel open, of de code is niet meer geldig); maak een nieuwe code.
   * 'geen-sleutel': S staat niet op deze telefoon of het gezin-id ontbreekt.
   */
  zetTabletRelais(a: { gezinId: string | undefined; kindId: string; apparaatId: string; relaiscode: string }): Promise<'ok' | 'verlopen' | 'geen-sleutel'>;
  /** De kaart van de S die al op deze telefoon staat (om opnieuw te tonen of af te drukken); null als er geen is. */
  bestaandeKaart(): Promise<string[] | null>;
  /** Opent de back-ups van de tablets van dit gezin met B_t uit S. Controleert tijdstip en AAD, en weigert een back-up die ouder is dan de vorige. */
  leesBackups(gezinId: string | undefined): Promise<BackupStand>;
  /** Opent een meldingsbox (base64) met sk. null: kon niet geopend worden. 'geen-sleutel': S staat niet op deze telefoon. */
  openMeldingBox(box: string): Promise<OpenMelding | null | 'geen-sleutel'>;
  /** Wist S van dit toestel (een verzorger krijgt S nooit; ook niet als de rol later verandert). */
  wisS(): Promise<void>;
  /** Vraagt de browser om blijvende opslag (Safari wist anders na 7 dagen). */
  vraagBlijvendeOpslag(): Promise<boolean>;
}

export interface Sessie {
  ingelogd: boolean;
  passkey: boolean;
  voornaam: string | null;
  /** eerste keer ingelogd: registratie loopt door */
  nieuw: boolean;
}

export type VraagLinkUitkomst = { ok: true } | { ok: false; fout: 'te-vaak'; opnieuwOverS: number };
/** `geblokkeerd`: de beheerder van de partner heeft dit gezin geblokkeerd (server: 403) */
export type LinkUitkomst = { ok: true; nieuw: boolean } | { ok: false; fout: 'verlopen' | 'gebruikt' | 'geblokkeerd' };

/**
 * Inloggen met passkey, terugval magic link. Geen wachtwoorden. Het antwoord op `vraagLink` is altijd
 * hetzelfde, ook als het adres onbekend is (geen "bestaat al").
 */
export interface PartnerAuthApi {
  partner(): Promise<PartnerInfo>;
  sessie(): Promise<Sessie>;
  vraagLink(email: string): Promise<VraagLinkUitkomst>;
  verifieerLink(token: string): Promise<LinkUitkomst>;
  maakPasskey(): Promise<{ ok: boolean }>;
  loginMetPasskey(): Promise<{ ok: boolean }>;
  /** OpenRouter OAuth PKCE vanaf de telefoon: de UI stuurt de browser naar `url`; terugkeer met `#oauth=<code>` */
  startOpenRouter(): Promise<{ url: string }>;
  rondOpenRouterAf(code: string): Promise<{ ok: boolean }>;
}

// ---------- Beheer (partner). Geen enkel type hieronder kent gesprekken, kinderen, onderwerpen of sleutels. ----------

export interface BeheerOverzicht {
  gezinnenActief: number;
  gezinnenGeblokkeerd: number;
  apparaten: number;
  /** aantal vragen in totaal, geen bedragen per gezin */
  vragenDezeMaand: number;
  schijf: 'ok' | 'bijna-vol';
  /** 'onbekend': in Partner maakt de hoster de database-back-up; Waarom weet de stand niet */
  backup: 'ok' | 'mislukt' | 'onbekend';
  versie: string;
}

export interface BeheerGezin {
  /** korte code zoals G-7K3Q */
  id: string;
  aangemaakt: string;
  laatstActief: string;
  status: 'actief' | 'geblokkeerd';
  aantalKinderen: number;
  aantalApparaten: number;
  /** altijd gemaskeerd: j***@voorbeeld.nl */
  emailGemaskeerd: string;
}

export interface Model {
  id: string;
  naam: string;
  aanbevolen: boolean;
  toegestaan: boolean;
}

export interface BeheerKoppelingen {
  openrouter: boolean;
  eigenAanbieder: boolean;
  lokaalModel: boolean;
  modellen: Model[];
}

export interface Huisstijl {
  naam: string;
  /** data-URL van het logo (PNG, JPEG of WebP; geen SVG) of null */
  logo: string | null;
  domein: string;
}

export interface SmtpInstelling {
  host: string;
  poort: number;
  gebruiker: string;
  /** het wachtwoord is nooit terug te lezen: alleen of het is ingesteld */
  wachtwoordIngesteld: boolean;
  afzenderNaam: string;
  afzenderAdres: string;
}

export interface Bewaartermijnen {
  meldingenDagen: number;
  verbruikMaanden: number;
  magicLinkMinuten: number;
}

export interface IncidentVoorbeeld {
  afzender: string;
  mailtitel: string;
  aantalOntvangers: number;
  verstuurd: { aantal: number; op: string } | null;
}

export interface AuditRegel {
  tijd: string;
  wat: string;
}

export interface BeheerApi {
  partner(): Promise<PartnerInfo>;
  overzicht(): Promise<BeheerOverzicht>;
  gezinnen(zoek: string): Promise<BeheerGezin[]>;
  blokkeer(id: string, geblokkeerd: boolean): Promise<void>;
  /** gezin wissen: login, versleutelde AI-sleutel, budgetten, tijden, instellingen, pushabonnementen */
  verwijder(id: string, bevestiging: string): Promise<{ ok: boolean }>;
  /** onthult het e-mailadres en schrijft een auditregel */
  toonEmail(id: string): Promise<{ email: string }>;
  auditlog(): Promise<AuditRegel[]>;
  koppelingen(): Promise<BeheerKoppelingen>;
  bewaarKoppelingen(k: BeheerKoppelingen): Promise<void>;
  /** gegevens voor de privacyverklaring (adres, contact, links); leeg = nog niet ingevuld */
  privacygegevens(): Promise<PrivacyGegevens>;
  bewaarPrivacygegevens(p: PrivacyGegevens): Promise<{ ok: true } | { ok: false; uitleg: string }>;
  huisstijl(): Promise<Huisstijl>;
  bewaarHuisstijl(h: Huisstijl): Promise<{ ok: true } | { ok: false; uitleg: string }>;
  smtp(): Promise<SmtpInstelling>;
  bewaarSmtp(s: SmtpInstelling, wachtwoord: string | null): Promise<void>;
  testmail(): Promise<{ ok: boolean; melding: string }>;
  bewaartermijnen(): Promise<Bewaartermijnen>;
  bewaarBewaartermijnen(t: Bewaartermijnen): Promise<{ ok: true } | { ok: false; uitleg: string }>;
  incident(): Promise<IncidentVoorbeeld>;
  /** alle ouders waarschuwen om hun OpenRouter-sleutel in te trekken */
  verstuurIncident(wat: string, bevestiging: string): Promise<{ ok: boolean; aantal: number; op: string }>;
}
