/**
 * E-mail in partnermodus: de SMTP-server die de partner in het beheerscherm instelt. Zonder die
 * instelling de SMTP van de omgeving (WAAROM_SMTP_URL), en anders geen e-mail.
 */
import { createTransport } from 'nodemailer';
import type { Mailer } from '../meldingen/bezorging.js';
import type { PartnerInstellingen } from './instellingen.js';

export type MaakTransport = (opties: { host: string; port: number; secure: boolean; auth?: { user: string; pass: string } }) => {
  sendMail(m: { from: string; to: string; subject: string; text: string }): Promise<unknown>;
};

export function maakPartnerMailer(i: PartnerInstellingen, standaard: Mailer | undefined, maakT: MaakTransport = (o) => createTransport(o)): { mailer: () => Mailer | undefined } {
  return {
    mailer() {
      const s = i.smtp();
      if (!s.host || !s.afzenderAdres) return standaard;
      const ww = i.smtpWachtwoord();
      const transport = maakT({ host: s.host, port: s.poort, secure: s.poort === 465, ...(s.gebruiker ? { auth: { user: s.gebruiker, pass: ww ?? '' } } : {}) });
      const van = s.afzenderNaam ? `"${s.afzenderNaam}" <${s.afzenderAdres}>` : s.afzenderAdres;
      return {
        async stuur(aan, onderwerp, tekst) {
          await transport.sendMail({ from: van, to: aan, subject: onderwerp, text: tekst });
        },
      };
    },
  };
}
