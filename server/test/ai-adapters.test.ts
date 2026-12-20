import { describe, expect, it } from 'vitest';
import { maakAnthropicAdapter } from '../src/ai/anthropic-adapter.js';
import { maakOpenAiAdapter, OPENROUTER_PROVIDER } from '../src/ai/openai-adapter.js';
import { AiFout, type ChatVerzoek, type Fetch, type StreamDeel } from '../src/ai/types.js';

const SLEUTEL = 'sk-or-v1-TESTSLEUTEL-niet-echt';

interface Opname {
  url: string;
  headers: Record<string, string>;
  body: Record<string, unknown>;
}

function nepFetch(antwoord: () => Response): { fetch: Fetch; opnames: Opname[] } {
  const opnames: Opname[] = [];
  return {
    opnames,
    fetch: (url, init) => {
      opnames.push({
        url,
        headers: init.headers as Record<string, string>,
        body: JSON.parse(String(init.body)) as Record<string, unknown>,
      });
      return Promise.resolve(antwoord());
    },
  };
}

function sse(regels: readonly unknown[]): Response {
  const tekst = regels.map((r) => `data: ${typeof r === 'string' ? r : JSON.stringify(r)}\n\n`).join('');
  return new Response(tekst, { status: 200, headers: { 'content-type': 'text/event-stream' } });
}

const verzoek: ChatVerzoek = {
  model: 'anthropic/claude-haiku-5.5',
  berichten: [
    { rol: 'systeem', inhoud: 'Systeem' },
    { rol: 'gebruiker', inhoud: 'Waarom is de lucht blauw?' },
  ],
  maxTokens: 100,
};

async function verzamel(stroom: AsyncIterable<StreamDeel>): Promise<StreamDeel[]> {
  const delen: StreamDeel[] = [];
  for await (const d of stroom) delen.push(d);
  return delen;
}

describe('OpenRouter-adapter', () => {
  it('stuurt altijd zdr, data_collection deny en geen terugval mee, bij chat en stream', async () => {
    const { fetch, opnames } = nepFetch(() =>
      Response.json({ choices: [{ message: { content: 'Licht.' } }], usage: { prompt_tokens: 10, completion_tokens: 2, cost: 0.00002 } }),
    );
    const adapter = maakOpenAiAdapter({ soort: 'openrouter', sleutel: SLEUTEL, fetch });
    const antwoord = await adapter.chat(verzoek);
    expect(antwoord).toEqual({ tekst: 'Licht.', verbruik: { invoerTokens: 10, uitvoerTokens: 2, kostenUsd: 0.00002 } });

    const stroomFetch = nepFetch(() => sse([{ choices: [{ delta: { content: 'Hoi' } }] }, '[DONE]']));
    await verzamel(maakOpenAiAdapter({ soort: 'openrouter', sleutel: SLEUTEL, fetch: stroomFetch.fetch }).stream(verzoek));

    for (const opname of [...opnames, ...stroomFetch.opnames]) {
      expect(opname.url).toBe('https://openrouter.ai/api/v1/chat/completions');
      expect(opname.body['provider']).toEqual({ zdr: true, data_collection: 'deny', allow_fallbacks: false });
      // Geen "nadenken": anders kan het hele tokenbudget opgaan zonder tekst (storing bij elke vraag).
      expect(opname.body['reasoning']).toEqual({ enabled: false });
      expect(opname.body).not.toHaveProperty('models');
      expect(opname.body).not.toHaveProperty('route');
      expect(opname.body['model']).toBe('anthropic/claude-haiku-5.5');
      expect(opname.headers['authorization']).toBe(`Bearer ${SLEUTEL}`);
      expect(Object.keys(opname.headers).sort()).toEqual(['authorization', 'content-type']);
    }
    expect(OPENROUTER_PROVIDER).toEqual({ zdr: true, data_collection: 'deny', allow_fallbacks: false });
    expect(Object.isFrozen(OPENROUTER_PROVIDER)).toBe(true);
  });

  it('stuurt bij een andere OpenAI-compatibele aanbieder geen OpenRouter-velden mee', async () => {
    const { fetch, opnames } = nepFetch(() => Response.json({ choices: [{ message: { content: 'x' } }] }));
    await maakOpenAiAdapter({ soort: 'openai_compatibel', basisUrl: 'http://localhost:11434/v1/', fetch }).chat(verzoek);
    expect(opnames[0]?.url).toBe('http://localhost:11434/v1/chat/completions');
    expect(opnames[0]?.body).not.toHaveProperty('provider');
    expect(opnames[0]?.headers).not.toHaveProperty('authorization');
  });

  it('weigert een niet-toegestaan model vóór er iets verstuurd wordt', async () => {
    const { fetch, opnames } = nepFetch(() => Response.json({}));
    const adapter = maakOpenAiAdapter({ soort: 'openrouter', sleutel: SLEUTEL, fetch, toegestaneModellen: ['a/b'] });
    await expect(adapter.chat(verzoek)).rejects.toMatchObject({ soort: 'model_niet_toegestaan' });
    expect(opnames).toHaveLength(0);
  });

  it('zet nooit de response-body of de sleutel in een foutmelding', async () => {
    const { fetch } = nepFetch(() => new Response(`fout bij vraag "Waarom is de lucht blauw?" sleutel ${SLEUTEL}`, { status: 401 }));
    const adapter = maakOpenAiAdapter({ soort: 'openrouter', sleutel: SLEUTEL, fetch });
    const fout = await adapter.chat(verzoek).catch((f: unknown) => f);
    expect(fout).toBeInstanceOf(AiFout);
    expect((fout as AiFout).status).toBe(401);
    expect((fout as AiFout).message).toBe('AI-aanbieder gaf HTTP 401.');
    expect(JSON.stringify(fout)).not.toContain('TESTSLEUTEL');

    const netwerk = maakOpenAiAdapter({ soort: 'openrouter', sleutel: SLEUTEL, fetch: () => Promise.reject(new Error(`ECONNRESET ${SLEUTEL}`)) });
    const netwerkFout = await netwerk.chat(verzoek).catch((f: unknown) => f);
    expect((netwerkFout as AiFout).message).not.toContain('TESTSLEUTEL');
  });

  it('leest een stream met verbruik en stopt bij een fout in de stream', async () => {
    const { fetch } = nepFetch(() =>
      sse([
        { choices: [{ delta: { content: 'De lucht ' } }] },
        { choices: [{ delta: { content: 'is blauw.' } }] },
        { choices: [], usage: { prompt_tokens: 5, completion_tokens: 4, cost: 0.001 } },
        '[DONE]',
      ]),
    );
    const delen = await verzamel(maakOpenAiAdapter({ soort: 'openrouter', sleutel: SLEUTEL, fetch }).stream(verzoek));
    expect(delen).toEqual([
      { soort: 'tekst', tekst: 'De lucht ' },
      { soort: 'tekst', tekst: 'is blauw.' },
      { soort: 'verbruik', verbruik: { invoerTokens: 5, uitvoerTokens: 4, kostenUsd: 0.001 } },
    ]);

    const fout = nepFetch(() => sse([{ choices: [{ delta: { content: 'a' } }] }, { error: { message: 'geheime inhoud' } }]));
    await expect(verzamel(maakOpenAiAdapter({ soort: 'openrouter', sleutel: SLEUTEL, fetch: fout.fetch }).stream(verzoek))).rejects.toMatchObject({
      soort: 'http',
      message: 'AI-aanbieder meldde een fout in de stream.',
    });
  });
});

describe('Anthropic-adapter', () => {
  it('zet systeemberichten in het system-veld en gebruikt x-api-key', async () => {
    const { fetch, opnames } = nepFetch(() =>
      Response.json({ content: [{ type: 'text', text: 'Licht.' }], usage: { input_tokens: 7, output_tokens: 2 } }),
    );
    const adapter = maakAnthropicAdapter({ sleutel: 'sk-ant-TEST', fetch });
    const antwoord = await adapter.chat({ ...verzoek, model: 'claude-haiku-5-5', temperatuur: 0 });
    expect(antwoord).toEqual({ tekst: 'Licht.', verbruik: { invoerTokens: 7, uitvoerTokens: 2, kostenUsd: null } });
    const opname = opnames[0];
    expect(opname?.url).toBe('https://api.anthropic.com/v1/messages');
    expect(opname?.headers['x-api-key']).toBe('sk-ant-TEST');
    expect(opname?.headers['anthropic-version']).toBe('2023-06-01');
    expect(opname?.body).toMatchObject({
      model: 'claude-haiku-5-5',
      system: 'Systeem',
      max_tokens: 100,
      temperature: 0,
      messages: [{ role: 'user', content: 'Waarom is de lucht blauw?' }],
    });
  });

  it('leest een Messages-stream', async () => {
    const { fetch } = nepFetch(() =>
      sse([
        { type: 'message_start', message: { usage: { input_tokens: 9 } } },
        { type: 'content_block_delta', delta: { type: 'text_delta', text: 'Hoi. ' } },
        { type: 'content_block_delta', delta: { type: 'text_delta', text: 'Daar.' } },
        { type: 'message_delta', usage: { output_tokens: 3 } },
        { type: 'message_stop' },
      ]),
    );
    const delen = await verzamel(maakAnthropicAdapter({ sleutel: 'sk-ant-TEST', fetch }).stream(verzoek));
    expect(delen).toEqual([
      { soort: 'tekst', tekst: 'Hoi. ' },
      { soort: 'tekst', tekst: 'Daar.' },
      { soort: 'verbruik', verbruik: { invoerTokens: 9, uitvoerTokens: 3, kostenUsd: null } },
    ]);
  });

  it('geeft bij een HTTP-fout alleen de status', async () => {
    const { fetch } = nepFetch(() => new Response('{"error":"inhoud van de vraag"}', { status: 400 }));
    await expect(maakAnthropicAdapter({ sleutel: 'sk-ant-TEST', fetch }).chat(verzoek)).rejects.toMatchObject({
      message: 'AI-aanbieder gaf HTTP 400.',
    });
  });
});
