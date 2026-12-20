/**
 * Lokale stem met Piper (`rhasspy/piper` 2023.11.14-2, MIT; zie beslissingen V7).
 *
 * Eén Piper-proces per stem blijft draaien (het model laden kost ± 1 s); elke zin is één regel
 * JSON op stdin. Piper schrijft per regel een WAV-bestand naar `/dev/fd/3`; via de shell is fd 3
 * een echte pipe naar ons stdout (Node geeft kindprocessen sockets, die Piper niet als bestand kan
 * openen). Audio komt zo nooit op schijf of in /tmp (harde eis 9). We knippen de stroom op de
 * RIFF-lengte uit de WAV-kop.
 *
 * "Langzamer" is `--length_scale` (echt langzamer spreken), niet een hogere afspeelsnelheid. Piper
 * 2023.11.14 negeert `length_scale` per JSON-regel (gemeten), dus het langzame tempo is een eigen
 * proces, pas gestart als een kind het voor het eerst vraagt.
 */
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { Logger } from '../logger.js';
import type { GoogleStem } from './google.js';

/**
 * De tien stemmen (besluit 2026-12-20): 5 mannen en 5 vrouwen, allemaal duidelijk.
 * - Piper (lokaal, gratis): de vijf mannen en Nathalie. Alex en flemishguy zijn voor een nieuwere Piper gemaakt;
 *   deploy/piper/haal.mjs haalt de tweeklanken (meer dan één teken) uit hun phoneme_id_map, dan werken ze hier ook.
 * - Google Chirp 3 HD (online, met WAAROM_GOOGLE_TTS_SLEUTEL): vier vrouwen. Piper heeft geen andere goede
 *   Nederlandse vrouwenstem; de MLS-stemmen (stem 5-8 tot 2026-12-20) waren te onduidelijk.
 * De volgorde is de volgorde in de app (afwisselend man en vrouw).
 */
export const STEMMEN_INFO = [
  { stem: 'nl_NL-pim-medium', uitleg: 'Man, Nederland', bron: 'piper' },
  { stem: 'nl-NL-Chirp3-HD-Aoede', uitleg: 'Vrouw, Nederland', bron: 'google' },
  { stem: 'nl_NL-ronnie-medium', uitleg: 'Man, Nederland', bron: 'piper' },
  { stem: 'nl-NL-Chirp3-HD-Kore', uitleg: 'Vrouw, Nederland', bron: 'google' },
  { stem: 'nl_NL-alex-medium', uitleg: 'Man, Nederland', bron: 'piper' },
  { stem: 'nl-NL-Chirp3-HD-Leda', uitleg: 'Vrouw, Nederland', bron: 'google' },
  { stem: 'nl_BE-rdh-medium', uitleg: 'Man, Vlaanderen', bron: 'piper' },
  { stem: 'nl-NL-Chirp3-HD-Zephyr', uitleg: 'Vrouw, Nederland', bron: 'google' },
  { stem: 'nl_BE-flemishguy-medium', uitleg: 'Man, Vlaanderen', bron: 'piper' },
  { stem: 'nl_BE-nathalie-medium', uitleg: 'Vrouw, Vlaanderen', bron: 'piper' },
] as const;
export const STEMMEN = STEMMEN_INFO.map((s) => s.stem);
export type Stem = (typeof STEMMEN_INFO)[number]['stem'];
export const STANDAARD_STEM: Stem = 'nl_NL-pim-medium';
/** Terugval als een Google-stem niet kan (geen sleutel, of Google faalt): de lokale vrouwenstem. */
export const TERUGVAL_VROUW: Stem = 'nl_BE-nathalie-medium';

export function isStem(s: unknown): s is Stem {
  return typeof s === 'string' && (STEMMEN as readonly string[]).includes(s);
}
export function isGoogleStem(stem: Stem): boolean {
  return STEMMEN_INFO.some((s) => s.stem === stem && s.bron === 'google');
}

/**
 * De stem die een kind krijgt bij wat er bewaard is. Oude MLS-stemmen (vóór 2026-12-20, alle vier vrouwen) worden
 * de Google-vrouw op dezelfde plek; iets onbekends wordt de standaardstem.
 */
const OUDE_STEMMEN: Record<string, Stem> = {
  'nl_NL-mls-medium-7432': 'nl-NL-Chirp3-HD-Aoede',
  'nl_NL-mls-medium-880': 'nl-NL-Chirp3-HD-Kore',
  'nl_NL-mls-medium-10079': 'nl-NL-Chirp3-HD-Leda',
  'nl_NL-mls-medium-4174': 'nl-NL-Chirp3-HD-Zephyr',
};
export function bewaardeStem(waarde: unknown): Stem {
  if (isStem(waarde)) return waarde;
  if (typeof waarde === 'string' && waarde in OUDE_STEMMEN) return OUDE_STEMMEN[waarde] as Stem;
  return STANDAARD_STEM;
}

/** De stemmen die deze server echt heeft (Google alleen met een sleutel), genummerd in de volgorde van de app. */
export function stemOpties(stemmen: Stemmen | undefined): { waarde: Stem; titel: string; uitleg: string }[] {
  return STEMMEN_INFO.filter((s) => stemmen?.beschikbaar(s.stem) ?? false).map((s, i) => ({ waarde: s.stem, titel: `Stem ${i + 1}`, uitleg: s.uitleg }));
}

/** Welk modelbestand (zonder `.onnx`) bij een Piper-stem hoort. */
export function stemModel(stem: Stem): { model: string; spreker?: number } {
  return { model: stem };
}

export const LENGTE_NORMAAL = 1.0;
export const LENGTE_LANGZAAM = 1.4;
export const MAX_ZIN_TEKENS = 400;
const ZIN_TIJDSLIMIET_MS = 10_000;
/**
 * Review-r2 O4 (vóór Partner): hoogstens zoveel zinnen per Piper-proces in de rij. Daarboven meteen een
 * SpraakFout (de route geeft 503 en de app toont alleen tekst) in plaats van een rij zonder einde.
 */
export const MAX_RIJ = 16;

export class SpraakFout extends Error {
  override readonly name = 'SpraakFout';
}

export interface Stembron {
  /** WAV (16-bit mono) van één zin. Gooit SpraakFout bij een probleem, AbortError bij afbreken. `spreker`: bij een meersprekermodel. */
  zin(tekst: string, signal?: AbortSignal, spreker?: number): Promise<Buffer>;
  sluit(): void;
}

interface Taak {
  resolve: (wav: Buffer) => void;
  reject: (fout: Error) => void;
  /** Afgebroken nadat de regel al naar Piper ging: het resultaat wordt weggegooid. */
  weg: boolean;
  /** Pas gezet als de zin aan de beurt is (review-r2 O4): wachten in de rij telt niet mee. */
  timer: NodeJS.Timeout | null;
}

function isWisselbaar(tekst: string): string {
  // Eén regel, geen besturingstekens: Piper leest regel voor regel.
  // eslint-disable-next-line no-control-regex
  return tekst.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, MAX_ZIN_TEKENS);
}

/** Model uit `map` (layout: `<map>/piper/piper` en `<map>/<model>.onnx`); undefined als dat er niet is. */
export function maakPiper(map: string, stem: string, logger: Logger, lengte = LENGTE_NORMAAL, tijdslimietMs = ZIN_TIJDSLIMIET_MS): Stembron | undefined {
  const binary = join(map, 'piper', 'piper');
  const model = join(map, `${stem}.onnx`);
  if (!existsSync(binary) || !existsSync(model) || !existsSync(`${model}.json`)) return undefined;

  let proces: ChildProcessWithoutNullStreams | null = null;
  let buffer = Buffer.alloc(0);
  const wachtrij: Taak[] = [];
  let gesloten = false;

  const faalAlles = (fout: Error): void => {
    for (const t of wachtrij.splice(0)) {
      if (t.timer) clearTimeout(t.timer);
      t.reject(fout);
    }
  };

  /** De eerste zin in de rij krijgt nu pas zijn tijdslimiet. */
  const startTimer = (p: ChildProcessWithoutNullStreams): void => {
    const kop = wachtrij[0];
    if (!kop || kop.timer) return;
    kop.timer = setTimeout(() => {
      // Vastgelopen: opnieuw starten (alle wachtende zinnen falen; de app toont dan alleen tekst).
      logger.waarschuwing('piper te traag', { stem });
      p.kill('SIGKILL');
    }, tijdslimietMs);
  };

  const start = (): ChildProcessWithoutNullStreams => {
    // fd 4 = ons stdout; Piper's fd 3 = een echte pipe naar `cat` dat naar fd 4 schrijft; Piper's
    // eigen stdout (de bestandsnaam per regel) gaat naar stderr en wordt genegeerd. Paden gaan als
    // argumenten mee ($0, $1), nooit in de opdrachtregel zelf.
    const p = spawn('sh', ['-c', 'exec 4>&1; "$0" --model "$1" --length_scale "$2" --json-input -q 3>&1 1>/dev/null | cat >&4', binary, model, String(lengte)], {
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    buffer = Buffer.alloc(0);
    p.stdout.on('data', (deel: Buffer) => {
      buffer = Buffer.concat([buffer, deel]);
      while (buffer.length >= 8) {
        if (buffer.toString('ascii', 0, 4) !== 'RIFF') {
          logger.fout('piper gaf geen WAV', { stem });
          p.kill('SIGKILL');
          return;
        }
        const lengte = buffer.readUInt32LE(4) + 8;
        if (buffer.length < lengte) break;
        const wav = Buffer.from(buffer.subarray(0, lengte));
        buffer = buffer.subarray(lengte);
        const taak = wachtrij.shift();
        if (!taak) continue;
        if (taak.timer) clearTimeout(taak.timer);
        if (!taak.weg) taak.resolve(wav);
        startTimer(p);
      }
    });
    p.stderr.on('data', () => {
      // Piper logt alleen met -q uit; meldingen kunnen tekst bevatten, dus nooit doorgeven.
    });
    p.on('exit', (code) => {
      if (proces === p) proces = null;
      if (!gesloten) logger.waarschuwing('piper gestopt', { stem, code: code ?? -1 });
      faalAlles(new SpraakFout('De stem is gestopt.'));
    });
    p.stdin.on('error', () => {
      /* proces al weg; exit-handler ruimt op */
    });
    return p;
  };

  const bron: Stembron = {
    zin(tekst, signal, spreker) {
      const schoon = isWisselbaar(tekst);
      if (gesloten) return Promise.reject(new SpraakFout('De stem is gesloten.'));
      if (!schoon) return Promise.reject(new SpraakFout('Lege zin.'));
      if (signal?.aborted) return Promise.reject(new DOMException('afgebroken', 'AbortError'));
      if (wachtrij.length >= MAX_RIJ) return Promise.reject(new SpraakFout('De stem is te druk.'));
      proces ??= start();
      const p = proces;
      return new Promise<Buffer>((resolve, reject) => {
        const taak: Taak = {
          resolve,
          reject,
          weg: false,
          timer: null,
        };
        wachtrij.push(taak);
        startTimer(p);
        signal?.addEventListener(
          'abort',
          () => {
            taak.weg = true;
            reject(new DOMException('afgebroken', 'AbortError'));
          },
          { once: true },
        );
        p.stdin.write(`${JSON.stringify({ text: schoon, output_file: '/dev/fd/3', ...(spreker === undefined ? {} : { speaker_id: spreker }) })}\n`);
      });
    },
    sluit() {
      gesloten = true;
      proces?.kill();
      proces = null;
      faalAlles(new SpraakFout('De stem is gesloten.'));
    },
  };
  return bron;
}

/** Stemmen per naam en tempo, elk pas gestart bij het eerste gebruik. */
export interface Stemmen {
  zin(stem: Stem, tekst: string, opties: { langzaam: boolean }, signal?: AbortSignal): Promise<Buffer>;
  beschikbaar(stem: Stem): boolean;
  /** QA L-2: start de processen van deze stem (beide tempo's) en laat ze één korte zin maken. */
  voorverwarm?(stem: Stem): Promise<void>;
  sluit(): void;
}

export function maakStemmen(map: string, logger: Logger, google?: GoogleStem): Stemmen {
  const bronnen = new Map<string, Stembron | undefined>();
  // Eén proces per model en tempo.
  const bron = (stem: Stem, langzaam: boolean): Stembron | undefined => {
    const { model } = stemModel(stem);
    const sleutel = `${model}|${langzaam ? 'langzaam' : 'normaal'}`;
    if (!bronnen.has(sleutel)) bronnen.set(sleutel, maakPiper(map, model, logger, langzaam ? LENGTE_LANGZAAM : LENGTE_NORMAAL));
    return bronnen.get(sleutel);
  };
  const piperZin = (stem: Stem, tekst: string, langzaam: boolean, signal?: AbortSignal): Promise<Buffer> => {
    const b = bron(stem, langzaam);
    if (!b) return Promise.reject(new SpraakFout('Geen stem geïnstalleerd.'));
    return b.zin(tekst, signal, stemModel(stem).spreker);
  };
  const piperErIs = (stem: Stem): boolean => existsSync(join(map, 'piper', 'piper')) && existsSync(join(map, `${stemModel(stem).model}.onnx`));
  return {
    async zin(stem, tekst, opties, signal) {
      if (!isGoogleStem(stem)) return piperZin(stem, tekst, opties.langzaam, signal);
      if (google) {
        try {
          return await google.zin(stem, tekst, opties.langzaam, signal);
        } catch (fout) {
          if (fout instanceof Error && fout.name === 'AbortError') throw fout;
          // Google faalt: liever de lokale vrouwenstem dan geen stem.
        }
      }
      return piperZin(TERUGVAL_VROUW, tekst, opties.langzaam, signal);
    },
    beschikbaar: (stem) => (isGoogleStem(stem) ? Boolean(google) : piperErIs(stem)),
    async voorverwarm(stem) {
      const start = Date.now();
      await Promise.all(
        [false, true].map(async (langzaam) => {
          try {
            await bron(stem, langzaam)?.zin('Hallo.');
          } catch {
            logger.waarschuwing('stem voorverwarmen mislukt', { stem, langzaam });
          }
        }),
      );
      logger.info('stem voorverwarmd', { stem, ms: Date.now() - start });
    },
    sluit() {
      for (const b of bronnen.values()) b?.sluit();
    },
  };
}
