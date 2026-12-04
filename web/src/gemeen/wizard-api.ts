// Installatiewizard Waarom Thuis (M5): het contract dat de UI van de server verwacht.
// De echte server (dev-build, M5) implementeert dit; tot dan stuurt `nep-wizard-api.ts` de UI.
// Stap AI koppelen en eerste kind lopen via de bestaande `OuderApi` (ouder-api.ts): dezelfde schermen en
// dezelfde server-API als de ouderomgeving. Dit bestand bevat alleen wat de wizard zelf erbij nodig heeft.
//
// Verwachtingen van de server (voor dev-build):
//  - De wizard bestaat alleen zolang de installatie niet klaar is (stand().klaar = false). Daarna 404 op
//    /wizard/ en blijft alleen de backup-pagina (/wizard/?stap=backup) bereikbaar voor een ingelogde beheerder.
//  - Vóór de beheerder bestaat zijn alleen `stand`, `startHttps`, `controleerHttps` en `maakBeheerderPasskey` open
//    en alleen vanaf het LAN of het Funnel-adres; geen enkele andere route geeft iets prijs.
//  - Na `rondAf` stuurt de server /wizard/ door naar /ouder/, behalve /wizard/?alleenbackup=1 (beheerder ingelogd).
//  - Geen tokens, paden of sleutels in de URL: wat de wizard ontvangt, komt in de response-body.
//  - Fouten komen als gedefinieerde `fout`-waarden, nooit als ruwe tekst of stacktrace van Tailscale of het systeem.

/** Wat er mis kan gaan bij het veilig bereikbaar maken (Tailscale Funnel). */
export type FunnelFout =
  /** Tailscale is niet ingelogd op deze computer */
  | 'tailscale-niet-ingelogd'
  /** Funnel staat voor dit Tailscale-account of dit apparaat niet aan (beleid) */
  /** ingelogd, maar de beheerder van het tailnet moet deze computer nog goedkeuren (Tailscale NeedsMachineAuth) */
  | 'apparaat-goedkeuren'
  /** MagicDNS of HTTPS Certificates staat uit (los van Funnel) */
  | 'https-niet-toegestaan'
  /** HTTPS mag wel, maar Funnel niet (Access controls, nodeAttrs funnel) */
  | 'funnel-niet-toegestaan'
  /** Funnel staat aan, maar het adres antwoordt niet van buiten */
  | 'niet-bereikbaar'
  /** het https-certificaat wordt nog gemaakt; dit duurt meestal een paar minuten */
  | 'certificaat-wacht';

export type HttpsStand =
  | { status: 'niet-gestart' }
  /** `adres` is de volledige https-URL, zoals https://naam.tail1234.ts.net */
  | { status: 'werkt'; adres: string }
  | { status: 'fout'; fout: FunnelFout; /** alleen bij 'tailscale-niet-ingelogd': de pagina van Tailscale om in te loggen */ inlogUrl?: string };

export interface WizardStand {
  https: HttpsStand;
  /** de browser staat nu op het veilige adres (https://…ts.net), zodat een passkey daar kan worden aangemaakt */
  opVeiligAdres: boolean;
  /** hoe de beheerder inlogt: met een passkey, of alleen met de herstelcode van de herstelkaart */
  beheerder: 'geen' | 'passkey' | 'herstelcode';
  /** open: nog niets gekozen · ingesteld: er is een pad en een tijd · overgeslagen: de beheerder koos bewust "later" */
  backup: 'open' | 'ingesteld' | 'overgeslagen';
  klaar: boolean;
  /**
   * Het slot vóór de beheerder, vorm ABCD-EFGH. Zodra Funnel aan staat is het ts.net-adres openbaar; zonder code kan
   * iedereen op internet beheerder worden. De server geeft de code ALLEEN aan de wizard op het LAN-adres, nooit via het
   * veilige adres (daar ontbreekt hij). De wizard toont hem in de https-stap; op het veilige adres typt de ouder hem in.
   */
  installatiecode?: string;
}

export type PasskeyUitkomst =
  | { ok: true }
  /** de ouder tikte op annuleren in het systeemvenster */
  | { ok: false; fout: 'geannuleerd' }
  /** dit apparaat of deze browser kan geen passkey maken */
  | { ok: false; fout: 'niet-ondersteund' }
  /** de installatiecode klopt niet (ook bij te veel pogingen: de wizard zegt dan dat het later opnieuw kan) */
  | { ok: false; fout: 'code-onjuist' };

/** Wat de beheerder invult bij het aanmaken van de beheerder; voor de passkey én voor "alleen de herstelcode". */
export interface BeheerderGegevens {
  /** zoals getoond (ABCD-EFGH); de server accepteert ook zonder streepje en in kleine letters */
  installatiecode: string;
  /** naam van de beheerder zelf */
  naam: string;
  /** naam van het gezin (ook op de herstelkaart) */
  gezinsnaam: string;
}

export type HerstelcodeUitkomst = { ok: true } | { ok: false; fout: 'code-onjuist' };

// ---------- Back-up (dagelijks, versleuteld, naar een pad dat in de container is gemount) ----------

export type PadFout =
  | 'bestaat-niet'
  | 'niet-beschrijfbaar'
  /** nog geen fout: de back-up kan er staan, maar dit pad ligt op dezelfde schijf als de gegevens van Waarom */
  | 'zelfde-schijf'
  | 'te-vol';

export type PadUitkomst =
  | { ok: true; vrijGb: number }
  | { ok: false; fout: PadFout };

export type BackupFout = 'pad-weg' | 'geen-ruimte' | 'niet-beschrijfbaar' | 'versleutelen-mislukt' | 'beschadigd';

export interface BackupRun {
  /** ISO-tijdstip */
  tijdstip: string;
  ok: boolean;
  grootteMb: number | null;
  fout: BackupFout | null;
}

export interface BackupInstellingen {
  /** het gekozen pad binnen de container, bijvoorbeeld /backup; null zolang er niets is gekozen */
  pad: string | null;
  /** tijdstip van de dagelijkse back-up, "03:00" */
  uur: string;
  /** hoeveel dagelijkse back-ups blijven staan */
  bewaar: number;
  laatste: BackupRun | null;
  /** het pad dat de beheerder kan kiezen: wat de compose-file als volume mount, nooit een vrij pad op het systeem */
  kiesbarePaden: string[];
}

export type BackupNuUitkomst = { ok: true; run: BackupRun } | { ok: false; fout: BackupFout };

/** Controle zonder iets te overschrijven: de server opent de laatste back-up in een tijdelijke map en leest hem na. */
export type TerugzetTest =
  | { ok: true; kinderen: number; gesprekken: number; gemaakt: string }
  | { ok: false; fout: 'geen-backup' | 'beschadigd' | 'verkeerde-sleutel' };

export interface WizardApi {
  stand(): Promise<WizardStand>;
  /** zet Tailscale Funnel aan (of meldt waarom dat niet kan) */
  startHttps(): Promise<HttpsStand>;
  /** controleert opnieuw, zonder iets te wijzigen */
  controleerHttps(): Promise<HttpsStand>;
  /** de WebAuthn-ceremonie zit in de adapter; de UI weet daar niets van */
  maakBeheerderPasskey(p: BeheerderGegevens): Promise<PasskeyUitkomst>;
  /** de beheerder kiest bewust voor inloggen met alleen de herstelcode */
  kiesHerstelcodeAlsInlog(p: BeheerderGegevens): Promise<HerstelcodeUitkomst>;

  backupInstellingen(): Promise<BackupInstellingen>;
  controleerPad(pad: string): Promise<PadUitkomst>;
  bewaarBackup(i: { pad: string; uur: string; bewaar: number }): Promise<{ ok: true } | { ok: false; fout: PadFout }>;
  /** back-up op verzoek */
  backupNu(): Promise<BackupNuUitkomst>;
  testTerugzetten(): Promise<TerugzetTest>;
  /** de beheerder slaat de back-up bewust over (de wizard blijft dit herinneren in het dashboard) */
  slaBackupOver(): Promise<void>;
  /** sluit de installatie af: de wizard verdwijnt */
  rondAf(): Promise<void>;
}
