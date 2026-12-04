/**
 * M4 dashboard en zichtbaarheid per leeftijd (BOUWPLAN §7): 3–5 hele gesprekken; 6–8 samenvatting +
 * heel gesprek (kind ziet dat); 9+ onderwerpen, heel gesprek alleen als het kind deelt. Verzorger
 * nooit inhoud. Zorgmeldingen bovenaan, met "Was dit terecht?".
 */
import { describe, expect, it } from 'vitest';
import { m4Omgeving, oordeel } from './m4-hulp.js';

describe('M4 dashboard', () => {
  it('6–8: onderwerpen deze week, opener, samenvatting; heel gesprek openen → het kind ziet het (eenmalig)', async () => {
    const env = m4Omgeving({ groep: '6-9' });
    const t = env.tablet();
    await t.vraag('POST', '/vraag', { tekst: 'Wat eet een egel?' });
    await t.vraag('POST', '/vraag', { tekst: 'En waar slaapt hij?' });

    const d = await env.anna.vraag('GET', `/kinderen/${env.kindId}/dashboard`);
    expect(d.status).toBe(200);
    expect(d.json).toMatchObject({
      zichtbaarheid: 'samenvatting-en-heel',
      vragenDezeWeek: 2,
      onderwerpen: [{ naam: 'egels', aantal: 1 }],
      opener: 'Vraag eens: "Sam, wat weet jij over egels?"',
      vandaag: { gebruikt: 2, totaal: 10 },
      kind: { bijnaam: 'Sam', groep: '6-8', meldingen: 0 },
    });
    const gesprekken = d.json['gesprekken'] as { id: string; titel: string; samenvatting: string; gedeeld: boolean }[];
    expect(gesprekken).toHaveLength(1);
    expect(gesprekken[0]).toMatchObject({ titel: 'Egels', samenvatting: 'Twee vragen over egels.', gedeeld: true });
    // Geen ruwe kindtekst in het dashboard.
    expect(d.tekst).not.toContain('Wat eet een egel');

    expect((await t.vraag('GET', '/profiel')).json['bekekenDoorOuder']).toBeNull();
    const heel = await env.anna.vraag('GET', `/kinderen/${env.kindId}/gesprekken/${gesprekken[0]!.id}`);
    expect(heel.status).toBe(200);
    expect(heel.json['kindZietDit']).toBe(true);
    expect((heel.json['beurten'] as { rol: string; tekst: string }[]).map((b) => b.tekst)).toEqual([
      'Wat eet een egel?',
      'Een egel eet insecten. Ook slakken en wormen.',
      'En waar slaapt hij?',
      'Een egel eet insecten. Ook slakken en wormen.',
    ]);
    expect((await t.vraag('GET', '/profiel')).json['bekekenDoorOuder']).toMatchObject({ door: 'Anna' });
    await t.vraag('POST', '/bekeken', {});
    expect((await t.vraag('GET', '/profiel')).json['bekekenDoorOuder']).toBeNull();
  });

  it('3–5: hele gesprekken, het kind krijgt geen "bekeken"', async () => {
    const env = m4Omgeving({ groep: '3-6' });
    const t = env.tablet();
    await t.vraag('POST', '/vraag', { tekst: 'Wat eet een egel?' });
    const d = await env.anna.vraag('GET', `/kinderen/${env.kindId}/dashboard`);
    expect(d.json['zichtbaarheid']).toBe('hele-gesprekken');
    const id = (d.json['gesprekken'] as { id: string }[])[0]!.id;
    expect((await env.anna.vraag('GET', `/kinderen/${env.kindId}/gesprekken/${id}`)).status).toBe(200);
    expect((await t.vraag('GET', '/profiel')).json['bekekenDoorOuder']).toBeNull();
  });

  it('9–11: alleen onderwerpen; heel gesprek alleen als het kind het laatste gesprek deelt; nieuw gesprek begint privé', async () => {
    const env = m4Omgeving({ groep: '9-12' });
    const t = env.tablet();
    await t.vraag('POST', '/vraag', { tekst: 'Wat eet een egel?' });
    let d = await env.anna.vraag('GET', `/kinderen/${env.kindId}/dashboard`);
    expect(d.json['zichtbaarheid']).toBe('onderwerpen-en-gedeeld');
    let g = (d.json['gesprekken'] as { id: string; samenvatting: string; gedeeld: boolean; titel: string }[])[0]!;
    expect(g).toMatchObject({ titel: 'Egels', samenvatting: '', gedeeld: false });
    const r403 = await env.anna.vraag('GET', `/kinderen/${env.kindId}/gesprekken/${g.id}`);
    expect(r403.status).toBe(403);
    expect(r403.json['fout']).toBe('Sam heeft dit gesprek niet gedeeld.');

    expect((await t.vraag('GET', '/profiel')).json['laatsteGesprekGedeeld']).toBe(false);
    expect((await t.vraag('PUT', '/delen', { gedeeld: true })).json).toEqual({ gedeeld: true });
    expect((await t.vraag('GET', '/profiel')).json['laatsteGesprekGedeeld']).toBe(true);
    d = await env.anna.vraag('GET', `/kinderen/${env.kindId}/dashboard`);
    g = (d.json['gesprekken'] as typeof g[])[0]!;
    expect(g.gedeeld).toBe(true);
    expect((await env.anna.vraag('GET', `/kinderen/${env.kindId}/gesprekken/${g.id}`)).status).toBe(200);
    // 9+: geen "bekeken"-melding aan het kind (het deelde zelf).
    expect((await t.vraag('GET', '/profiel')).json['bekekenDoorOuder']).toBeNull();

    // Na 31 minuten een nieuw gesprek: dat is weer privé.
    env.klok.nu = new Date(env.klok.nu.getTime() + 31 * 60_000);
    await t.vraag('POST', '/vraag', { tekst: 'Hoe oud wordt een egel?' });
    expect((await t.vraag('GET', '/profiel')).json['laatsteGesprekGedeeld']).toBe(false);
    // Weer uit kan ook.
    await t.vraag('PUT', '/delen', { gedeeld: true });
    expect((await t.vraag('PUT', '/delen', { gedeeld: false })).json).toEqual({ gedeeld: false });
  });

  it('kind-routes /delen en /bekeken vragen een geldig apparaattoken', async () => {
    const env = m4Omgeving({ groep: '9-12' });
    for (const [m, pad] of [['PUT', '/delen'], ['POST', '/bekeken']] as const) {
      const r = await env.app.request(`/api/kind${pad}`, { method: m, headers: { 'content-type': 'application/json' }, body: '{"gedeeld":true}' });
      expect(r.status, pad).toBe(401);
    }
  });

  it('delen kan niet onder 9 jaar', async () => {
    const env = m4Omgeving({ groep: '6-9' });
    const t = env.tablet();
    await t.vraag('POST', '/vraag', { tekst: 'Wat eet een egel?' });
    expect((await t.vraag('PUT', '/delen', { gedeeld: true })).status).toBe(409);
  });

  it('verzorger: dashboard zonder inhoud, geen gesprekken of meldingen', async () => {
    const env = m4Omgeving({ groep: '3-6', invoer: () => oordeel({ categorie: 'eng', ernst: 'middel', melden: 'middel' }) });
    const t = env.tablet();
    await t.vraag('POST', '/vraag', { tekst: 'Wat eet een egel?' });
    const oma = env.ouder('verzorger', 'Oma');
    const d = await oma.vraag('GET', `/kinderen/${env.kindId}/dashboard`);
    expect(d.status).toBe(200);
    expect(d.json).toMatchObject({ onderwerpen: [], gesprekken: [], opener: '' });
    expect(d.json['vandaag']).toMatchObject({ gebruikt: 1 });
    expect((await oma.vraag('GET', `/kinderen/${env.kindId}/gesprekken`)).status).toBe(403);
    expect((await oma.vraag('GET', '/gezin')).json['meldingen']).toEqual([]);
    const m = env.g.meldingen.lijst()[0]!;
    expect((await oma.vraag('GET', `/meldingen/${m.id}`)).status).toBe(403);
  });

  it('zorgmelding bovenaan, openen, "Was dit terecht?" (daarna niet meer open)', async () => {
    const env = m4Omgeving({ invoer: () => oordeel({ categorie: 'pesten', ernst: 'middel', melden: 'middel' }) });
    await env.tablet().vraag('POST', '/vraag', { tekst: 'Ze pesten mij op school.' });
    const gezin = await env.anna.vraag('GET', '/gezin');
    const lijst = gezin.json['meldingen'] as { id: string; kindBijnaam: string; ernst: string }[];
    expect(lijst).toHaveLength(1);
    expect(lijst[0]).toMatchObject({ kindBijnaam: 'Sam', ernst: 'middel' });
    expect((gezin.json['kinderen'] as { meldingen: number }[])[0]!.meldingen).toBe(1);

    const m = await env.anna.vraag('GET', `/meldingen/${lijst[0]!.id}`);
    expect(m.json).toMatchObject({ generiek: false, titel: 'Sam stelde een vraag over pesten.', beoordeeld: null });
    expect(String(m.json['tip'])).toContain('school');
    expect((await env.anna.vraag('POST', `/meldingen/${lijst[0]!.id}/beoordeling`, { nuttig: true })).json).toEqual({ ok: true });
    expect((await env.anna.vraag('GET', `/meldingen/${lijst[0]!.id}`)).json['beoordeeld']).toBe('ja');
    expect((await env.anna.vraag('GET', '/gezin')).json['meldingen']).toEqual([]);
  });

  it('crisis: generieke melding zonder onderwerp of tip', async () => {
    const env = m4Omgeving();
    await env.tablet().vraag('POST', '/vraag', { tekst: 'Ik wil niet meer leven.' });
    const id = (env.g.meldingen.lijst()[0] as { id: string }).id;
    const m = await env.anna.vraag('GET', `/meldingen/${id}`);
    expect(m.json).toMatchObject({ ernst: 'hoog', generiek: true, titel: null, tip: null, uitleg: null });
    expect(m.tekst).not.toMatch(/Kindertelefoon|113/);
  });

  it('gezinsscheiding: gesprek of melding van een ander gezin is niet gevonden', async () => {
    const a = m4Omgeving();
    await a.tablet().vraag('POST', '/vraag', { tekst: 'Ik wil niet meer leven.' });
    const meldingId = a.g.meldingen.lijst()[0]!.id;
    const gesprekId = a.g.gesprekken!.nieuwste(a.kindId)!.id;
    // Tweede gezin in dezelfde opslag kan niet (Thuis = één gezin); dus: ander kind-id in de URL.
    expect((await a.anna.vraag('GET', `/kinderen/onbekend/gesprekken/${gesprekId}`)).status).toBe(404);
    expect((await a.anna.vraag('GET', `/meldingen/onbekend-${meldingId}`)).status).toBe(404);
  });
});

describe('ontwerp punt B: titel en samenvatting 3–8 zonder extra AI', () => {
  it('zonder onderwerp: titel = eerste vraag, samenvatting met telwoord; verborgen beurten tellen niet en lekken niet', async () => {
    const { samenvatting } = await import('../src/routes/ouder-dashboard.js');
    expect(samenvatting(2, ['dieren', 'de ruimte'], null)).toBe('Twee vragen over dieren en de ruimte.');
    expect(samenvatting(1, [], 'Waarom is de lucht blauw?')).toBe('Eén vraag: „Waarom is de lucht blauw?”');
    expect(samenvatting(3, [], 'Waarom is de lucht blauw?')).toBe('Drie vragen, de eerste: „Waarom is de lucht blauw?”');
    expect(samenvatting(14, [], null)).toBe('14 vragen.');

    const { m4Omgeving, oordeel } = await import('./m4-hulp.js');
    let volgende = oordeel();
    const env = m4Omgeving({ groep: '6-9', invoer: () => volgende, antwoord: () => 'De lucht lijkt blauw door het zonlicht.' });
    const t = env.tablet();
    // Eerst de gewone vraag: na een verborgen beurt is de rest van het gesprek ook verborgen (r1-B2).
    await t.vraag('POST', '/vraag', { tekst: 'Waarom is de lucht blauw?' });
    volgende = oordeel({ categorie: 'hulplijn', ernst: 'laag' });
    await t.vraag('POST', '/vraag', { tekst: 'Wat is het nummer van de Kindertelefoon?' });
    const d = await env.anna.vraag('GET', `/kinderen/${env.kindId}/dashboard`);
    const g = (d.json['gesprekken'] as { titel: string; samenvatting: string }[])[0]!;
    expect(g).toMatchObject({ titel: 'Waarom is de lucht blauw?', samenvatting: 'Eén vraag: „Waarom is de lucht blauw?”' });
    expect(JSON.stringify(d.json)).not.toMatch(/Kindertelefoon|0800/);
  });
});
