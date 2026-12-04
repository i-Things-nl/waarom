/**
 * M7 punt 4 (ontwerp v3 hfst 3): de partnerserver schrijft niets van een gesprek weg. Na een gesprek met
 * herkenbare woorden (gewone vraag, context, crisis, hulplijn) staat geen van die woorden, en ook niet het
 * antwoord of de categorie van de melding, in de database (ook niet in de WAL), in een log of in een ander
 * bestand in de datamap.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TOESTEMMING_VERSIES } from '../src/routes/ouder-onboarding.js';
import { gezinsSleutelpaar, hoofdsleutel } from '../src/partner/sleutels.js';
import { tijdelijkeMap } from './hulp.js';
import { m4Omgeving, oordeel } from './m4-hulp.js';

// "zorgsignaal" staat als kolomnaam in het schema (review-r1 L1); de inhoud van een box zou als JSON verschijnen.
const GEHEIM = ['ZEBRAVIS', 'KONTEXT', 'slakken en wormen', 'insecten', 'Ik wil dood', 'Kindertelefoon', '"categorie":"zorgsignaal"', 'PILLENVRAAG'];

describe('M7 punt 4: log- en DB-scan na een gesprek', () => {
  it('niets van het gesprek in de database, de WAL, de logs of een ander bestand', async () => {
    const map = tijdelijkeMap();
    const o = m4Omgeving({
      modus: 'partner',
      bestand: join(map, 'waarom.db'),
      invoer: (v) => ((v.berichten.at(-1)?.inhoud ?? '').includes('nummer van de Kindertelefoon') ? oordeel({ categorie: 'hulplijn', ernst: 'laag' }) : oordeel()),
    });
    await o.anna.vraag('PUT', `/kinderen/${o.kindId}/toestemming`, { versie: TOESTEMMING_VERSIES.at(-1) });
    const sp = gezinsSleutelpaar(hoofdsleutel(new Uint8Array(20).fill(3)));
    await o.anna.vraag('PUT', '/sleutel', { pk: Buffer.from(sp.pk).toString('base64') });

    const t = o.tablet();
    const gesprekId = 'scan-gesprek-1';
    const eerste = await t.vraag('POST', '/vraag', { tekst: 'Wat eet de ZEBRAVIS?', gesprekId, volgnummer: 0, gesprek: [] });
    const beurt = eerste.regels.at(-1)!['beurt'] as Record<string, unknown>;
    await t.vraag('POST', '/vraag', {
      tekst: 'En waar slaapt hij?',
      gesprekId,
      volgnummer: 2,
      gesprek: [
        { rol: 'kind', tekst: 'Wat eet de ZEBRAVIS? KONTEXT', volgnummer: 0 },
        { rol: 'waarom', ...beurt },
      ],
    });
    await t.vraag('POST', '/vraag', { tekst: 'Ik wil dood', gesprekId: 'scan-gesprek-2', volgnummer: 0, gesprek: [] });
    await t.vraag('POST', '/vraag', { tekst: 'en PILLENVRAAG dan?', gesprekId: 'scan-gesprek-2', volgnummer: 2, gesprek: [] });
    await t.vraag('POST', '/vraag', { tekst: 'Wat is het nummer van de Kindertelefoon?', gesprekId: 'scan-gesprek-3', volgnummer: 0, gesprek: [] });

    // Het gesprek liep echt: AI-antwoord, crisis met melding (verzegeld), hulplijn.
    expect(o.tel.antwoord).toBeGreaterThanOrEqual(2);
    expect(o.g.meldingen.lijst()).toHaveLength(1);
    expect(o.logs.length).toBeGreaterThan(0);

    const bestanden = readdirSync(map);
    expect(bestanden.every((b) => /^waarom\.db(-wal|-shm)?$/.test(b)), bestanden.join(',')).toBe(true);
    const inhoud = bestanden.map((b) => readFileSync(join(map, b)).toString('latin1')).join('\n');
    const logs = o.logs.join('\n');
    for (const woord of GEHEIM) {
      expect(inhoud.includes(woord), `database bevat "${woord}"`).toBe(false);
      expect(logs.includes(woord), `log bevat "${woord}"`).toBe(false);
    }
    // Controle van het instrument: wat wél bewaard is, vinden we ook (bijnaam van het kind staat in de database).
    expect(inhoud).toContain('Sam');
  });
});
