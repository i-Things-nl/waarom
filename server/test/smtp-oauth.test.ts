/**
 * W13: Microsoft 365 zonder wachtwoord. SMTP met OAuth2 (client credentials bij Entra) in plaats van basic auth.
 */
import { describe, expect, it } from 'vitest';
import { leesConfig } from '../src/config.js';
import { EXCHANGE_SCOPE, leesOauthUrl, maakSmtpMailer, maakTokenBron } from '../src/meldingen/smtp.js';

const OAUTH = { tenant: 'voorbeeld.onmicrosoft.com', clientId: '11111111-2222-3333-4444-555555555555', secret: 'geheim-secret' };

function nepEntra(antwoorden: Array<{ ok: boolean; status: number; body: unknown }>) {
  const verzoeken: Array<{ url: string; body: URLSearchParams }> = [];
  const f = (url: string, init: { body: string }) => {
    verzoeken.push({ url, body: new URLSearchParams(init.body) });
    const a = antwoorden.shift()!;
    return Promise.resolve({ ok: a.ok, status: a.status, json: () => Promise.resolve(a.body) });
  };
  return { f, verzoeken };
}

describe('W13: OAuth-token voor SMTP (Microsoft 365)', () => {
  it('vraagt een app-token met client credentials en het scope van Exchange Online', async () => {
    const { f, verzoeken } = nepEntra([{ ok: true, status: 200, body: { access_token: 'tok-1', expires_in: 3599 } }]);
    const bron = maakTokenBron(OAUTH, f, () => 1_000);
    await expect(bron(false)).resolves.toEqual({ token: 'tok-1', verlooptOp: 1_000 + 3_599_000 });
    expect(verzoeken[0]!.url).toBe('https://login.microsoftonline.com/voorbeeld.onmicrosoft.com/oauth2/v2.0/token');
    expect(Object.fromEntries(verzoeken[0]!.body)).toEqual({ grant_type: 'client_credentials', client_id: OAUTH.clientId, client_secret: OAUTH.secret, scope: EXCHANGE_SCOPE });
  });

  it('bewaart het token tot vijf minuten voor het verloopt, en vernieuwt op verzoek', async () => {
    const { f, verzoeken } = nepEntra([
      { ok: true, status: 200, body: { access_token: 'a', expires_in: 3600 } },
      { ok: true, status: 200, body: { access_token: 'b', expires_in: 3600 } },
      { ok: true, status: 200, body: { access_token: 'c', expires_in: 3600 } },
    ]);
    let t = 0;
    const bron = maakTokenBron(OAUTH, f, () => t);
    expect((await bron(false)).token).toBe('a');
    t = 54 * 60_000;
    expect((await bron(false)).token).toBe('a');
    t = 56 * 60_000;
    expect((await bron(false)).token).toBe('b');
    expect((await bron(true)).token).toBe('c');
    expect(verzoeken).toHaveLength(3);
  });

  it('een fout van Entra noemt status en foutcode, nooit het secret', async () => {
    const { f } = nepEntra([{ ok: false, status: 401, body: { error: 'invalid_client', error_description: 'AADSTS7000215 geheim-secret' } }]);
    const fout = await maakTokenBron(OAUTH, f)(false).catch((e: Error) => e);
    expect(String(fout)).toMatch(/status 401, invalid_client/);
    expect(String(fout)).not.toMatch(/geheim/);
  });

  it('leest mailbox, server en poort uit de URL', () => {
    expect(leesOauthUrl('smtp://noreply%40i-things.ai@smtp.office365.com:587')).toEqual({ gebruiker: 'noreply@i-things.ai', host: 'smtp.office365.com', poort: 587, secure: false });
    expect(leesOauthUrl('smtps://a%40b.nl@smtp.b.nl')).toMatchObject({ poort: 465, secure: true });
  });

  it('de transport krijgt OAuth2 en verplicht STARTTLS; het token komt uit Entra', async () => {
    const { f } = nepEntra([{ ok: true, status: 200, body: { access_token: 'tok', expires_in: 3600 } }]);
    let opties: Record<string, unknown> = {};
    const verstuurd: unknown[] = [];
    const maakT = ((o: Record<string, unknown>) => {
      opties = o;
      return { sendMail: (m: unknown) => (verstuurd.push(m), Promise.resolve()) };
    }) as never;
    const m = maakSmtpMailer('smtp://noreply%40i-things.ai@smtp.office365.com:587', 'noreply@i-things.ai', OAUTH, { fetch: f, maakT });
    expect(opties).toMatchObject({ host: 'smtp.office365.com', port: 587, secure: false, requireTLS: true, auth: { type: 'OAuth2', user: 'noreply@i-things.ai' } });
    const auth = opties['auth'] as { provisionCallback: (u: string, r: boolean, cb: (e: Error | null, t?: string, v?: number) => void) => void };
    const token = await new Promise((ok, nee) => auth.provisionCallback('noreply@i-things.ai', false, (e, t) => (e ? nee(e) : ok(t))));
    expect(token).toBe('tok');
    await m.stuur('ouder@voorbeeld.nl', 'Onderwerp', 'Tekst');
    expect(verstuurd).toEqual([{ from: 'noreply@i-things.ai', to: 'ouder@voorbeeld.nl', subject: 'Onderwerp', text: 'Tekst' }]);
  });
});

describe('W13: config voor SMTP met OAuth', () => {
  const basis = { WAAROM_MODUS: 'partner', WAAROM_BEHEER_EMAILS: 'beheer@voorbeeld.nl', WAAROM_MAIL_VAN: 'noreply@voorbeeld.nl' };
  const oauth = { WAAROM_SMTP_OAUTH_TENANT: 'voorbeeld.onmicrosoft.com', WAAROM_SMTP_OAUTH_CLIENT_ID: OAUTH.clientId, WAAROM_SMTP_OAUTH_SECRET: 's' };

  it('accepteert mailbox zonder wachtwoord met alle drie de OAuth-waarden', () => {
    const c = leesConfig({ ...basis, ...oauth, WAAROM_SMTP_URL: 'smtp://noreply%40voorbeeld.nl@smtp.office365.com:587' });
    expect(c.smtpOauth).toEqual({ tenant: 'voorbeeld.onmicrosoft.com', clientId: OAUTH.clientId, secret: 's' });
    expect(leesConfig({ ...basis, WAAROM_SMTP_URL: 'smtps://u:p@smtp.voorbeeld.nl:465' }).smtpOauth).toBeUndefined();
  });

  it('weigert halve of tegenstrijdige instellingen', () => {
    expect(() => leesConfig({ ...basis, WAAROM_SMTP_OAUTH_TENANT: 't', WAAROM_SMTP_URL: 'smtp://a%40b.nl@h:587' })).toThrow(/horen samen/);
    expect(() => leesConfig({ ...basis, ...oauth })).toThrow(/WAAROM_SMTP_URL bij de mailbox/);
    expect(() => leesConfig({ ...basis, ...oauth, WAAROM_SMTP_URL: 'smtp://smtp.office365.com:587' })).toThrow(/mailbox bevatten/);
    expect(() => leesConfig({ ...basis, ...oauth, WAAROM_SMTP_URL: 'smtp://a%40b.nl:pw@smtp.office365.com:587' })).toThrow(/geen wachtwoord/);
    expect(() => leesConfig({ ...basis, ...oauth, WAAROM_SMTP_OAUTH_CLIENT_ID: 'geen-guid', WAAROM_SMTP_URL: 'smtp://a%40b.nl@h:587' })).toThrow(/GUID/);
    expect(() => leesConfig({ ...basis, ...oauth, WAAROM_SMTP_OAUTH_TENANT: 'a/b', WAAROM_SMTP_URL: 'smtp://a%40b.nl@h:587' })).toThrow(/tenant-id/);
  });
});
