/**
 * Review-r2 M1: de SMTP van de partner eist TLS. Poort 465 = meteen TLS; elke andere poort STARTTLS verplicht
 * (requireTLS), behalve een relay op dit apparaat (loopback).
 */
import { describe, expect, it } from 'vitest';
import { isLoopback, maakPartnerMailer, type MaakTransport } from '../src/partner/mail.js';
import type { PartnerInstellingen, Smtp } from '../src/partner/instellingen.js';

function opties(host: string, poort: number) {
  const smtp: Smtp = { host, poort, gebruiker: 'u', afzenderNaam: 'Bieb', afzenderAdres: 'waarom@bieb.nl', wachtwoord: null };
  const i = { smtp: () => smtp, smtpWachtwoord: () => 'geheim' } as unknown as PartnerInstellingen;
  let gezien: Parameters<MaakTransport>[0] | undefined;
  const maakT: MaakTransport = (o) => {
    gezien = o;
    return { sendMail: () => Promise.resolve() };
  };
  expect(maakPartnerMailer(i, undefined, maakT).mailer()).toBeDefined();
  return gezien!;
}

describe('review-r2 M1: SMTP alleen met TLS', () => {
  it('465: meteen TLS', () => {
    expect(opties('smtp.bieb.nl', 465)).toMatchObject({ secure: true, requireTLS: false });
  });
  it('587 en 25: STARTTLS verplicht', () => {
    expect(opties('smtp.bieb.nl', 587)).toMatchObject({ secure: false, requireTLS: true });
    expect(opties('smtp.bieb.nl', 25)).toMatchObject({ secure: false, requireTLS: true });
    // Een privé-adres of een naam die op localhost lijkt telt niet als loopback.
    expect(opties('10.0.0.5', 25)).toMatchObject({ requireTLS: true });
    expect(opties('localhost.bieb.nl', 25)).toMatchObject({ requireTLS: true });
  });
  it('een relay op dit apparaat mag zonder', () => {
    for (const h of ['localhost', '127.0.0.1', '127.1.2.3', '::1', '[::1]', ' LocalHost ']) expect(isLoopback(h), h).toBe(true);
    for (const h of ['127.0.0.1.nip.io', '0.0.0.0', '128.0.0.1', '']) expect(isLoopback(h), h).toBe(false);
    expect(opties('127.0.0.1', 25)).toMatchObject({ requireTLS: false });
  });
});
