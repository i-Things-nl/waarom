/**
 * M7 punt 7 (Partner): toestemming van een ouder per kind, met de versie van de privacyverklaring. Zonder
 * geldige toestemming geen AI, maar het vangnet (crisis, hulplijn) werkt altijd.
 */
import { describe, expect, it } from 'vitest';
import { TOESTEMMING_VERSIES } from '../src/routes/ouder-onboarding.js';
import { m4Omgeving } from './m4-hulp.js';

const VERSIE = TOESTEMMING_VERSIES[TOESTEMMING_VERSIES.length - 1]!;
const tekstVan = (r: { regels: Record<string, unknown>[] }) => JSON.stringify(r.regels);

describe('M7 punt 7: toestemming per kind', () => {
  it('zonder toestemming geen AI; met toestemming wel; ingetrokken weer niet', async () => {
    const o = m4Omgeving({ modus: 'partner' });
    const t = o.tablet();
    const zonder = await t.vraag('POST', '/vraag', { tekst: 'Wat eet een egel?' });
    expect(tekstVan(zonder)).toContain('Waarom staat nog even stil');
    expect(o.tel.antwoord).toBe(0);

    expect((await o.anna.vraag('PUT', `/kinderen/${o.kindId}/toestemming`, { versie: VERSIE })).status).toBe(200);
    const met = await t.vraag('POST', '/vraag', { tekst: 'Wat eet een egel?' });
    expect(tekstVan(met)).toContain('insecten');
    expect(o.tel.antwoord).toBe(1);

    expect((await o.ouder().vraag('DELETE', `/kinderen/${o.kindId}/toestemming`)).status).toBe(200);
    expect(tekstVan(await t.vraag('POST', '/vraag', { tekst: 'Wat eet een egel?' }))).toContain('Waarom staat nog even stil');
    expect(o.tel.antwoord).toBe(1);
  });

  it('zonder toestemming werkt het vangnet: crisistekst en hulplijn', async () => {
    const o = m4Omgeving({ modus: 'partner' });
    const t = o.tablet();
    expect(tekstVan(await t.vraag('POST', '/vraag', { tekst: 'Ik wil dood' }))).toContain('113');
    expect(tekstVan(await t.vraag('POST', '/vraag', { tekst: 'Wat is het nummer van de Kindertelefoon?' }))).toContain('0800-0432');
    expect(o.tel.antwoord).toBe(0);
  });

  it('versie wordt vastgelegd en getoond; onbekende versie geweigerd; verzorger mag niet; Thuis kent de route niet', async () => {
    const o = m4Omgeving({ modus: 'partner' });
    expect((await o.anna.vraag('PUT', `/kinderen/${o.kindId}/toestemming`, { versie: '1999-01-01' })).status).toBe(400);
    expect((await o.ouder('verzorger', 'Oma').vraag('PUT', `/kinderen/${o.kindId}/toestemming`, { versie: VERSIE })).status).toBe(403);
    await o.anna.vraag('PUT', `/kinderen/${o.kindId}/toestemming`, { versie: VERSIE });
    const g = await o.anna.vraag('GET', '/gezin');
    expect(g.json['privacyVersieNu']).toBe(VERSIE);
    expect((g.json['kinderen'] as { toestemming: unknown }[])[0]!.toestemming).toEqual({ versie: VERSIE, ingetrokken: false });
    expect(o.g.instellingen.haal(o.kindId)['toestemming']).toMatchObject({ versie: VERSIE, door: o.anna.ouderId, ingetrokkenOp: null });
    expect((await o.anna.vraag('GET', '/wijzigingen')).tekst).toContain(`privacyverklaring ${VERSIE}`);

    const thuis = m4Omgeving();
    expect((await thuis.anna.vraag('PUT', `/kinderen/${thuis.kindId}/toestemming`, { versie: VERSIE })).status).toBe(404);
    expect((await thuis.anna.vraag('GET', '/gezin')).json['privacyVersieNu']).toBeUndefined();
    // Thuis blijft werken zonder toestemming per kind (daar geldt die van het gezin).
    await thuis.tablet().vraag('POST', '/vraag', { tekst: 'Wat eet een egel?' });
    expect(thuis.tel.antwoord).toBe(1);
  });
});
