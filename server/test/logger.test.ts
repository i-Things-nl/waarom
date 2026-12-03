import { describe, expect, it } from 'vitest';
import { MAX_VELD_LENGTE, maakLogger, type LogVelden } from '../src/logger.js';

function opvanger() {
  const regels: string[] = [];
  return { regels, schrijf: (r: string) => regels.push(r) };
}

describe('logger', () => {
  it('schrijft JSON-regels met tijd, niveau en bericht', () => {
    const { regels, schrijf } = opvanger();
    maakLogger('info', schrijf).info('hallo', { aantal: 2 });
    const regel = JSON.parse(regels[0] ?? '{}');
    expect(regel).toMatchObject({ niveau: 'info', bericht: 'hallo', aantal: 2 });
    expect(typeof regel.tijd).toBe('string');
  });

  it('respecteert het niveau', () => {
    const { regels, schrijf } = opvanger();
    const logger = maakLogger('waarschuwing', schrijf);
    logger.info('niet');
    logger.debug('niet');
    logger.waarschuwing('wel');
    logger.fout('wel');
    expect(regels).toHaveLength(2);
  });

  it('laat objecten weg, ook als het type wordt omzeild', () => {
    const { regels, schrijf } = opvanger();
    const velden = { body: { vraag: 'GEHEIME-INHOUD' }, ok: true } as unknown as LogVelden;
    maakLogger('info', schrijf).info('test', velden);
    expect(regels[0]).not.toContain('GEHEIME-INHOUD');
    expect(regels[0]).toContain('"ok":true');
  });

  it('kapt lange tekstvelden af', () => {
    const { regels, schrijf } = opvanger();
    maakLogger('info', schrijf).info('test', { lang: 'x'.repeat(1000) });
    const regel = JSON.parse(regels[0] ?? '{}');
    expect(regel.lang.length).toBe(MAX_VELD_LENGTE + 1);
  });

  it('kan vaste velden niet overschrijven', () => {
    const { regels, schrijf } = opvanger();
    maakLogger('info', schrijf).info('echt', { bericht: 'nep', niveau: 'nep' });
    expect(JSON.parse(regels[0] ?? '{}')).toMatchObject({ bericht: 'echt', niveau: 'info' });
  });
});
