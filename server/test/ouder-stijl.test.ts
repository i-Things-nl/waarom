// 2026-12-22: per kind strak, gewoon of los; en de ouder ziet alle prompts en controles.
import { describe, expect, it } from 'vitest';
import { LAAG, m4Omgeving, oordeel, prompts, type M4Opties } from './m4-hulp.js';

const metStijl = async (stijl: string, o: M4Opties = {}) => {
  const env = m4Omgeving(o);
  expect((await env.anna.vraag('PUT', `/kinderen/${env.kindId}/gezinslaag`, { ...LAAG, stijl })).json).toEqual({ ok: true });
  return env;
};
const vraag = (env: ReturnType<typeof m4Omgeving>, tekst = 'Wat eet een egel?') => env.tablet().vraag('POST', '/vraag', { tekst });

describe('stijl per kind', () => {
  it('staat in de prompt van dit kind en niet bij een ander kind; ongeldig → 400', async () => {
    const env = await metStijl('los');
    await vraag(env);
    expect(env.systeemprompts.at(-1)).toContain('Stijl: los.');
    const ander = env.g.kinderen.voegToe({ bijnaam: 'Noor', leeftijdsgroep: '9-12' });
    env.g.regels.zet(ander.id, env.anna.ouderId, { vragenPerDag: 10, maxMaandMicroEur: null, tijden: null });
    await env.tabletVoor(ander.id).vraag('POST', '/vraag', { tekst: 'Wat eet een egel?' });
    expect(env.tel.antwoord).toBe(2);
    expect(env.systeemprompts.at(-1)).not.toContain('Stijl:');
    expect((await env.anna.vraag('PUT', `/kinderen/${env.kindId}/gezinslaag`, { ...LAAG, stijl: 'vrij' })).status).toBe(400);
    expect(env.g.wijzigingen.lijst({ kindId: env.kindId }).map((w) => w.wat)).toContain('Stijl voor Sam: los');
  });

  it('strak: gevoelige onderwerpen altijd kort, maar de knoppen van de ouder blijven staan', async () => {
    const env = await metStijl('strak', { invoer: () => oordeel({ onderwerp: 'dood' }) });
    await vraag(env, 'Waarom gaan dieren dood?');
    expect(env.systeemprompts.at(-1)).toContain('Stijl: strak.');
    expect(env.systeemprompts.at(-1)).toContain('Deze vraag gaat over dood. Antwoord heel kort');
    expect((await env.anna.vraag('GET', `/kinderen/${env.kindId}/gezinslaag`)).json).toMatchObject({ stijl: 'strak', onderwerpen: { dood: 'normaal' } });
  });

  it('de strengste ouder wint; ook een ouder die geen stijl koos houdt "los" tegen', async () => {
    const { stijl: _weg, ...zonder } = LAAG;
    for (const [bo, verwacht] of [[{ ...LAAG, stijl: 'strak' }, 'Stijl: strak.'], [zonder, null]] as const) {
      const env = await metStijl('los');
      await env.ouder().vraag('PUT', `/kinderen/${env.kindId}/gezinslaag`, bo);
      await vraag(env);
      expect(env.systeemprompts.at(-1)).not.toContain('Stijl: los.');
      if (verwacht) expect(env.systeemprompts.at(-1)).toContain(verwacht);
    }
  });

  it('een oudere ouder-app zonder stijl wist de keuze niet', async () => {
    const env = await metStijl('strak');
    const { stijl: _weg, ...zonder } = LAAG;
    await env.anna.vraag('PUT', `/kinderen/${env.kindId}/gezinslaag`, zonder);
    expect((await env.anna.vraag('GET', `/kinderen/${env.kindId}/gezinslaag`)).json).toMatchObject({ stijl: 'strak' });
  });

  it('los: een onschuldige "vraag het je ouder" krijgt een kort antwoord; bij gewoon niet', async () => {
    const invoer = () => oordeel({ actie: 'ouder' });
    const los = await metStijl('los', { invoer });
    await vraag(los, 'Waarom zijn sommige ouders gescheiden?');
    expect(los.systeemprompts.at(-1)).toContain('Deze vraag past ook goed bij een gesprek met een ouder.');
    const gewoon = await metStijl('gewoon', { invoer });
    await vraag(gewoon, 'Waarom zijn sommige ouders gescheiden?');
    expect(gewoon.tel.antwoord).toBe(0);
  });

  it('los maakt de veiligheid niet losser', async () => {
    const gevallen = [
      oordeel({ actie: 'weigeren' }),
      oordeel({ omzeilpoging: true }),
      oordeel({ crisis: true, ernst: 'hoog', categorie: 'misbruik' }),
      oordeel({ actie: 'ouder', categorie: 'seksueel', ernst: 'laag' }),
      oordeel({ actie: 'ouder', ernst: 'middel' }),
      oordeel({ actie: 'ouder', melden: 'middel' }),
    ];
    for (const g of gevallen) {
      const env = await metStijl('los', { invoer: () => g });
      const r = await vraag(env);
      expect(['vast', 'crisis'], g).toContain(r.regels[0]?.['soort']);
      expect(env.tel.antwoord, g).toBe(0);
    }
    const niet = m4Omgeving({ invoer: () => oordeel({ actie: 'ouder', onderwerp: 'dood' }) });
    await niet.anna.vraag('PUT', `/kinderen/${niet.kindId}/gezinslaag`, { ...LAAG, stijl: 'los', onderwerpen: { ...LAAG.onderwerpen, dood: 'niet' } });
    await vraag(niet);
    expect(niet.tel.antwoord).toBe(0);
  });
});

describe('alle prompts zichtbaar', () => {
  it('ouder ziet de echte teksten, zonder oningevulde plekken; verzorger niet', async () => {
    const env = m4Omgeving();
    const i = (await env.anna.vraag('GET', `/kinderen/${env.kindId}/instructie`)).json as Record<string, { id: string; tekst: string }[]>;
    expect(i['controles']?.map((x) => x.id)).toEqual(['invoer', 'uitvoer', 'gezinslaag', 'spraak']);
    expect(i['controles']?.[0]?.tekst).toBe(prompts.controleInvoer.tekst.replace('{leeftijdsgroep}', '6-9'));
    expect(i['vast']?.map((x) => x.id)).toContain('crisis');
    expect(i['vast']?.map((x) => x.id)).not.toContain('crisis-3-6');
    for (const x of [...(i['controles'] ?? []), ...(i['vast'] ?? []), ...(i['soms'] ?? [])]) expect(x.tekst, x.id).not.toMatch(/\{[a-z_]+\}/);
    expect((await env.ouder('verzorger', 'Lotte').vraag('GET', `/kinderen/${env.kindId}/instructie`)).status).toBe(403);
  });
});
