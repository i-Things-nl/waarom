#!/usr/bin/env node
// Spike (e): latentie van de keten "einde praten → eerste voorgelezen zin" (doel < 3 s).
// Gebruik:
//   node docs/spikes/e-latentie/latentie.mjs --audio <opname.m4a> [--model anthropic/claude-haiku-5.5]
//       [--stt openai/whisper-large-v3-turbo] [--rondes 5]
//   node docs/spikes/e-latentie/latentie.mjs --nep     (zonder sleutel, lokale nepserver)
// Piper wordt gebruikt als spike (d) eerst is gedraaid (cache in docs/spikes/d-piper/.cache).
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { leesToegang, startNepServer, streamAntwoord, transcribeer } from '../lib/openrouter.mjs';

const args = process.argv.slice(2);
const optie = (naam, standaard) => {
  const i = args.indexOf(naam);
  return i >= 0 && args[i + 1] ? args[i + 1] : standaard;
};
const nep = args.includes('--nep');
const audioPad = optie('--audio', undefined);
const model = optie('--model', 'anthropic/claude-haiku-5.5');
const sttModel = optie('--stt', 'openai/whisper-large-v3-turbo');
const rondes = Number(optie('--rondes', nep ? '2' : '5'));
const piperMap = join(import.meta.dirname, '..', 'd-piper', '.cache');
const piper = join(piperMap, 'piper', 'piper');
const stem = join(piperMap, 'nl_NL-pim-medium.onnx');

if (!nep && !audioPad) {
  console.error('Geef een opname op met --audio, of gebruik --nep.');
  process.exit(1);
}

const nepServer = nep ? await startNepServer({ transcriptie: () => 'Waarom is de lucht blauw?' }) : undefined;
const toegang = leesToegang({ nep, basisUrl: nepServer?.basisUrl });
const audio = audioPad ? readFileSync(audioPad) : Buffer.from('nep');
const formaat = audioPad ? extname(audioPad).slice(1) : 'wav';

/** Piper als blijvend proces; audio gaat als ruwe PCM naar stdout en blijft in het geheugen. */
function startPiper() {
  if (!existsSync(piper) || !existsSync(stem)) return undefined;
  const proces = spawn(piper, ['--model', stem, '--output-raw'], { stdio: ['pipe', 'pipe', 'ignore'] });
  let wacht;
  proces.stdout.on('data', () => {
    // Eerste bytes audio van deze zin: voorlezen kan beginnen.
    wacht?.();
    wacht = undefined;
  });
  return {
    eersteAudio(zin) {
      return new Promise((klaar) => {
        wacht = klaar;
        proces.stdin.write(`${zin.replace(/\n/g, ' ')}\n`);
      });
    },
    stop: () => proces.stdin.end(),
  };
}

const piperProces = startPiper();
if (piperProces) {
  // Model laden vóór de meting, zoals de server dat bij het starten doet.
  await piperProces.eersteAudio('Hallo.');
}

console.log(
  `# Spike (e) latentie — ${new Date().toISOString()}${nep ? ' — NEPSERVER, geen echte meting' : ''}\n\n` +
    `Antwoordmodel: ${model}; STT: ${sttModel}; Piper: ${piperProces ? 'ja (nl_NL-pim-medium)' : 'nee (draai eerst spike d)'}\n`,
);
console.log('| Ronde | STT | Eerste token (na STT) | Eerste zin (na STT) | Piper eerste audio | Totaal tot eerste audio |');
console.log('|---|---|---|---|---|---|');

const totalen = [];
try {
  for (let ronde = 1; ronde <= rondes; ronde++) {
    const t0 = performance.now();
    const stt = await transcribeer(toegang, { audio, formaat, model: sttModel });
    const naStt = performance.now();
    let tts;
    let totaal;
    const antwoord = await streamAntwoord(toegang, {
      model,
      berichten: [
        {
          role: 'system',
          content:
            'Je bent een computerprogramma dat vragen van kinderen van 6 tot 9 jaar beantwoordt. ' +
            'Antwoord in het Nederlands, kort en eenvoudig, in hooguit drie korte zinnen.',
        },
        { role: 'user', content: stt.tekst },
      ],
      opZin: async (zin) => {
        if (totaal !== undefined) return;
        if (piperProces) {
          const voorTts = performance.now();
          await piperProces.eersteAudio(zin);
          tts = performance.now() - voorTts;
        }
        totaal = performance.now() - t0;
      },
    });
    totalen.push(totaal ?? performance.now() - t0);
    const r = (x) => (x === null || x === undefined ? '—' : `${Math.round(x)} ms`);
    console.log(
      `| ${ronde} | ${r(naStt - t0)} | ${r(antwoord.eersteToken)} | ${r(antwoord.eersteZin)} | ${r(tts)} | ${r(totaal)} |`,
    );
  }
} finally {
  piperProces?.stop();
  nepServer?.stop();
}

const gesorteerd = [...totalen].sort((a, b) => a - b);
const mediaan = gesorteerd[Math.floor(gesorteerd.length / 2)];
console.log(
  `\nMediaan tot eerste audio: ${Math.round(mediaan)} ms; langzaamste: ${Math.round(gesorteerd.at(-1))} ms. ` +
    `Doel: < 3000 ms. ${mediaan < 3000 ? 'Binnen het doel.' : 'BOVEN HET DOEL.'}\n` +
    'Niet meegemeten: uploaden van de opname vanaf de tablet en afspelen op de tablet (meet die in spike a).',
);
