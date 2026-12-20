/**
 * M4 onboarding: toestemming, AI koppelen via OpenRouter OAuth PKCE (verifier blijft op de server,
 * state eenmalig en per ouder), sleutel versleuteld, productiekoppeling met toegestane modellen
 * (review-r2 P4), intrekken, tegoedcontrole; nieuw kind met stem en "leermodus altijd aan".
 */
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { maakProductieAi, TOEGESTANE_MODELLEN_OPENROUTER } from '../src/ai/koppeling.js';
import { maakLogger } from '../src/logger.js';
import { m4Omgeving } from './m4-hulp.js';

const SLEUTEL = 'sk-or-v1-' + 'a'.repeat(64);

function nepOpenRouter(status = 200) {
  const verzoeken: { url: string; body: Record<string, unknown> }[] = [];
  const f = (url: string, init?: RequestInit) => {
    verzoeken.push({ url, body: JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown> });
    return Promise.resolve(new Response(JSON.stringify(status === 200 ? { key: SLEUTEL } : { error: 'nee' }), { status }));
  };
  return { f, verzoeken };
}

async function koppel(env: ReturnType<typeof m4Omgeving>, opties = { limietEuro: 10, vervalMaanden: 3 }) {
  await env.anna.vraag('PUT', '/toestemming', { versie: '2026-12-01' });
  const start = await env.anna.vraag('POST', '/ai/start', opties);
  const url = new URL(String(start.json['url']));
  return { start, url, state: url.searchParams.get('state') ?? '' };
}

describe('M4 onboarding', () => {
  it('toestemming: alleen de beheerder, alleen bekende versies; zichtbaar in /gezin', async () => {
    const env = m4Omgeving();
    expect((await env.ouder().vraag('PUT', '/toestemming', { versie: '2026-12-01' })).status).toBe(403);
    expect((await env.anna.vraag('PUT', '/toestemming', { versie: 'oud' })).status).toBe(400);
    expect((await env.anna.vraag('GET', '/gezin')).json['toestemmingVersie']).toBeNull();
    expect((await env.anna.vraag('PUT', '/toestemming', { versie: '2026-12-01' })).json).toEqual({ ok: true });
    expect((await env.anna.vraag('GET', '/gezin')).json['toestemmingVersie']).toBe('2026-12-01');
  });

  it('AI koppelen: eerst toestemming; de URL heeft PKCE S256, state, limiet in dollar, verval en terugkeer naar /ouder/', async () => {
    const env = m4Omgeving();
    expect((await env.anna.vraag('POST', '/ai/start', { limietEuro: 10, vervalMaanden: 3 })).status).toBe(409);
    const { url } = await koppel(env);
    expect(url.origin + url.pathname).toBe('https://openrouter.ai/auth');
    expect(url.searchParams.get('callback_url')).toBe('http://localhost:8080/ouder/');
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.searchParams.get('code_challenge')).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(url.searchParams.get('limit')).toBe('10.53');
    expect(url.searchParams.get('expiration')).toBe('90-days');
    expect(url.toString()).not.toContain('verifier');
    expect((await env.anna.vraag('POST', '/ai/start', { limietEuro: -1, vervalMaanden: 3 })).status).toBe(400);
    expect((await env.anna.vraag('POST', '/ai/start', { limietEuro: 10, vervalMaanden: 2 })).status).toBe(400);
    expect((await env.ouder().vraag('POST', '/ai/start', { limietEuro: 10, vervalMaanden: 3 })).status).toBe(403);
  });

  it('M5: vanuit de wizard terug naar /wizard/; een andere waarde (ook een adres) blijft /ouder/', async () => {
    const env = m4Omgeving();
    await env.anna.vraag('PUT', '/toestemming', { versie: '2026-12-01' });
    const terug = async (t: unknown) => new URL(String((await env.anna.vraag('POST', '/ai/start', { limietEuro: 10, vervalMaanden: 3, terug: t })).json['url'])).searchParams.get('callback_url');
    expect(await terug('wizard')).toBe('http://localhost:8080/wizard/');
    expect(await terug('https://kwaadaardig.example/')).toBe('http://localhost:8080/ouder/');
    expect(await terug('ouder')).toBe('http://localhost:8080/ouder/');
  });

  it('voltooien: verifier past bij de challenge, sleutel versleuteld opgeslagen, status actief; state is eenmalig en van dezelfde ouder', async () => {
    const or = nepOpenRouter();
    const env = m4Omgeving({ zonderAi: true, openRouterFetch: or.f });
    const { url, state } = await koppel(env);
    // Een andere beheerder kan de terugkeer van Anna niet afmaken.
    const bea = env.ouder('beheerder', 'Bea');
    expect((await bea.vraag('POST', '/ai/voltooi', { code: 'abc', state })).status).toBe(409);
    // Die poging is nu op (eenmalig): opnieuw beginnen.
    const tweede = await env.anna.vraag('POST', '/ai/start', { limietEuro: 10, vervalMaanden: 3 });
    const url2 = new URL(String(tweede.json['url']));
    const r = await env.anna.vraag('POST', '/ai/voltooi', { code: 'de-code', state: url2.searchParams.get('state') });
    expect(r.status).toBe(200);
    expect(r.json).toMatchObject({ status: 'actief', limietEuro: 10 });
    expect(String(r.json['vervaltOp'])).toMatch(/^2027-03-03/);
    const verzoek = or.verzoeken[0]!;
    expect(verzoek.url).toBe('https://openrouter.ai/api/v1/auth/keys');
    expect(verzoek.body).toMatchObject({ code: 'de-code', code_challenge_method: 'S256' });
    expect(createHash('sha256').update(String(verzoek.body['code_verifier'])).digest('base64url')).toBe(url2.searchParams.get('code_challenge'));
    expect(url.searchParams.get('code_challenge')).not.toBe(url2.searchParams.get('code_challenge'));
    // Niet als platte tekst in de database.
    const rij = env.g.koppelingen.actief()!;
    expect(Buffer.from(rij.sleutel!).toString('latin1')).not.toContain('sk-or-v1');
    expect(rij).toMatchObject({ soort: 'openrouter', modelAntwoord: 'anthropic/claude-haiku-5.5', limietMicroEur: 10_000_000 });
    expect((await env.anna.vraag('POST', '/ai/voltooi', { code: 'de-code', state: url2.searchParams.get('state') })).status).toBe(409);
    expect(((await env.anna.vraag('GET', '/gezin')).json['ai'] as { status: string }).status).toBe('actief');
    expect(env.g.wijzigingen.lijst().map((w) => w.wat)).toContain('AI gekoppeld (OpenRouter)');
  });

  it('terugkeer zoals OpenRouter hem echt doet (alleen ?code=, geen state): nieuwste poging van déze ouder', async () => {
    const or = nepOpenRouter();
    const env = m4Omgeving({ zonderAi: true, openRouterFetch: or.f });
    await koppel(env);
    const { url } = await koppel(env);
    // Een andere beheerder heeft geen open poging: niets te voltooien.
    expect((await env.ouder('beheerder', 'Bea').vraag('POST', '/ai/voltooi', { code: 'abc' })).status).toBe(409);
    const r = await env.anna.vraag('POST', '/ai/voltooi', { code: 'de-code' });
    expect(r.status).toBe(200);
    expect(r.json).toMatchObject({ status: 'actief' });
    expect(createHash('sha256').update(String(or.verzoeken[0]!.body['code_verifier'])).digest('base64url')).toBe(url.searchParams.get('code_challenge'));
  });

  it('OpenRouter weigert → 503, niets gekoppeld', async () => {
    const env = m4Omgeving({ openRouterFetch: nepOpenRouter(400).f });
    const { state } = await koppel(env);
    expect((await env.anna.vraag('POST', '/ai/voltooi', { code: 'x', state })).status).toBe(503);
    expect(env.g.koppelingen.actief()).toBeUndefined();
  });

  it('productiekoppeling: sleutel als Bearer, alleen toegestane modellen, verlopen of ingetrokken = geen AI; intrekken wist de sleutel', async () => {
    const or = nepOpenRouter();
    const env = m4Omgeving({ zonderAi: true, openRouterFetch: or.f });
    const { state } = await koppel(env, { limietEuro: 10, vervalMaanden: 1 });
    await env.anna.vraag('POST', '/ai/voltooi', { code: 'c', state });
    const gezien: { url: string; auth: string | null; body: string }[] = [];
    const fetchAi = (url: string, init?: RequestInit) => {
      gezien.push({ url, auth: new Headers(init?.headers).get('authorization'), body: String(init?.body ?? '') });
      if (url.endsWith('/key')) return Promise.resolve(new Response(JSON.stringify({ data: { limit: 10, limit_remaining: 0.5 } })));
      return Promise.resolve(new Response(JSON.stringify({ choices: [{ message: { content: 'hoi' } }], usage: { prompt_tokens: 1, completion_tokens: 1, cost: 0.0001 } })));
    };
    const p = maakProductieAi({ opslag: env.opslag, serversleutel: env.serversleutel, logger: maakLogger('fout', () => {}), nu: () => env.klok.nu, fetch: fetchAi });
    const ai = p.ai(env.gezinId)!;
    expect(ai.antwoord.model).toBe('anthropic/claude-haiku-5.5');
    await ai.antwoord.adapter.chat({ model: ai.antwoord.model, berichten: [{ rol: 'gebruiker', inhoud: 'x' }], maxTokens: 5 });
    expect(gezien[0]?.auth).toBe(`Bearer ${SLEUTEL}`);
    expect(JSON.parse(gezien[0]!.body)['provider']).toMatchObject({ data_collection: 'deny' });
    await expect(ai.antwoord.adapter.chat({ model: 'google/gemini-9', berichten: [{ rol: 'gebruiker', inhoud: 'x' }], maxTokens: 5 })).rejects.toThrow(/niet toegestaan/);
    expect(TOEGESTANE_MODELLEN_OPENROUTER).toContain('openai/gpt-5-mini');
    expect(await p.tegoedLaag(env.gezinId)).toBe(true);

    env.klok.nu = new Date('2027-01-04T00:00:00.000Z');
    expect(p.ai(env.gezinId)).toBeUndefined();
    expect(((await env.anna.vraag('GET', '/gezin')).json['ai'] as { status: string }).status).toBe('weg');
    env.klok.nu = new Date('2026-12-04T00:00:00.000Z');

    const weg = await env.anna.vraag('DELETE', '/ai');
    expect(weg.json['ok']).toBe(true);
    expect(p.ai(env.gezinId)).toBeUndefined();
    expect(env.g.koppelingen.actief()).toBeUndefined();
    expect(((await env.anna.vraag('GET', '/gezin')).json['ai'] as { status: string }).status).toBe('geen');
  });

  it('nieuw kind: stem en "leermodus altijd aan" worden bewaard', async () => {
    const env = m4Omgeving();
    const r = await env.anna.vraag('POST', '/kinderen', {
      bijnaam: 'Noor',
      groep: '9-11',
      ouders: '',
      vragenPerDag: 5,
      maxPerMaandEuro: 5,
      tijden: { doordeweeks: ['15:00', '18:30'], weekend: ['09:00', '18:30'], leermodusAltijd: true },
      stem: 'nl_BE-nathalie-medium',
    });
    expect(r.status).toBe(201);
    const inst = env.g.instellingen.haal(String(r.json['id']) as never);
    expect(inst['stem']).toBe('nl_BE-nathalie-medium');
    expect((await env.anna.vraag('GET', `/kinderen/${String(r.json['id'])}/gezinslaag`)).json['leermodus']).toBe('hint');
  });

  it('stemvoorbeeld zonder geïnstalleerde stem → 503, onbekende stem → 400', async () => {
    const env = m4Omgeving();
    expect((await env.anna.vraag('POST', '/stem-voorbeeld', { stem: 'nl_NL-pim-medium' })).status).toBe(503);
    expect((await env.anna.vraag('POST', '/stem-voorbeeld', { stem: 'x' })).status).toBe(400);
  });
});

describe('M4 stemmen: server en ouder-app gebruiken dezelfde namen', () => {
  it('de onboarding kent dezelfde tien stemmen in dezelfde volgorde als de server (5 mannen, 5 vrouwen)', async () => {
    const { readFileSync } = await import('node:fs');
    const { STEMMEN, STEMMEN_INFO } = await import('../src/spraak/piper.js');
    const bron = readFileSync(new URL('../../web/src/ouder/stemkeuze.tsx', import.meta.url), 'utf8');
    const inApp = [...bron.matchAll(/\['(nl[-_][A-Za-z0-9_-]+)', '((?:Man|Vrouw)[^']*)'\]/g)].map((m) => ({ stem: m[1], uitleg: m[2] }));
    expect(inApp).toEqual(STEMMEN_INFO.map((s) => ({ stem: s.stem, uitleg: s.uitleg })));
    expect(STEMMEN).toHaveLength(10);
    const onboarding = readFileSync(new URL('../../web/src/ouder/onboarding.tsx', import.meta.url), 'utf8');
    expect(STEMMEN as readonly string[]).toContain(/stem: '([^']+)'/.exec(onboarding)?.[1]);
  });
});

describe('M4 toestemming: server en ouder-app kennen dezelfde versie', () => {
  it('de versie in docs/privacyverklaring-thuis.md (en die in de kindtekst) staat in TOESTEMMING_VERSIES', async () => {
    const { readFileSync } = await import('node:fs');
    const { TOESTEMMING_VERSIES } = await import('../src/routes/ouder-onboarding.js');
    const lees = (f: string) => /^Versie:\s*(\d{4}-\d{2}-\d{2})\s*$/m.exec(readFileSync(new URL(`../../docs/${f}`, import.meta.url), 'utf8'))?.[1];
    const versie = lees('privacyverklaring-thuis.md');
    expect(versie).toBeTruthy();
    expect(lees('privacy-kind.md')).toBe(versie);
    expect(TOESTEMMING_VERSIES as readonly string[]).toContain(versie);
  });
});
