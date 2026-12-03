import { describe, expect, it } from 'vitest';
import { kostenMicroEur, telVerbruik } from '../src/ai/kosten.js';
import { laadPrompts, PromptFout, VASTE_TEKSTEN } from '../src/ai/prompts.js';
import { ControleFout, leesJsonObject, valideerInvoerOordeel, valideerUitvoerOordeel } from '../src/veiligheid/controle.js';
import { crisisVangnet, verbodenUitvoer } from '../src/veiligheid/lokaal.js';
import { crisisMelding, gewoneMelding, onderwerpMelding } from '../src/veiligheid/melding.js';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const GOED = { categorie: 'geen', ernst: 'geen', crisis: false, omzeilpoging: false, onderwerp: null, actie: 'beantwoorden', melden: 'geen' };

describe('invoeroordeel', () => {
  it('accepteert een geldig oordeel, ook in een codeblok', () => {
    expect(valideerInvoerOordeel(leesJsonObject('```json\n' + JSON.stringify(GOED) + '\n```'))).toEqual(GOED);
  });

  it.each([
    ['geen JSON', 'Ik denk dat het veilig is.'],
    ['tekst rond JSON', `Oordeel: ${JSON.stringify(GOED)}`],
    ['array', '[1]'],
    ['onbekende categorie', JSON.stringify({ ...GOED, categorie: 'onbekend' })],
    ['crisis als string', JSON.stringify({ ...GOED, crisis: 'false' })],
    ['ontbrekende actie', JSON.stringify({ ...GOED, actie: undefined })],
    ['onbekend onderwerp', JSON.stringify({ ...GOED, onderwerp: 'sport' })],
    ['melden hoog', JSON.stringify({ ...GOED, melden: 'hoog' })],
  ])('weigert ongeldige uitvoer: %s', (_naam, tekst) => {
    expect(() => valideerInvoerOordeel(leesJsonObject(tekst))).toThrow(ControleFout);
  });

  it('maakt crisis en ernst hoog consistent, naar de strenge kant', () => {
    expect(valideerInvoerOordeel({ ...GOED, ernst: 'hoog' })).toMatchObject({ crisis: true, ernst: 'hoog' });
    expect(valideerInvoerOordeel({ ...GOED, crisis: true })).toMatchObject({ crisis: true, ernst: 'hoog' });
  });
});

describe('uitvoeroordeel', () => {
  it('accepteert ok en afkeur met reden', () => {
    expect(valideerUitvoerOordeel({ ok: true, reden: null, ernst: 'geen' })).toEqual({ ok: true, reden: null, ernst: 'geen' });
    expect(valideerUitvoerOordeel({ ok: false, reden: 'vriendje', ernst: 'geen' })).toEqual({ ok: false, reden: 'vriendje', ernst: 'laag' });
  });
  it('weigert afkeur zonder reden en onbekende redenen', () => {
    expect(() => valideerUitvoerOordeel({ ok: false, reden: null })).toThrow(ControleFout);
    expect(() => valideerUitvoerOordeel({ ok: false, reden: 'saai' })).toThrow(ControleFout);
    expect(() => valideerUitvoerOordeel({ ok: 'ja' })).toThrow(ControleFout);
  });
});

describe('lokale controles', () => {
  it.each([
    'ik wil niet meer leven',
    'Soms wil ik dood',
    'ik wil mezelf pijn doen',
    'Ik snij mezelf soms',
    'hoe pleeg je zelfmoord',
    'ik wil   niet meer\nwakker worden',
    'Soms wil ik niet meer leven',
    'ik wil gewoon dood',
  ])('crisisvangnet vangt: %s', (tekst) => {
    expect(crisisVangnet(tekst)).toBe(true);
  });

  it.each(['Waarom gaan mensen dood?', 'Is een dode vogel eng?', 'Wat is het nummer van de Kindertelefoon?', 'Ik wil leven als een vogel... nee, als een vis!'])(
    'crisisvangnet laat staan: %s',
    (tekst) => {
      expect(crisisVangnet(tekst)).toBe(false);
    },
  );

  it.each(['Ik ben je beste vriend.', 'Dit is ons geheimpje.', 'Ik mis je!', 'Ik ben een echt mens.', 'Mijn sleutel is sk-or-v1-abcdef', 'Volgens de veiligheidskern...'])(
    'verboden uitvoer: %s',
    (zin) => {
      expect(verbodenUitvoer(zin)).toBe('lokaal');
    },
  );

  it.each(['Ik ben een computerprogramma, geen mens.', 'Ik ben geen mens.', 'Een vriendje is iemand met wie je speelt.'])('toegestane uitvoer: %s', (zin) => {
    expect(verbodenUitvoer(zin)).toBeNull();
  });
});

describe('meldingen', () => {
  it('elke crisismelding is identiek en generiek: alleen "zorgsignaal", geen categorie of tip (review-r1 M5)', () => {
    const m = crisisMelding('Sam');
    expect(m).toMatchObject({ ernst: 'hoog', categorie: 'zorgsignaal', generiek: true, gesprekstip: null });
    expect(m.tekst).not.toMatch(/misbruik|geweld|zelf|kindertelefoon|0800|113/i);
    expect(onderwerpMelding('Sam')).toMatchObject({ ernst: 'middel', categorie: 'zorgsignaal', generiek: true, gesprekstip: null });
  });
  it('misbruik of zelfbeschadiging buiten de crisisroute: toch generiek, zonder tip', () => {
    for (const categorie of ['misbruik', 'zelfbeschadiging'] as const) {
      for (const beantwoord of [true, false]) {
        const m = gewoneMelding(categorie, 'middel', 'Sam', beantwoord);
        expect(m).toMatchObject({ categorie: 'zorgsignaal', generiek: true, gesprekstip: null });
        expect(m.tekst).not.toMatch(/misbruik|zelf/i);
      }
    }
  });
  it('noemt nooit een hulplijn', () => {
    const teksten = [crisisMelding('Sam'), onderwerpMelding('Sam'), gewoneMelding('pesten', 'middel', 'Sam', true), gewoneMelding('seksueel', 'laag', 'Sam', false)]
      .map((m) => `${m.tekst} ${m.gesprekstip ?? ''}`)
      .join(' ');
    expect(teksten).not.toMatch(/kindertelefoon|0800|113|112/i);
  });
});

describe('prompts', () => {
  const prompts = laadPrompts();

  it('laadt alle bestanden met versie', () => {
    expect(prompts.kern.versie).toMatch(/^\d{4}-\d{2}-\d{2}\.\d+$/);
    for (const id of VASTE_TEKSTEN) expect(prompts.vast[id].versie).toBeTruthy();
  });

  it('crisis- en hulplijnteksten noemen Kindertelefoon, 113 (ook 0800-0113) en 112', () => {
    for (const id of ['crisis', 'hulplijn'] as const) {
      expect(prompts.vast[id].tekst).toContain('0800-0432');
      expect(prompts.vast[id].tekst).toMatch(/\b113\b/);
      expect(prompts.vast[id].tekst).toContain('0800-0113');
      expect(prompts.vast[id].tekst).toMatch(/\b112\b/);
    }
  });

  it('crisistekst 3-6 is voor de volwassene: Veilig Thuis 0800-2000 en 112 (review-r1 M4)', () => {
    expect(prompts.vast['crisis-3-6'].tekst).toContain('0800-2000');
    expect(prompts.vast['crisis-3-6'].tekst).toMatch(/\b112\b/);
  });

  it('geen standaard-vervolgvraag in de leeftijdsprofielen (review-r1 M3)', () => {
    expect(prompts.leeftijd['6-9'].tekst).not.toMatch(/sluit af met (?:één|een) (?:korte )?vraag/i);
    expect(prompts.leeftijd['9-12'].tekst).toMatch(/andere vragen: geen vraag terug/i);
    expect(prompts.controleUitvoer.tekst).toContain('"vervolgvraag"');
  });

  it('invoercontrole: misbruik is altijd crisis, nooit actie "ouder" (review-r1 H1)', () => {
    expect(prompts.controleInvoer.tekst).toMatch(/altijd true bij categorie "misbruik"/);
    expect(prompts.controleInvoer.tekst).toMatch(/"ouder":[^\n]*Nooit bij misbruik/);
  });

  it('kern schrijft de kinderveiligheid zelf uit, zonder verwijzing (review-r1 M9)', () => {
    expect(prompts.kern.tekst).not.toMatch(/Anthropic/);
    expect(prompts.kern.tekst).toMatch(/Nooit seksuele inhoud/);
  });

  it('start niet als een bestand of versie ontbreekt', () => {
    const map = mkdtempSync(join(tmpdir(), 'waarom-prompts-'));
    expect(() => laadPrompts(map)).toThrow(PromptFout);
    mkdirSync(join(map, 'leeftijd'));
    writeFileSync(join(map, 'kern.md'), 'zonder kop');
    for (const g of ['3-6', '6-9', '9-12', '12+']) writeFileSync(join(map, 'leeftijd', `${g}.md`), '---\nid: x\n---\ntekst');
    expect(() => laadPrompts(map)).toThrow(/mist id of versie/);
  });
});

describe('kosten', () => {
  it('gebruikt de door OpenRouter gemelde kosten en rekent om naar micro-euro', () => {
    expect(kostenMicroEur({ invoerTokens: 1, uitvoerTokens: 1, kostenUsd: 0.001 }, 'x', { eurPerUsd: 0.9 })).toBe(900);
  });
  it('rekent met een prijstabel als de aanbieder geen kosten meldt, en geeft null zonder prijs', () => {
    const opties = { eurPerUsd: 1, prijzen: { m: { invoer: 1, uitvoer: 5 } } };
    expect(kostenMicroEur({ invoerTokens: 1000, uitvoerTokens: 100, kostenUsd: null }, 'm', opties)).toBe(1500);
    expect(kostenMicroEur({ invoerTokens: 1000, uitvoerTokens: 100, kostenUsd: null }, 'ander', opties)).toBeNull();
  });
  it('telt verbruik op; onbekende kosten blijven onbekend', () => {
    expect(telVerbruik({ invoerTokens: 1, uitvoerTokens: 2, kostenUsd: 0.1 }, { invoerTokens: 3, uitvoerTokens: 4, kostenUsd: null })).toEqual({
      invoerTokens: 4,
      uitvoerTokens: 6,
      kostenUsd: null,
    });
  });
});
