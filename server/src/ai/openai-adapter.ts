/**
 * Adapter voor het OpenAI-compatibele chatprotocol: OpenRouter, OpenAI, Mistral, Ollama, vLLM,
 * LM Studio.
 *
 * Bij OpenRouter dwingt de server per aanroep af (BOUWPLAN §1.10, OPENRIG-OPDRACHT M7.3):
 * - `provider: { zdr: true, data_collection: "deny", allow_fallbacks: false }`;
 * - geen `models`-lijst of `route` (dus geen terugval naar een ander model);
 * - `reasoning: { enabled: false }`: sommige aanbieders laten het model anders eerst "nadenken", en dan gaat
 *   het hele tokenbudget daaraan op en komt er geen tekst (2026-12-20: Claude Haiku via Google, elke vraag storing);
 * - alleen toegestane modellen (als er een lijst is ingesteld).
 * Dit hangt niet af van wat de ouder op het account heeft ingesteld.
 *
 * Geen attributieheaders (`HTTP-Referer`, `X-Title`): Waarom stuurt niets mee over zichzelf.
 */
import { leesSse } from './sse.js';
import { AiFout, type AiAdapter, type Bericht, type ChatAntwoord, type ChatVerzoek, type Fetch, type StreamDeel, type Verbruik } from './types.js';

export const OPENROUTER_URL = 'https://openrouter.ai/api/v1';

/** De privacyinstellingen die bij elke OpenRouter-aanroep meegaan. Niet aanpasbaar. */
export const OPENROUTER_PROVIDER = Object.freeze({ zdr: true, data_collection: 'deny', allow_fallbacks: false } as const);

/**
 * true als de URL naar OpenRouter wijst (openrouter.ai of een subdomein). Dan gaan de
 * privacyinstellingen altijd mee, ook als de koppeling als "eigen sleutel / OpenAI-compatibel" is
 * ingesteld (review-r2 B3).
 */
export function isOpenRouterUrl(url: string): boolean {
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase().replace(/\.$/, '');
  } catch {
    return false;
  }
  return host === 'openrouter.ai' || host.endsWith('.openrouter.ai');
}

export interface OpenAiAdapterOpties {
  /** `openrouter` krijgt de privacyinstellingen; `openai_compatibel` is elke andere aanbieder of lokaal model. */
  readonly soort: 'openrouter' | 'openai_compatibel';
  readonly basisUrl?: string;
  /** Leeg bij een lokaal model zonder sleutel. */
  readonly sleutel?: string;
  /** Als gezet: elk ander model wordt geweigerd vóór er iets wordt verstuurd. */
  readonly toegestaneModellen?: readonly string[];
  readonly fetch?: Fetch;
  /**
   * Alleen OpenRouter: beperk tot deze aanbieders (`provider.only`), op keuze van de ouder. De
   * privacyinstellingen blijven altijd staan; zonder ZDR-aanbieder in de lijst faalt de aanroep.
   */
  readonly aanbieders?: (model: string) => readonly string[] | undefined;
  /** Alleen OpenRouter: wie de aanroep echt afhandelde (`provider` in het antwoord), voor de ouder. */
  readonly bijAanbieder?: (model: string, aanbieder: string) => void;
}

const ROLLEN: Record<Bericht['rol'], string> = { systeem: 'system', gebruiker: 'user', assistent: 'assistant' };

export function maakOpenAiAdapter(opties: OpenAiAdapterOpties): AiAdapter {
  const basisUrl = (opties.basisUrl ?? (opties.soort === 'openrouter' ? OPENROUTER_URL : '')).replace(/\/+$/, '');
  if (!basisUrl) throw new AiFout('ongeldig_antwoord', 'Geen basis-URL voor de AI-koppeling.');
  const doeFetch: Fetch = opties.fetch ?? ((url, init) => fetch(url, init));
  const openRouter = opties.soort === 'openrouter' || isOpenRouterUrl(basisUrl);
  const naam = openRouter ? 'openrouter' : `openai-compatibel (${new URL(basisUrl).host})`;

  function lichaam(verzoek: ChatVerzoek, stream: boolean): Record<string, unknown> {
    if (opties.toegestaneModellen && !opties.toegestaneModellen.includes(verzoek.model)) {
      throw new AiFout('model_niet_toegestaan', `Model ${verzoek.model} is niet toegestaan.`);
    }
    const body: Record<string, unknown> = {
      model: verzoek.model,
      messages: verzoek.berichten.map((b) => ({ role: ROLLEN[b.rol], content: b.inhoud })),
      max_tokens: verzoek.maxTokens,
      stream,
    };
    if (verzoek.temperatuur !== undefined) body['temperature'] = verzoek.temperatuur;
    if (stream) body['stream_options'] = { include_usage: true };
    if (openRouter) {
      const only = opties.aanbieders?.(verzoek.model);
      body['provider'] = { ...OPENROUTER_PROVIDER, ...(only?.length ? { only: [...only] } : {}) };
      body['reasoning'] = { enabled: false };
      body['usage'] = { include: true };
    }
    return body;
  }

  async function verstuur(verzoek: ChatVerzoek, stream: boolean): Promise<Response> {
    const body = lichaam(verzoek, stream);
    const headers: Record<string, string> = { 'content-type': 'application/json' };
    if (opties.sleutel) headers['authorization'] = `Bearer ${opties.sleutel}`;
    let res: Response;
    try {
      const init: RequestInit = { method: 'POST', headers, body: JSON.stringify(body) };
      if (verzoek.signaal) init.signal = verzoek.signaal;
      res = await doeFetch(`${basisUrl}/chat/completions`, init);
    } catch (fout) {
      throw naarAiFout(fout, 'AI-aanbieder niet bereikbaar.');
    }
    if (!res.ok) {
      // Bewust zonder de body: daarin kan de vraag of (bij sommige aanbieders) een deel van de sleutel staan.
      await res.body?.cancel().catch(() => undefined);
      throw new AiFout('http', `AI-aanbieder gaf HTTP ${res.status}.`, res.status);
    }
    return res;
  }

  function meldAanbieder(model: string, json: unknown): boolean {
    const wie = leesPad(json, ['provider']);
    if (!openRouter || !opties.bijAanbieder || typeof wie !== 'string' || !wie || wie.length > 80) return false;
    opties.bijAanbieder(model, wie);
    return true;
  }

  return {
    naam,
    async chat(verzoek): Promise<ChatAntwoord> {
      const res = await verstuur(verzoek, false);
      let json: unknown;
      try {
        json = await res.json();
      } catch (fout) {
        if (isAfgebroken(fout)) throw new AiFout('afgebroken', 'Aanroep afgebroken.');
        throw new AiFout('ongeldig_antwoord', 'Antwoord van de AI-aanbieder is geen JSON.');
      }
      meldAanbieder(verzoek.model, json);
      const tekst = leesPad(json, ['choices', 0, 'message', 'content']);
      if (typeof tekst !== 'string') throw new AiFout('ongeldig_antwoord', 'Antwoord van de AI-aanbieder mist tekst.');
      return { tekst, verbruik: leesVerbruik(leesPad(json, ['usage'])) };
    },
    async *stream(verzoek): AsyncIterable<StreamDeel> {
      const res = await verstuur(verzoek, true);
      if (!res.body) throw new AiFout('ongeldig_antwoord', 'Lege stream van de AI-aanbieder.');
      let verbruik: Verbruik | undefined;
      let gemeld = false;
      for await (const data of veiligeStroom(leesSse(res.body))) {
        if (data === '[DONE]') break;
        let json: unknown;
        try {
          json = JSON.parse(data);
        } catch {
          // OpenRouter stuurt soms commentaarregels; die zijn geen data-regels. Echte rommel = fout.
          throw new AiFout('ongeldig_antwoord', 'Ongeldige stream van de AI-aanbieder.');
        }
        if (leesPad(json, ['error']) !== undefined) throw new AiFout('http', 'AI-aanbieder meldde een fout in de stream.');
        if (!gemeld) gemeld = meldAanbieder(verzoek.model, json);
        const delta = leesPad(json, ['choices', 0, 'delta', 'content']);
        if (typeof delta === 'string' && delta) yield { soort: 'tekst', tekst: delta };
        const usage = leesPad(json, ['usage']);
        if (usage && typeof usage === 'object') verbruik = leesVerbruik(usage);
      }
      yield { soort: 'verbruik', verbruik: verbruik ?? { invoerTokens: 0, uitvoerTokens: 0, kostenUsd: null } };
    },
  };
}

export function isAfgebroken(fout: unknown): boolean {
  return fout instanceof Error && (fout.name === 'AbortError' || fout.name === 'TimeoutError');
}

/** Elke fout van fetch of het lezen van een body wordt een AiFout, zonder de oorspronkelijke melding. */
export function naarAiFout(fout: unknown, melding: string): AiFout {
  if (fout instanceof AiFout) return fout;
  if (isAfgebroken(fout)) return new AiFout('afgebroken', 'Aanroep afgebroken.');
  return new AiFout('netwerk', melding);
}

/**
 * Een stream die halverwege wegvalt (netwerk, afbreken) geeft altijd een AiFout, zodat de pijplijn
 * netjes afrondt in plaats van halve zinnen te laten staan (review-r2 P2).
 */
export async function* veiligeStroom<T>(bron: AsyncIterable<T>): AsyncGenerator<T> {
  try {
    yield* bron;
  } catch (fout) {
    throw naarAiFout(fout, 'Verbinding met de AI-aanbieder viel weg.');
  }
}

export function leesPad(waarde: unknown, pad: readonly (string | number)[]): unknown {
  let huidig: unknown = waarde;
  for (const stap of pad) {
    if (huidig === null || typeof huidig !== 'object') return undefined;
    huidig = (huidig as Record<string | number, unknown>)[stap];
  }
  return huidig;
}

function getal(waarde: unknown): number {
  return typeof waarde === 'number' && Number.isFinite(waarde) && waarde >= 0 ? waarde : 0;
}

function leesVerbruik(usage: unknown): Verbruik {
  const kosten = leesPad(usage, ['cost']);
  return {
    invoerTokens: getal(leesPad(usage, ['prompt_tokens'])),
    uitvoerTokens: getal(leesPad(usage, ['completion_tokens'])),
    kostenUsd: typeof kosten === 'number' && Number.isFinite(kosten) && kosten >= 0 ? kosten : null,
  };
}
