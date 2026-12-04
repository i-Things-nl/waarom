/**
 * Review-r2 M1 (SSRF via het push-endpoint) en L1 (abonnementen: geen wees-apparaat, gezinsgrens,
 * max 10 per ouder). Plus de rem op "Werken meldingen?".
 */
import { describe, expect, it } from 'vitest';
import { leesConfig } from '../src/config.js';
import { pushEndpointToegestaan } from '../src/meldingen/push-diensten.js';
import { openSqliteOpslag } from '../src/opslag/index.js';
import { m4Omgeving } from './m4-hulp.js';

const KEYS = { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) };
const FCM = (n: number | string) => `https://fcm.googleapis.com/fcm/send/abc${n}`;

describe('review-r2 M1: alleen bekende pushdiensten', () => {
  it('allowlist op host-suffix, https op 443, geen IP-literals', () => {
    for (const ok of [FCM(1), 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://web.push.apple.com/QAbc', 'https://wns2-par02p.notify.windows.com/w/?token=x', 'https://fcm.googleapis.com:443/fcm/send/x']) {
      expect(pushEndpointToegestaan(ok), ok).toBe(true);
    }
    for (const nee of [
      'https://127.0.0.1:6379/x',
      'https://169.254.169.254/latest',
      'https://waarom.intern:8080/api/kind/koppel',
      'https://[::1]/x',
      'https://2130706433/x',
      'https://0x7f000001/x',
      'http://fcm.googleapis.com/fcm/send/x',
      'https://fcm.googleapis.com:8443/fcm/send/x',
      'https://evilfcm.googleapis.com.example.org/x',
      'https://notfcm.googleapis.com.attacker.net/x',
      'https://user:pw@fcm.googleapis.com/x',
      'https://xpush.apple.com.evil/x',
      'niet-een-url',
    ]) {
      expect(pushEndpointToegestaan(nee), nee).toBe(false);
    }
  });

  it('intern endpoint → 400, niets bewaard, de test stuurt er niets heen', async () => {
    const env = m4Omgeving();
    for (const endpoint of ['https://127.0.0.1:6379/x', 'https://169.254.169.254/latest', 'https://waarom.intern:8080/api/kind/koppel']) {
      expect((await env.anna.vraag('POST', '/push/abonnement', { endpoint, keys: KEYS })).status).toBe(400);
    }
    expect(env.g.push.lijst()).toEqual([]);
    expect((await env.anna.vraag('POST', '/push/test', {})).status).toBe(200);
    expect(env.push.verstuurd).toEqual([]);
  });

  it('een oud abonnement buiten de lijst (van vóór de allowlist) krijgt bij versturen niets', async () => {
    const env = m4Omgeving();
    env.g.push.zet(env.anna.ouderId, { endpoint: 'https://waarom.intern/x', ...KEYS }, 'Oud');
    expect((await env.anna.vraag('POST', '/push/test', {})).status).toBe(200);
    expect(env.push.verstuurd).toEqual([]);
  });

  it('"Werken meldingen?" hoogstens 10 keer per uur per ouder', async () => {
    const env = m4Omgeving();
    await env.anna.vraag('POST', '/push/abonnement', { endpoint: FCM(1), keys: KEYS });
    for (let i = 0; i < 10; i++) expect((await env.anna.vraag('POST', '/push/test', {})).status).toBe(200);
    expect((await env.anna.vraag('POST', '/push/test', {})).status).toBe(429);
    // Een andere ouder heeft een eigen teller.
    expect((await env.ouder('ouder', 'Bo').vraag('POST', '/push/test', {})).status).toBe(200);
  });

  it('WAAROM_PUSH_DIENSTEN is instelbaar en wordt gecontroleerd', () => {
    const basis = { WAAROM_MODUS: 'thuis' };
    expect(leesConfig(basis).pushDiensten).toContain('fcm.googleapis.com');
    expect(leesConfig({ ...basis, WAAROM_PUSH_DIENSTEN: 'push.voorbeeld.nl' }).pushDiensten).toEqual(['push.voorbeeld.nl']);
    expect(() => leesConfig({ ...basis, WAAROM_PUSH_DIENSTEN: '10.0.0.1' })).toThrow(/WAAROM_PUSH_DIENSTEN/);
    expect(() => leesConfig({ ...basis, WAAROM_PUSH_DIENSTEN: 'http://x' })).toThrow(/WAAROM_PUSH_DIENSTEN/);
  });
});

describe('review-r2 L1: push-abonnementen', () => {
  it('(a) opnieuw abonneren met hetzelfde endpoint laat geen wees-apparaat achter', async () => {
    const env = m4Omgeving();
    for (let i = 0; i < 3; i++) expect((await env.anna.vraag('POST', '/push/abonnement', { endpoint: FCM(1), keys: KEYS, naam: 'Telefoon' })).status).toBe(200);
    expect(env.g.push.apparaten()).toHaveLength(1);
    expect(env.g.push.lijst()).toHaveLength(1);
  });

  it('(b) het endpoint van een ander gezin → \'ander-gezin\' (route: 409); het abonnement daar blijft (partner)', () => {
    const opslag = openSqliteOpslag({ modus: 'partner', bestand: ':memory:' });
    const a = opslag.voorGezin(opslag.gezinnen.maak('Gezin A').id);
    const b = opslag.voorGezin(opslag.gezinnen.maak('Gezin B').id);
    const oa = a.ouders.voegToe('beheerder', 'Ouder A');
    const ob = b.ouders.voegToe('beheerder', 'Ouder B');
    expect(b.push.zet(ob.id, { endpoint: FCM('b'), ...KEYS }, 'B')).toBe('ok');
    expect(a.push.zet(oa.id, { endpoint: FCM('b'), ...KEYS }, 'A')).toBe('ander-gezin');
    expect(b.push.lijst()).toHaveLength(1);
    expect(b.push.apparaten()).toHaveLength(1);
    expect(a.push.apparaten()).toHaveLength(0);
    // Verwijderen op endpoint blijft binnen het eigen gezin.
    a.push.verwijder(FCM('b'));
    expect(b.push.lijst()).toHaveLength(1);
    opslag.sluit?.();
  });

  it('(c) hoogstens 10 abonnementen per ouder; vervangen telt niet dubbel', async () => {
    const env = m4Omgeving();
    for (let i = 0; i < 10; i++) expect((await env.anna.vraag('POST', '/push/abonnement', { endpoint: FCM(i), keys: KEYS })).status).toBe(200);
    expect((await env.anna.vraag('POST', '/push/abonnement', { endpoint: FCM(10), keys: KEYS })).status).toBe(409);
    expect((await env.anna.vraag('POST', '/push/abonnement', { endpoint: FCM(3), keys: KEYS })).status).toBe(200);
    expect(env.g.push.lijst()).toHaveLength(10);
  });
});
