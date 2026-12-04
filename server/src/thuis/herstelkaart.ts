/**
 * De herstelkaart (Thuis, M5): één code per ouder die twee dingen doet.
 *
 * 1. Inloggen als de passkey weg is (bestond al: alleen de argon2-hash staat op de server).
 * 2. De back-up openen op een nieuwe computer: de serversleutel wordt ingepakt ("wikkel") met een
 *    sleutel uit de herstelcode (HKDF-SHA256 met een eigen zout; de code is 160 bits willekeur, dus
 *    een trage KDF is niet nodig). Elke back-up krijgt alle wikkels mee. Een back-up zonder kaart is
 *    niet te openen; de kaart zonder back-up geeft niets.
 *
 * Tot de ouder de kaart bevestigt (wizard stap 3), staat de code zelf versleuteld in de database,
 * zodat de wizard hem na een herlaadbeurt nog kan tonen. Daarna wordt hij gewist.
 *
 * Krijgt een ouder een nieuwe herstelcode (na herstellen), dan krijgt hij ook een nieuwe wikkel;
 * oudere back-ups openen dan alleen nog met de oude kaart (staat in de handleiding).
 */
import { hkdfSync, randomBytes } from 'node:crypto';
import { normaliseerHerstelcode } from '../auth/tokens.js';
import { ontsleutel, versleutel } from '../kluis.js';
import type { GezinOpslag, OuderId } from '../opslag/types.js';

const subsleutel = (serversleutel: Uint8Array) => new Uint8Array(hkdfSync('sha256', serversleutel, new Uint8Array(0), 'waarom-herstelkaart-v1', 32));
const sleutelUitCode = (code: string, zout: Uint8Array) => new Uint8Array(hkdfSync('sha256', Buffer.from(normaliseerHerstelcode(code), 'utf8'), zout, 'waarom-herstel-backup-v1', 32));
const WIKKEL_CONTEXT = 'herstel-wikkel-v1';

export interface Wikkel {
  readonly wikkel: Uint8Array;
  readonly zout: Uint8Array;
}

/** Maakt de wikkel van de serversleutel voor deze herstelcode. */
export function maakWikkel(code: string, serversleutel: Uint8Array): Wikkel {
  const zout = randomBytes(16);
  return { wikkel: versleutel(sleutelUitCode(code, zout), serversleutel, WIKKEL_CONTEXT), zout };
}

/** De serversleutel uit een wikkel, of null als de code niet past. */
export function openWikkel(code: string, w: Wikkel): Uint8Array | null {
  try {
    const s = ontsleutel(sleutelUitCode(code, w.zout), w.wikkel, WIKKEL_CONTEXT);
    return s.length === 32 ? new Uint8Array(s) : null;
  } catch {
    return null;
  }
}

/** Na elke nieuwe herstelcode: de kaart (nog niet bevestigd) en de wikkel bewaren. Partner: niets. */
export function bewaarHerstelkaart(g: GezinOpslag, ouderId: OuderId, code: string, serversleutel: Uint8Array): void {
  if (!g.herstelkaarten) return;
  const codeBlob = versleutel(subsleutel(serversleutel), Buffer.from(code, 'utf8'), `herstelkaart|${g.gezinId}|${ouderId}`);
  g.herstelkaarten.zet(ouderId, { codeBlob, ...maakWikkel(code, serversleutel) });
}

export interface KaartInhoud {
  readonly sleutel: string[];
  readonly datum: string;
}

/** De kaart om te tonen, zolang hij niet is bevestigd; anders null. */
export function toonHerstelkaart(g: GezinOpslag, ouderId: OuderId, serversleutel: Uint8Array): KaartInhoud | null {
  const r = g.herstelkaarten?.van(ouderId);
  if (!r?.codeBlob || r.bevestigd) return null;
  const code = ontsleutel(subsleutel(serversleutel), r.codeBlob, `herstelkaart|${g.gezinId}|${ouderId}`).toString('utf8');
  return { sleutel: code.split('-'), datum: r.gemaakt };
}

/** Voor GET /gezin: false alleen als er een kaart klaarstaat die nog niet is bevestigd. */
export function herstelkaartBevestigd(g: GezinOpslag, ouderId: OuderId): boolean {
  const r = g.herstelkaarten?.van(ouderId);
  return !r || r.bevestigd;
}
