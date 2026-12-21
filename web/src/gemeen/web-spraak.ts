// Echte spraak in de browser (M3, browserkant): opnemen met MediaRecorder, stiltedetectie met Web Audio, en
// per zin afspelen met AudioContext. De server (STT en Piper) komt later; de twee "bronnen" hieronder zijn de
// naad ernaartoe en worden nu door een nep gevuld.
//
// Harde regels (BOUWPLAN §1 en §6):
//  - Alleen opnemen na een tik, nooit altijd luisteren. Stopt na ± 1,8 s stilte, bij een tweede tik, of na 7 s zonder spraak.
//  - Audio alleen in het geheugen: geen IndexedDB, Cache, localStorage of bestand. Na het verzenden laten we het Blob los.
//  - Zonder spraak sturen we niets naar de server.
//  - De microfoon gaat dicht zodra de opname stopt (de microfoonindicator van het toestel gaat uit).
import type { Opname, Spraak, StartOpties } from './spraak.ts';
import { MicFout } from './spraak.ts';
import { SpraakWachtrij } from './spraak-wachtrij.ts';
import type { ZinOpties } from './spraak-wachtrij.ts';
import { StilteDetector, rms } from './stilte.ts';

/**
 * Verstuurt de opname en geeft de herkende tekst ('' = niets verstaan). `mime` is wat MediaRecorder echt maakte.
 * Een object mag ook: `smalCrisis` komt van de server als de opname zorgwekkend klonk.
 */
export type Transcribeer = (audio: Blob, mime: string) => Promise<string | { tekst: string; smalCrisis?: boolean }>;
/** Levert de audio van één zin (WAV aanbevolen: decodeAudioData op iOS kent het zeker). */
export type ZinAudio = (zin: string, opties: ZinOpties, signal: AbortSignal) => Promise<ArrayBuffer>;

export interface WebSpraakBronnen {
  transcribeer: Transcribeer;
  zinAudio: ZinAudio;
}

/**
 * Het formaat dat naar de server gaat. Chrome en Firefox: webm/opus. Safari (iOS 14.3+): mp4/aac. De server (STT-route,
 * OpenRouter whisper) moet beide aankunnen of omzetten; kies hier de eerste die de browser kent.
 */
export const OPNAME_FORMATEN = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/ogg;codecs=opus'];

export function kiesFormaat(ondersteund: (mime: string) => boolean): string | null {
  return OPNAME_FORMATEN.find(ondersteund) ?? null;
}

const METING_MS = 50;

interface WebAudioContext extends AudioContext {
  readonly state: AudioContextState;
}

export function maakWebSpraak(bronnen: WebSpraakBronnen): Spraak {
  let ctx: WebAudioContext | null = null;
  let huidige: AudioBufferSourceNode | null = null;

  const context = (): WebAudioContext => {
    if (!ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new Ctor() as WebAudioContext;
    }
    return ctx;
  };
  // Vooraf maken, buiten de tik: dat mag zonder gebaar (hij start dan 'suspended'). Het maken kost in
  // Chromium 40–70 ms, en dat zat in de tik vóór de "luistert"-feedback (eis < 0,1 s, QA M4). In de tik
  // blijven alleen resume en de stille buffer over: dat moet voor iOS binnen het gebaar.
  if (typeof window !== 'undefined' && typeof setTimeout === 'function') {
    setTimeout(() => {
      try {
        context();
      } catch {
        /* geen Web Audio: dan bij de tik, met dezelfde fout als voorheen */
      }
    }, 0);
  }

  const wachtrij = new SpraakWachtrij<AudioBuffer>({
    async haal(zin, opties, signal) {
      const bytes = await bronnen.zinAudio(zin, opties, signal);
      if (signal.aborted) throw new DOMException('afgebroken', 'AbortError');
      return context().decodeAudioData(bytes.slice(0));
    },
    speel(audio, signal) {
      return new Promise<void>((klaar) => {
        const c = context();
        const bron = c.createBufferSource();
        bron.buffer = audio;
        bron.connect(c.destination);
        huidige = bron;
        const einde = () => {
          signal.removeEventListener('abort', stop);
          if (huidige === bron) huidige = null;
          klaar();
        };
        const stop = () => {
          try { bron.stop(); } catch { /* al gestopt */ }
          einde();
        };
        bron.onended = einde;
        signal.addEventListener('abort', stop, { once: true });
        bron.start();
      });
    },
  });

  return {
    /** Binnen de tik aanroepen: iOS ontgrendelt AudioContext alleen binnen een gebruikersgebaar. */
    ontgrendel() {
      const c = context();
      if (c.state === 'suspended') void c.resume();
      // een stille buffer afspelen ontgrendelt oudere iOS-versies
      const stil = c.createBuffer(1, 1, 22050);
      const b = c.createBufferSource();
      b.buffer = stil;
      b.connect(c.destination);
      b.start();
    },

    async start(opties?: StartOpties): Promise<Opname> {
      const md = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined;
      if (!md?.getUserMedia || typeof MediaRecorder === 'undefined') throw new MicFout('niet-ondersteund');
      let stream: MediaStream;
      try {
        // Kinderen praten vaak zacht of op afstand van de tablet: automatische versterking (autoGainControl) aan.
        // Ruisonderdrukking blijft aan tegen achtergrondgeluid; echo-onderdrukking tegen de voorleesstem.
        stream = await md.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      } catch (e) {
        const naam = e instanceof DOMException ? e.name : '';
        throw new MicFout(naam === 'NotAllowedError' || naam === 'SecurityError' ? 'geweigerd' : naam === 'NotFoundError' ? 'geen-microfoon' : 'niet-ondersteund');
      }
      const mime = kiesFormaat((m) => MediaRecorder.isTypeSupported(m));
      // 48 kbit/s: hoge kinderstemmen (s-klanken, medeklinkers) blijven beter bewaard dan bij 32 kbit/s; 30 s is dan ± 180 kB.
      const opnemer = mime ? new MediaRecorder(stream, { mimeType: mime, audioBitsPerSecond: 48_000 }) : new MediaRecorder(stream);
      const gemaakt = opnemer.mimeType || mime || 'audio/webm';
      const brokken: Blob[] = [];
      opnemer.ondataavailable = (e) => { if (e.data.size > 0) brokken.push(e.data); };

      // Niveaumeting: de stream gaat alleen in een analyser, nooit naar de speakers.
      const c = context();
      const bronNode = c.createMediaStreamSource(stream);
      const analyser = c.createAnalyser();
      analyser.fftSize = 1024;
      bronNode.connect(analyser);
      const blok = new Float32Array(analyser.fftSize);
      const detector = new StilteDetector(opties?.stilteMs ? { stilteMs: opties.stilteMs } : {});
      let klaarGemeld = false;
      const meet = setInterval(() => {
        analyser.getFloatTimeDomainData(blok);
        const besluit = detector.invoer(rms(blok), performance.now());
        if (besluit !== 'door' && !klaarGemeld) {
          klaarGemeld = true;
          opties?.onKlaar?.();
        }
      }, METING_MS);

      const gestopt = new Promise<void>((res) => { opnemer.onstop = () => res(); });
      opnemer.start();

      let uitkomst: Promise<string> | null = null;
      let smal = false;
      return {
        get smalCrisis() { return smal; },
        annuleer() {
          if (uitkomst) return;
          uitkomst = Promise.resolve('');
          clearInterval(meet);
          opnemer.ondataavailable = null;
          if (opnemer.state !== 'inactive') opnemer.stop();
          for (const t of stream.getTracks()) t.stop();
          bronNode.disconnect();
          brokken.length = 0;
        },
        stop(): Promise<string> {
          uitkomst ??= (async () => {
            clearInterval(meet);
            if (opnemer.state !== 'inactive') opnemer.stop();
            await gestopt;
            // microfoon dicht: de indicator van het toestel gaat uit
            for (const t of stream.getTracks()) t.stop();
            bronNode.disconnect();
            const gesproken = detector.heeftGesproken;
            const audio = new Blob(brokken.splice(0), { type: gemaakt });
            // Geen spraak: niets versturen.
            if (!(gesproken && audio.size > 0)) return '';
            const r = await bronnen.transcribeer(audio, gemaakt);
            if (typeof r === 'string') return r;
            smal = r.smalCrisis === true;
            return r.tekst;
          })();
          return uitkomst;
        },
      };
    },

    leesVoor(zin, { langzaam }) {
      return wachtrij.plaats(zin, { langzaam }).catch((e: unknown) => {
        // Een zin die niet kon worden opgehaald: de tekst staat nog in beeld; de rest gaat door.
        if (e instanceof DOMException && e.name === 'AbortError') return;
        throw e;
      });
    },

    stopVoorlezen() {
      wachtrij.stop();
      try { huidige?.stop(); } catch { /* al gestopt */ }
    },
  };
}
