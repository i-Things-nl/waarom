#!/usr/bin/env node
// Spike (d): Piper met Nederlandse stem; meet de tijd per zin (doel Pi 5: < 1 s per zin).
// Gebruik:
//   node docs/spikes/d-piper/piper.mjs [--stem nl_NL-pim-medium,nl_BE-nathalie-medium] [--map <cache>]
// Downloadt (eenmalig) Piper en de stemmen naar de cachemap, laat Piper warm draaien en voert
// tien zinnen één voor één in, zoals de server dat straks per zin doet.
import { spawn, spawnSync } from 'node:child_process';
import { createWriteStream, existsSync, mkdirSync, statSync } from 'node:fs';
import { arch } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createInterface } from 'node:readline';

const PIPER_VERSIE = '2023.11.14-2';
const STEM_BASIS = 'https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0';
const ZINNEN = [
  'De lucht is blauw omdat zonlicht wordt verstrooid.',
  'Blauw licht botst vaker tegen kleine deeltjes in de lucht.',
  'Daardoor zie je overal om je heen blauw licht.',
  'Bij zonsondergang reist het licht een langere weg.',
  'Dan blijft er meer rood en oranje licht over.',
  'Wat denk jij dat er gebeurt op de maan?',
  'Bijen maken honing van nectar uit bloemen.',
  'Een egel houdt in de winter een lange slaap.',
  'Tranen zijn zout omdat er zout in je lichaam zit.',
  'Vraag het ook eens aan je juf of je ouder.',
];

const args = process.argv.slice(2);
const optie = (naam, standaard) => {
  const i = args.indexOf(naam);
  return i >= 0 && args[i + 1] ? args[i + 1] : standaard;
};
const stemmen = optie('--stem', 'nl_NL-pim-medium,nl_BE-nathalie-medium').split(',');
const cache = optie('--map', join(import.meta.dirname, '.cache'));

const piperArch = { x64: 'x86_64', arm64: 'aarch64' }[arch()];
if (!piperArch) {
  console.error(`Architectuur ${arch()} wordt niet ondersteund (alleen x64 en arm64).`);
  process.exit(1);
}

async function download(url, doel) {
  if (existsSync(doel) && statSync(doel).size > 0) return;
  console.log(`Downloaden: ${url}`);
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`Download mislukt (${res.status}): ${url}`);
  await pipeline(Readable.fromWeb(res.body), createWriteStream(doel));
}

mkdirSync(cache, { recursive: true });
const tar = join(cache, `piper_linux_${piperArch}.tar.gz`);
await download(`https://github.com/rhasspy/piper/releases/download/${PIPER_VERSIE}/piper_linux_${piperArch}.tar.gz`, tar);
const piper = join(cache, 'piper', 'piper');
if (!existsSync(piper)) {
  const uitpakken = spawnSync('tar', ['-xzf', tar, '-C', cache], { stdio: 'inherit' });
  if (uitpakken.status !== 0) throw new Error('Uitpakken van Piper mislukt.');
}

function stemPad(stem) {
  const [taal, spreker, kwaliteit] = [stem.split('-')[0], stem.split('-')[1], stem.split('-')[2]];
  return `${taal.split('_')[0]}/${taal}/${spreker}/${kwaliteit}/${stem}`;
}

const uitvoer = join(cache, 'uitvoer');
mkdirSync(uitvoer, { recursive: true });

console.log(`\n# Spike (d) Piper — ${new Date().toISOString()} — ${arch()}\n`);
for (const stem of stemmen) {
  const model = join(cache, `${stem}.onnx`);
  await download(`${STEM_BASIS}/${stemPad(stem)}.onnx`, model);
  await download(`${STEM_BASIS}/${stemPad(stem)}.onnx.json`, `${model}.json`);

  const proces = spawn(piper, ['--model', model, '--output_dir', join(uitvoer, stem)], {
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  mkdirSync(join(uitvoer, stem), { recursive: true });
  const regels = createInterface({ input: proces.stdout });
  const wachtrij = [];
  regels.on('line', (regel) => wachtrij.shift()?.(regel));
  let stderr = '';
  proces.stderr.on('data', (d) => (stderr += d));

  const tijden = [];
  for (const zin of ZINNEN) {
    const start = performance.now();
    const bestand = await new Promise((klaar, mis) => {
      wachtrij.push(klaar);
      proces.once('exit', (code) => mis(new Error(`Piper stopte (${code}): ${stderr.slice(-500)}`)));
      proces.stdin.write(`${zin}\n`);
    });
    tijden.push({ zin, ms: performance.now() - start, bestand: bestand.trim() });
  }
  proces.stdin.end();

  console.log(`## ${stem}\n`);
  console.log('| Zin | ms |');
  console.log('|---|---|');
  for (const t of tijden) console.log(`| ${t.zin} | ${Math.round(t.ms)} |`);
  const warm = tijden.slice(1).map((t) => t.ms);
  const gemiddeld = warm.reduce((x, y) => x + y, 0) / warm.length;
  // De eerste zin gaat direct na het starten van Piper in, dus die meting bevat ook het laden
  // van het model. De server houdt Piper warm; dan tellen de volgende zinnen.
  console.log(
    `\nEerste zin (inclusief model laden): ${Math.round(tijden[0].ms)} ms. ` +
      `Warm gemiddeld: ${Math.round(gemiddeld)} ms, langzaamste: ${Math.round(Math.max(...warm))} ms. ` +
      'Doel: < 1000 ms per zin.\n',
  );
  console.log(`WAV-bestanden om te beluisteren: ${join(uitvoer, stem)}\n`);
}

