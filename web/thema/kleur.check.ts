// Controle van de kleurlogica. Draaien met:  node web/thema/kleur.check.ts   (Node 24, geen dependencies)
// 1. Pariteit: elke palet-uitvoer is gelijk aan de rekenlogica in ontwerp/Main.dc.html.
// 2. Sweep: alle combinaties lucht x knop x glans per wereld; rapporteert contrastminima.
// dev-build mag dit omzetten naar Vitest; de asserts blijven dezelfde.

import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { WERELDEN, EIGEN_KLEUREN, KLEUR_REGELS } from './werelden.ts';
import { palet, paletStrikt, contrast, lum } from './kleur.ts';
import type { Hex } from './werelden.ts';

// --- 1. pariteit met het prototype ---------------------------------------------------------
const html = readFileSync(new URL('../../ontwerp/Main.dc.html', import.meta.url), 'utf8');
const start = html.indexOf('class Component extends DCLogic');
const eind = html.indexOf('</script>', start);
const src = html.slice(start, eind);
const Proto = new Function('DCLogic', `${src}; return Component;`)(class {});
const proto = new Proto({});

const keuzes = (basis: Hex, lijst: readonly Hex[]): Hex[] => [basis, ...lijst];
let aantal = 0;
let minKnopOpLucht = Infinity;
let minTekst = Infinity;
let minKaartOpLucht = Infinity;
let strMinTekst = Infinity;
let strMinKnop = Infinity;
let strAfwijkend = 0;
const opmerkingen: string[] = [];

for (const w of WERELDEN) {
  for (const sky of keuzes(w.sky, EIGEN_KLEUREN.lucht)) {
    for (const btn of keuzes(w.btn, EIGEN_KLEUREN.knop)) {
      for (const glow of keuzes(w.glow, EIGEN_KLEUREN.glans)) {
        const eigen = { sky, btn, glow };
        const mijn = palet(w, eigen);
        const theirs = proto.palette(w, eigen);
        for (const k of Object.keys(theirs)) {
          assert.equal((mijn as Record<string, unknown>)[k], theirs[k], `${w.id} ${sky}/${btn}/${glow}: ${k}`);
        }
        aantal++;
        // --- 2. sweep ---
        const kn = contrast(mijn.btn, mijn.sky);
        if (kn < minKnopOpLucht) minKnopOpLucht = kn;
        if (kn < KLEUR_REGELS.minContrastKnopOpLucht) {
          opmerkingen.push(`knop/lucht ${kn.toFixed(2)} < 3 bij ${w.id} ${sky}/${btn}/${glow}`);
        }
        for (const [fg, bg] of [
          [mijn.text, mijn.sky],
          [mijn.btnText, mijn.btn],
          [mijn.surfaceText, mijn.surface],
          [mijn.glowSoftText, mijn.glowSoft],
        ] as const) {
          const c = contrast(fg, bg);
          if (c < minTekst) minTekst = c;
        }
        const st = paletStrikt(w, eigen);
        for (const [fg, bg] of [
          [st.text, st.sky],
          [st.btnText, st.btn],
          [st.surfaceText, st.surface],
          [st.glowSoftText, st.glowSoft],
        ] as const) strMinTekst = Math.min(strMinTekst, contrast(fg, bg));
        strMinKnop = Math.min(strMinKnop, contrast(st.btn, st.sky));
        if (st.btn !== mijn.btn || st.glowSoft !== mijn.glowSoft || st.surface !== mijn.surface) strAfwijkend++;
        const ka = contrast(mijn.surface, mijn.sky);
        if (ka < minKaartOpLucht) minKaartOpLucht = ka;
      }
    }
  }
}

console.log(`pariteit: ${aantal} paletten gelijk aan prototype`);
console.log(`min. tekstcontrast (textOn): ${minTekst.toFixed(2)}  (eis >= ${KLEUR_REGELS.minContrastTekst})`);
console.log(`min. knop op lucht na correctie: ${minKnopOpLucht.toFixed(2)}  (eis >= ${KLEUR_REGELS.minContrastKnopOpLucht})`);
console.log(`STRIKT: min. tekstcontrast ${strMinTekst.toFixed(2)}, min. knop op lucht ${strMinKnop.toFixed(2)}, ${strAfwijkend} van ${aantal} paletten wijken af van het prototype`);
console.log(`min. kaart (surface) op lucht: ${minKaartOpLucht.toFixed(2)}  (geen eis in het ontwerp; zie overdracht)`);
console.log(`luminantie ruimte-lucht: ${lum('#15133A').toFixed(4)} (donker < ${KLEUR_REGELS.donkereLuchtDrempelLuminantie})`);
if (opmerkingen.length) {
  console.log(`\n${opmerkingen.length} combinaties waar de correctie de knop NIET boven 3:1 krijgt (eerste 5):`);
  console.log(opmerkingen.slice(0, 5).join('\n'));
}

assert.ok(minTekst >= 4.2, 'prototype: tekstcontrast onder bekend minimum (4,21)');
assert.ok(strMinTekst >= KLEUR_REGELS.minContrastTekst, 'strikt: tekstcontrast < 4,5');
assert.ok(strMinKnop >= KLEUR_REGELS.minContrastKnopOpLucht, 'strikt: knop op lucht < 3');
assert.equal(opmerkingen.length, 0, 'knop haalt 3:1 niet');
console.log('\nOK');
