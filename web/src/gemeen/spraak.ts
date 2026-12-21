// Spraak achter een interface. Echte versie: `web-spraak.ts` (MediaRecorder, Web Audio). Hier de interface en
// een stub zonder microfoon of geluid voor de tests van de schermen.

/** Waarom de microfoon niet kon starten; de kind-app toont een vaste tekst, nooit een foutcode. */
export class MicFout extends Error {
  constructor(readonly reden: 'geweigerd' | 'geen-microfoon' | 'niet-ondersteund') {
    super(reden);
    this.name = 'MicFout';
  }
}

export interface Opname {
  /** stopt de opname en geeft de herkende tekst ('' = niets gehoord). Mag vaker worden aangeroepen. */
  stop(): Promise<string>;
  /** gooit de opname weg zonder iets te versturen (ander scherm, app naar de achtergrond) */
  annuleer(): void;
  /** na `stop()`: de server markeerde de opname als smalle crisis (zorgwekkend, maar geen vraag): Ik-hoorde toont rustig de Kindertelefoon */
  readonly smalCrisis?: boolean;
}

export interface StartOpties {
  /**
   * De opname is "klaar" zonder tik: stilte na spraak, 7 s zonder spraak, of het maximum. De aanroeper rondt dan af
   * zoals bij een tweede tik (`stop()`).
   */
  onKlaar?: () => void;
  /** Stilte na spraak waarna de opname stopt (ms); standaard de standaard van de stiltedetector. */
  stilteMs?: number;
}

export interface Spraak {
  /** iOS: binnen de eerste tik op de microfoonknop AudioContext ontgrendelen */
  ontgrendel(): void;
  /** Alleen na een tik. Weigert met `MicFout` als de microfoon er niet is of niet mag. */
  start(opties?: StartOpties): Promise<Opname>;
  /**
   * Zet één zin achter de vorige in de wachtrij (de audio wordt direct opgehaald, dus de volgende zin is er op tijd)
   * en lost op na afloop van déze zin, of na `stopVoorlezen()`. Voorlezen start bij de eerste zin.
   */
  leesVoor(zin: string, opties: { langzaam: boolean }): Promise<void>;
  /** onderbreekt meteen en leegt de wachtrij; alle openstaande beloftes lossen op */
  stopVoorlezen(): void;
}

export interface StubOpties {
  /** herkende teksten, in volgorde; ('' = niets gehoord). Daarna blijft de laatste gelden. */
  herkend: string[];
  /** duur per voorgelezen zin in ms (0 = direct) */
  zinMs: number;
  /** de nep-server meldt een smalle crisis bij de opname */
  smalCrisis?: boolean;
  /** voorlezen mislukt (503/429/netwerk) */
  leesFout?: boolean;
}

export function maakStubSpraak(opties: StubOpties): Spraak {
  let nr = 0;
  let onderbreek: (() => void) | null = null;
  // Net als de echte wachtrij: zinnen komen na elkaar aan de beurt.
  let beurt: Promise<void> = Promise.resolve();
  const wachtend = new Set<() => void>();
  return {
    ontgrendel() {},
    async start() {
      let smal = false;
      return {
        async stop() {
          const tekst = opties.herkend[Math.min(nr, opties.herkend.length - 1)] ?? '';
          nr += 1;
          smal = opties.smalCrisis === true && tekst !== '';
          return tekst;
        },
        annuleer() {},
        get smalCrisis() { return smal; },
      };
    },
    leesVoor(_zin, { langzaam }) {
      if (opties.leesFout) return Promise.reject(new Error('voorlezen mislukt'));
      const ms = opties.zinMs * (langzaam ? 1.25 : 1);
      let afgebroken = false;
      const klaar = beurt.then(
        () =>
          new Promise<void>((los) => {
            if (afgebroken) return los();
            const timer = setTimeout(() => {
              onderbreek = null;
              los();
            }, ms);
            onderbreek = () => {
              clearTimeout(timer);
              onderbreek = null;
              los();
            };
          }),
      );
      const stop = () => { afgebroken = true; };
      wachtend.add(stop);
      beurt = klaar.then(() => undefined);
      return klaar.finally(() => wachtend.delete(stop));
    },
    stopVoorlezen() {
      for (const w of wachtend) w();
      onderbreek?.();
    },
  };
}
