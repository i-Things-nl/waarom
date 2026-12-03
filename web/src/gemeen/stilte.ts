// Stiltedetectie voor de opname: pure logica op niveaumetingen (RMS, 0..1), geen browser nodig.
// De opname stopt na 1,5 à 2 s stilte NA spraak. Wordt er niets gezegd, dan stopt ze na `wachtOpSpraakMs`
// ("nooit altijd luisteren"). Een hard maximum voorkomt een opname die eindeloos doorloopt.

export interface StilteOpties {
  /** stilte na spraak waarna de opname stopt; 1500–2000 volgens het ontwerp */
  stilteMs: number;
  /** zoveel spraak (opgeteld) is nodig voordat het "gesproken" telt; een tik of kuch is geen vraag */
  minSpraakMs: number;
  /** zonder spraak stopt de opname hierna: het kind zei niets */
  wachtOpSpraakMs: number;
  /** hard maximum voor één opname */
  maxMs: number;
  /** ondergrens van de drempel; daaronder is het altijd stil */
  minDrempel: number;
  /** de drempel is de ruisvloer van de eerste `ijkMs` maal deze factor */
  ruisFactor: number;
  ijkMs: number;
}

export const STANDAARD_STILTE: StilteOpties = {
  stilteMs: 1800,
  minSpraakMs: 250,
  wachtOpSpraakMs: 7000,
  maxMs: 30_000,
  minDrempel: 0.015,
  ruisFactor: 3,
  ijkMs: 300,
};

/** `door` = ga door met opnemen; de rest is een eindbesluit en blijft gelden. */
export type Besluit = 'door' | 'stilte' | 'niets-gehoord' | 'te-lang';

export class StilteDetector {
  private readonly o: StilteOpties;
  private t0: number | null = null;
  private vorige = 0;
  private ijkSom = 0;
  private ijkN = 0;
  private drempelWaarde: number | null = null;
  private spraak = 0;
  private laatsteSpraak = 0;
  private besluit: Besluit = 'door';

  constructor(opties: Partial<StilteOpties> = {}) {
    this.o = { ...STANDAARD_STILTE, ...opties };
  }

  get heeftGesproken(): boolean {
    return this.spraak >= this.o.minSpraakMs;
  }

  get spraakMs(): number {
    return this.spraak;
  }

  get drempel(): number | null {
    return this.drempelWaarde;
  }

  /** Eén meting: `rms` is het geluidsniveau, `nuMs` een oplopende klok (bijvoorbeeld performance.now()). */
  invoer(rms: number, nuMs: number): Besluit {
    if (this.besluit !== 'door') return this.besluit;
    if (this.t0 === null) {
      this.t0 = nuMs;
      this.vorige = nuMs;
    }
    const dt = Math.max(0, nuMs - this.vorige);
    this.vorige = nuMs;
    const sinds = nuMs - this.t0;

    // Eerst ijken: de eerste paar honderd ms zijn de ruis van de kamer, nooit spraak.
    if (this.drempelWaarde === null) {
      this.ijkSom += rms;
      this.ijkN += 1;
      if (sinds >= this.o.ijkMs) {
        const vloer = this.ijkN > 0 ? this.ijkSom / this.ijkN : 0;
        this.drempelWaarde = Math.max(this.o.minDrempel, vloer * this.o.ruisFactor);
        this.laatsteSpraak = nuMs;
      }
    } else if (rms >= this.drempelWaarde) {
      this.spraak += dt;
      this.laatsteSpraak = nuMs;
    }

    if (sinds >= this.o.maxMs) return (this.besluit = 'te-lang');
    if (!this.heeftGesproken && sinds >= this.o.wachtOpSpraakMs) return (this.besluit = 'niets-gehoord');
    if (this.heeftGesproken && nuMs - this.laatsteSpraak >= this.o.stilteMs) return (this.besluit = 'stilte');
    return 'door';
  }
}

/** Geluidsniveau (RMS) van een blok samples in -1..1. */
export function rms(samples: ArrayLike<number>): number {
  let som = 0;
  for (let i = 0; i < samples.length; i++) som += (samples[i] ?? 0) ** 2;
  return samples.length ? Math.sqrt(som / samples.length) : 0;
}
