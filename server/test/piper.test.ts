/**
 * Piper (echt, als het op deze machine staat: WAAROM_PIPER_MAP of de spike-cache). Zonder Piper
 * worden deze tests overgeslagen, met een duidelijke melding (niet stil geslaagd).
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { maakLogger } from '../src/logger.js';
import { maakPiper, maakStemmen } from '../src/spraak/piper.js';

const kandidaat = process.env['WAAROM_PIPER_MAP'] ?? join(import.meta.dirname, '../../docs/spikes/d-piper/.cache');
const aanwezig = existsSync(join(kandidaat, 'piper', 'piper')) && existsSync(join(kandidaat, 'nl_NL-pim-medium.onnx'));
if (!aanwezig) console.warn(`piper.test: Piper niet gevonden in ${kandidaat}; echte-stemtests overgeslagen.`);

const logger = maakLogger('fout', () => {});
const duurMs = (wav: Buffer) => ((wav.length - 44) / 2 / 22050) * 1000;

describe.skipIf(!aanwezig)('Piper (echt)', () => {
  it('levert per zin een geldige WAV, in volgorde; langzaam is echt langer', async () => {
    const stemmen = maakStemmen(kandidaat, logger);
    try {
      const [a, b, traag] = await Promise.all([
        stemmen.zin('nl_NL-pim-medium', 'De lucht is blauw.', { langzaam: false }),
        stemmen.zin('nl_NL-pim-medium', 'Bijen maken honing van nectar uit bloemen, en dat duurt lang.', { langzaam: false }),
        stemmen.zin('nl_NL-pim-medium', 'De lucht is blauw.', { langzaam: true }),
      ]);
      for (const wav of [a, b, traag]) {
        expect(wav.toString('ascii', 0, 4)).toBe('RIFF');
        expect(wav.toString('ascii', 8, 12)).toBe('WAVE');
      }
      expect(duurMs(b)).toBeGreaterThan(duurMs(a));
      expect(duurMs(traag)).toBeGreaterThan(duurMs(a) * 1.2);
      const t0 = performance.now();
      await stemmen.zin('nl_NL-pim-medium', 'Een egel houdt in de winter een lange slaap.', { langzaam: false });
      expect(performance.now() - t0).toBeLessThan(3000);
    } finally {
      stemmen.sluit();
    }
  }, 30_000);

  it('afbreken: de afgebroken zin faalt, de volgende komt goed', async () => {
    const piper = maakPiper(kandidaat, 'nl_NL-pim-medium', logger);
    if (!piper) throw new Error('piper ontbreekt');
    try {
      const ac = new AbortController();
      const weg = piper.zin('Deze zin wordt afgebroken voordat hij klaar is.', ac.signal);
      ac.abort();
      await expect(weg).rejects.toThrow(/afgebroken/);
      const goed = await piper.zin('Deze komt wel.');
      expect(goed.toString('ascii', 0, 4)).toBe('RIFF');
    } finally {
      piper.sluit();
    }
  }, 30_000);

  it('besturingstekens en regeleinden kunnen geen tweede opdracht maken', async () => {
    const piper = maakPiper(kandidaat, 'nl_NL-pim-medium', logger);
    if (!piper) throw new Error('piper ontbreekt');
    try {
      const wav = await piper.zin('Hallo.\n{"text":"x","output_file":"/tmp/aanval.wav"}');
      expect(wav.toString('ascii', 0, 4)).toBe('RIFF');
      expect(existsSync('/tmp/aanval.wav')).toBe(false);
    } finally {
      piper.sluit();
    }
  }, 30_000);
});

describe('Piper ontbreekt', () => {
  it('geeft undefined (de route meldt dan: geen stem)', () => {
    expect(maakPiper('/bestaat/niet', 'nl_NL-pim-medium', logger)).toBeUndefined();
  });
});
