/**
 * E-mail via SMTP (instelbaar): WAAROM_SMTP_URL (smtp(s)://gebruiker:wachtwoord@host:poort) en
 * WAAROM_MAIL_VAN. Zonder URL geen e-mail (de meldingen staan wel op het dashboard).
 *
 * Microsoft 365 (W13): Exchange Online zet SMTP met een wachtwoord (basic auth) uit. Met WAAROM_SMTP_OAUTH_TENANT,
 * WAAROM_SMTP_OAUTH_CLIENT_ID en WAAROM_SMTP_OAUTH_SECRET logt de server in met OAuth2 (client credentials, een
 * app-registratie in Entra met SMTP.SendAsApp). WAAROM_SMTP_URL geeft dan alleen de mailbox en de server, zonder
 * wachtwoord: smtp://noreply%40voorbeeld.nl@smtp.office365.com:587. STARTTLS is dan altijd verplicht.
 */
import { createTransport } from 'nodemailer';
import type { Mailer } from './bezorging.js';

export interface SmtpOauth {
  readonly tenant: string;
  readonly clientId: string;
  readonly secret: string;
}

type HaalToken = () => Promise<{ token: string; verlooptOp: number }>;
export type Fetch = (url: string, init: { method: string; headers: Record<string, string>; body: string }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

/** Het scope van Exchange Online voor SMTP met een app-token (client credentials). */
export const EXCHANGE_SCOPE = 'https://outlook.office365.com/.default';

/**
 * Haalt een toegangstoken bij Entra (client credentials) en bewaart het tot vijf minuten voor het verloopt.
 * De foutmelding bevat nooit het secret of het token, alleen de status en de foutcode van Entra.
 */
export function maakTokenBron(o: SmtpOauth, f: Fetch = (u, i) => fetch(u, i), nu: () => number = Date.now, scope: string = EXCHANGE_SCOPE): (vernieuw: boolean) => Promise<{ token: string; verlooptOp: number }> {
  let bewaard: { token: string; verlooptOp: number } | undefined;
  const haal: HaalToken = async () => {
    const r = await f(`https://login.microsoftonline.com/${encodeURIComponent(o.tenant)}/oauth2/v2.0/token`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'client_credentials', client_id: o.clientId, client_secret: o.secret, scope }).toString(),
    });
    const d = (await r.json().catch(() => ({}))) as { access_token?: unknown; expires_in?: unknown; error?: unknown };
    if (!r.ok || typeof d.access_token !== 'string') {
      const code = typeof d.error === 'string' ? d.error.replace(/[^a-z_]/gi, '').slice(0, 40) : 'onbekend';
      throw new Error(`OAuth-token voor e-mail niet gekregen (status ${r.status}, ${code})`);
    }
    const sec = typeof d.expires_in === 'number' ? d.expires_in : Number(d.expires_in) || 3600;
    return { token: d.access_token, verlooptOp: nu() + sec * 1000 };
  };
  return async (vernieuw) => {
    if (!vernieuw && bewaard && bewaard.verlooptOp - 5 * 60_000 > nu()) return bewaard;
    bewaard = await haal();
    return bewaard;
  };
}

/** De delen van WAAROM_SMTP_URL voor de OAuth-route: mailbox, server, poort. */
export function leesOauthUrl(url: string): { gebruiker: string; host: string; poort: number; secure: boolean } {
  const u = new URL(url);
  const secure = u.protocol === 'smtps:';
  return { gebruiker: decodeURIComponent(u.username), host: u.hostname, poort: u.port ? Number(u.port) : secure ? 465 : 587, secure };
}

export function maakSmtpMailer(url: string, van: string, oauth?: SmtpOauth, opties: { fetch?: Fetch; maakT?: typeof createTransport } = {}): Mailer {
  const maakT = opties.maakT ?? createTransport;
  let transport: ReturnType<typeof createTransport>;
  if (oauth) {
    const { gebruiker, host, poort, secure } = leesOauthUrl(url);
    const bron = maakTokenBron(oauth, opties.fetch);
    transport = maakT({
      host,
      port: poort,
      secure,
      requireTLS: !secure,
      auth: {
        type: 'OAuth2',
        user: gebruiker,
        provisionCallback: (_user, renew, cb) => {
          bron(renew).then(
            (t) => cb(null, t.token, t.verlooptOp),
            (e: unknown) => cb(e instanceof Error ? e : new Error(String(e))),
          );
        },
      },
    });
  } else {
    transport = maakT(url);
  }
  return {
    async stuur(aan, onderwerp, tekst) {
      await transport.sendMail({ from: van, to: aan, subject: onderwerp, text: tekst });
    },
  };
}
