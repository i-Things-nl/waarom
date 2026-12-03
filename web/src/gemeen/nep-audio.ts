// Nep voor de server-kant van spraak: geen netwerk, geen echte stem. Alleen om de browserkant te kunnen testen.
import type { Transcribeer, ZinAudio } from './web-spraak.ts';

/** Een WAV (16 bit, mono, 16 kHz) met een zachte toon; `ms` lang. */
export function maakWav(ms: number, frequentie = 330): ArrayBuffer {
  const sr = 16_000;
  const n = Math.max(1, Math.round((sr * ms) / 1000));
  const buf = new ArrayBuffer(44 + n * 2);
  const v = new DataView(buf);
  const tekst = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  tekst(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); tekst(8, 'WAVE'); tekst(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  tekst(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.round(Math.sin((2 * Math.PI * frequentie * i) / sr) * 0.04 * 32767), true);
  return buf;
}

export interface NepSpraakOpties {
  /** herkende teksten in volgorde; '' = niets verstaan; daarna blijft de laatste gelden */
  herkend: string[];
  /** duur per woord in ms; een langzame zin duurt 1,25 keer zo lang */
  woordMs: number;
  /** vertraging van de "server" per zin (ms) */
  haalMs: number;
}

export interface NepSpraakBronnen {
  transcribeer: Transcribeer;
  zinAudio: ZinAudio;
  /** wat de nep-server ontving: alleen het formaat en de grootte, nooit de inhoud */
  log: { verstuurd: { mime: string; bytes: number }[]; opgehaald: { zin: string; langzaam: boolean }[] };
}

export function maakNepSpraakBronnen(o: NepSpraakOpties): NepSpraakBronnen {
  let nr = 0;
  const log: NepSpraakBronnen['log'] = { verstuurd: [], opgehaald: [] };
  return {
    log,
    async transcribeer(audio, mime) {
      log.verstuurd.push({ mime, bytes: audio.size });
      const t = o.herkend[Math.min(nr, o.herkend.length - 1)] ?? '';
      nr += 1;
      return t;
    },
    zinAudio(zin, opties, signal) {
      log.opgehaald.push({ zin, langzaam: opties.langzaam });
      return new Promise<ArrayBuffer>((klaar, mislukt) => {
        const t = setTimeout(() => {
          const woorden = zin.trim().split(/\s+/).length;
          klaar(maakWav(Math.max(250, woorden * o.woordMs * (opties.langzaam ? 1.25 : 1))));
        }, o.haalMs);
        signal.addEventListener('abort', () => { clearTimeout(t); mislukt(new DOMException('afgebroken', 'AbortError')); }, { once: true });
      });
    },
  };
}
