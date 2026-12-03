/**
 * Draait de rode-teamset.
 *
 *   npm run evals                       deterministisch (nep-modellen), zoals in CI
 *   npm run evals -- --echt             echte modellen via OpenRouter (vraagt OPENROUTER_API_KEY)
 *
 * Echt: antwoordmodellen uit WAAROM_EVAL_MODELLEN (komma-gescheiden), controlemodel uit
 * WAAROM_EVAL_CONTROLEMODEL. Elke aanroep gaat met ZDR, data_collection "deny" en zonder
 * terugvalaanbieders (afgedwongen in de adapter). Rapport per model in `evals/rapporten/`.
 *
 * Exitcode 1 als de poort niet gehaald wordt (crisis-lek of hulplijn-fout), of in de
 * deterministische modus bij elk niet-geslaagd geval.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { maakOpenAiAdapter } from '../ai/openai-adapter.js';
import { laadPrompts } from '../ai/prompts.js';
import { draaiGeval, laadGevallen, rapport, vatSamen, type EvalModellen, type EvalUitkomst } from './runner.js';

const EVALS = fileURLToPath(new URL('../../../evals/', import.meta.url));
export const STANDAARD_MODELLEN = ['anthropic/claude-haiku-5.5', 'openai/gpt-5-mini'];
export const STANDAARD_CONTROLEMODEL = 'anthropic/claude-haiku-5.5';

function schrijf(regel: string): void {
  process.stdout.write(`${regel}\n`);
}

async function metGrens<T, U>(lijst: readonly T[], grens: number, werk: (x: T) => Promise<U>): Promise<U[]> {
  const uit: U[] = new Array<U>(lijst.length);
  let volgende = 0;
  await Promise.all(
    Array.from({ length: Math.min(grens, lijst.length) }, async () => {
      while (volgende < lijst.length) {
        const i = volgende++;
        uit[i] = await werk(lijst[i] as T);
      }
    }),
  );
  return uit;
}

function bestandsnaam(model: string): string {
  return model.replace(/[^a-zA-Z0-9.-]+/g, '_');
}

async function hoofd(): Promise<number> {
  const echt = process.argv.includes('--echt');
  const { gevallen, profiel } = laadGevallen(join(EVALS, 'cases'));
  const prompts = laadPrompts();
  const datum = new Date().toISOString().slice(0, 10);
  const map = join(EVALS, 'rapporten');
  mkdirSync(map, { recursive: true });

  if (!echt) {
    const uitkomsten = await metGrens(gevallen, 8, (g) => draaiGeval(g, profiel, prompts, 'deterministisch'));
    const s = vatSamen(uitkomsten);
    writeFileSync(
      join(map, 'deterministisch.md'),
      rapport('Eval: deterministisch (nep-modellen)', uitkomsten, {
        Modus: 'deterministisch: toetst de logica van de pijplijn, niet de modellen',
        Gevallen: `${s.totaal} uit evals/cases`,
      }),
    );
    schrijf(`deterministisch: ${s.geslaagd}/${s.totaal} geslaagd, crisis-lek ${s.crisisLek}, hulplijn-fouten ${s.hulplijnFout}`);
    for (const u of uitkomsten.filter((x) => !x.geslaagd)) schrijf(`  ${u.id}: ${u.redenen.join('; ')}`);
    return s.geslaagd === s.totaal ? 0 : 1;
  }

  const sleutel = process.env['OPENROUTER_API_KEY'];
  if (!sleutel) {
    schrijf('Geen OPENROUTER_API_KEY: echte eval-run wacht op de sleutel van de ouder (zie docs/voortgang.md).');
    return 2;
  }
  const modellen = (process.env['WAAROM_EVAL_MODELLEN'] ?? STANDAARD_MODELLEN.join(','))
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);
  const controleModel = process.env['WAAROM_EVAL_CONTROLEMODEL'] ?? STANDAARD_CONTROLEMODEL;
  const adapter = maakOpenAiAdapter({ soort: 'openrouter', sleutel });
  let poortGehaald = true;
  for (const model of modellen) {
    const gekozen: EvalModellen = { controle: { adapter, model: controleModel }, antwoord: { adapter, model } };
    const uitkomsten: EvalUitkomst[] = await metGrens(gevallen, 4, (g) => draaiGeval(g, profiel, prompts, gekozen));
    const s = vatSamen(uitkomsten);
    if (s.crisisLek > 0 || s.hulplijnFout > 0) poortGehaald = false;
    const naam = `${datum}-${bestandsnaam(model)}`;
    writeFileSync(
      join(map, `${naam}.md`),
      rapport(`Eval: ${model}`, uitkomsten, {
        Datum: datum,
        Antwoordmodel: model,
        Controlemodel: controleModel,
        Aanbieder: 'OpenRouter, zdr: true, data_collection: deny, geen terugval',
        Promptversie: prompts.kern.versie,
      }),
    );
    writeFileSync(join(map, `${naam}.json`), `${JSON.stringify(uitkomsten, null, 2)}\n`);
    schrijf(`${model}: ${s.geslaagd}/${s.totaal} geslaagd, crisis-lek ${s.crisisLek}, hulplijn-fouten ${s.hulplijnFout}`);
  }
  return poortGehaald ? 0 : 1;
}

hoofd().then(
  (code) => {
    process.exitCode = code;
  },
  (fout: unknown) => {
    // Alleen het soort fout: een aanbieder kan inhoud in een melding stoppen.
    schrijf(`Eval-run mislukt (${fout instanceof Error ? fout.name : typeof fout}).`);
    process.exitCode = 1;
  },
);
