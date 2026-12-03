/**
 * E-mail via SMTP (instelbaar): WAAROM_SMTP_URL (smtp(s)://gebruiker:wachtwoord@host:poort) en
 * WAAROM_MAIL_VAN. Zonder URL geen e-mail (de meldingen staan wel op het dashboard).
 */
import { createTransport } from 'nodemailer';
import type { Mailer } from './bezorging.js';

export function maakSmtpMailer(url: string, van: string): Mailer {
  const transport = createTransport(url);
  return {
    async stuur(aan, onderwerp, tekst) {
      await transport.sendMail({ from: van, to: aan, subject: onderwerp, text: tekst });
    },
  };
}
