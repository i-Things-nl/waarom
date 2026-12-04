import { describe, expect, it } from 'vitest';
import { moetNaarWizard } from './wizard-terug.tsx';

const beheerder = async () => 'beheerder';
const antwoord = (status: number, body: unknown): typeof fetch => (async () => new Response(JSON.stringify(body), { status })) as typeof fetch;

describe('moetNaarWizard', () => {
  it('ja bij klaar: false', async () => {
    expect(await moetNaarWizard(beheerder, antwoord(200, { klaar: false }))).toBe(true);
  });
  it('nee bij klaar: true', async () => {
    expect(await moetNaarWizard(beheerder, antwoord(200, { klaar: true }))).toBe(false);
  });
  it('nee bij 404 (Partner), een serverfout of onbegrijpelijk antwoord', async () => {
    expect(await moetNaarWizard(beheerder, antwoord(404, { fout: 'weg' }))).toBe(false);
    expect(await moetNaarWizard(beheerder, antwoord(500, {}))).toBe(false);
    expect(await moetNaarWizard(beheerder, antwoord(200, { iets: 1 }))).toBe(false);
    expect(await moetNaarWizard(beheerder, antwoord(200, { klaar: 'nee' }))).toBe(false);
  });
  it('een ouder of verzorger gaat niet mee naar de wizard, ook niet bij klaar: false', async () => {
    expect(await moetNaarWizard(async () => 'ouder', antwoord(200, { klaar: false }))).toBe(false);
    expect(await moetNaarWizard(async () => 'verzorger', antwoord(200, { klaar: false }))).toBe(false);
  });
  it('nee als de rol niet op te halen is', async () => {
    expect(await moetNaarWizard(async () => { throw new Error('401'); }, antwoord(200, { klaar: false }))).toBe(false);
  });
  it('nee als het netwerk faalt', async () => {
    expect(await moetNaarWizard(beheerder, (async () => { throw new Error('netwerk'); }) as typeof fetch)).toBe(false);
  });
});
