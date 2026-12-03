/**
 * Eén adapter-interface voor alle AI-aanbieders (BOUWPLAN §3). Twee protocollen:
 * OpenAI-compatibel (OpenRouter, OpenAI, Mistral, Ollama, vLLM, LM Studio) en Anthropic Messages.
 *
 * De sleutel zit alleen in de adapter. Hij komt nooit in een foutmelding, log of resultaat.
 */

export type Rol = 'systeem' | 'gebruiker' | 'assistent';

export interface Bericht {
  readonly rol: Rol;
  readonly inhoud: string;
}

export interface ChatVerzoek {
  readonly model: string;
  readonly berichten: readonly Bericht[];
  readonly maxTokens: number;
  readonly temperatuur?: number;
  /** Vraagt om een JSON-object als antwoord (alleen een hint; het resultaat wordt altijd gevalideerd). */
  readonly json?: boolean;
  readonly signaal?: AbortSignal;
}

export interface Verbruik {
  readonly invoerTokens: number;
  readonly uitvoerTokens: number;
  /** Kosten in USD zoals de aanbieder ze meldt (OpenRouter `usage.cost`), of null als onbekend. */
  readonly kostenUsd: number | null;
}

export interface ChatAntwoord {
  readonly tekst: string;
  readonly verbruik: Verbruik;
}

export type StreamDeel = { readonly soort: 'tekst'; readonly tekst: string } | { readonly soort: 'verbruik'; readonly verbruik: Verbruik };

export interface AiAdapter {
  /** Voor logs en rapporten; bevat nooit de sleutel. */
  readonly naam: string;
  chat(verzoek: ChatVerzoek): Promise<ChatAntwoord>;
  stream(verzoek: ChatVerzoek): AsyncIterable<StreamDeel>;
}

export type AiFoutSoort = 'netwerk' | 'http' | 'ongeldig_antwoord' | 'model_niet_toegestaan' | 'afgebroken';

/** Fout van een aanbieder. De melding bevat nooit de sleutel of de inhoud van het gesprek. */
export class AiFout extends Error {
  override readonly name = 'AiFout';
  constructor(
    readonly soort: AiFoutSoort,
    melding: string,
    readonly status?: number,
  ) {
    super(melding);
  }
}

export type Fetch = (invoer: string, init: RequestInit) => Promise<Response>;
