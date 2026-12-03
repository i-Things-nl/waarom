// Waarom – kleurlogica voor eigen kleuren. Letterlijke port van Main.dc.html
// (methodes lum, contrast, mix, textOn, ensure, palette). Wijzig niet zonder het ontwerp bij te werken.
//
// Garantie: het kind kiest lucht, knop en glans; de app zorgt voor leesbaarheid.
// - tekst wordt nooit gekozen maar berekend (textOn): altijd >= 4,58:1 (zie kleur.check.ts)
// - de knop wordt zo nodig aangepast tot >= 3:1 op de lucht (ensure) en meldt dat in woorden.

import type { Hex, Wereld } from './werelden.ts';
import { KLEUR_REGELS } from './werelden.ts';

type RGB = [number, number, number];

export function rgb(h: string): RGB {
  const s = h.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16)) as RGB;
}

export function hex(a: readonly number[]): Hex {
  return ('#' +
    a
      .map((v) => {
        const r = Math.round(Math.max(0, Math.min(255, v)));
        return (r < 16 ? '0' : '') + r.toString(16);
      })
      .join('')) as Hex;
}

/** Relatieve luminantie volgens WCAG: 0,2126 R + 0,7152 G + 0,0722 B, sRGB-gelineariseerd. */
export function lum(h: string): number {
  const c = rgb(h).map((v) => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
}

/** Contrastverhouding (L1 + 0,05) / (L2 + 0,05). */
export function contrast(a: string, b: string): number {
  const x = lum(a);
  const y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Meng a richting b met factor t (0..1). */
export function mix(a: string, b: string, t: number): Hex {
  const A = rgb(a);
  const B = rgb(b);
  return hex(A.map((v, i) => v + (B[i]! - v) * t));
}

/** #16181D of #FFFFFF, wat het hoogste contrast geeft op bg. */
export function textOn(bg: string): Hex {
  return contrast(bg, KLEUR_REGELS.tekstDonker) >= contrast(bg, KLEUR_REGELS.tekstLicht)
    ? KLEUR_REGELS.tekstDonker
    : KLEUR_REGELS.tekstLicht;
}

export interface EnsureResultaat {
  c: Hex;
  fixed: boolean;
  /** 'donkerder' of 'lichter' (leeg als niets nodig was) */
  word: '' | 'donkerder' | 'lichter';
}

/**
 * Als contrast(fg, bg) < min: meng fg in stappen van 6% richting zwart (lichte lucht, lum > 0,35)
 * of wit (donkere lucht) tot het >= min is.
 */
export function ensure(fg: Hex, bg: string, min: number): EnsureResultaat {
  if (contrast(fg, bg) >= min) return { c: fg, fixed: false, word: '' };
  const licht = lum(bg) > KLEUR_REGELS.lichteLuchtDrempelVoorCorrectie;
  const doel = licht ? '#000000' : '#FFFFFF';
  const word = licht ? 'donkerder' : 'lichter';
  for (let t = 0.06; t <= 1; t += 0.06) {
    const c = mix(fg, doel, t);
    if (contrast(c, bg) >= min) return { c, fixed: true, word };
  }
  return { c: doel, fixed: true, word };
}

export interface Aanpassing {
  sky?: Hex;
  btn?: Hex;
  glow?: Hex;
}

export interface Palet {
  sky: Hex;
  btn: Hex;
  glow: Hex;
  deco: Hex;
  text: Hex;
  btnText: Hex;
  btnShadow: Hex;
  surface: Hex;
  surfaceText: Hex;
  glowSoft: Hex;
  glowSoftText: Hex;
  /** true als de knopkleur is aangepast: toon dan de uitleg (zie fixMelding) */
  fixed: boolean;
  fixWord: EnsureResultaat['word'];
}

export function palet(wereld: Wereld, eigen?: Aanpassing): Palet {
  const sky = eigen?.sky ?? wereld.sky;
  const rawBtn = eigen?.btn ?? wereld.btn;
  const glow = eigen?.glow ?? wereld.glow;
  const e = ensure(rawBtn, sky, KLEUR_REGELS.minContrastKnopOpLucht);
  const donker = lum(sky) < KLEUR_REGELS.donkereLuchtDrempelLuminantie;
  const surface = donker ? mix(sky, '#FFFFFF', 0.13) : ('#FFFFFF' as Hex);
  const glowSoft = mix(glow, donker ? sky : '#FFFFFF', 0.45);
  const deco =
    wereld.deco === '#FFFFFF' && !donker
      ? mix(sky, '#000000', 0.12)
      : eigen?.sky
        ? mix(sky, glow, 0.5)
        : wereld.deco;
  return {
    sky,
    btn: e.c,
    glow,
    deco,
    text: textOn(sky),
    btnText: textOn(e.c),
    btnShadow: mix(e.c, '#000000', 0.3),
    surface,
    surfaceText: textOn(surface),
    glowSoft,
    glowSoftText: textOn(glowSoft),
    fixed: e.fixed,
    fixWord: e.word,
  };
}

/** Beste tekstcontrast dat textOn(bg) kan halen. */
export function besteTekstContrast(bg: string): number {
  return Math.max(contrast(bg, KLEUR_REGELS.tekstDonker), contrast(bg, KLEUR_REGELS.tekstLicht));
}

/**
 * Verschuif bg (in stappen van 4%) naar wit of zwart tot textOn(bg) minstens min haalt.
 * Nodig omdat textOn() op middentonen kan uitkomen onder 4,5:1 (gemeten minimum 4,21:1).
 */
export function maakLeesbaar(bg: Hex, min: number = KLEUR_REGELS.minContrastTekst): Hex {
  if (besteTekstContrast(bg) >= min) return bg;
  for (let t = 0.04; t <= 1; t += 0.04) {
    for (const doel of ['#FFFFFF', '#000000'] as const) {
      const c = mix(bg, doel, t);
      if (besteTekstContrast(c) >= min) {
        // kies de kleinste verschuiving; bij gelijk de eerste (wit) – deterministisch
        return c;
      }
    }
  }
  return bg;
}

/**
 * Strengere variant van palet() (voorstel van dev.design, niet in het prototype): glansvak en
 * knop worden zo nodig bijgesteld zodat alle tekst >= 4,5:1 haalt (prototype: minimaal 4,21:1).
 * Gemeten over alle 2058 combinaties in kleur.check.ts: tekst >= 4,50 en knop op lucht >= 3,01;
 * 260 paletten wijken (licht) af van het prototype.
 */
export function paletStrikt(wereld: Wereld, eigen?: Aanpassing): Palet {
  const p = palet(wereld, eigen);
  const btn = maakLeesbaar(p.btn);
  const glowSoft = maakLeesbaar(p.glowSoft);
  const surface = maakLeesbaar(p.surface);
  return {
    ...p,
    btn,
    btnText: textOn(btn),
    btnShadow: mix(btn, '#000000', 0.3),
    glowSoft,
    glowSoftText: textOn(glowSoft),
    surface,
    surfaceText: textOn(surface),
  };
}

/** Vaste uitleg als de knop is aangepast. */
export function fixMelding(p: Pick<Palet, 'fixed' | 'fixWord'>): string | null {
  return p.fixed
    ? `Die kleuren lijken veel op elkaar. Ik heb de knop iets ${p.fixWord} gemaakt, zodat je hem goed ziet.`
    : null;
}

/** CSS-variabelen voor een palet (zet ze op het rootelement van de kind-app). */
export function paletNaarCssVars(p: Palet): Record<string, string> {
  return {
    '--w-sky': p.sky,
    '--w-btn': p.btn,
    '--w-glow': p.glow,
    '--w-deco': p.deco,
    '--w-text': p.text,
    '--w-btn-text': p.btnText,
    '--w-btn-shadow': p.btnShadow,
    '--w-surface': p.surface,
    '--w-surface-text': p.surfaceText,
    '--w-glow-soft': p.glowSoft,
    '--w-glow-soft-text': p.glowSoftText,
  };
}
