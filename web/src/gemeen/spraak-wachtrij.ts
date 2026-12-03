// Wachtrij voor het voorlezen, zin voor zin. Pure logica, getest met nep-audio.
//  - Een zin wordt opgehaald zodra hij wordt geplaatst, ook als er nog een zin speelt (geen stilte tussen zinnen).
//  - Afspelen gebeurt strikt in de volgorde van plaatsen, ook als een latere zin eerder binnen is.
//  - `stop()` breekt alles af: de lopende zin stopt, wat nog loopt wordt genegeerd, elke belofte lost op.
//    Zo is voorlezen altijd te onderbreken en blijft er niets "hangen".

export interface ZinOpties {
  /** langzamer voorlezen: de bron levert een tragere versie (bij Piper: grotere length_scale) */
  langzaam: boolean;
}

export interface WachtrijBronnen<T> {
  /** haalt de audio van één zin; moet stoppen als `signal` afgebroken wordt */
  haal(zin: string, opties: ZinOpties, signal: AbortSignal): Promise<T>;
  /** speelt af; lost op na afloop, of zodra `signal` afgebroken wordt (dan stopt het geluid meteen) */
  speel(audio: T, signal: AbortSignal): Promise<void>;
}

const ONDERBROKEN = Symbol('onderbroken');
function wachtOpAfbreken(signal: AbortSignal): Promise<typeof ONDERBROKEN> {
  return new Promise((klaar) => {
    if (signal.aborted) klaar(ONDERBROKEN);
    else signal.addEventListener('abort', () => klaar(ONDERBROKEN), { once: true });
  });
}

export class SpraakWachtrij<T> {
  private beurt: Promise<void> = Promise.resolve();
  private ronde = new AbortController();
  private lopend = 0;

  constructor(private readonly bronnen: WachtrijBronnen<T>) {}

  /** Er wordt iets opgehaald of afgespeeld. */
  get actief(): boolean {
    return this.lopend > 0;
  }

  plaats(zin: string, opties: ZinOpties): Promise<void> {
    const { signal } = this.ronde;
    this.lopend += 1;
    // Direct ophalen, maar niet afspelen vóór de vorige zin klaar is.
    const audio = this.bronnen.haal(zin, opties, signal).then(
      (a) => ({ ok: true as const, a }),
      (fout: unknown) => ({ ok: false as const, fout }),
    );
    const klaar = this.beurt.then(async () => {
      // Niet wachten op een zin die al niet meer nodig is, ook al reageert de bron niet op `signal`.
      const r = await Promise.race([audio, wachtOpAfbreken(signal)]);
      if (signal.aborted || r === ONDERBROKEN) return;
      if (!r.ok) throw r.fout;
      await this.bronnen.speel(r.a, signal);
    });
    // De volgende zin wacht op deze, ook als deze mislukt.
    this.beurt = klaar.then(
      () => undefined,
      () => undefined,
    );
    return klaar.finally(() => {
      this.lopend -= 1;
    });
  }

  stop(): void {
    this.ronde.abort();
    this.ronde = new AbortController();
    this.beurt = Promise.resolve();
  }
}
