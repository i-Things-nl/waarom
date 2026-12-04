/**
 * Review-r2 O2 (M6-securityreview): herstelcodes met SHA-256 (160 bits willekeur, raden kan niet), oude
 * Argon2id-hashes blijven geldig, en het globale plafond op herstel geldt alleen nog voor die oude hashes.
 */
import { describe, expect, it } from 'vitest';
import { hashHerstelcode, hashHerstelcodeArgon2, isTrageHerstelhash, kloptHerstelcode, nieuweHerstelcode } from '../src/auth/tokens.js';
import { m4Omgeving, ORIGIN } from './m4-hulp.js';

describe('O2: herstelcode-hash', () => {
  it('nieuwe hashes zijn SHA-256 met een context; spaties, streepjes en I/L/O maken niet uit', () => {
    const code = nieuweHerstelcode();
    const h = hashHerstelcode(code);
    expect(h).toMatch(/^sha256\$[A-Za-z0-9_-]{43}$/);
    expect(isTrageHerstelhash(h)).toBe(false);
    expect(kloptHerstelcode(code, h)).toBe(true);
    expect(kloptHerstelcode(code.replace(/-/g, ' ').toLowerCase(), h)).toBe(true);
    expect(kloptHerstelcode(nieuweHerstelcode(), h)).toBe(false);
    expect(kloptHerstelcode(code, 'sha256$kapot')).toBe(false);
    // Geen kale SHA-256 van de code: de context zit erin.
    expect(h).not.toContain(Buffer.from(code).toString('base64url').slice(0, 10));
  });

  it('oude Argon2id-hashes blijven werken', () => {
    const code = nieuweHerstelcode();
    const oud = hashHerstelcodeArgon2(code);
    expect(isTrageHerstelhash(oud)).toBe(true);
    expect(kloptHerstelcode(code, oud)).toBe(true);
    expect(kloptHerstelcode(nieuweHerstelcode(), oud)).toBe(false);
  });
});

describe('O2: globaal plafond alleen voor oude hashes', () => {
  const poging = (app: ReturnType<typeof m4Omgeving>['app'], herstelcode: string, client: string) =>
    app.request('/api/auth/herstel', { method: 'POST', headers: { origin: ORIGIN, 'content-type': 'application/json' }, body: JSON.stringify({ herstelcode }) }, { incoming: { socket: { remoteAddress: client } } });

  const aanval = async (app: ReturnType<typeof m4Omgeving>['app']) => {
    // 120 foute pogingen vanaf 20 adressen (6 per adres, onder de rem per client).
    for (let i = 0; i < 120; i++) await poging(app, 'FOUT-FOUT-FOUT-FOUT', `6.6.${Math.floor(i / 6)}.1`);
  };

  it('nieuwe hash: na een aanval vanaf veel adressen kan de echte ouder nog herstellen', async () => {
    const o = m4Omgeving();
    const code = nieuweHerstelcode();
    const [anna] = o.g.ouders.lijst();
    o.g.ouders.zetHerstelcode(anna!.id, hashHerstelcode(code));
    await aanval(o.app);
    expect((await poging(o.app, code, '10.0.0.9')).status).toBe(200);
  }, 30_000);

  it('oude Argon2-hash: het globale plafond (100 per kwartier) blijft, want elke poging kost CPU', async () => {
    const o = m4Omgeving();
    const code = nieuweHerstelcode();
    const [anna] = o.g.ouders.lijst();
    o.g.ouders.zetHerstelcode(anna!.id, hashHerstelcodeArgon2(code));
    await aanval(o.app);
    expect((await poging(o.app, code, '10.0.0.9')).status).toBe(429);
  }, 120_000);
});
