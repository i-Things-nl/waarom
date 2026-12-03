// Spraak achter een interface. Echte versie (M3): getUserMedia + MediaRecorder, server-STT,
// Piper-audio per zin; audio alleen in geheugen. Nu een stub zonder microfoon of geluid.

export interface Opname {
  /** stopt de opname en geeft de herkende tekst ('' = niets gehoord) */
  stop(): Promise<string>;
}

export interface Spraak {
  /** iOS: bij de eerste tik op de microfoonknop AudioContext ontgrendelen en mic-toestemming vragen */
  ontgrendel(): void;
  start(): Promise<Opname>;
  /** leest één zin voor; resolve na afloop of na stop() */
  leesVoor(zin: string, opties: { langzaam: boolean }): Promise<void>;
  stopVoorlezen(): void;
}

export interface StubOpties {
  /** herkende teksten, in volgorde; ('' = niets gehoord). Daarna blijft de laatste gelden. */
  herkend: string[];
  /** duur per voorgelezen zin in ms (0 = direct) */
  zinMs: number;
}

export function maakStubSpraak(opties: StubOpties): Spraak {
  let nr = 0;
  let onderbreek: (() => void) | null = null;
  return {
    ontgrendel() {},
    async start() {
      return {
        async stop() {
          const tekst = opties.herkend[Math.min(nr, opties.herkend.length - 1)] ?? '';
          nr += 1;
          return tekst;
        },
      };
    },
    leesVoor(_zin, { langzaam }) {
      const ms = opties.zinMs * (langzaam ? 1.25 : 1);
      return new Promise<void>((klaar) => {
        const timer = setTimeout(() => {
          onderbreek = null;
          klaar();
        }, ms);
        onderbreek = () => {
          clearTimeout(timer);
          onderbreek = null;
          klaar();
        };
      });
    },
    stopVoorlezen() {
      onderbreek?.();
    },
  };
}
