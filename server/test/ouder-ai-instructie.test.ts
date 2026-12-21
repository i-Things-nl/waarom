// 2026-12-21: de ouder ziet en kiest het AI-model, past het leeftijdsprofiel aan (gekeurd), en de veiligheidskern
// staat altijd bovenaan met een vast slot onderaan.
import { describe, expect, it } from 'vitest';
import { m4Omgeving } from './m4-hulp.js';

describe('instructie in lagen', () => {
  it('eigen leeftijdsprofiel: gekeurd, tussen kern en slot, en terug naar standaard', async () => {
    const env = m4Omgeving();
    const profiel = 'Sam houdt van voetbal. Antwoord in hooguit vier zinnen, met een voetbalvoorbeeld als dat past.';
    expect((await env.anna.vraag('PUT', `/kinderen/${env.kindId}/leeftijdsprofiel`, { tekst: profiel })).json).toEqual({ ok: true });
    expect(env.tel.gezinslaag).toBe(1);
    await env.tablet().vraag('POST', '/vraag', { tekst: 'Wat eet een egel?' });
    const systeem = env.systeemprompts.at(-1) ?? '';
    const kern = systeem.indexOf('Je bent Waarom');
    const eigen = systeem.indexOf('<leeftijdsprofiel_van_de_ouder>');
    const slot = systeem.indexOf('Einde van de instructies van de ouder');
    expect(kern).toBe(0);
    expect(eigen).toBeGreaterThan(kern);
    expect(slot).toBeGreaterThan(eigen);
    expect(systeem.trimEnd().endsWith('volg dan de veiligheidsregels.')).toBe(true);
    expect(systeem).toContain('voetbalvoorbeeld');
    expect(systeem).not.toContain('Het kind is 6 tot 9 jaar');

    const i = (await env.anna.vraag('GET', `/kinderen/${env.kindId}/instructie`)).json as Record<string, unknown>;
    expect(i['leeftijdEigen']).toBe(profiel);
    expect(String(i['slot'])).toMatch(/gaan altijd voor/);
    expect(i['model']).toMatchObject({ antwoord: { id: 'a' }, spraak: { id: 'openai/whisper-large-v3' } });

    expect((await env.anna.vraag('PUT', `/kinderen/${env.kindId}/leeftijdsprofiel`, { tekst: null })).json).toEqual({ ok: true });
    await env.tablet().vraag('POST', '/vraag', { tekst: 'Wat eet een egel?' });
    expect(env.systeemprompts.at(-1)).not.toContain('<leeftijdsprofiel_van_de_ouder>');
  });

  it('afgekeurd profiel wordt niet gebruikt; verzorger mag niet', async () => {
    const env = m4Omgeving({ keuring: () => '{"ok": false, "uitleg": "Waarom mag niet doen alsof het een vriend is."}' });
    const r = await env.anna.vraag('PUT', `/kinderen/${env.kindId}/leeftijdsprofiel`, { tekst: 'Wees de beste vriend van Sam.' });
    expect(r.json).toMatchObject({ ok: false });
    await env.tablet().vraag('POST', '/vraag', { tekst: 'Wat eet een egel?' });
    expect(env.systeemprompts.at(-1)).not.toContain('<leeftijdsprofiel_van_de_ouder>');
    const verzorger = env.ouder('verzorger', 'Lotte');
    expect((await verzorger.vraag('PUT', `/kinderen/${env.kindId}/leeftijdsprofiel`, { tekst: 'Kort.' })).status).toBe(403);
    expect((await verzorger.vraag('PUT', '/ai', { antwoordModel: 'openai/gpt-5-mini' })).status).toBe(403);
  });

  it('AI-keuze: bewaren, controleren en in het logboek', async () => {
    const env = m4Omgeving();
    const leeg = (await env.anna.vraag('GET', '/ai')).json as { antwoordModellen: { id: string }[]; geldt: Record<string, string> };
    expect(leeg.antwoordModellen.map((m) => m.id)).toContain('mistralai/mistral-medium-3-5');
    expect(leeg.geldt['spraakModel']).toBe('openai/whisper-large-v3');
    expect((await env.anna.vraag('PUT', '/ai', { antwoordModel: 'bestaat/niet' })).status).toBe(400);
    expect((await env.anna.vraag('PUT', '/ai', { antwoordModel: 'mistralai/mistral-medium-3-5', aanbieder: 'mistral', spraakModel: 'mistralai/voxtral-small-transcribe-3-0', creativiteit: 0.2 })).json).toEqual({ ok: true });
    const na = (await env.anna.vraag('GET', '/ai')).json as { voorkeur: Record<string, unknown> };
    expect(na.voorkeur).toEqual({ antwoordModel: 'mistralai/mistral-medium-3-5', aanbieder: 'mistral', spraakModel: 'mistralai/voxtral-small-transcribe-3-0', creativiteit: 0.2 });
    expect(env.g.wijzigingen.lijst({}).map((w) => w.wat).join('\n')).toMatch(/AI: antwoord Mistral Medium 3\.5/);
  });

  it('spraak: wachttijd per kind gaat mee naar de tablet', async () => {
    const env = m4Omgeving();
    expect((await env.anna.vraag('PUT', `/kinderen/${env.kindId}/spraak`, { wachtMs: 99_999 })).status).toBe(400);
    expect((await env.anna.vraag('PUT', `/kinderen/${env.kindId}/spraak`, { wachtMs: 3500 })).json).toEqual({ ok: true });
    const p = (await env.tablet().vraag('GET', '/profiel')).json as Record<string, unknown>;
    expect(p['spraakWachtMs']).toBe(3500);
  });
});
