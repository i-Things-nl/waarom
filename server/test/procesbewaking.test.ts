import { describe, expect, it } from 'vitest';
import { ConfigFout } from '../src/config.js';
import { maakLogger } from '../src/logger.js';
import { maakFoutAfhandeling, soortFout, startfoutMelding } from '../src/procesbewaking.js';

describe('procesbewaking', () => {
  it('logt bij een onverwachte fout alleen het soort, nooit melding of stack, en stopt met code 1', () => {
    const regels: string[] = [];
    const logger = maakLogger('info', (r) => regels.push(r));
    const codes: number[] = [];
    const afhandeling = maakFoutAfhandeling((b, v) => logger.fout(b, v), (code) => codes.push(code));

    const fout = new TypeError('vraag van kind: GEHEIME-INHOUD; sleutel sk-or-v1-GEHEIM');
    afhandeling(fout);

    expect(codes).toEqual([1]);
    const log = regels.join('\n');
    expect(log).toContain('"soort":"TypeError"');
    for (const geheim of ['GEHEIME-INHOUD', 'sk-or-v1', 'at ', 'procesbewaking.test']) expect(log).not.toContain(geheim);
  });

  it('handelt een afgewezen promise met een niet-Error af', () => {
    const regels: string[] = [];
    const codes: number[] = [];
    const afhandeling = maakFoutAfhandeling((b, v) => regels.push(JSON.stringify({ b, ...v })), (c) => codes.push(c));
    afhandeling({ inhoud: 'GEHEIM' });
    afhandeling(new Error('tweede'));
    expect(codes).toEqual([1]);
    expect(regels).toHaveLength(1);
    expect(regels[0]).toContain('"soort":"object"');
    expect(regels[0]).not.toContain('GEHEIM');
  });

  it('toont bij een startfout alleen eigen meldingen volledig', () => {
    expect(startfoutMelding(new ConfigFout('WAAROM_MODUS ontbreekt.'))).toBe('WAAROM_MODUS ontbreekt.');
    const vreemd = startfoutMelding(new RangeError('inhoud GEHEIM'));
    expect(vreemd).toContain('RangeError');
    expect(vreemd).not.toContain('GEHEIM');
  });

  it('laat alleen een korte identifier als soort door', () => {
    const fout = new Error('x');
    fout.name = 'Fout met GEHEIME inhoud: sk-or-v1-abc';
    expect(soortFout(fout)).toBe('Error');
    const lang = new Error('x');
    lang.name = 'A'.repeat(41);
    expect(soortFout(lang)).toBe('Error');
    expect(soortFout(new TypeError('x'))).toBe('TypeError');
  });
});
