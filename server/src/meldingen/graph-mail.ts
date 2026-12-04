/**
 * E-mail via Microsoft Graph (W13): POST /users/{mailbox}/sendMail met een app-token (client credentials).
 * Voor Microsoft 365 wanneer SMTP niet kan. Dezelfde Entra-app als bij SMTP (WAAROM_SMTP_OAUTH_*), met
 * WAAROM_MAIL_VIA=graph. De app heeft `Mail.Send`, bij voorkeur via RBAC for Applications in Exchange beperkt
 * tot alleen deze mailbox (New-ManagementRoleAssignment -Role "Application Mail.Send" -CustomResourceScope …),
 * niet via toestemming in Entra voor de hele tenant.
 *
 * Geen kopie in Verzonden items (saveToSentItems: false): inloglinks horen nergens bewaard te worden.
 */
import type { Mailer } from './bezorging.js';
import { maakTokenBron, type Fetch, type SmtpOauth } from './smtp.js';

export const GRAPH_SCOPE = 'https://graph.microsoft.com/.default';

export function maakGraphMailer(mailbox: string, oauth: SmtpOauth, opties: { fetch?: Fetch } = {}): Mailer {
  const f: Fetch = opties.fetch ?? ((u, i) => fetch(u, i));
  const bron = maakTokenBron(oauth, f, Date.now, GRAPH_SCOPE);
  const url = `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(mailbox)}/sendMail`;
  return {
    async stuur(aan, onderwerp, tekst) {
      const body = JSON.stringify({
        message: { subject: onderwerp, body: { contentType: 'Text', content: tekst }, toRecipients: [{ emailAddress: { address: aan } }] },
        saveToSentItems: false,
      });
      // Eén nieuwe poging met een vers token als Graph het token weigert (401).
      for (const vernieuw of [false, true]) {
        const { token } = await bron(vernieuw);
        const r = await f(url, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body });
        if (r.ok) return;
        if (r.status === 401 && !vernieuw) continue;
        const d = (await r.json().catch(() => ({}))) as { error?: { code?: unknown } };
        const code = typeof d.error?.code === 'string' ? d.error.code.replace(/[^A-Za-z0-9_.]/g, '').slice(0, 60) : 'onbekend';
        throw new Error(`Graph sendMail mislukt (status ${r.status}, ${code})`);
      }
    },
  };
}
