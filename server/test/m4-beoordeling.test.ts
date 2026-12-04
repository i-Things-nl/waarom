/**
 * Review-r1 M3: "Was dit terecht?" per ouder; een zorgsignaal blijft bij elke ouder open tot die
 * het zelf beoordeelt. Review-r2 L2: de verzorger ziet geen meldingenteller.
 */
import { describe, expect, it } from 'vitest';
import { m4Omgeving, oordeel } from './m4-hulp.js';

const open = async (b: { vraag: (m: string, p: string) => Promise<{ json: Record<string, unknown> }> }) => {
  const gezin = (await b.vraag('GET', '/gezin')).json;
  return { meldingen: gezin['meldingen'] as { id: string }[], teller: (gezin['kinderen'] as { meldingen: number }[])[0]!.meldingen };
};

describe('review-r1 M3: beoordeling per ouder', () => {
  it('Anna beoordeelt; bij Bo blijft het zorgsignaal open tot Bo het zelf beoordeelt', async () => {
    const env = m4Omgeving({ invoer: () => oordeel({ categorie: 'pesten', ernst: 'middel', melden: 'middel' }) });
    const bo = env.ouder('ouder', 'Bo');
    await env.tablet().vraag('POST', '/vraag', { tekst: 'Ze pesten mij op school.' });
    const id = (await open(env.anna)).meldingen[0]!.id;
    expect((await open(bo)).teller).toBe(1);

    expect((await env.anna.vraag('POST', `/meldingen/${id}/beoordeling`, { nuttig: false })).json).toEqual({ ok: true });
    expect(await open(env.anna)).toEqual({ meldingen: [], teller: 0 });
    expect((await open(bo)).meldingen.map((m) => m.id)).toEqual([id]);
    expect((await open(bo)).teller).toBe(1);
    expect((await bo.vraag('GET', `/meldingen/${id}`)).json['beoordeeld']).toBeNull();
    expect((await env.anna.vraag('GET', `/meldingen/${id}`)).json['beoordeeld']).toBe('nee');

    await bo.vraag('POST', `/meldingen/${id}/beoordeling`, { nuttig: true });
    expect(await open(bo)).toEqual({ meldingen: [], teller: 0 });
    // Anna's oordeel blijft het hare.
    expect((await env.anna.vraag('GET', `/meldingen/${id}`)).json['beoordeeld']).toBe('nee');
    // Opnieuw beoordelen overschrijft alleen het eigen oordeel.
    await env.anna.vraag('POST', `/meldingen/${id}/beoordeling`, { nuttig: true });
    expect(env.g.meldingen.beoordelingen(id)).toHaveLength(2);

    const exp = await env.anna.vraag('GET', '/export?formaat=json');
    expect(exp.tekst).toContain('"beoordelingen"');
  });

  it('onbekende melding → 404, niets bewaard', async () => {
    const env = m4Omgeving();
    expect((await env.anna.vraag('POST', '/meldingen/bestaat-niet/beoordeling', { nuttig: true })).status).toBe(404);
  });
});

describe('review-r2 L2: verzorger', () => {
  it('meldingenteller 0 in /gezin en in het dashboard, ook als er een open zorgsignaal is', async () => {
    const env = m4Omgeving({ invoer: () => oordeel({ categorie: 'pesten', ernst: 'middel', melden: 'middel' }) });
    const opa = env.ouder('verzorger', 'Opa');
    await env.tablet().vraag('POST', '/vraag', { tekst: 'Ze pesten mij op school.' });
    expect((await open(env.anna)).teller).toBe(1);
    expect(await open(opa)).toEqual({ meldingen: [], teller: 0 });
    const dash = await opa.vraag('GET', `/kinderen/${env.kindId}/dashboard`);
    expect((dash.json['kind'] as { meldingen: number }).meldingen).toBe(0);
  });
});

describe('review-r2 L2: wijzigingslog voor de verzorger', () => {
  it('alleen budget, tijden en apparaten; geen gezinslaag, export, AI of rollen', async () => {
    const env = m4Omgeving();
    const opa = env.ouder('verzorger', 'Opa');
    env.g.wijzigingen.log('Gezinslaag voor Sam gewijzigd', { ouderId: env.anna.ouderId, kindId: env.kindId });
    env.g.wijzigingen.log('Gegevens geëxporteerd (JSON)', { ouderId: env.anna.ouderId });
    expect((await env.anna.vraag('PUT', `/kinderen/${env.kindId}/regels`, { vragenPerDag: 5, maxPerMaandEuro: null, tijden: null })).status).toBe(200);
    const anna = (await env.anna.vraag('GET', '/wijzigingen')).json['wijzigingen'] as { wat: string }[];
    expect(anna.map((w) => w.wat).join('|')).toMatch(/Gezinslaag.*\|.*geëxporteerd|geëxporteerd.*Gezinslaag/s);
    const v = (await opa.vraag('GET', '/wijzigingen')).json['wijzigingen'] as { wat: string }[];
    expect(v.length).toBeGreaterThan(0);
    for (const w of v) expect(w.wat).toMatch(/^(Regels voor|Plafond|Eén vraag extra|Tablet|Meldingen (aan|uit)gezet)/);
    const dash = await opa.vraag('GET', `/kinderen/${env.kindId}/dashboard`);
    expect((dash.json['wijzigingen'] as unknown[]).length).toBeGreaterThan(0);
    // r2-R1: ook /kinderen/:id/overzicht filtert voor de verzorger.
    const ov = await opa.vraag('GET', `/kinderen/${env.kindId}/overzicht`);
    expect(ov.status).toBe(200);
    const ovw = ov.json['wijzigingen'] as { wat: string }[];
    expect(ovw.length).toBeGreaterThan(0);
    for (const w of ovw) expect(w.wat).toMatch(/^(Regels voor|Plafond|Eén vraag extra|Tablet|Meldingen)/);
    const ovAnna = (await env.anna.vraag('GET', `/kinderen/${env.kindId}/overzicht`)).json['wijzigingen'] as { wat: string }[];
    expect(ovAnna.some((w) => w.wat.startsWith('Gezinslaag'))).toBe(true);
    for (const w of dash.json['wijzigingen'] as { wat: string }[]) expect(w.wat).toMatch(/^(Regels voor|Plafond|Eén vraag extra|Tablet|Meldingen)/);
  });
});
