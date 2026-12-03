/**
 * Alleen voor e2e (WAAROM_NEP_AI=1): een nep-OpenRouter voor de server-kant van "AI koppelen".
 * De code-wissel geeft een nepsleutel; /key meldt genoeg tegoed. Het gesprek zelf loopt via de
 * nep-AI, dus deze sleutel wordt nooit naar buiten gestuurd.
 */
export function nepOpenRouterFetch(url: string): Promise<Response> {
  if (url.endsWith('/auth/keys')) return Promise.resolve(Response.json({ key: 'sk-or-v1-e2e-nep-sleutel-0000000000' }));
  if (url.endsWith('/key')) return Promise.resolve(Response.json({ data: { limit: 10, limit_remaining: 9 } }));
  return Promise.resolve(Response.json({ error: 'nep' }, { status: 404 }));
}
