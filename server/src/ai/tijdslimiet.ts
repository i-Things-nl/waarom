/**
 * Tijdslimieten voor AI-aanroepen (review-r2 P1). Een aanbieder die blijft hangen, mag het kind
 * niet laten wachten: na de limiet volgt een AiFout('afgebroken'), en dus de storingstekst.
 */
import { AiFout } from './types.js';

export interface Tijdslimieten {
  /** Eén aanroep van het controlemodel. */
  readonly controleMs: number;
  /** Van het starten van de stream tot het eerste stuk tekst. */
  readonly eersteByteMs: number;
  /** Maximale stilte tussen twee stukken van de stream. */
  readonly stilteMs: number;
}

export const STANDAARD_TIJDSLIMIETEN: Tijdslimieten = Object.freeze({ controleMs: 10_000, eersteByteMs: 15_000, stilteMs: 10_000 });

/**
 * Wacht op `belofte`, maar hooguit `ms`. Bij overschrijding: `opTijdUit()` (bijv. afbreken van de
 * fetch) en een AiFout('afgebroken'). Werkt ook als de adapter het afbreeksignaal negeert.
 */
export async function metTijdslimiet<T>(belofte: Promise<T>, ms: number, opTijdUit?: () => void): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const tijdUit = new Promise<never>((_, weiger) => {
    timer = setTimeout(() => {
      opTijdUit?.();
      weiger(new AiFout('afgebroken', 'AI-aanbieder reageerde niet op tijd.'));
    }, ms);
  });
  try {
    return await Promise.race([belofte, tijdUit]);
  } finally {
    clearTimeout(timer);
  }
}

/** Een stream met een limiet op het eerste stuk en op de stilte tussen stukken. */
export async function* streamMetTijdslimiet<T>(bron: AsyncIterable<T>, limieten: Pick<Tijdslimieten, 'eersteByteMs' | 'stilteMs'>, afbreken: () => void): AsyncGenerator<T> {
  const iterator = bron[Symbol.asyncIterator]();
  let eerste = true;
  try {
    for (;;) {
      const stap = await metTijdslimiet(iterator.next(), eerste ? limieten.eersteByteMs : limieten.stilteMs, afbreken);
      eerste = false;
      if (stap.done) return;
      yield stap.value;
    }
  } finally {
    // Niet wachten: een hangende bron mag het afronden niet ophouden.
    void Promise.resolve(iterator.return?.()).catch(() => undefined);
  }
}
