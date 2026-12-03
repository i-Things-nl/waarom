/**
 * Alleen voor e2e (WAAROM_NEP_AI=1 en WAAROM_E2E_MAIL_LOG): schrijft elke e-mail als JSON-regel naar
 * een bestand in plaats van naar een SMTP-server.
 */
import { appendFileSync } from 'node:fs';
import type { Mailer } from './bezorging.js';

export function maakBestandMail(pad: string): Mailer {
  return {
    stuur(aan, onderwerp, tekst) {
      appendFileSync(pad, `${JSON.stringify({ aan, onderwerp, tekst })}\n`);
      return Promise.resolve();
    },
  };
}
