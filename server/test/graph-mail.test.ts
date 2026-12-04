/**
 * W13: e-mail via Microsoft Graph (sendMail) met een app-token, als SMTP bij Microsoft 365 niet kan.
 */
import { describe, expect, it } from 'vitest';
import { leesConfig } from '../src/config.js';
import { GRAPH_SCOPE, maakGraphMailer } from '../src/meldingen/graph-mail.js';

const OAUTH = { tenant: 'voorbeeld.onmicrosoft.com', clientId: '11111111-2222-3333-4444-555555555555', secret: 'geheim-secret' };

type Antwoord = { ok: boolean; status: number; body?: unknown };
function nep(antwoorden: Antwoord[]) {
  const verzoeken: Array<{ url: string; headers: Record<string, string>; body: string }> = [];
  let n = 0;
  const f = (url: string, init: { headers: Record<string, string>; body: string }) => {
    verzoeken.push({ url, headers: init.headers, body: init.body });
    if (url.startsWith('https://login.microsoftonline.com/')) return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ access_token: `tok-${++n}`, expires_in: 3600 }) });
    const a = antwoorden.shift()!;
    return Promise.resolve({ ok: a.ok, status: a.status, json: () => Promise.resolve(a.body ?? {}) });
  };
  return { f, verzoeken };
}

describe('W13: Graph sendMail', () => {
  it('vraagt een Graph-token en stuurt platte tekst als de mailbox, zonder kopie in Verzonden items', async () => {
    const { f, verzoeken } = nep([{ ok: true, status: 202 }]);
    await maakGraphMailer('noreply@i-things.ai', OAUTH, { fetch: f }).stuur('ouder@voorbeeld.nl', 'Je inloglink', 'Tekst');
    expect(new URLSearchParams(verzoeken[0]!.body).get('scope')).toBe(GRAPH_SCOPE);
    expect(verzoeken[1]!.url).toBe('https://graph.microsoft.com/v1.0/users/noreply%40i-things.ai/sendMail');
    expect(verzoeken[1]!.headers['authorization']).toBe('Bearer tok-1');
    expect(JSON.parse(verzoeken[1]!.body)).toEqual({
      message: { subject: 'Je inloglink', body: { contentType: 'Text', content: 'Tekst' }, toRecipients: [{ emailAddress: { address: 'ouder@voorbeeld.nl' } }] },
      saveToSentItems: false,
    });
  });

  it('bij 401 één keer opnieuw met een vers token', async () => {
    const { f, verzoeken } = nep([{ ok: false, status: 401 }, { ok: true, status: 202 }]);
    await maakGraphMailer('noreply@i-things.ai', OAUTH, { fetch: f }).stuur('a@b.nl', 'o', 't');
    expect(verzoeken.filter((v) => v.url.includes('graph.microsoft.com')).map((v) => v.headers['authorization'])).toEqual(['Bearer tok-1', 'Bearer tok-2']);
  });

  it('een weigering noemt status en foutcode, nooit token of secret', async () => {
    const { f } = nep([{ ok: false, status: 403, body: { error: { code: 'ErrorAccessDenied', message: 'tok-1 geheim-secret' } } }]);
    const fout = await maakGraphMailer('noreply@i-things.ai', OAUTH, { fetch: f }).stuur('a@b.nl', 'o', 't').catch((e: Error) => e);
    expect(String(fout)).toMatch(/status 403, ErrorAccessDenied/);
    expect(String(fout)).not.toMatch(/tok-1|geheim/);
  });
});

describe('W13: config voor WAAROM_MAIL_VIA=graph', () => {
  const basis = { WAAROM_MODUS: 'partner', WAAROM_BEHEER_EMAILS: 'beheer@voorbeeld.nl' };
  const oauth = { WAAROM_SMTP_OAUTH_TENANT: 'voorbeeld.onmicrosoft.com', WAAROM_SMTP_OAUTH_CLIENT_ID: OAUTH.clientId, WAAROM_SMTP_OAUTH_SECRET: 's' };

  it('graph met OAuth en een mailbox als afzender, zonder SMTP-URL', () => {
    const c = leesConfig({ ...basis, ...oauth, WAAROM_MAIL_VIA: 'graph', WAAROM_MAIL_VAN: 'noreply@voorbeeld.nl' });
    expect(c).toMatchObject({ mailVia: 'graph', smtpUrl: undefined, smtpOauth: { tenant: 'voorbeeld.onmicrosoft.com' } });
    expect(leesConfig(basis).mailVia).toBe('smtp');
  });

  it('weigert graph zonder OAuth, met een SMTP-URL, of met een afzender die geen adres is', () => {
    expect(() => leesConfig({ ...basis, WAAROM_MAIL_VIA: 'graph', WAAROM_MAIL_VAN: 'noreply@voorbeeld.nl' })).toThrow(/vraagt WAAROM_SMTP_OAUTH/);
    expect(() => leesConfig({ ...basis, ...oauth, WAAROM_MAIL_VIA: 'graph', WAAROM_MAIL_VAN: 'noreply@voorbeeld.nl', WAAROM_SMTP_URL: 'smtp://a%40b.nl@h:587' })).toThrow(/SMTP_URL leeg/);
    expect(() => leesConfig({ ...basis, ...oauth, WAAROM_MAIL_VIA: 'graph', WAAROM_MAIL_VAN: '"Waarom" <noreply@voorbeeld.nl>' })).toThrow(/adres van de mailbox/);
    expect(() => leesConfig({ ...basis, WAAROM_MAIL_VIA: 'post' })).toThrow(/smtp of graph/);
  });
});
