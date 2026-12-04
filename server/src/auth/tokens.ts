/**
 * Tokens, codes en de herstelcode. Op de server staat alleen een hash; de waarde zelf gaat één keer
 * naar de gebruiker (cookie, QR, link-#fragment of herstelkaart) en nooit in een URL-pad of log.
 */
import { argon2Sync, createHash, randomBytes, timingSafeEqual } from 'node:crypto';

/** 256 bits, base64url. Voor sessies, apparaattokens, uitnodigingen en koppelcodes. */
export function nieuwToken(): string {
  return randomBytes(32).toString('base64url');
}

/** SHA-256 volstaat: tokens zijn 256 bits willekeur, niet te raden. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('base64url');
}

/** Een token moet er als een van ons uitzien voordat we er iets mee doen (lengte en tekens). */
export function isTokenVorm(waarde: unknown): waarde is string {
  return typeof waarde === 'string' && /^[A-Za-z0-9_-]{43}$/.test(waarde);
}

// Crockford base32 zonder I, L, O, U: voorlezen en overtikken zonder verwarring.
const ALFABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/**
 * Herstelcode voor de herstelkaart: 32 tekens (160 bits), 8 groepjes van 4 (M5: de kaart toont 8
 * groepen en opent ook de back-up). Oude codes van 20 tekens blijven geldig: alleen de hash telt.
 */
export function nieuweHerstelcode(): string {
  const bytes = randomBytes(32);
  let code = '';
  for (const b of bytes) code += ALFABET[b & 31];
  return code.match(/.{4}/g)?.join('-') ?? code;
}

/** Hoofdletters, zonder spaties en streepjes; I/L → 1 en O → 0 zoals Crockford. */
export function normaliseerHerstelcode(invoer: string): string {
  return invoer
    .toUpperCase()
    .replace(/[\s-]/g, '')
    .replace(/[IL]/g, '1')
    .replace(/O/g, '0');
}

/**
 * Installatiecode (Thuis): 8 tekens (40 bits), "ABCD-EFGH", om over te tikken van het LAN-scherm naar
 * het veilige adres. Genoeg tegen raden: de installatieroutes remmen op 10 per kwartier per client en
 * 100 per kwartier in totaal, en de code vervalt zodra er een beheerder is.
 */
export function nieuweInstallatiecode(): string {
  let code = '';
  for (const b of randomBytes(8)) code += ALFABET[b & 31];
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

/** Zoals getypt (kleine letters, zonder streepje, spaties) → "ABCD-EFGH"; een oud token blijft zoals het is. */
export function normaliseerInstallatiecode(invoer: string): string {
  const schoon = normaliseerHerstelcode(invoer.trim());
  return /^[0-9A-Z]{8}$/.test(schoon) ? `${schoon.slice(0, 4)}-${schoon.slice(4)}` : invoer.trim();
}

// Argon2id met de OWASP-minimuminstelling (19 MiB, 2 passes, 1 thread).
const ARGON = { memory: 19456, passes: 2, parallelism: 1, tagLength: 32 } as const;

/**
 * Review-r2 O2: een herstelcode is 100–160 bits willekeur; raden kan niet, dus een snelle hash volstaat
 * (zoals de installatiecode) en kost geen CPU per poging. Oude Argon2id-hashes blijven geldig.
 */
const HERSTEL_CONTEXT = 'waarom-herstelcode-v1|';
const sha = (code: string) => createHash('sha256').update(HERSTEL_CONTEXT + normaliseerHerstelcode(code)).digest();

export function hashHerstelcode(code: string): string {
  return `sha256$${sha(code).toString('base64url')}`;
}

/** Oude vorm (Argon2id): kost CPU per poging; daarvoor houdt de herstelroute een globaal plafond. */
export function isTrageHerstelhash(opgeslagen: string): boolean {
  return opgeslagen.startsWith('argon2id$');
}

/** Alleen voor tests en de migratie van oude data: de vroegere Argon2id-vorm. */
export function hashHerstelcodeArgon2(code: string): string {
  const zout = randomBytes(16);
  const hash = argon2Sync('argon2id', { message: normaliseerHerstelcode(code), nonce: zout, ...ARGON });
  return `argon2id$m=${ARGON.memory},t=${ARGON.passes},p=${ARGON.parallelism}$${zout.toString('base64url')}$${hash.toString('base64url')}`;
}

export function kloptHerstelcode(code: string, opgeslagen: string): boolean {
  if (opgeslagen.startsWith('sha256$')) {
    const verwacht = Buffer.from(opgeslagen.slice(7), 'base64url');
    const berekend = sha(code);
    return verwacht.length === berekend.length && timingSafeEqual(verwacht, berekend);
  }
  const delen = opgeslagen.split('$');
  const [soort, parameters, zout, hash] = delen;
  if (delen.length !== 4 || soort !== 'argon2id' || !parameters || !zout || !hash) return false;
  const p = Object.fromEntries(parameters.split(',').map((kv) => kv.split('='))) as Record<string, string>;
  const verwacht = Buffer.from(hash, 'base64url');
  const berekend = argon2Sync('argon2id', {
    message: normaliseerHerstelcode(code),
    nonce: Buffer.from(zout, 'base64url'),
    memory: Number(p['m']),
    passes: Number(p['t']),
    parallelism: Number(p['p']),
    tagLength: verwacht.length,
  });
  return berekend.length === verwacht.length && timingSafeEqual(berekend, verwacht);
}
