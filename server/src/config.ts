/**
 * Configuratie uit omgevingsvariabelen. Fail-closed: ontbreekt iets verplichts of is
 * een waarde ongeldig, dan start de server niet (zie BOUWPLAN §1.1).
 */
import { STANDAARD_TIJDSLIMIETEN, type Tijdslimieten } from './ai/tijdslimiet.js';

import { isDienstnaam, STANDAARD_PUSH_DIENSTEN } from './meldingen/push-diensten.js';
import type { SmtpOauth } from './meldingen/smtp.js';

export const MODI = ['thuis', 'partner'] as const;
export type Modus = (typeof MODI)[number];

export const LOGNIVEAUS = ['fout', 'waarschuwing', 'info', 'debug'] as const;
export type LogNiveau = (typeof LOGNIVEAUS)[number];

export interface Config {
  /** Opslagmodus: `thuis` (één gezin, eigen apparaat) of `partner` (veel gezinnen, geen gespreksinhoud). */
  readonly modus: Modus;
  /** Map met database en serversleutel. In de container: `/data`. */
  readonly dataMap: string;
  /** Poort waarop de server luistert. */
  readonly poort: number;
  /** Adres waarop de server luistert. */
  readonly host: string;
  /** Map met de gebouwde webapp (`web/dist`). Leeg = geen webapp serveren (alleen in tests). */
  readonly webMap: string | undefined;
  readonly logNiveau: LogNiveau;
  /**
   * Het adres waarop ouders en kinderen Waarom openen, zonder pad (bijv. `https://waarom.thuis.ts.net`).
   * Passkeys horen bij dit adres, en verzoeken met cookies moeten van precies dit adres komen (CSRF).
   */
  readonly origin: string;
  /** Tijdzone voor schermtijden en "vandaag" (IANA-naam). */
  readonly tijdzone: string;
  /**
   * Adressen van proxies die X-Forwarded-For mogen zetten (bijv. `127.0.0.1` achter Tailscale
   * serve/Funnel). Leeg = X-Forwarded-For negeren. Alleen voor de remmen (review-r2 H1).
   */
  readonly vertrouwdeProxies: readonly string[];
  /** Map met Piper (`piper/piper` en de stemmen); leeg/afwezig = geen stem (de app toont dan alleen tekst). */
  readonly piperMap: string | undefined;
  /** Sleutel voor Google Text-to-Speech (WAAROM_GOOGLE_TTS_SLEUTEL): de vier Google-vrouwenstemmen. Zonder: Nathalie. */
  readonly googleTtsSleutel: string | undefined;
  /** Ander adres voor Google Text-to-Speech (WAAROM_GOOGLE_TTS_URL, https). Standaard het EU-adres. */
  readonly googleTtsUrl: string | undefined;
  /** Alleen voor e2e en demo's: nep-AI en nep-spraak voor elk gezin. Nooit in productie. */
  readonly nepAi: boolean;
  /** E-mail voor meldingen (terugval en overzichten): smtp(s)://… Zonder: geen e-mail. */
  readonly smtpUrl: string | undefined;
  readonly mailVan: string | undefined;
  /** Microsoft 365: inloggen met OAuth2 (client credentials) in plaats van een wachtwoord in de URL. */
  readonly smtpOauth: SmtpOauth | undefined;
  /** Hoe e-mail weg gaat: `smtp` (standaard) of `graph` (Microsoft Graph sendMail met de OAuth-app). */
  readonly mailVia: 'smtp' | 'graph';
  /** Contact voor de pushdiensten (VAPID `sub`): mailto:… of https://… Standaard de origin. */
  readonly pushContact: string;
  /** Tijdslimieten voor AI en de hele vraag (M5); binnen veilige grenzen. */
  readonly tijdslimieten: Tijdslimieten & { readonly totaalMs: number };
  /** Pushdiensten waarheen de server mag POSTen (host-suffix; review-r2 M1). */
  readonly pushDiensten: readonly string[];
  /**
   * Thuis met Tailscale (M5, docker-compose.yml): de LocalAPI-socket van de tailscale-container en de
   * map waarin de server het serve-bestand schrijft. Aan = de installatiewizard maakt het veilige adres,
   * en de server bedient het LAN alleen tijdens de installatie.
   */
  readonly tailscale: { readonly socket: string; readonly serveMap: string } | undefined;
  /** Thuis: de mappen die de compose-file als back-upmap mount (de wizard kiest alleen hieruit). */
  readonly backupPaden: readonly string[];
  /** Partner (M7): e-mailadressen van de beheerders (WAAROM_BEHEER_EMAILS, komma's). Verplicht in partnermodus. */
  readonly beheerEmails: readonly string[];
  /**
   * Partner: deze server is een demo (WAAROM_DEMO=1). De beginpagina van de ouder-app zegt dat dan: gebruik op eigen
   * risico, geen rechten, en Waarom is bedoeld om zelf te installeren.
   */
  readonly demo: boolean;
  /** Waar de broncode en de installatie-uitleg staan (WAAROM_BRON_URL, https). De beginpagina linkt ernaar. */
  readonly bronUrl: string | undefined;
}

export class ConfigFout extends Error {
  override readonly name = 'ConfigFout';
}

type Omgeving = Readonly<Record<string, string | undefined>>;

function leesTekst(env: Omgeving, naam: string): string | undefined {
  const waarde = env[naam];
  if (waarde === undefined) return undefined;
  const getrimd = waarde.trim();
  return getrimd === '' ? undefined : getrimd;
}

function isModus(waarde: string): waarde is Modus {
  return (MODI as readonly string[]).includes(waarde);
}

function isLogNiveau(waarde: string): waarde is LogNiveau {
  return (LOGNIVEAUS as readonly string[]).includes(waarde);
}

export function leesConfig(env: Omgeving): Config {
  const fouten: string[] = [];

  const modusTekst = leesTekst(env, 'WAAROM_MODUS');
  let modus: Modus | undefined;
  if (modusTekst === undefined) {
    fouten.push('WAAROM_MODUS ontbreekt. Kies "thuis" of "partner".');
  } else if (!isModus(modusTekst)) {
    fouten.push(`WAAROM_MODUS="${modusTekst}" is ongeldig. Kies "thuis" of "partner".`);
  } else {
    modus = modusTekst;
  }

  const dataMap = leesTekst(env, 'WAAROM_DATA_MAP') ?? '/data';

  const poortTekst = leesTekst(env, 'WAAROM_POORT') ?? '8080';
  const poort = Number(poortTekst);
  if (!/^\d+$/.test(poortTekst) || !Number.isInteger(poort) || poort < 1 || poort > 65535) {
    fouten.push(`WAAROM_POORT="${poortTekst}" is geen geldige poort (1-65535).`);
  }

  const host = leesTekst(env, 'WAAROM_HOST') ?? '0.0.0.0';
  const webMap = leesTekst(env, 'WAAROM_WEB_MAP');

  const logTekst = leesTekst(env, 'WAAROM_LOGNIVEAU') ?? 'info';
  let logNiveau: LogNiveau = 'info';
  if (!isLogNiveau(logTekst)) {
    fouten.push(`WAAROM_LOGNIVEAU="${logTekst}" is ongeldig. Kies uit: ${LOGNIVEAUS.join(', ')}.`);
  } else {
    logNiveau = logTekst;
  }

  const originTekst = leesTekst(env, 'WAAROM_ORIGIN') ?? `http://localhost:${poortTekst}`;
  let origin = originTekst;
  try {
    const url = new URL(originTekst);
    const lokaal = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && lokaal)) {
      fouten.push(`WAAROM_ORIGIN="${originTekst}" moet met https:// beginnen (http mag alleen voor localhost).`);
    }
    if (url.pathname !== '/' || url.search || url.hash || url.username || url.password) {
      fouten.push(`WAAROM_ORIGIN="${originTekst}" mag alleen schema, host en poort bevatten.`);
    }
    origin = url.origin;
  } catch {
    fouten.push(`WAAROM_ORIGIN="${originTekst}" is geen geldig adres.`);
  }

  const tijdzone = leesTekst(env, 'WAAROM_TIJDZONE') ?? 'Europe/Amsterdam';
  try {
    new Intl.DateTimeFormat('nl-NL', { timeZone: tijdzone });
  } catch {
    fouten.push(`WAAROM_TIJDZONE="${tijdzone}" is geen geldige tijdzone (bijv. Europe/Amsterdam).`);
  }

  const vertrouwdeProxies = (leesTekst(env, 'WAAROM_VERTROUWDE_PROXIES') ?? '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
  for (const p of vertrouwdeProxies) {
    if (!/^[0-9a-fA-F:.]+$/.test(p)) fouten.push(`WAAROM_VERTROUWDE_PROXIES: "${p}" is geen IP-adres.`);
  }

  const piperMap = leesTekst(env, 'WAAROM_PIPER_MAP');
  const googleTtsSleutel = leesTekst(env, 'WAAROM_GOOGLE_TTS_SLEUTEL');
  const googleTtsUrl = leesTekst(env, 'WAAROM_GOOGLE_TTS_URL');
  if (googleTtsUrl && !googleTtsUrl.startsWith('https://')) fouten.push('WAAROM_GOOGLE_TTS_URL moet met https:// beginnen.');
  const nepAi = leesTekst(env, 'WAAROM_NEP_AI') === '1';
  if (nepAi && env['NODE_ENV'] === 'production') fouten.push('WAAROM_NEP_AI is alleen voor tests en kan niet in productie.');

  const smtpUrl = leesTekst(env, 'WAAROM_SMTP_URL');
  const mailVan = leesTekst(env, 'WAAROM_MAIL_VAN');
  if (smtpUrl && !/^smtps?:\/\//.test(smtpUrl)) fouten.push('WAAROM_SMTP_URL moet met smtp:// of smtps:// beginnen.');
  if (smtpUrl && !mailVan) fouten.push('WAAROM_MAIL_VAN ontbreekt (afzender van de e-mails).');
  const oTenant = leesTekst(env, 'WAAROM_SMTP_OAUTH_TENANT');
  const oClient = leesTekst(env, 'WAAROM_SMTP_OAUTH_CLIENT_ID');
  const oSecret = leesTekst(env, 'WAAROM_SMTP_OAUTH_SECRET');
  const mailViaTekst = leesTekst(env, 'WAAROM_MAIL_VIA') ?? 'smtp';
  const mailVia: 'smtp' | 'graph' = mailViaTekst === 'graph' ? 'graph' : 'smtp';
  if (mailViaTekst !== 'smtp' && mailViaTekst !== 'graph') fouten.push(`WAAROM_MAIL_VIA="${mailViaTekst}" moet smtp of graph zijn.`);
  let smtpOauth: SmtpOauth | undefined;
  let oauthGeldig = false;
  if (oTenant || oClient || oSecret) {
    if (!oTenant || !oClient || !oSecret) fouten.push('WAAROM_SMTP_OAUTH_TENANT, WAAROM_SMTP_OAUTH_CLIENT_ID en WAAROM_SMTP_OAUTH_SECRET horen samen.');
    else if (!/^[A-Za-z0-9.-]+$/.test(oTenant)) fouten.push('WAAROM_SMTP_OAUTH_TENANT moet een tenant-id of domeinnaam zijn.');
    else if (!/^[0-9a-fA-F-]{36}$/.test(oClient)) fouten.push('WAAROM_SMTP_OAUTH_CLIENT_ID moet een GUID zijn (de client-id van de app-registratie).');
    else oauthGeldig = true;
  }
  if (mailVia === 'graph') {
    // Microsoft Graph (sendMail) met dezelfde Entra-app; de afzender is de mailbox. Geen SMTP-URL.
    if (!oTenant && !oClient && !oSecret) fouten.push('WAAROM_MAIL_VIA=graph vraagt WAAROM_SMTP_OAUTH_TENANT, _CLIENT_ID en _SECRET.');
    if (smtpUrl) fouten.push('Met WAAROM_MAIL_VIA=graph hoort WAAROM_SMTP_URL leeg te zijn.');
    if (!mailVan || !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(mailVan)) fouten.push('Met WAAROM_MAIL_VIA=graph moet WAAROM_MAIL_VAN het adres van de mailbox zijn (bijv. noreply@voorbeeld.nl).');
    else if (oauthGeldig) smtpOauth = { tenant: oTenant!, clientId: oClient!, secret: oSecret! };
  } else if (oauthGeldig) {
    if (!smtpUrl) fouten.push('Met OAuth hoort WAAROM_SMTP_URL bij de mailbox, bijv. smtp://noreply%40voorbeeld.nl@smtp.office365.com:587.');
    else if (/^smtps?:\/\//.test(smtpUrl)) {
      const u = new URL(smtpUrl);
      if (!u.username) fouten.push('Met OAuth moet WAAROM_SMTP_URL de mailbox bevatten (smtp://noreply%40voorbeeld.nl@smtp.office365.com:587).');
      else if (u.password) fouten.push('Met OAuth hoort er geen wachtwoord in WAAROM_SMTP_URL.');
      else smtpOauth = { tenant: oTenant!, clientId: oClient!, secret: oSecret! };
    }
  }
  const pushContact = leesTekst(env, 'WAAROM_PUSH_CONTACT') ?? origin;
  if (!/^(mailto:|https:\/\/)/.test(pushContact)) {
    // Pushdiensten willen mailto: of https:; voor localhost-tests is dat niet nodig.
    if (!pushContact.startsWith('http://localhost') && !pushContact.startsWith('http://127.0.0.1')) fouten.push('WAAROM_PUSH_CONTACT moet met mailto: of https:// beginnen.');
  }

  // M5: tijdslimieten instelbaar, maar nooit zo kort dat alles storing wordt of zo lang dat een kind blijft wachten.
  const tijd = (naam: string, standaard: number, min: number, max: number): number => {
    const t = leesTekst(env, naam);
    if (t === undefined) return standaard;
    const n = Number(t);
    if (!Number.isInteger(n) || n < min || n > max) {
      fouten.push(`${naam}="${t}" moet een heel getal tussen ${min} en ${max} (milliseconden) zijn.`);
      return standaard;
    }
    return n;
  };
  const tijdslimieten = {
    controleMs: tijd('WAAROM_TIJD_CONTROLE_MS', STANDAARD_TIJDSLIMIETEN.controleMs, 2_000, 30_000),
    eersteByteMs: tijd('WAAROM_TIJD_EERSTE_BYTE_MS', STANDAARD_TIJDSLIMIETEN.eersteByteMs, 2_000, 30_000),
    stilteMs: tijd('WAAROM_TIJD_STILTE_MS', STANDAARD_TIJDSLIMIETEN.stilteMs, 2_000, 30_000),
    totaalMs: tijd('WAAROM_TIJD_TOTAAL_MS', 30_000, 10_000, 60_000),
  };
  if (tijdslimieten.totaalMs < tijdslimieten.controleMs + tijdslimieten.eersteByteMs) {
    fouten.push('WAAROM_TIJD_TOTAAL_MS moet minstens WAAROM_TIJD_CONTROLE_MS + WAAROM_TIJD_EERSTE_BYTE_MS zijn.');
  }
  const dienstenTekst = leesTekst(env, 'WAAROM_PUSH_DIENSTEN');
  const pushDiensten = dienstenTekst ? dienstenTekst.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean) : [...STANDAARD_PUSH_DIENSTEN];
  for (const d of pushDiensten) if (!isDienstnaam(d)) fouten.push(`WAAROM_PUSH_DIENSTEN: "${d}" is geen hostnaam (bijv. fcm.googleapis.com).`);

  // M5: Tailscale-modus (alleen Thuis). Beide of geen van beide; achter tailscaled is 127.0.0.1 de proxy.
  const tsSocket = leesTekst(env, 'WAAROM_TAILSCALE_SOCKET');
  const tsServe = leesTekst(env, 'WAAROM_TAILSCALE_SERVE_MAP');
  let tailscale: Config['tailscale'];
  if (tsSocket || tsServe) {
    if (!tsSocket || !tsServe) fouten.push('WAAROM_TAILSCALE_SOCKET en WAAROM_TAILSCALE_SERVE_MAP horen samen.');
    else if (modus !== 'thuis') fouten.push('Tailscale (WAAROM_TAILSCALE_SOCKET) is er alleen voor Thuis.');
    else if (leesTekst(env, 'WAAROM_ORIGIN')) fouten.push('Met Tailscale bepaalt de wizard het adres: laat WAAROM_ORIGIN leeg.');
    else {
      tailscale = { socket: tsSocket, serveMap: tsServe };
      if (!leesTekst(env, 'WAAROM_VERTROUWDE_PROXIES')) vertrouwdeProxies.push('127.0.0.1', '::1', '::ffff:127.0.0.1');
      else if (!vertrouwdeProxies.includes('127.0.0.1')) fouten.push('Met Tailscale moet WAAROM_VERTROUWDE_PROXIES 127.0.0.1 bevatten (tailscaled draait in hetzelfde netwerk).');
    }
  }

  const backupPaden = (leesTekst(env, 'WAAROM_BACKUP_PADEN') ?? '/backup').split(',').map((x) => x.trim()).filter(Boolean);
  for (const b of backupPaden) if (!b.startsWith('/') || b.includes('..')) fouten.push(`WAAROM_BACKUP_PADEN: "${b}" moet een absoluut pad zijn.`);

  const beheerEmails = (leesTekst(env, 'WAAROM_BEHEER_EMAILS') ?? '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
  for (const e of beheerEmails) if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(e)) fouten.push(`WAAROM_BEHEER_EMAILS: "${e}" is geen e-mailadres.`);
  if (modus === 'partner' && beheerEmails.length === 0) fouten.push('WAAROM_BEHEER_EMAILS ontbreekt: wie mag het beheerscherm gebruiken? (e-mailadressen, gescheiden door komma\'s)');
  const demoTekst = leesTekst(env, 'WAAROM_DEMO') ?? '0';
  if (demoTekst !== '0' && demoTekst !== '1') fouten.push(`WAAROM_DEMO="${demoTekst}" is ongeldig. Kies 1 (dit is een demo) of 0.`);
  const demo = demoTekst === '1';

  let bronUrl = leesTekst(env, 'WAAROM_BRON_URL');
  if (bronUrl !== undefined) {
    try {
      const url = new URL(bronUrl);
      if (url.protocol !== 'https:' || url.username || url.password) throw new Error('geen https');
      bronUrl = url.href;
    } catch {
      fouten.push(`WAAROM_BRON_URL="${bronUrl}" moet een adres zijn dat met https:// begint.`);
    }
  }

  if (fouten.length > 0 || modus === undefined) {
    throw new ConfigFout(`Waarom start niet: de configuratie klopt niet.\n- ${fouten.join('\n- ')}`);
  }

  return { modus, dataMap, poort, host, webMap, logNiveau, origin, tijdzone, vertrouwdeProxies, piperMap, googleTtsSleutel, googleTtsUrl, nepAi, smtpUrl, mailVan, smtpOauth, mailVia, pushContact, pushDiensten, tijdslimieten, tailscale, backupPaden, beheerEmails, demo, bronUrl };
}
