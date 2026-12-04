// Cryptografie van de partnermodus (M7, docs/partner-cryptografie.md v3) in de browser: S en de herstelkaart, de
// afgeleide sleutels, het relais, lokale beurten, back-ups en meldingsboxen. Alle formules en formaten komen uit
// server/src/partner/sleutels.ts (de referentie van dev-build); docs/partner-testvectoren.json bewijst in
// partner-crypto.test.ts dat web en server hetzelfde rekenen. libsodium-wrappers 0.8.4 (dezelfde als de server).
//
// - Eerst `await startCrypto()`; daarna zijn de functies synchroon.
// - S, M en sk komen nooit in een URL, log, console of de server. De telefoon bewaart alleen S (IndexedDB).
// - Bytes ↔ tekst: standaard base64 met '=' (niet base64url), tenzij anders vermeld.
import sodium from 'libsodium-wrappers';

export async function startCrypto(): Promise<void> {
  await sodium.ready;
}

const utf8 = (s: string) => new TextEncoder().encode(s);
const plak = (...delen: Uint8Array[]) => {
  const uit = new Uint8Array(delen.reduce((n, d) => n + d.length, 0));
  let i = 0;
  for (const d of delen) {
    uit.set(d, i);
    i += d.length;
  }
  return uit;
};

// ---------------------------------------------------------------------------------------------------------
// Herstelkaart en S

/** Crockford base32 zonder I, L, O, U. Hoofdletters. Geen controlecijfer (de app laat groep 3 en 6 overtypen). */
export const KAART_ALFABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/**
 * S = 20 bytes (160 bits). Kaart = 32 tekens, elk 5 bits, big-endian (het eerste teken = de hoogste 5 bits
 * van byte 0), in 8 groepen van 4 met '-'. Bij invoer: hoofdletters maken, spaties en '-' weg, I/L → 1 en
 * O → 0 (zoals Crockford). U en andere tekens zijn ongeldig. De server controleert de kaart nooit: hij ziet
 * hem niet; groep 3/6 overtypen is alleen een controle in de app.
 */
export function sNaarKaart(s: Uint8Array): string {
  if (s.length !== 20) throw new Error('S is 20 bytes');
  let bits = 0;
  let waarde = 0;
  let uit = '';
  for (const b of s) {
    waarde = (waarde << 8) | b;
    bits += 8;
    while (bits >= 5) {
      uit += KAART_ALFABET[(waarde >>> (bits - 5)) & 31];
      bits -= 5;
    }
    waarde &= (1 << bits) - 1;
  }
  return uit.match(/.{4}/g)!.join('-');
}

export function kaartNaarS(kaart: string): Uint8Array | null {
  const t = kaart.toUpperCase().replace(/[\s-]/g, '').replace(/[IL]/g, '1').replace(/O/g, '0');
  if (t.length !== 32) return null;
  const s = new Uint8Array(20);
  let bits = 0;
  let waarde = 0;
  let i = 0;
  for (const teken of t) {
    const v = KAART_ALFABET.indexOf(teken);
    if (v < 0) return null;
    waarde = (waarde << 5) | v;
    bits += 5;
    if (bits >= 8) {
      s[i++] = (waarde >>> (bits - 8)) & 255;
      bits -= 8;
      waarde &= (1 << bits) - 1;
    }
  }
  return s;
}

// ---------------------------------------------------------------------------------------------------------
// Afgeleide sleutels

/** M = generichash(32, "waarom-gezin-v1" ‖ S), zonder sleutel. */
export function hoofdsleutel(s: Uint8Array): Uint8Array {
  return sodium.crypto_generichash(32, plak(utf8('waarom-gezin-v1'), s), null);
}

/** kdf(M, ctx, x) = generichash(32, x, key = crypto_kdf_derive_from_key(32, 1, ctx, M)); ctx is precies 8 tekens. */
export function kdf(m: Uint8Array, ctx: string, x: Uint8Array): Uint8Array {
  if (ctx.length !== 8) throw new Error('ctx is 8 tekens');
  return sodium.crypto_generichash(32, x, sodium.crypto_kdf_derive_from_key(32, 1, ctx, m));
}

/** Gezinssleutelpaar (X25519): crypto_box_seed_keypair(kdf(M, "waarompk", leeg)). */
export function gezinsSleutelpaar(m: Uint8Array): { pk: Uint8Array; sk: Uint8Array } {
  const kp = sodium.crypto_box_seed_keypair(kdf(m, 'waarompk', new Uint8Array(0)));
  return { pk: kp.publicKey, sk: kp.privateKey };
}

/** Een UUID ("8-4-4-4-12", hex) als 16 bytes. */
export function uuidBytes(id: string): Uint8Array {
  const hex = id.replace(/-/g, '');
  if (!/^[0-9a-fA-F]{32}$/.test(hex)) throw new Error('geen UUID');
  return sodium.from_hex(hex.toLowerCase());
}

/** G_t = kdf(M, "waaromgt", tabletId ‖ kindId): per tablet én per kind (tabletId = apparaatId van de koppeling). */
export function tabletGesprekSleutel(m: Uint8Array, tabletId: string, kindId: string): Uint8Array {
  return kdf(m, 'waaromgt', plak(uuidBytes(tabletId), uuidBytes(kindId)));
}

/** B_t = kdf(M, "waaromba", tabletId). */
export function tabletBackupSleutel(m: Uint8Array, tabletId: string): Uint8Array {
  return kdf(m, 'waaromba', uuidBytes(tabletId));
}

// ---------------------------------------------------------------------------------------------------------
// AEAD (xchacha20poly1305-ietf): bytes = nonce (24, willekeurig) ‖ cijfertekst (met tag van 16)

/** Elke versleuteling krijgt een nieuwe willekeurige nonce (review-r2 W1): de app kan er geen meegeven. */
export function versleutel(sleutel: Uint8Array, inhoud: Uint8Array, aad: string): Uint8Array {
  return versleutelMetNonce(sleutel, inhoud, aad, sodium.randombytes_buf(24));
}

/** ALLEEN voor de testvectoren (vaste nonce). Nooit in app-code gebruiken: een herhaalde nonce bij dezelfde sleutel breekt de versleuteling. */
export function versleutelMetNonce(sleutel: Uint8Array, inhoud: Uint8Array, aad: string, nonce: Uint8Array): Uint8Array {
  if (nonce.length !== 24) throw new Error('nonce is 24 bytes');
  return plak(nonce, sodium.crypto_aead_xchacha20poly1305_ietf_encrypt(inhoud, utf8(aad), null, nonce, sleutel));
}

export function ontsleutel(sleutel: Uint8Array, bytes: Uint8Array, aad: string): Uint8Array | null {
  if (bytes.length < 24 + 16) return null;
  try {
    return sodium.crypto_aead_xchacha20poly1305_ietf_decrypt(null, bytes.subarray(24), utf8(aad), bytes.subarray(0, 24), sleutel);
  } catch {
    return null;
  }
}

/** Lokale opslag op de tablet, per beurt (alleen als het antwoord `verborgen: false` zei). */
export const aadBeurtLokaal = (kindId: string, gesprekId: string, volgnummer: number) => `waarom-beurt-lokaal-v1|${kindId}|${gesprekId}|${volgnummer}`;

// ---------------------------------------------------------------------------------------------------------
// Relais (telefoon → apparaat)

/**
 * R = 20 tekens uit KAART_ALFABET (100 bits), willekeurig, in de QR / het #fragment als `#relais=<R>`.
 * id = base64url zonder '=' van generichash(16, utf8(R), key = utf8("waarom-relais-id")) (22 tekens).
 * sleutel = generichash(32, utf8(R), key = utf8("waarom-relais-sl")).
 * AAD = "waarom-relais-v1|" + gezinId + "|" + doel, doel = "telefoon" of "tablet".
 * Inhoud: telefoon = S (20 bytes); nieuwe tablet = G_t ‖ B_t (64 bytes); kind erbij op een tablet = G_t (32).
 * Een nieuwe tablet kent zijn apparaatId pas na het koppelen: de tablet koppelt met de koppelcode uit dezelfde
 * QR en vraagt daarna /api/kind/relais {id} een paar keer (404 = nog niet klaar); de telefoon ziet de nieuwe
 * tablet in de apparatenlijst van het kind, leidt G_t/B_t af en zet het relais met dat apparaatId.
 */
export function relaisSleutels(r: string): { id: string; sleutel: Uint8Array } {
  const ruw = utf8(r);
  return {
    id: sodium.to_base64(sodium.crypto_generichash(16, ruw, utf8('waarom-relais-id')), sodium.base64_variants.URLSAFE_NO_PADDING),
    sleutel: sodium.crypto_generichash(32, ruw, utf8('waarom-relais-sl')),
  };
}
export const aadRelais = (gezinId: string, doel: 'telefoon' | 'tablet') => `waarom-relais-v1|${gezinId}|${doel}`;

// ---------------------------------------------------------------------------------------------------------
// Back-up (tablet → server → telefoon)

/**
 * Bytes = versleutel(B_t, utf8(JSON), aadBackup(...)), naar PUT /api/kind/backup als base64 met hetzelfde
 * `tijdstip` (ISO, UTC, met milliseconden: "2026-12-04T07:00:00.000Z"). De telefoon weigert een back-up met
 * een tijdstip dat niet nieuwer is dan de vorige die hij zag (geen rollback).
 */
export const aadBackup = (gezinId: string, tabletId: string, tijdstip: string) => `waarom-backup-v1|${gezinId}|${tabletId}|${tijdstip}`;

/**
 * De inhoud. Alleen wat de ouder volgens de leeftijdsregel mag zien; nooit een verborgen beurt.
 * - 3–5 en 6–8: elk gesprek met `beurten`.
 * - 9–11 en 12+: `onderwerpen` van elk gesprek; `beurten` alleen als het kind het gesprek deelde, anders null.
 */
export interface BackupInhoud {
  readonly versie: 1;
  readonly kindId: string;
  readonly tijdstip: string;
  readonly gesprekken: readonly {
    readonly id: string;
    readonly start: string;
    readonly gedeeld: boolean;
    readonly onderwerpen: readonly string[];
    readonly beurten: readonly { readonly rol: 'kind' | 'waarom'; readonly tekst: string; readonly tijd: string }[] | null;
  }[];
}

// ---------------------------------------------------------------------------------------------------------
// Meldingsbox (server → telefoon)

/**
 * crypto_box_seal(utf8(JSON), pk), als base64 in `GET /api/ouder/meldingen/:id` (veld `box`). De kolom
 * categorie zegt op de server dan "verzegeld". Ernst hoog of een crisis (zorgsignaal): alleen
 * `{"versie":1,"categorie":"zorgsignaal"}` (review-r1 M1). Anders ook tekst en gesprekstip.
 */
export interface MeldingBox {
  readonly versie: 1;
  readonly categorie: string;
  readonly tekst?: string;
  readonly gesprekstip?: string | null;
}

export function openMelding(box: Uint8Array, pk: Uint8Array, sk: Uint8Array): MeldingBox | null {
  try {
    return JSON.parse(new TextDecoder().decode(sodium.crypto_box_seal_open(box, pk, sk))) as MeldingBox;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------------------------------------
// Alleen in de app (de server maakt deze nooit)

/** Een nieuw gezinsgeheim: 20 willekeurige bytes. */
export const maakS = (): Uint8Array => sodium.randombytes_buf(20);

/** Een relaiscode R: 20 tekens uit het kaartalfabet (100 bits). 256 is deelbaar door 32, dus `& 31` is gelijk verdeeld. */
export const maakRelaisCode = (): string => Array.from(sodium.randombytes_buf(20), (b) => KAART_ALFABET[b & 31]).join('');

export const naarBase64 = (b: Uint8Array): string => sodium.to_base64(b, sodium.base64_variants.ORIGINAL);
export const vanBase64 = (t: string): Uint8Array => sodium.from_base64(t, sodium.base64_variants.ORIGINAL);

/** Gelijke bytes, in constante tijd. */
export const zelfde = (a: Uint8Array, b: Uint8Array): boolean => a.length === b.length && sodium.memcmp(a, b);

/** Zet bytes op nul; voor S, M en sk zodra ze niet meer nodig zijn. */
export const wis = (...b: Uint8Array[]): void => {
  for (const x of b) sodium.memzero(x);
};
