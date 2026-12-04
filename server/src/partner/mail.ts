/**
 * E-mail in partnermodus: de SMTP-server die de partner in het beheerscherm instelt. Zonder die
 * instelling de SMTP van de omgeving (WAAROM_SMTP_URL), en anders geen e-mail.
 */
import { createTransport } from 'nodemailer';
import type { Mailer } from '../meldingen/bezorging.js';
import type { PartnerInstellingen } from './instellingen.js';

export type MaakTransport = (opties: { host: string; port: number; secure: boolean; requireTLS: boolean; auth?: { user: string; pass: string } }) => {
  sendMail(m: { from: string; to: string; subject: string; text: string }): Promise<unknown>;
};

/** localhost, 127.0.0.0/8 en ::1: verkeer dat dit apparaat niet verlaat. */
export function isLoopback(host: string): boolean {
  const h = host.trim().toLowerCase().replace(/^\[|\]$/g, '');
  return h === 'localhost' || h === '::1' || /^127(\.\d{1,3}){3}$/.test(h);
}

export function maakPartnerMailer(i: PartnerInstellingen, standaard: Mailer | undefined, maakT: MaakTransport = (o) => createTransport(o)): { mailer: () => Mailer | undefined } {
  return {
    mailer() {
      const s = i.smtp();
      if (!s.host || !s.afzenderAdres) return standaard;
      const ww = i.smtpWachtwoord();
      // Review-r2 M1: 465 = meteen TLS; anders STARTTLS verplicht (requireTLS), zodat niemand op het pad TLS kan
      // weghalen en het wachtwoord en de inloglinks leest. Alleen een relay op dit apparaat zelf (loopback) mag zonder.
      const secure = s.poort === 465;
      const transport = maakT({ host: s.host, port: s.poort, secure, requireTLS: !secure && !isLoopback(s.host), ...(s.gebruiker ? { auth: { user: s.gebruiker, pass: ww ?? '' } } : {}) });
      const van = s.afzenderNaam ? `"${s.afzenderNaam}" <${s.afzenderAdres}>` : s.afzenderAdres;
      return {
        async stuur(aan, onderwerp, tekst) {
          await transport.sendMail({ from: van, to: aan, subject: onderwerp, text: tekst });
        },
      };
    },
  };
}
