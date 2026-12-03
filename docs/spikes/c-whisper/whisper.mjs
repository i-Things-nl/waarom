#!/usr/bin/env node
// Spike (c): Whisper via OpenRouter op Nederlandse zinnen.
// Gebruik:
//   node docs/spikes/c-whisper/whisper.mjs <map-met-opnames> [--model openai/whisper-large-v3-turbo,...]
//   node docs/spikes/c-whisper/whisper.mjs --nep        (zonder sleutel, lokale nepserver)
// Opnames heten 01.<ext> … 15.<ext> en volgen de regels in zinnen.txt.
import { readdirSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { leesToegang, startNepServer, transcribeer, wer } from '../lib/openrouter.mjs';

const hier = import.meta.dirname;
const args = process.argv.slice(2);
const nep = args.includes('--nep');
const modelArg = args.indexOf('--model');
const modellen = (modelArg >= 0 ? args[modelArg + 1] : 'openai/whisper-large-v3-turbo').split(',');
const map = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--model');

const zinnen = readFileSync(join(hier, 'zinnen.txt'), 'utf8')
  .split('\n')
  .map((z) => z.trim())
  .filter(Boolean);

let opnames;
let nepServer;
if (nep) {
  // De nepserver "hoort" de verwachte zin; in elke derde zin is het laatste woord fout.
  let teller = 0;
  nepServer = await startNepServer({
    transcriptie: () => {
      const zin = zinnen[teller % zinnen.length];
      teller += 1;
      if (teller % 3 !== 0) return zin;
      const woorden = zin.split(' ');
      woorden[woorden.length - 1] = 'iets?';
      return woorden.join(' ');
    },
  });
  opnames = zinnen.map((tekst, i) => ({ nummer: i + 1, tekst, audio: Buffer.from('nep'), formaat: 'wav' }));
} else {
  if (!map) {
    process.stderr.write('Geef de map met opnames op, of gebruik --nep.\n');
    process.exit(1);
  }
  leesToegang({ nep: false });
  opnames = readdirSync(map)
    .filter((b) => /^\d{2}\.(wav|mp3|m4a|webm|ogg|flac|aac)$/.test(b))
    .sort()
    .map((b) => {
      const nummer = Number(b.slice(0, 2));
      return { nummer, tekst: zinnen[nummer - 1], audio: readFileSync(join(map, b)), formaat: extname(b).slice(1) };
    })
    .filter((o) => o.tekst);
  if (opnames.length === 0) {
    process.stderr.write(`Geen opnames (01.m4a, 02.m4a, …) gevonden in ${map}.\n`);
    process.exit(1);
  }
}

const toegang = leesToegang({ nep, basisUrl: nepServer?.basisUrl });
console.log(`# Spike (c) Whisper — ${new Date().toISOString()}${nep ? ' — NEPSERVER, geen echte meting' : ''}\n`);
try {
  for (const model of modellen) {
    console.log(`## ${model}\n`);
    console.log('| # | Verwacht | Gehoord | WER | ms |');
    console.log('|---|---|---|---|---|');
    let somWer = 0;
    let somMs = 0;
    let kosten = 0;
    for (const o of opnames) {
      const r = await transcribeer(toegang, { audio: o.audio, formaat: o.formaat, model });
      const w = wer(o.tekst, r.tekst);
      somWer += w;
      somMs += r.ms;
      kosten += r.kostenUsd ?? 0;
      console.log(`| ${o.nummer} | ${o.tekst} | ${r.tekst.trim()} | ${(w * 100).toFixed(0)}% | ${Math.round(r.ms)} |`);
    }
    const n = opnames.length;
    console.log(
      `\nGemiddeld: WER ${((somWer / n) * 100).toFixed(1)}%, ${Math.round(somMs / n)} ms per zin, ` +
        `kosten $${kosten.toFixed(5)} voor ${n} zinnen.\n`,
    );
  }
} finally {
  nepServer?.stop();
}
