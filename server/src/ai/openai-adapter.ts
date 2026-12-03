/**
 * Adapter voor het OpenAI-compatibele chatprotocol: OpenRouter, OpenAI, Mistral, Ollama, vLLM,
 * LM Studio.
 *
 * Bij OpenRouter dwingt de server per aanroep af (BOUWPLAN §1.10, OPENRIG-OPDRACHT M7.3):
 * - `provider: { zdr: true, data_collection: "deny", allow_fallbacks: false }`;
 * - geen `models`-lijst of `route` (dus geen terugval naar een ander model);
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

export interface OpenAiAdapterOpties {
  /** `openrouter` krijgt de privacyinstellingen; `openai_compatibel` is elke andere aanbieder of lokaal model. */
  readonly soort: 'openrouter' | 'openai_compatibel';
  readonly basisUrl?: string;
  /** Leeg bij een lokaal model zonder sleutel. */
  readonly sleutel?: string;
  /** Als gezet: elk ander model wordt geweigerd vóór er iets wordt verstuurd. */
  readonly toegestaneModellen?: readonly string[];
  readonly fetch?: Fetch;
}

const ROLLEN: Record<Bericht['rol'], string> = { systeem: 'system', gebruiker: 'user', assistent: 'assistant' };

export function maakOpenAiAdapter(opties: OpenAiAdapterOpties): AiAdapter {
  const basisUrl = (opties.basisUrl ?? (opties.soort === 'openrouter' ? OPENROUTER_URL : '')).replace(/\/+$/, '');
  if (!basisUrl) throw new AiFout('ongeldig_antwoord', 'Geen basis-URL voor de AI-koppeling.');
  const doeFetch: Fetch = opties.fetch ?? ((url, init) => fetch(url, init));
  const naam = opties.soort === 'openrouter' ? 'openrouter' : `openai-compatibel (${new URL(basisUrl).host})`;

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
    if (opties.soort === 'openrouter') {
      body['provider'] = { ...OPENROUTER_PROVIDER };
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
      if (fout instanceof Error && fout.name === 'AbortError') throw new AiFout('afgebroken', 'Aanroep afgebroken.');
      throw new AiFout('netwerk', 'AI-aanbieder niet bereikbaar.');
    }
    if (!res.ok) {
      // Bewust zonder de body: daarin kan de vraag of (bij sommige aanbieders) een deel van de sleutel staan.
      await res.body?.cancel().catch(() => undefined);
      throw new AiFout('http', `AI-aanbieder gaf HTTP ${res.status}.`, res.status);
    }
    return res;
  }

  return {
    naam,
    async chat(verzoek): Promise<ChatAntwoord> {
      const res = await verstuur(verzoek, false);
      let json: unknown;
      try {
        json = await res.json();
      } catch {
        throw new AiFout('ongeldig_antwoord', 'Antwoord van de AI-aanbieder is geen JSON.');
      }
      const tekst = leesPad(json, ['choices', 0, 'message', 'content']);
      if (typeof tekst !== 'string') throw new AiFout('ongeldig_antwoord', 'Antwoord van de AI-aanbieder mist tekst.');
      return { tekst, verbruik: leesVerbruik(leesPad(json, ['usage'])) };
    },
    async *stream(verzoek): AsyncIterable<StreamDeel> {
      const res = await verstuur(verzoek, true);
      if (!res.body) throw new AiFout('ongeldig_antwoord', 'Lege stream van de AI-aanbieder.');
      let verbruik: Verbruik | undefined;
      for await (const data of leesSse(res.body)) {
        if (data === '[DONE]') break;
        let json: unknown;
        try {
          json = JSON.parse(data);
        } catch {
          // OpenRouter stuurt soms commentaarregels; die zijn geen data-regels. Echte rommel = fout.
          throw new AiFout('ongeldig_antwoord', 'Ongeldige stream van de AI-aanbieder.');
        }
        if (leesPad(json, ['error']) !== undefined) throw new AiFout('http', 'AI-aanbieder meldde een fout in de stream.');
        const delta = leesPad(json, ['choices', 0, 'delta', 'content']);
        if (typeof delta === 'string' && delta) yield { soort: 'tekst', tekst: delta };
        const usage = leesPad(json, ['usage']);
        if (usage && typeof usage === 'object') verbruik = leesVerbruik(usage);
      }
      yield { soort: 'verbruik', verbruik: verbruik ?? { invoerTokens: 0, uitvoerTokens: 0, kostenUsd: null } };
    },
  };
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
