/**
 * Review-r2 (nep-API uit productie): de productiebouw van de webapp (web/dist, ook in Docker) mag
 * geen nep-API bevatten: `/ouder/?melding=…` mag nooit een nep-zorgsignaal tonen (phishing).
 * De testbouw (web/dist-test, voor e2e) heeft ze wel. Vereist `npm run build` (CI doet dat eerst).
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const WEB = resolve(import.meta.dirname, '..', '..', 'web');
const NEP_BRONNEN = ['src/gemeen/nep-api.ts', 'src/gemeen/nep-ouder-api.ts', 'src/gemeen/nep-audio.ts'];

function bestanden(map: string, filter: RegExp): string[] {
  return readdirSync(map, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? bestanden(join(map, e.name), filter) : filter.test(e.name) ? [join(map, e.name)] : []));
}

/** Tekstletterlijken (≥ 14 tekens) die alleen in de nep-bronnen staan, niet in de rest van web/src. */
function nepMerktekens(): string[] {
  const rest = bestanden(join(WEB, 'src'), /\.tsx?$/)
    .filter((f) => !NEP_BRONNEN.some((n) => f.endsWith(n)) && !/\.test\.tsx?$/.test(f))
    .map((f) => readFileSync(f, 'utf8'))
    .join('\n');
  const uit = new Set<string>();
  for (const n of NEP_BRONNEN) {
    for (const m of readFileSync(join(WEB, n), 'utf8').matchAll(/'([^'\\\n]{14,})'/g)) {
      if (!rest.includes(m[1]!) && !/\$\{/.test(m[1]!)) uit.add(m[1]!);
    }
  }
  return [...uit];
}

describe('productiebundel zonder nep-API', () => {
  it('web/dist bevat geen nep-code; web/dist-test wel (dus de scan werkt)', () => {
    for (const map of ['dist', 'dist-test']) expect(existsSync(join(WEB, map)), `web/${map} ontbreekt: eerst npm run build`).toBe(true);
    const merktekens = nepMerktekens();
    expect(merktekens.length).toBeGreaterThan(10);
    const js = (map: string) => bestanden(join(WEB, map), /\.js$/).map((f) => ({ f, t: readFileSync(f, 'utf8') }));
    const prod = js('dist');
    expect(prod.map((x) => x.f).filter((f) => /nep/i.test(f))).toEqual([]);
    const gevonden = merktekens.filter((m) => prod.some((x) => x.t.includes(m)));
    expect(gevonden, `nep-code in de productiebundel: ${gevonden.slice(0, 5).join(' | ')}`).toEqual([]);
    const test = js('dist-test');
    expect(merktekens.filter((m) => test.some((x) => x.t.includes(m))).length).toBeGreaterThan(5);
  });
});
