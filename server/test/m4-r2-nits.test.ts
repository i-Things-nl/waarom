/** Review-r2 nits (M4): AI-sleutel met eigen HKDF-subsleutel (met migratie), /ai/start per ouder, WAL-checkpoint. */
import { describe, expect, it } from 'vitest';
import { maakProductieAi, migreerAiSleutel, versleutelAiSleutel } from '../src/ai/koppeling.js';
import { ontsleutelTekst, versleutelTekst } from '../src/kluis.js';
import { maakLogger } from '../src/logger.js';
import { m4Omgeving } from './m4-hulp.js';

const SLEUTEL = 'sk-or-v1-test-0123456789';
const rij = { soort: 'openrouter' as const, protocol: 'openai' as const, basisUrl: null, modelAntwoord: 'openai/gpt-5-mini', modelControle: 'anthropic/claude-haiku-5.5', vervaltOp: null, limietMicroEur: null };

describe('review-r2 nits', () => {
  it('AI-sleutel: niet meer te openen met de serversleutel zelf, wel via de subsleutel', () => {
    const env = m4Omgeving();
    const blob = versleutelAiSleutel(env.serversleutel, env.gezinId, SLEUTEL);
    expect(() => ontsleutelTekst(env.serversleutel, blob, `ai-sleutel|${env.gezinId}`)).toThrow();
    env.g.koppelingen.nieuw({ ...rij, sleutel: blob });
    const p = maakProductieAi({ opslag: env.opslag, serversleutel: env.serversleutel, logger: maakLogger('fout', () => {}), nu: () => env.klok.nu });
    expect(p.sleutel(env.gezinId)).toBe(SLEUTEL);
  });

  it('migratie: een sleutel in de oude vorm wordt opnieuw ingepakt en blijft bruikbaar', () => {
    const env = m4Omgeving();
    const oud = versleutelTekst(env.serversleutel, SLEUTEL, `ai-sleutel|${env.gezinId}`);
    env.g.koppelingen.nieuw({ ...rij, sleutel: oud });
    migreerAiSleutel(env.g, env.serversleutel);
    const nieuw = env.g.koppelingen.actief()!.sleutel!;
    expect(Buffer.from(nieuw).equals(Buffer.from(oud))).toBe(false);
    expect(() => ontsleutelTekst(env.serversleutel, nieuw, `ai-sleutel|${env.gezinId}`)).toThrow();
    const p = maakProductieAi({ opslag: env.opslag, serversleutel: env.serversleutel, logger: maakLogger('fout', () => {}), nu: () => env.klok.nu });
    expect(p.sleutel(env.gezinId)).toBe(SLEUTEL);
    // Nog een keer: niets te doen, geen fout.
    migreerAiSleutel(env.g, env.serversleutel);
    expect(Buffer.from(env.g.koppelingen.actief()!.sleutel!).equals(Buffer.from(nieuw))).toBe(true);
  });

  it('/ai/start: hoogstens 5 open pogingen per ouder; een andere ouder kan nog', async () => {
    const env = m4Omgeving();
    await env.anna.vraag('PUT', '/toestemming', { versie: '2026-12-01' });
    for (let i = 0; i < 5; i++) expect((await env.anna.vraag('POST', '/ai/start', { limietEuro: 10, vervalMaanden: 3 })).status).toBe(200);
    expect((await env.anna.vraag('POST', '/ai/start', { limietEuro: 10, vervalMaanden: 3 })).status).toBe(409);
    const bo = env.ouder('beheerder', 'Bo');
    expect((await bo.vraag('POST', '/ai/start', { limietEuro: 10, vervalMaanden: 3 })).status).toBe(200);
  });
});
