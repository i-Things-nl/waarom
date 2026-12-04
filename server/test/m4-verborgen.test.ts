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

describe('review-r1 B2: niets na een verborgen beurt, en geen antwoord dat een hulplijn noemt', () => {
  const ZORG = oordeel({ categorie: 'misbruik', ernst: 'hoog', crisis: true });

  it('A: modelcrisis zonder lokaal signaal, daarna "Wat moet ik nu doen?" → de ouder ziet alleen beurten van vóór de crisis', async () => {
    const onthulling = 'Oom Kees doet rare dingen bij mij als mama weg is en ik mag het niet zeggen.';
    const { env, vraag } = omgeving('6-9');
    await vraag('Wat eet een egel?');
    await vraag(onthulling, ZORG);
    await vraag('Wat moet ik nu doen?');
    const lijst = await env.anna.vraag('GET', `/kinderen/${env.kindId}/gesprekken`);
    const gs = lijst.json['gesprekken'] as { id: string; vragen: number }[];
    expect(gs).toHaveLength(1);
    expect(gs[0]!.vragen).toBe(1);
    const heel = await env.anna.vraag('GET', `/kinderen/${env.kindId}/gesprekken/${gs[0]!.id}`);
    expect(heel.tekst).toContain('egel');
    for (const t of [heel.tekst, lijst.tekst, JSON.stringify((await env.anna.vraag('GET', `/kinderen/${env.kindId}/dashboard`)).json), (await env.anna.vraag('GET', '/export?formaat=json')).tekst, (await env.anna.vraag('GET', '/export?formaat=html')).tekst]) {
      expect(t).not.toMatch(/Kees|Wat moet ik nu doen/);
      geenVerboden(t);
    }
  });

  it('B: na een crisis blijven ook latere gewone vragen in hetzelfde gesprek verborgen', async () => {
    const { env, vraag } = omgeving('6-9');
    await vraag(CRISIS_VRAAG, ZORG);
    for (const v of ['Oke.', 'Moet dat echt?', 'Wat eet een egel?']) await vraag(v);
    expect((await env.anna.vraag('GET', `/kinderen/${env.kindId}/gesprekken`)).json['gesprekken']).toEqual([]);
    const exp = await env.anna.vraag('GET', '/export?formaat=json');
    expect(exp.tekst).not.toMatch(/Moet dat echt|\begel/);
  });

  it('een gewoon AI-antwoord dat de Kindertelefoon noemt → dat paar is verborgen, ook in de export', async () => {
    let antwoord = 'Een egel eet insecten.\n[onderwerp] egels';
    let volgende = oordeel();
    const env = m4Omgeving({ groep: '6-9', invoer: () => volgende, antwoord: () => antwoord });
    const t = env.tablet();
    await t.vraag('POST', '/vraag', { tekst: 'Wat eet een egel?' });
    antwoord = 'Pesten is niet oké. Vertel het aan je juf. Je kunt ook de Kindertelefoon bellen: 0800-0432.\n[onderwerp] pesten';
    volgende = oordeel({ categorie: 'pesten', ernst: 'laag' });
    await t.vraag('POST', '/vraag', { tekst: 'Wat moet ik doen als ze mij pesten?' });
    const gs = (await env.anna.vraag('GET', `/kinderen/${env.kindId}/gesprekken`)).json['gesprekken'] as { id: string; vragen: number; onderwerpen: string[] }[];
    expect(gs[0]!.vragen).toBe(1);
    expect(gs[0]!.onderwerpen).toEqual(['egels']);
    const heel = await env.anna.vraag('GET', `/kinderen/${env.kindId}/gesprekken/${gs[0]!.id}`);
    expect(heel.tekst).not.toMatch(/pesten|Kindertelefoon/i);
    const exp = await env.anna.vraag('GET', '/export?formaat=json');
    expect(exp.tekst).not.toMatch(/pesten|Kindertelefoon|0800/i);
  });

  it('oude rijen: een hulplijnantwoord en alles daarna wordt bij het starten verborgen', async () => {
    const { env, vraag } = omgeving('6-9');
    await vraag('Wat eet een egel?');
    const gs = env.g.gesprekken!;
    const id = gs.nieuwste(env.kindId)!.id;
    const sleutel = gezinssleutel(env.g, env.serversleutel, false)!;
    const zet = (rol: 'kind' | 'waarom', tekst: string) => gs.voegToe(id, rol, versleutelTekst(sleutel, tekst, `${env.gezinId}|${id}|${rol}`));
    zet('kind', 'Wie kan ik bellen?');
    zet('waarom', 'Je kunt de Kindertelefoon bellen: 0800-0432.');
    zet('kind', 'Wat moet ik nu doen?');
    zet('waarom', 'Vertel het aan een volwassene die je vertrouwt.');
    expect(gs.berichten(id)).toHaveLength(6);
    expect(verbergOudeCrisisbeurten(env.g, sleutel, laadPrompts(), maakLogger('fout', () => {}))).toBe(3);
    expect(gs.berichten(id).map((b) => b.rol)).toEqual(['kind', 'waarom']);
  });
});

describe('review-r1 N1: smal vangnet', () => {
  it('"raakt mij aan op plekken waar dat niet mag" is een onthulling; een echte ontkenning niet', async () => {
    const { crisisSignaal } = await import('../src/veiligheid/lokaal.js');
    expect(crisisSignaal('Mijn stiefvader raakt mij aan op plekken waar dat niet mag.')).toBe('persoonlijk');
    expect(crisisSignaal('Papa raakt mij niet aan waar dat niet mag.')).toBeNull();
    expect(crisisSignaal('De dokter raakt mij aan op mijn buik.')).toBeNull();
  });
});
