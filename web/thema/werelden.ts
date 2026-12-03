// Waarom – thema-data. Bron: ontwerp/thema-tokens.json (niet handmatig afwijken).
// Alleen erasable TypeScript (geen enums), zodat Node 24 dit direct kan draaien.

export type Hex = `#${string}`;

export interface Wereld {
  id: WereldId;
  naam: string;
  /** achtergrond ("lucht") */
  sky: Hex;
  /** grote knop */
  btn: Hex;
  /** accent / ring ("glans") */
  glow: Hex;
  /** decoratievormen */
  deco: Hex;
}

export type WereldId = 'ruimte' | 'zee' | 'bos' | 'zon' | 'bloemen' | 'rustig';

export const WERELDEN: readonly Wereld[] = [
  { id: 'ruimte', naam: 'Ruimte', sky: '#15133A', btn: '#FF8A3D', glow: '#FDE68A', deco: '#FFFFFF' },
  { id: 'zee', naam: 'Zee', sky: '#DDF2FF', btn: '#1660C9', glow: '#8FD3F7', deco: '#9CCFF0' },
  { id: 'bos', naam: 'Bos', sky: '#E6F4E8', btn: '#24804A', glow: '#F7C548', deco: '#A9D6B4' },
  { id: 'zon', naam: 'Zonnig', sky: '#FFF2CC', btn: '#D9480F', glow: '#FFC078', deco: '#FFD166' },
  { id: 'bloemen', naam: 'Bloemen', sky: '#FCE7F1', btn: '#A61E63', glow: '#F7A8CB', deco: '#F3B6D0' },
  { id: 'rustig', naam: 'Rustig', sky: '#F3F0E8', btn: '#4E5866', glow: '#D9D4C7', deco: '#E5DFD2' },
] as const;

/** Eigen-kleurenpaletten. Het eerste vlak van elke rij is de originele kleur van de wereld. */
export const EIGEN_KLEUREN = {
  lucht: ['#0F1B3D', '#2B1846', '#E3F1FF', '#FFF4D6', '#E6F7EC', '#FDE4EF'],
  knop: ['#FF8A3D', '#2563EB', '#16A34A', '#9333EA', '#E11D48', '#FACC15'],
  glans: ['#FDE68A', '#93C5FD', '#86EFAC', '#F9A8D4', '#C4B5FD', '#FFFFFF'],
} as const satisfies Record<string, readonly Hex[]>;

export const KLEUR_REGELS = {
  tekstDonker: '#16181D',
  tekstLicht: '#FFFFFF',
  minContrastKnopOpLucht: 3.0,
  minContrastTekst: 4.5,
  donkereLuchtDrempelLuminantie: 0.2,
  lichteLuchtDrempelVoorCorrectie: 0.35,
} as const;

export const MATEN = {
  tikdoelMinimaalPx: 112,
  ruimteTussenTikdoelenPx: [16, 24],
  microfoonknopPx: 240,
  microfoonRingPx: 300,
  kleurvlakPx: 92,
  wereldKnopWisselaarPx: 88,
  tabletCanvasPx: [1180, 820],
  antwoordTekstPx: 30,
  tekstKind68MinPx: 24,
  tekstKind912MinPx: 20,
} as const;

/** Ouderomgeving: rustig, zakelijk, Inter. */
export const OUDER = {
  achtergrond: '#F6F5F1',
  tekst: '#1C1C1A',
  tekstGedempt: '#5C5B55',
  rand: '#E4E2DA',
  accent: '#2F55D4',
  accentZacht: '#EAEFFD',
  waarschuwingAchtergrond: '#FEF3E2',
  waarschuwingRand: '#F2C78A',
  waarschuwingTekst: '#5A2A04',
  goed: '#1F6B35',
  gevaar: '#9B2C1C',
} as const;
