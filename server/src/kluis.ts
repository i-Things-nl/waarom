/**
 * Versleuteling at rest (Thuis): AES-256-GCM met een gezinssleutel. De gezinssleutel zelf staat
 * versleuteld met de serversleutel in de database (`gezin_sleutel`). De context (gezin, gesprek,
 * rol) gaat als associated data mee: een bericht kan niet naar een ander gezin of gesprek
 * verplaatst worden zonder dat het ontsleutelen faalt.
 *
 * Vorm: versie (1 byte, 1) | iv (12) | tag (16) | versleutelde tekst.
 */
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const VERSIE = 1;

export class KluisFout extends Error {
  override readonly name = 'KluisFout';
}

export function versleutel(sleutel: Uint8Array, tekst: Uint8Array, context: string): Uint8Array {
  if (sleutel.length !== 32) throw new KluisFout('Sleutel moet 32 bytes zijn.');
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', sleutel, iv);
  c.setAAD(Buffer.from(context, 'utf8'));
  const uit = Buffer.concat([c.update(tekst), c.final()]);
  return Buffer.concat([Buffer.from([VERSIE]), iv, c.getAuthTag(), uit]);
}

export function ontsleutel(sleutel: Uint8Array, blob: Uint8Array, context: string): Buffer {
  const b = Buffer.from(blob);
  if (b.length < 29 || b[0] !== VERSIE) throw new KluisFout('Onbekend formaat.');
  try {
    const d = createDecipheriv('aes-256-gcm', sleutel, b.subarray(1, 13));
    d.setAAD(Buffer.from(context, 'utf8'));
    d.setAuthTag(b.subarray(13, 29));
    return Buffer.concat([d.update(b.subarray(29)), d.final()]);
  } catch {
    throw new KluisFout('Ontsleutelen mislukt.');
  }
}

export const versleutelTekst = (sleutel: Uint8Array, tekst: string, context: string) => versleutel(sleutel, Buffer.from(tekst, 'utf8'), context);
export const ontsleutelTekst = (sleutel: Uint8Array, blob: Uint8Array, context: string) => ontsleutel(sleutel, blob, context).toString('utf8');
