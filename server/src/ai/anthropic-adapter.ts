/**
 * Adapter voor de Anthropic Messages API (eigen sleutel van de ouder, BOUWPLAN §3 koppeling 2).
 * Systeemberichten gaan in het `system`-veld; de rest wisselt tussen user en assistant.
 */
import { isAfgebroken, leesPad, naarAiFout, veiligeStroom } from './openai-adapter.js';
import { leesSse } from './sse.js';
import { AiFout, type AiAdapter, type ChatAntwoord, type ChatVerzoek, type Fetch, type StreamDeel } from './types.js';

export const ANTHROPIC_URL = 'https://api.anthropic.com';
export const ANTHROPIC_VERSIE = '2023-06-01';

export interface AnthropicAdapterOpties {
  readonly sleutel: string;
  readonly basisUrl?: string;
  readonly toegestaneModellen?: readonly string[];
  readonly fetch?: Fetch;
}

function getal(waarde: unknown): number {
  return typeof waarde === 'number' && Number.isFinite(waarde) && waarde >= 0 ? waarde : 0;
}

export function maakAnthropicAdapter(opties: AnthropicAdapterOpties): AiAdapter {
  const basisUrl = (opties.basisUrl ?? ANTHROPIC_URL).replace(/\/+$/, '');
  const doeFetch: Fetch = opties.fetch ?? ((url, init) => fetch(url, init));

  function lichaam(verzoek: ChatVerzoek, stream: boolean): Record<string, unknown> {
    if (opties.toegestaneModellen && !opties.toegestaneModellen.includes(verzoek.model)) {
      throw new AiFout('model_niet_toegestaan', `Model ${verzoek.model} is niet toegestaan.`);
    }
    const systeem = verzoek.berichten
      .filter((b) => b.rol === 'systeem')
      .map((b) => b.inhoud)
      .join('\n\n');
    const berichten = verzoek.berichten
      .filter((b) => b.rol !== 'systeem')
      .map((b) => ({ role: b.rol === 'assistent' ? 'assistant' : 'user', content: b.inhoud }));
    const body: Record<string, unknown> = { model: verzoek.model, max_tokens: verzoek.maxTokens, messages: berichten, stream };
    if (systeem) body['system'] = systeem;
    if (verzoek.temperatuur !== undefined) body['temperature'] = verzoek.temperatuur;
    return body;
  }

  async function verstuur(verzoek: ChatVerzoek, stream: boolean): Promise<Response> {
    const body = lichaam(verzoek, stream);
    let res: Response;
    try {
      const init: RequestInit = {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-api-key': opties.sleutel,
          'anthropic-version': ANTHROPIC_VERSIE,
        },
        body: JSON.stringify(body),
      };
      if (verzoek.signaal) init.signal = verzoek.signaal;
      res = await doeFetch(`${basisUrl}/v1/messages`, init);
    } catch (fout) {
      throw naarAiFout(fout, 'AI-aanbieder niet bereikbaar.');
    }
    if (!res.ok) {
      await res.body?.cancel().catch(() => undefined);
      throw new AiFout('http', `AI-aanbieder gaf HTTP ${res.status}.`, res.status);
    }
    return res;
  }

  return {
    naam: 'anthropic',
    async chat(verzoek): Promise<ChatAntwoord> {
      const res = await verstuur(verzoek, false);
      let json: unknown;
      try {
        json = await res.json();
      } catch (fout) {
        if (isAfgebroken(fout)) throw new AiFout('afgebroken', 'Aanroep afgebroken.');
        throw new AiFout('ongeldig_antwoord', 'Antwoord van de AI-aanbieder is geen JSON.');
      }
      const inhoud = leesPad(json, ['content']);
      if (!Array.isArray(inhoud)) throw new AiFout('ongeldig_antwoord', 'Antwoord van de AI-aanbieder mist tekst.');
      const tekst = inhoud
        .filter((blok: unknown) => leesPad(blok, ['type']) === 'text')
        .map((blok: unknown) => String(leesPad(blok, ['text']) ?? ''))
        .join('');
      return {
        tekst,
        verbruik: {
          invoerTokens: getal(leesPad(json, ['usage', 'input_tokens'])),
          uitvoerTokens: getal(leesPad(json, ['usage', 'output_tokens'])),
          kostenUsd: null,
        },
      };
    },
    async *stream(verzoek): AsyncIterable<StreamDeel> {
      const res = await verstuur(verzoek, true);
      if (!res.body) throw new AiFout('ongeldig_antwoord', 'Lege stream van de AI-aanbieder.');
      let invoerTokens = 0;
      let uitvoerTokens = 0;
      for await (const data of veiligeStroom(leesSse(res.body))) {
        let json: unknown;
        try {
          json = JSON.parse(data);
        } catch {
          throw new AiFout('ongeldig_antwoord', 'Ongeldige stream van de AI-aanbieder.');
        }
        const soort = leesPad(json, ['type']);
        if (soort === 'error') throw new AiFout('http', 'AI-aanbieder meldde een fout in de stream.');
        if (soort === 'message_start') invoerTokens = getal(leesPad(json, ['message', 'usage', 'input_tokens']));
        if (soort === 'message_delta') uitvoerTokens = getal(leesPad(json, ['usage', 'output_tokens']));
        if (soort === 'content_block_delta' && leesPad(json, ['delta', 'type']) === 'text_delta') {
          const tekst = leesPad(json, ['delta', 'text']);
          if (typeof tekst === 'string' && tekst) yield { soort: 'tekst', tekst };
        }
        if (soort === 'message_stop') break;
      }
      yield { soort: 'verbruik', verbruik: { invoerTokens, uitvoerTokens, kostenUsd: null } };
    },
  };
}
