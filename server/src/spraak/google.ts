/**
 * Google Cloud Text-to-Speech (Chirp 3 HD) voor de vrouwenstemmen die Piper niet goed heeft (besluit 2026-12-20:
 * 5 vrouwen en 5 mannen, allemaal duidelijk; Piper heeft maar één goede Nederlandse vrouwenstem).
 *
 * Alleen de voorleestekst gaat naar Google (het antwoord dat al door de veiligheidscontrole kwam), zonder naam,
 * kind-id of andere kenmerken. Standaard via het EU-adres. Zonder sleutel (WAAROM_GOOGLE_TTS_SLEUTEL) zijn deze
 * stemmen er niet en valt de app terug op Nathalie (Piper).
 */
import type { Logger } from '../logger.js';
import { MAX_ZIN_TEKENS, SpraakFout } from './piper.js';

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

export const GOOGLE_STANDAARD_URL = 'https://eu-texttospeech.googleapis.com/v1/text:synthesize';
/** "Langzamer" bij Google: spreeksnelheid 0,75 (Piper: length_scale 1,4, ongeveer even traag). */
export const GOOGLE_LANGZAAM = 0.75;
const TIJDSLIMIET_MS = 10_000;
/** Hoogstens zoveel verzoeken tegelijk naar Google (net als MAX_RIJ bij Piper: geen rij zonder einde). */
const MAX_TEGELIJK = 16;

export interface GoogleStem {
  zin(stemNaam: string, tekst: string, langzaam: boolean, signal?: AbortSignal): Promise<Buffer>;
}

export function maakGoogleStem(sleutel: string, logger: Logger, opties: { url?: string; fetch?: Fetch; tijdslimietMs?: number } = {}): GoogleStem {
  const url = opties.url ?? GOOGLE_STANDAARD_URL;
  const doeFetch: Fetch = opties.fetch ?? ((u, i) => fetch(u, i));
  let bezig = 0;
  return {
    async zin(stemNaam, tekst, langzaam, signal) {
      // eslint-disable-next-line no-control-regex
      const schoon = tekst.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, MAX_ZIN_TEKENS);
      if (!schoon) throw new SpraakFout('Lege zin.');
      if (signal?.aborted) throw new DOMException('afgebroken', 'AbortError');
      if (bezig >= MAX_TEGELIJK) throw new SpraakFout('De stem is te druk.');
      bezig++;
      const tijd = AbortSignal.timeout(opties.tijdslimietMs ?? TIJDSLIMIET_MS);
      try {
        const res = await doeFetch(url, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-goog-api-key': sleutel },
          body: JSON.stringify({
            input: { text: schoon },
            voice: { languageCode: stemNaam.slice(0, 5), name: stemNaam },
            audioConfig: { audioEncoding: 'LINEAR16', ...(langzaam ? { speakingRate: GOOGLE_LANGZAAM } : {}) },
          }),
          signal: signal ? AbortSignal.any([signal, tijd]) : tijd,
          redirect: 'error',
        });
        if (!res.ok) {
          // Nooit de body loggen: daar kan de tekst in terugkomen.
          logger.waarschuwing('google-stem gaf een fout', { status: res.status });
          throw new SpraakFout('De stem werkt nu niet.');
        }
        const inhoud = ((await res.json()) as { audioContent?: unknown }).audioContent;
        const wav = typeof inhoud === 'string' ? Buffer.from(inhoud, 'base64') : Buffer.alloc(0);
        if (wav.length < 44 || wav.toString('ascii', 0, 4) !== 'RIFF') throw new SpraakFout('De stem gaf geen geluid.');
        return wav;
      } catch (fout) {
        if (signal?.aborted) throw new DOMException('afgebroken', 'AbortError');
        if (fout instanceof SpraakFout) throw fout;
        logger.waarschuwing('google-stem niet bereikbaar', { reden: fout instanceof Error ? fout.name : 'onbekend' });
        throw new SpraakFout('De stem werkt nu niet.');
      } finally {
        bezig--;
      }
    },
  };
}
