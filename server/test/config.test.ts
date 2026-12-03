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
    expect(leesConfig({ WAAROM_MODUS: 'partner' }).modus).toBe('partner');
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
