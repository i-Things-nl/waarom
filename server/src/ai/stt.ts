/**
 * Spraak naar tekst (M3). Audio staat alleen in het geheugen: we krijgen een Buffer, sturen hem als
 * base64 in één JSON-verzoek en laten hem los. Nooit op schijf, nooit in /tmp, nooit in een log.
 *
 * OpenRouter: POST /api/v1/audio/transcriptions met het gekozen spraakmodel (standaard
 * `openai/whisper-large-v3`), taal `nl`, en dezelfde privacyinstellingen als bij tekst (`zdr`,
 * `data_collection: deny`). `allow_fallbacks` is voor transcriptie niet gedocumenteerd en wordt dus niet
 * meegestuurd (V-STT in beslissingen).
 *
 * Kinderstemmen (2026-12-21): kinderen praten hoger, zachter en met meer aarzeling, en Whisper vult stilte
 * of gemompel dan soms aan met ondertitelzinnen uit zijn trainingsdata ("Ondertiteling door de Amara.org
 * gemeenschap"). Daarom:
 * - het volledige Whisper-model in plaats van Turbo (merkbaar beter bij kinderen en Nederlands);
 * - een korte contextzin (`prompt`) met kindervragen, zodat het model vragen en kinderwoorden verwacht;
 *   aanbieders die geen prompt kennen negeren hem (OpenRouter-documentatie);
 * - `temperature: 0`: geen gok-varianten;
 * - bekende verzinsels eruit filteren ({@link schoonTranscript}).
 */
import { AiFout } from './types.js';
import { isAfgebroken, leesPad, naarAiFout, OPENROUTER_URL } from './openai-adapter.js';

export const STT_MODEL = 'openai/whisper-large-v3';

/** Context voor het spraakmodel: Nederlandse kindervragen, zonder namen of iets over het kind. */
export const STT_CONTEXT = 'Vragen van een kind, in het Nederlands. Waarom hebben zebra\'s strepen? Hoe ver is de maan? Wat eten egels eigenlijk?';

/**
 * Zinnen die Whisper verzint bij stilte, ruis of gemompel (ondertitels en YouTube-afsluiters uit zijn
 * trainingsdata). Een kind zegt dit vrijwel nooit tegen Waarom.
 */
const VERZINSELS: readonly RegExp[] = [
  /[^.!?]*amara\.org[^.!?]*[.!?]*/i,
  /ondertitel\w*\s+(door|ingediend|gemaakt|tv|van de)\b[^.!?]*[.!?]*/i,
  /ondertitel\w*\s*:[^.!?]*[.!?]*/i,
  /bedankt voor het (kijken|luisteren)[^.!?]*[.!?]*/i,
  /(vergeet niet te )?abonneer[^.!?]*[.!?]*/i,
  /tot de volgende (keer|video)[^.!?]*[.!?]*/i,
  /\bTV ?Gelderland\b[^.!?]*[.!?]*/i,
  /^\s*(muziek|\[muziek\]|\(muziek\)|♪+)\s*$/i,
  /vragen van een kind, in het nederlands[^.!?]*[.!?]*/i,
];

/** Haalt verzinsels en de meegestuurde context uit de tekst; '' als er niets echts overblijft. */
export function schoonTranscript(tekst: string): string {
  let t = tekst;
  for (const r of VERZINSELS) t = t.replace(new RegExp(r.source, r.flags.includes('g') ? r.flags : `${r.flags}g`), '');
  // Het model herhaalt soms de voorbeeldvragen uit de context bij (bijna) stilte: twee of meer = verzonnen.
  const voorbeelden = ['zebra\'s strepen', 'ver is de maan', 'eten egels'];
  if (voorbeelden.filter((v) => t.toLowerCase().includes(v)).length >= 2) return '';
  t = t.replace(/\s+([.!?,])/g, '$1').replace(/^[\s.!?,]+/, '').replace(/\s{2,}/g, ' ').trim();
  // Alleen leestekens of een los "eh" is geen vraag.
  if (!/[\p{L}\p{N}]{2,}/u.test(t) || /^(e+h+|u+h+|e+h*m+|h+m+|m{2,})[.!?,]*$/i.test(t)) return '';
  return t;
}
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

export interface SttOpties {
  readonly sleutel: string;
  readonly basisUrl?: string;
  readonly fetch?: Fetch;
  /** Het spraakmodel (standaard {@link STT_MODEL}). */
  readonly model?: string;
  /** Wie de transcriptie afhandelde, voor de ouder. */
  readonly bijAanbieder?: (model: string, aanbieder: string) => void;
}

export function maakOpenRouterStt(opties: SttOpties): Spraakherkenning {
  const basisUrl = (opties.basisUrl ?? OPENROUTER_URL).replace(/\/+$/, '');
  const model = opties.model ?? STT_MODEL;
  const doeFetch: Fetch = opties.fetch ?? ((url, init) => fetch(url, init));
  return {
    async transcribeer(audio, formaat, signal) {
      let res: Response;
      try {
        res = await doeFetch(`${basisUrl}/audio/transcriptions`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', authorization: `Bearer ${opties.sleutel}` },
          body: JSON.stringify({
            model,
            input_audio: { data: audio.toString('base64'), format: formaat },
            language: 'nl',
            prompt: STT_CONTEXT,
            temperature: 0,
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
      const wie = leesPad(json, ['provider']);
      if (typeof wie === 'string' && wie && wie.length <= 80) opties.bijAanbieder?.(model, wie);
      const kosten = leesPad(json, ['usage', 'cost']);
      return { tekst: schoonTranscript(tekst), kostenUsd: typeof kosten === 'number' && Number.isFinite(kosten) ? kosten : null };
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
