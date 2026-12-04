import { describe, expect, it } from 'vitest';
import { ConfigFout, leesConfig } from '../src/config.js';

describe('leesConfig', () => {
  it('weigert te starten zonder WAAROM_MODUS (fail-closed)', () => {
    expect(() => leesConfig({})).toThrow(ConfigFout);
    expect(() => leesConfig({ WAAROM_MODUS: '   ' })).toThrow(/WAAROM_MODUS ontbreekt/);
  });

  it('weigert een onbekende modus', () => {
    expect(() => leesConfig({ WAAROM_MODUS: 'Thuis' })).toThrow(/ongeldig/);
    expect(() => leesConfig({ WAAROM_MODUS: 'cloud' })).toThrow(/ongeldig/);
  });

  it('accepteert thuis en partner met veilige standaarden', () => {
    const thuis = leesConfig({ WAAROM_MODUS: 'thuis' });
    expect(thuis).toMatchObject({ modus: 'thuis', dataMap: '/data', poort: 8080, logNiveau: 'info' });
    expect(thuis.webMap).toBeUndefined();
    expect(leesConfig({ WAAROM_MODUS: 'partner', WAAROM_BEHEER_EMAILS: 'Beheer@Voorbeeld.nl' })).toMatchObject({ modus: 'partner', beheerEmails: ['beheer@voorbeeld.nl'] });
  });

  it('M7: partnermodus vereist beheerders met een geldig adres', () => {
    expect(() => leesConfig({ WAAROM_MODUS: 'partner' })).toThrow(/WAAROM_BEHEER_EMAILS ontbreekt/);
    expect(() => leesConfig({ WAAROM_MODUS: 'partner', WAAROM_BEHEER_EMAILS: 'geen-adres' })).toThrow(/geen e-mailadres/);
    expect(leesConfig({ WAAROM_MODUS: 'thuis' }).beheerEmails).toEqual([]);
  });

  it('demo en bron-adres: standaard uit; alleen 0/1 en een https-adres', () => {
    expect(leesConfig({ WAAROM_MODUS: 'thuis' })).toMatchObject({ demo: false, bronUrl: undefined });
    expect(leesConfig({ WAAROM_MODUS: 'partner', WAAROM_BEHEER_EMAILS: 'b@voorbeeld.nl', WAAROM_DEMO: '1', WAAROM_BRON_URL: 'https://code.voorbeeld.nl/waarom' })).toMatchObject({ demo: true, bronUrl: 'https://code.voorbeeld.nl/waarom' });
    expect(() => leesConfig({ WAAROM_MODUS: 'thuis', WAAROM_DEMO: 'ja' })).toThrow(/WAAROM_DEMO/);
    for (const adres of ['http://code.voorbeeld.nl', 'javascript:alert(1)', 'geen adres', 'https://naam:geheim@code.voorbeeld.nl']) {
      expect(() => leesConfig({ WAAROM_MODUS: 'thuis', WAAROM_BRON_URL: adres })).toThrow(/WAAROM_BRON_URL/);
    }
  });

  it('weigert een ongeldige poort of logniveau', () => {
    for (const poort of ['0', '65536', '80a', '-1', '8080.5']) {
      expect(() => leesConfig({ WAAROM_MODUS: 'thuis', WAAROM_POORT: poort })).toThrow(/WAAROM_POORT/);
    }
    expect(() => leesConfig({ WAAROM_MODUS: 'thuis', WAAROM_LOGNIVEAU: 'alles' })).toThrow(/WAAROM_LOGNIVEAU/);
  });

  it('meldt alle fouten tegelijk', () => {
    try {
      leesConfig({ WAAROM_POORT: 'x' });
      expect.unreachable();
    } catch (fout) {
      expect(String(fout)).toMatch(/WAAROM_MODUS/);
      expect(String(fout)).toMatch(/WAAROM_POORT/);
    }
  });
});

describe('M5 tijdslimieten', () => {
  it('standaard 10 / 15 / 10 / 30 s; instelbaar binnen veilige grenzen', () => {
    expect(leesConfig({ WAAROM_MODUS: 'thuis' }).tijdslimieten).toEqual({ controleMs: 10_000, eersteByteMs: 15_000, stilteMs: 10_000, totaalMs: 30_000 });
    expect(leesConfig({ WAAROM_MODUS: 'thuis', WAAROM_TIJD_CONTROLE_MS: '5000', WAAROM_TIJD_TOTAAL_MS: '45000' }).tijdslimieten).toMatchObject({ controleMs: 5000, totaalMs: 45_000 });
  });
  it('buiten de grenzen of geen heel getal: de server start niet', () => {
    expect(() => leesConfig({ WAAROM_MODUS: 'thuis', WAAROM_TIJD_CONTROLE_MS: '100' })).toThrow(/WAAROM_TIJD_CONTROLE_MS.*tussen 2000 en 30000/);
    expect(() => leesConfig({ WAAROM_MODUS: 'thuis', WAAROM_TIJD_TOTAAL_MS: '600000' })).toThrow(/WAAROM_TIJD_TOTAAL_MS/);
    expect(() => leesConfig({ WAAROM_MODUS: 'thuis', WAAROM_TIJD_STILTE_MS: '5s' })).toThrow(/WAAROM_TIJD_STILTE_MS/);
    expect(() => leesConfig({ WAAROM_MODUS: 'thuis', WAAROM_TIJD_CONTROLE_MS: '20000', WAAROM_TIJD_EERSTE_BYTE_MS: '20000', WAAROM_TIJD_TOTAAL_MS: '30000' })).toThrow(/minstens/);
  });
});
