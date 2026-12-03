/**
 * Spraak naar tekst (M3). Audio staat alleen in het geheugen: we krijgen een Buffer, sturen hem als
 * base64 in één JSON-verzoek en laten hem los. Nooit op schijf, nooit in /tmp, nooit in een log.
 *
 * OpenRouter: POST /api/v1/audio/transcriptions met `openai/whisper-large-v3-turbo`, taal `nl`, en
 * dezelfde privacyinstellingen als bij tekst (`zdr`, `data_collection: deny`). `allow_fallbacks`
 * is voor transcriptie niet gedocumenteerd en wordt dus niet meegestuurd (V-STT in beslissingen).
 */
import { AiFout } from './types.js';
import { isAfgebroken, leesPad, naarAiFout, OPENROUTER_URL } from './openai-adapter.js';

export const STT_MODEL = 'openai/whisper-large-v3-turbo';
/** ± 5 minuten opus; een kind praat zelden langer dan een minuut. */
/** ~60 s opname (review-r2 M1): opus/webm is veel kleiner; 16 kHz mono WAV is ~1,9 MB per minuut. */
export const MAX_AUDIO_BYTES = 1536 * 1024;

/** Mime (zonder parameters) → het formaat dat OpenRouter verwacht. */
export const AUDIO_FORMATEN: Readonly<Record<string, string>> = {
  'audio/webm': 'webm',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/aac': 'aac',
  'audio/ogg': 'ogg',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
};

export function audioFormaat(mime: string): string | undefined {
  return AUDIO_FORMATEN[mime.split(';')[0]?.trim().toLowerCase() ?? ''];
}

export interface Transcriptie {
  readonly tekst: string;
  /** Kosten in USD als de aanbieder ze meldt. */
  readonly kostenUsd: number | null;
}

export interface Spraakherkenning {
  transcribeer(audio: Buffer, formaat: string, signal?: AbortSignal): Promise<Transcriptie>;
}

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

export function maakOpenRouterStt(opties: { sleutel: string; basisUrl?: string; fetch?: Fetch }): Spraakherkenning {
  const basisUrl = (opties.basisUrl ?? OPENROUTER_URL).replace(/\/+$/, '');
  const doeFetch: Fetch = opties.fetch ?? ((url, init) => fetch(url, init));
  return {
    async transcribeer(audio, formaat, signal) {
      let res: Response;
      try {
        res = await doeFetch(`${basisUrl}/audio/transcriptions`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: `Bearer ${opties.sleutel}` },
          body: JSON.stringify({
            model: STT_MODEL,
            input_audio: { data: audio.toString('base64'), format: formaat },
            language: 'nl',
            provider: { zdr: true, data_collection: 'deny' },
          }),
          ...(signal ? { signal } : {}),
        });
      } catch (fout) {
        throw naarAiFout(fout, 'Spraakherkenning niet bereikbaar.');
      }
      if (!res.ok) {
        await res.body?.cancel().catch(() => undefined);
        throw new AiFout('http', `Spraakherkenning gaf HTTP ${res.status}.`, res.status);
      }
      let json: unknown;
      try {
        json = await res.json();
      } catch (fout) {
        if (isAfgebroken(fout)) throw new AiFout('afgebroken', 'Aanroep afgebroken.');
        throw new AiFout('ongeldig_antwoord', 'Antwoord van de spraakherkenning is geen JSON.');
      }
      const tekst = leesPad(json, ['text']);
      if (typeof tekst !== 'string') throw new AiFout('ongeldig_antwoord', 'Antwoord van de spraakherkenning mist tekst.');
      const kosten = leesPad(json, ['usage', 'cost']);
      return { tekst: tekst.trim(), kostenUsd: typeof kosten === 'number' && Number.isFinite(kosten) ? kosten : null };
    },
  };
}

/** Voor tests en de nep-server: geeft vaste teksten op volgorde (de laatste blijft). */
export function maakNepStt(teksten: readonly string[] = ['Waarom is de lucht blauw?'], vertragingMs = 0): Spraakherkenning & { aanroepen: number } {
  const nep = {
    aanroepen: 0,
    async transcribeer(_audio: Buffer, _formaat: string, signal?: AbortSignal): Promise<Transcriptie> {
      const i = nep.aanroepen++;
      if (vertragingMs) await new Promise((r) => setTimeout(r, vertragingMs));
      if (signal?.aborted) throw new AiFout('afgebroken', 'Aanroep afgebroken.');
      return { tekst: teksten[Math.min(i, teksten.length - 1)] ?? '', kostenUsd: 0 };
    },
  };
  return nep;
}
