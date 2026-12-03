import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CRISIS_JONG_REGELS, CRISIS_REGELS, HULPLIJN_REGELS, crisisRegels, regelsUit, voorleesRegels } from './vast-teksten.ts';

const map = join(import.meta.dirname, '../../../prompts/vast');
const uit = (naam: string) => regelsUit(readFileSync(join(map, `${naam}.md`), 'utf8'));

describe('vaste teksten komen uit prompts/vast', () => {
  it('zijn letterlijk de bestanden zonder frontmatter', () => {
    expect(CRISIS_REGELS).toEqual(uit('crisis'));
    expect(CRISIS_JONG_REGELS).toEqual(uit('crisis-3-6'));
    expect(HULPLIJN_REGELS).toEqual(uit('hulplijn'));
  });
  it('noemen de juiste nummers', () => {
    expect(CRISIS_REGELS.join(' ')).toMatch(/0800-0432.*0800-0113.*112/);
    expect(CRISIS_JONG_REGELS.join(' ')).toMatch(/Veilig Thuis.*0800-2000.*112/);
    expect(HULPLIJN_REGELS.join(' ')).toMatch(/0800-0432.*0800-0113.*112/);
  });
  it('servertekst gaat voor; zonder tekst de vaste', () => {
    expect(crisisRegels('Een\n\nTwee ', false)).toEqual(['Een', 'Twee']);
    expect(crisisRegels(null, true)).toEqual(CRISIS_JONG_REGELS);
    expect(crisisRegels('  ', false)).toEqual(CRISIS_REGELS);
  });
  it('3–5 leest de regel voor de grote mens niet voor', () => {
    const gelezen = voorleesRegels(CRISIS_JONG_REGELS, true);
    expect(gelezen.some((r) => /^Voor de grote mens/i.test(r))).toBe(false);
    expect(gelezen.length).toBe(CRISIS_JONG_REGELS.length - 1);
    expect(voorleesRegels(CRISIS_REGELS, false)).toEqual(CRISIS_REGELS);
  });
});

describe('voorlezen per regel', () => {
  it('elke regel van crisis, crisis-3-6, crisis-vervolg en hulplijn is hooguit 400 tekens (/zin weigert meer)', () => {
    for (const naam of ['crisis', 'crisis-3-6', 'crisis-vervolg', 'hulplijn']) {
      for (const regel of uit(naam)) expect(regel.length, `${naam}: ${regel.slice(0, 40)}`).toBeLessThanOrEqual(400);
    }
  });
});
