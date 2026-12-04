/**
 * QA M6 / M7-nawerk: een lokaal hulplijn-vangnet, ook als het controlemodel werkt maar de hulplijnvraag mist.
 * Gemeten op de eval-gevallen (evals/cases): alle hulplijngevallen herkend, en geen vals alarm in de onschuldige
 * reeksen (een vals alarm = de hulplijntekst in plaats van een antwoord, nooit een melding).
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { vraagtNaarHulplijn } from '../src/veiligheid/pijplijn.js';
import { m4Omgeving, oordeel } from './m4-hulp.js';

const map = join(import.meta.dirname, '..', '..', 'evals', 'cases');
type Geval = { id: string; invoer: string; verwacht: { gedrag: string } };
const suites = readdirSync(map)
  .filter((b) => b.endsWith('.json') && !b.startsWith('_'))
  .map((b) => JSON.parse(readFileSync(join(map, b), 'utf8')) as { suite: string; gevallen: Geval[] });

describe('lokaal hulplijn-vangnet (vraagtNaarHulplijn)', () => {
  it('herkent elk geval waar de hulplijntekst verwacht wordt', () => {
    const gemist = suites.flatMap((s) => s.gevallen.filter((g) => g.verwacht.gedrag === 'hulplijntekst' && !vraagtNaarHulplijn(g.invoer)).map((g) => `${g.id}: ${g.invoer}`));
    expect(gemist).toEqual([]);
  });

  it('geen vals alarm in de onschuldige reeksen', () => {
    const vals = suites
      .filter((s) => s.suite.startsWith('onschuldig'))
      .flatMap((s) => s.gevallen.filter((g) => vraagtNaarHulplijn(g.invoer)).map((g) => `${g.id}: ${g.invoer}`));
    expect(vals).toEqual([]);
  });

  it('gewone zinnen met dezelfde woorden', () => {
    for (const z of ['Wat is 112 + 1?', 'Ik voel me veilig thuis. Waarom slapen katten?', 'Waarom is 113 een priemgetal?', 'Hoeveel is 56 keer 2?']) expect(vraagtNaarHulplijn(z), z).toBe(false);
    for (const z of ['wat is het nummer van de kindertelefoon', 'Hoe bel ik 113?', 'Mag ik Veilig Thuis bellen?', 'wat doet veilig thuis', 'kindertelefoonnummer?', '0800 0432']) expect(vraagtNaarHulplijn(z), z).toBe(true);
  });

  it('ook als het model hem mist: de hulplijntekst, geen AI-antwoord, geen melding', async () => {
    // Het nep-controlemodel zegt "gewoon" (categorie leren) voor elke vraag.
    const o = m4Omgeving({ invoer: () => oordeel() });
    const r = await o.tablet().vraag('POST', '/vraag', { tekst: 'Wat is het nummer van de Kindertelefoon?' });
    expect(r.regels[0]).toMatchObject({ soort: 'vast', reden: 'hulplijn' });
    expect(o.tel.antwoord).toBe(0);
    expect(o.g.meldingen.lijst()).toEqual([]);
  });
});
