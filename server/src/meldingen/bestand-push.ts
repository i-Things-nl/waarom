/**
 * Alleen voor e2e (WAAROM_NEP_AI=1 en WAAROM_E2E_PUSH_LOG): schrijft elk pushbericht als JSON-regel
 * naar een bestand, zodat Playwright kan controleren wat een ouder op het vergrendelscherm zou zien.
 */
import { appendFileSync } from 'node:fs';
import type { PushZender } from './bezorging.js';

export function maakBestandPush(pad: string, publiekeSleutel: string): PushZender {
  return {
    publiekeSleutel,
    stuur(a, bericht, dringend) {
      appendFileSync(pad, `${JSON.stringify({ endpoint: a.endpoint, dringend, ...bericht })}\n`);
      return Promise.resolve('ok');
    },
  };
}
