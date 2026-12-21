import { describe, expect, it } from 'vitest';
import { StilteDetector, rms, type Besluit } from './stilte.ts';

/** Speelt een verloop af: stukken van [duur ms, niveau]; elke 50 ms een meting. Geeft het eerste eindbesluit en de tijd. */
function speel(d: StilteDetector, stukken: [number, number][], stap = 50): { besluit: Besluit; t: number } {
  let t = 0;
  for (const [duur, niveau] of stukken) {
    for (let i = 0; i < duur / stap; i++) {
      const b = d.invoer(niveau, t);
      if (b !== 'door') return { besluit: b, t };
      t += stap;
    }
  }
  return { besluit: 'door', t };
}

describe('StilteDetector', () => {
  it('stopt 2,2 s na het einde van de spraak', () => {
    const r = speel(new StilteDetector(), [[300, 0.005], [1200, 0.2], [5000, 0.005]]);
    expect(r.besluit).toBe('stilte');
    // spraak eindigt op 1500 ms; stop tussen 2 en 2,4 s later (kinderen pauzeren vaker, 2026-12-21)
    expect(r.t - 1500).toBeGreaterThanOrEqual(2000);
    expect(r.t - 1500).toBeLessThanOrEqual(2400);
  });

  it('de ouder kan de wachttijd langer zetten', () => {
    const r = speel(new StilteDetector({ stilteMs: 3500 }), [[300, 0.005], [800, 0.2], [3000, 0.005], [800, 0.2], [6000, 0.005]]);
    expect(r.besluit).toBe('stilte');
    // de pauze van 3 s brak de opname niet af
    expect(r.t).toBeGreaterThan(300 + 800 + 3000 + 800 + 3000);
  });

  it('een pauze midden in de zin is geen einde', () => {
    const r = speel(new StilteDetector(), [[300, 0.005], [800, 0.2], [1000, 0.005], [800, 0.2], [5000, 0.005]]);
    expect(r.besluit).toBe('stilte');
    expect(r.t).toBeGreaterThan(300 + 800 + 1000 + 800 + 1500);
  });

  it('een pauze van meer dan de stiltetijd is wel een einde', () => {
    const r = speel(new StilteDetector(), [[300, 0.005], [800, 0.2], [2400, 0.005], [800, 0.2]]);
    expect(r.besluit).toBe('stilte');
    expect(r.t).toBeLessThan(300 + 800 + 2400 + 100);
  });

  it('niets zeggen: na 7 s "niets gehoord", en zonder dat er audio hoeft te worden verstuurd', () => {
    const d = new StilteDetector();
    const r = speel(d, [[10_000, 0.004]]);
    expect(r.besluit).toBe('niets-gehoord');
    expect(r.t).toBeGreaterThanOrEqual(7000);
    expect(r.t).toBeLessThan(7100);
    expect(d.heeftGesproken).toBe(false);
  });

  it('een tik of kuch (korter dan 250 ms) telt niet als spraak', () => {
    const d = new StilteDetector();
    const r = speel(d, [[300, 0.005], [100, 0.4], [10_000, 0.005]]);
    expect(r.besluit).toBe('niets-gehoord');
    expect(d.heeftGesproken).toBe(false);
  });

  it('een rumoerige kamer: de drempel volgt de ruis, spraak erboven telt, ruis alleen niet', () => {
    const d = new StilteDetector();
    const r = speel(d, [[300, 0.03], [1000, 0.25], [5000, 0.03]]);
    expect(r.besluit).toBe('stilte');
    expect(d.drempel).toBeGreaterThan(0.08 / 2);
    const alleenRuis = speel(new StilteDetector(), [[10_000, 0.03]]);
    expect(alleenRuis.besluit).toBe('niets-gehoord');
  });

  it('het kind praat meteen (vanaf 0 ms): wordt gehoord, en de stilte erna beëindigt de opname', () => {
    const d = new StilteDetector();
    const r = speel(d, [[1500, 0.2], [5000, 0.005]]);
    expect(r.besluit).toBe('stilte');
    expect(d.heeftGesproken).toBe(true);
    expect(d.drempel).toBeLessThanOrEqual(0.05);
    // spraak eindigt op 1500 ms
    expect(r.t - 1500).toBeGreaterThanOrEqual(2000);
    expect(r.t - 1500).toBeLessThanOrEqual(2400);
  });

  it('het kind praat vanaf 100 ms: ook gehoord', () => {
    const d = new StilteDetector();
    const r = speel(d, [[100, 0.005], [1200, 0.15], [5000, 0.005]]);
    expect(r.besluit).toBe('stilte');
    expect(d.heeftGesproken).toBe(true);
    expect(d.spraakMs).toBeGreaterThanOrEqual(1100);
  });

  it('een kort antwoord direct na de tik (alleen 300 ms spraak) telt, ook als het heel kort is', () => {
    const d = new StilteDetector();
    const r = speel(d, [[400, 0.2], [5000, 0.005]]);
    expect(r.besluit).toBe('stilte');
    expect(d.heeftGesproken).toBe(true);
  });

  it('een rumoerige kamer én meteen praten: ruis (0,03) telt niet, spraak (0,2) wel', () => {
    const d = new StilteDetector();
    const r = speel(d, [[100, 0.03], [1200, 0.2], [5000, 0.03]]);
    expect(r.besluit).toBe('stilte');
    expect(d.heeftGesproken).toBe(true);
    const ruisAlleen = speel(new StilteDetector(), [[10_000, 0.03]]);
    expect(ruisAlleen.besluit).toBe('niets-gehoord');
  });

  it('een hoest of tik in het ijkvenster is geen spraak en verhoogt de drempel niet', () => {
    const d = new StilteDetector();
    const r = speel(d, [[100, 0.005], [100, 0.4], [100, 0.005], [10_000, 0.005]]);
    expect(r.besluit).toBe('niets-gehoord');
    expect(d.drempel).toBeLessThan(0.03);
  });

  it('een hard maximum: eindeloos praten stopt na 30 s', () => {
    const r = speel(new StilteDetector(), [[300, 0.005], [40_000, 0.3]]);
    expect(r.besluit).toBe('te-lang');
    expect(r.t).toBeGreaterThanOrEqual(30_000);
    expect(r.t).toBeLessThan(30_100);
  });

  it('het besluit blijft staan', () => {
    const d = new StilteDetector();
    speel(d, [[300, 0.005], [1000, 0.2], [3000, 0.005]]);
    expect(d.invoer(0.9, 99_999)).toBe('stilte');
  });

  it('rms van een blok', () => {
    expect(rms([0, 0, 0])).toBe(0);
    expect(rms([1, -1, 1, -1])).toBeCloseTo(1);
    expect(rms([])).toBe(0);
  });
});
