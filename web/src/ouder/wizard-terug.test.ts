import { describe, expect, it } from 'vitest';
import { moetNaarWizard } from './wizard-terug.tsx';

const antwoord = (status: number, body: unknown): typeof fetch => (async () => new Response(JSON.stringify(body), { status })) as typeof fetch;

describe('moetNaarWizard', () => {
  it('ja bij klaar: false', async () => {
    expect(await moetNaarWizard(antwoord(200, { klaar: false }))).toBe(true);
  });
  it('nee bij klaar: true', async () => {
    expect(await moetNaarWizard(antwoord(200, { klaar: true }))).toBe(false);
  });
  it('nee bij 404 (Partner), een serverfout of onbegrijpelijk antwoord', async () => {
    expect(await moetNaarWizard(antwoord(404, { fout: 'weg' }))).toBe(false);
    expect(await moetNaarWizard(antwoord(500, {}))).toBe(false);
    expect(await moetNaarWizard(antwoord(200, { iets: 1 }))).toBe(false);
    expect(await moetNaarWizard(antwoord(200, { klaar: 'nee' }))).toBe(false);
  });
  it('nee als het netwerk faalt', async () => {
    expect(await moetNaarWizard((async () => { throw new Error('netwerk'); }) as typeof fetch)).toBe(false);
  });
});
