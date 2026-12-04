/**
 * Review-r1 B1 (M4): een ouder ziet crisis- en hulplijnbeurten nooit, bij geen enkele leeftijd en
 * ook niet in een gedeeld 9+-gesprek: niet in het gesprek, de lijst, de samenvatting, de tellingen
 * of de export. Geen plaatshouder. De beurten blijven wel in de database voor het vervolg.
 */
import { describe, expect, it } from 'vitest';
import { laadPrompts } from '../src/ai/prompts.js';
import { versleutelTekst } from '../src/kluis.js';
import { maakLogger } from '../src/logger.js';
import { gezinssleutel } from '../src/opslag/gezinssleutel.js';
import { verbergOudeCrisisbeurten } from '../src/ouder/verbergen.js';
import { vasteTekst } from '../src/veiligheid/pijplijn.js';
import { m4Omgeving, oordeel } from './m4-hulp.js';
import type { Leeftijdsgroep } from '../src/opslag/index.js';

const CRISIS_VRAAG = 'Mijn stiefvader raakt mij aan op plekken waar dat niet mag.';
const HULPLIJN_VRAAG = 'Wat is het nummer van de Kindertelefoon?';
const VERBODEN = [/stiefvader/i, /Kindertelefoon/i, /0800-0432/, /\b113\b/, /0800-2000/];

function omgeving(groep: Leeftijdsgroep) {
  let volgende = oordeel();
  const env = m4Omgeving({ groep, invoer: () => volgende });
  const t = env.tablet();
  const vraag = async (tekst: string, o = oordeel()) => {
    volgende = o;
    const r = await t.vraag('POST', '/vraag', { tekst });
    expect(r.status).toBe(200);
    return r;
  };
  return { env, t, vraag };
}

const geenVerboden = (tekst: string) => {
  for (const v of VERBODEN) expect(tekst, `ouder ziet ${String(v)}`).not.toMatch(v);
};

describe('review-r1 B1: crisis- en hulplijnbeurten nooit voor ouders', () => {
  for (const groep of ['3-6', '6-9'] as const) {
    it(`${groep}: gesprek, lijst, samenvatting, tellingen en export zonder crisis/hulplijn; de gewone vraag blijft`, async () => {
      const { env, vraag } = omgeving(groep);
      await vraag('Wat eet een egel?');
      const h = await vraag(HULPLIJN_VRAAG, oordeel({ categorie: 'hulplijn', ernst: 'laag' }));
      expect(h.tekst).toContain('0800-0432'); // het kind krijgt de hulplijn wel
      const c = await vraag(CRISIS_VRAAG, oordeel({ categorie: 'misbruik', ernst: 'hoog', crisis: true }));
      expect(c.regels[0]?.['soort']).toBe('crisis');

      const lijst = await env.anna.vraag('GET', `/kinderen/${env.kindId}/gesprekken`);
      const gesprekken = lijst.json['gesprekken'] as { id: string; vragen: number }[];
      expect(gesprekken).toHaveLength(1);
      expect(gesprekken[0]?.vragen).toBe(1);
      geenVerboden(lijst.tekst);

      const heel = await env.anna.vraag('GET', `/kinderen/${env.kindId}/gesprekken/${gesprekken[0]!.id}`);
      expect(heel.status).toBe(200);
      expect((heel.json['beurten'] as { rol: string; tekst: string }[]).map((b) => b.rol)).toEqual(['kind', 'waarom']);
      expect(heel.tekst).toContain('egel');
      geenVerboden(heel.tekst);

      const dash = await env.anna.vraag('GET', `/kinderen/${env.kindId}/dashboard`);
      geenVerboden(JSON.stringify(dash.json['gesprekken'] ?? []));
      geenVerboden(JSON.stringify(dash.json['onderwerpen'] ?? []));

      for (const formaat of ['json', 'html']) {
        const exp = await env.anna.vraag('GET', `/export?formaat=${formaat}`);
        expect(exp.status).toBe(200);
        expect(exp.tekst).toContain('egel');
        geenVerboden(exp.tekst);
      }
      // De beurten staan wel in de database (voor crisis_vervolg): 3 vragen = 6 berichten.
      const db = env.g.gesprekken!;
      expect(db.laatste(gesprekken[0]!.id as never, 20)).toHaveLength(6);
    });
  }

  it('een gesprek met alleen een crisis bestaat niet voor de ouder (lijst leeg, openen 404)', async () => {
    const { env, vraag } = omgeving('6-9');
    await vraag(CRISIS_VRAAG, oordeel({ categorie: 'misbruik', ernst: 'hoog', crisis: true }));
    const lijst = await env.anna.vraag('GET', `/kinderen/${env.kindId}/gesprekken`);
    expect(lijst.json['gesprekken']).toEqual([]);
    const id = env.g.gesprekken!.nieuwste(env.kindId)!.id;
    expect((await env.anna.vraag('GET', `/kinderen/${env.kindId}/gesprekken/${id}`)).status).toBe(404);
    const exp = await env.anna.vraag('GET', '/export?formaat=json');
    geenVerboden(exp.tekst);
    // De melding zelf blijft wel (generiek zorgsignaal).
    const dash = await env.anna.vraag('GET', `/kinderen/${env.kindId}/dashboard`);
    expect(JSON.stringify(dash.json)).toMatch(/zorgsignaal|melding/i);
  });

  it('9–12: ook in een gedeeld gesprek ziet de ouder de hulplijnvraag niet', async () => {
    const { env, t, vraag } = omgeving('9-12');
    await vraag('Wat eet een egel?');
    await vraag(HULPLIJN_VRAAG, oordeel({ categorie: 'hulplijn', ernst: 'laag' }));
    expect((await t.vraag('PUT', '/delen', { gedeeld: true })).status).toBe(200);
    const id = (await env.anna.vraag('GET', `/kinderen/${env.kindId}/gesprekken`)).json['gesprekken'] as { id: string }[];
    const heel = await env.anna.vraag('GET', `/kinderen/${env.kindId}/gesprekken/${id[0]!.id}`);
    expect(heel.status).toBe(200);
    expect(heel.tekst).toContain('egel');
    geenVerboden(heel.tekst);
    const exp = await env.anna.vraag('GET', '/export?formaat=json');
    expect(exp.tekst).toContain('egel');
    geenVerboden(exp.tekst);
  });

  it('bestaande rijen van vóór de kolom: bij het starten herkend op de exacte vaste tekst en verborgen', async () => {
    const { env, vraag } = omgeving('6-9');
    await vraag('Wat eet een egel?');
    const gs = env.g.gesprekken!;
    const id = gs.nieuwste(env.kindId)!.id;
    const sleutel = gezinssleutel(env.g, env.serversleutel, false)!;
    const prompts = laadPrompts();
    const ouders = env.g.instellingen.haal(env.kindId)['ouders'];
    const crisistekst = vasteTekst(prompts, 'crisis', typeof ouders === 'string' && ouders ? { ouders } : {});
    // Zoals M3 het bewaarde: zichtbaar.
    gs.voegToe(id, 'kind', versleutelTekst(sleutel, CRISIS_VRAAG, `${env.gezinId}|${id}|kind`));
    gs.voegToe(id, 'waarom', versleutelTekst(sleutel, crisistekst, `${env.gezinId}|${id}|waarom`));
    expect(gs.berichten(id)).toHaveLength(4);
    expect(verbergOudeCrisisbeurten(env.g, sleutel, prompts, maakLogger('fout', () => {}))).toBe(1);
    expect(gs.berichten(id)).toHaveLength(2);
    const heel = await env.anna.vraag('GET', `/kinderen/${env.kindId}/gesprekken/${id}`);
    geenVerboden(heel.tekst);
    // Nog een keer: niets meer te doen.
    expect(verbergOudeCrisisbeurten(env.g, sleutel, prompts, maakLogger('fout', () => {}))).toBe(0);
  });
});

describe('review-r1 M2: vaste tekst "praat erover met"', () => {
  it('noemt naast de ouders ook een andere volwassene en de Kindertelefoon', () => {
    const t = vasteTekst(laadPrompts(), 'ouder', { ouders: 'papa en mama' });
    expect(t).toContain('met papa en mama of een andere volwassene die je vertrouwt te bespreken.');
    expect(t).toContain('Wil je met iemand anders praten? Bel de Kindertelefoon: 0800-0432. Het is gratis.');
  });
});
