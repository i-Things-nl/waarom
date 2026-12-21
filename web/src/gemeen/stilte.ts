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
  /**
   * bovengrens van de drempel. Een kind begint vaak binnen `ijkMs` na de tik te praten; dan valt de stem (deels) in het
   * ijkvenster. Zonder bovengrens zou de drempel boven de stem uitkomen en wordt het kind niet gehoord.
   */
  maxDrempel: number;
  /** de ruisvloer is dit deel (0..1) van het ijkvenster van onder af: de stilste metingen, niet het gemiddelde */
  ijkPercentiel: number;
}

export const STANDAARD_STILTE: StilteOpties = {
  // 2,2 s: kinderen pauzeren vaker midden in een vraag ("Waarom… eh… hebben katten snorharen?"). Was 1,8 s.
  stilteMs: 2200,
  minSpraakMs: 250,
  wachtOpSpraakMs: 7000,
  maxMs: 30_000,
  // Iets lager dan eerst (0,015): zachte kinderstemmen tellen sneller als spraak. Met autoGainControl.
  minDrempel: 0.012,
  ruisFactor: 3,
  ijkMs: 300,
  maxDrempel: 0.05,
  ijkPercentiel: 0.2,
};

/** `door` = ga door met opnemen; de rest is een eindbesluit en blijft gelden. */
export type Besluit = 'door' | 'stilte' | 'niets-gehoord' | 'te-lang';

export class StilteDetector {
  private readonly o: StilteOpties;
  private t0: number | null = null;
  private vorige = 0;
  private ijkMetingen: { rms: number; dt: number; t: number }[] = [];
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

    // Eerst ijken. De ruisvloer is een laag percentiel van het venster (de stilste metingen), niet het gemiddelde: de
    // eerste paar honderd ms zijn meestal ruis, maar begint het kind meteen te praten dan zit de stem in het venster.
    // De drempel krijgt een bovengrens, en metingen uit het venster die erboven blijken te liggen tellen achteraf mee.
    if (this.drempelWaarde === null) {
      this.ijkMetingen.push({ rms, dt, t: nuMs });
      if (sinds >= this.o.ijkMs) {
        const gesorteerd = this.ijkMetingen.map((m) => m.rms).sort((a, b) => a - b);
        const vloer = gesorteerd[Math.min(gesorteerd.length - 1, Math.floor(gesorteerd.length * this.o.ijkPercentiel))] ?? 0;
        const drempel = Math.min(this.o.maxDrempel, Math.max(this.o.minDrempel, vloer * this.o.ruisFactor));
        this.drempelWaarde = drempel;
        this.laatsteSpraak = nuMs;
        for (const m of this.ijkMetingen) {
          if (m.rms >= drempel) {
            this.spraak += m.dt;
            this.laatsteSpraak = m.t;
          }
        }
        this.ijkMetingen = [];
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
