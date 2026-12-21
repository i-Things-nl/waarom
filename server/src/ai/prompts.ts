/**
 * Laadt de vaste prompts en teksten uit `/prompts` (BOUWPLAN §4, §5). Elk bestand heeft een kop
 * met `id` en `versie`; de versies gaan mee in het resultaat van elke vraag, zodat achteraf te zien
 * is welke instructies golden.
 *
 * Fail-closed: ontbreekt een bestand of een versie, dan start de server niet.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LEEFTIJDSGROEPEN, type Leeftijdsgroep } from '../opslag/types.js';

/** Standaardmap: `<repo>/prompts`, zowel vanuit `server/src/ai` als `server/dist/ai`. */
export const STANDAARD_PROMPTMAP = fileURLToPath(new URL('../../../prompts/', import.meta.url));

export const VASTE_TEKSTEN = [
  'crisis',
  'crisis-3-6',
  'hulplijn',
  'weigeren',
  'ouder',
  'buiten-tijden',
  'niet-vandaag',
  'budget-op',
  'maandbudget-op',
  'koppeling-kwijt',
  'storing',
  'afronding',
  'apparaat-ingetrokken',
  'geen-toestemming',
  'opnieuw',
  'te-lang',
  'crisis-vervolg',
] as const;
export type VasteTekstId = (typeof VASTE_TEKSTEN)[number];

export class PromptFout extends Error {
  override readonly name = 'PromptFout';
}

export interface PromptBestand {
  readonly id: string;
  readonly versie: string;
  readonly tekst: string;
}

export interface Prompts {
  readonly kern: PromptBestand;
  /** Vast slot ná alles wat de ouder kan aanpassen: de kern gaat voor. Niet aan te passen. */
  readonly slot: PromptBestand;
  readonly leeftijd: Readonly<Record<Leeftijdsgroep, PromptBestand>>;
  readonly vast: Readonly<Record<VasteTekstId, PromptBestand>>;
  readonly controleInvoer: PromptBestand;
  readonly controleUitvoer: PromptBestand;
  readonly controleGezinslaag: PromptBestand;
}

function leesBestand(map: string, relatief: string): PromptBestand {
  let inhoud: string;
  try {
    inhoud = readFileSync(join(map, relatief), 'utf8');
  } catch {
    throw new PromptFout(`Promptbestand ontbreekt: prompts/${relatief}`);
  }
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(inhoud.replace(/\r\n/g, '\n'));
  if (!match?.[1] || match[2] === undefined) throw new PromptFout(`prompts/${relatief} mist de kop met id en versie.`);
  const kop = new Map<string, string>();
  for (const regel of match[1].split('\n')) {
    const i = regel.indexOf(':');
    if (i > 0) kop.set(regel.slice(0, i).trim(), regel.slice(i + 1).trim());
  }
  const id = kop.get('id');
  const versie = kop.get('versie');
  if (!id || !versie) throw new PromptFout(`prompts/${relatief} mist id of versie.`);
  const tekst = match[2].trim();
  if (!tekst) throw new PromptFout(`prompts/${relatief} is leeg.`);
  return { id, versie, tekst };
}

export function laadPrompts(map: string = STANDAARD_PROMPTMAP): Prompts {
  const leeftijd = {} as Record<Leeftijdsgroep, PromptBestand>;
  for (const groep of LEEFTIJDSGROEPEN) leeftijd[groep] = leesBestand(map, `leeftijd/${groep}.md`);
  const vast = {} as Record<VasteTekstId, PromptBestand>;
  for (const id of VASTE_TEKSTEN) vast[id] = leesBestand(map, `vast/${id}.md`);
  return {
    kern: leesBestand(map, 'kern.md'),
    slot: leesBestand(map, 'slot.md'),
    leeftijd,
    vast,
    controleInvoer: leesBestand(map, 'controle/invoer.md'),
    controleUitvoer: leesBestand(map, 'controle/uitvoer.md'),
    controleGezinslaag: leesBestand(map, 'controle/gezinslaag.md'),
  };
}

/** Vult `{naam}`-plekken in. Onbekende plekken blijven staan, zodat een fout zichtbaar is in tests. */
export function vulIn(tekst: string, waarden: Readonly<Record<string, string>>): string {
  return tekst.replace(/\{([a-z_]+)\}/g, (geheel, naam: string) => waarden[naam] ?? geheel);
}
