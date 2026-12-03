import type { JSX } from 'preact';
import type { WereldId } from '../../thema/index.ts';

/** Decoratievormen per wereld (port van Main.dc.html). `deco` en `glow` komen uit het palet via CSS-variabelen. */
export function Decoratie({ wereld }: { wereld: WereldId }): JSX.Element {
  const props = { class: 'deco', 'aria-hidden': true as const, width: 1180, height: 820, viewBox: '0 0 1180 820', preserveAspectRatio: 'xMidYMax slice' };
  switch (wereld) {
    case 'ruimte':
      return (
        <svg {...props}>
          <g fill="var(--w-deco)" opacity="0.8">
            {[[90, 150, 3], [210, 90, 2], [330, 210, 2.5], [860, 130, 3], [1010, 240, 2], [140, 560, 2.5], [300, 700, 2], [1090, 520, 3], [760, 740, 2], [560, 80, 2]].map(([x, y, r]) => (
              <circle key={`${x}-${y}`} cx={x} cy={y} r={r} />
            ))}
          </g>
          <circle cx="1050" cy="720" r="110" fill="var(--w-glow)" opacity="0.35" />
          <ellipse cx="1050" cy="720" rx="190" ry="34" fill="none" stroke="var(--w-glow)" stroke-width="6" opacity="0.5" transform="rotate(-18 1050 720)" />
          <circle cx="120" cy="300" r="38" fill="var(--w-glow)" opacity="0.22" />
        </svg>
      );
    case 'zee':
      return (
        <svg {...props}>
          <path d="M0 690 C 150 650 280 730 440 690 S 760 650 900 690 S 1100 730 1180 690 L1180 820 L0 820 Z" fill="var(--w-deco)" opacity="0.55" />
          <path d="M0 740 C 170 710 300 780 470 745 S 800 705 960 745 S 1120 780 1180 750 L1180 820 L0 820 Z" fill="var(--w-deco)" opacity="0.8" />
          <g fill="none" stroke="var(--w-deco)" stroke-width="4">
            <circle cx="120" cy="420" r="18" /><circle cx="160" cy="350" r="10" /><circle cx="1060" cy="380" r="22" /><circle cx="1010" cy="300" r="12" /><circle cx="1090" cy="240" r="7" />
          </g>
        </svg>
      );
    case 'bos':
      return (
        <svg {...props}>
          <g fill="var(--w-deco)">
            <path d="M-20 820 C 40 640 160 600 220 560 C 200 680 120 760 -20 820 Z" />
            <path d="M60 820 C 120 700 230 690 300 660 C 260 760 170 800 60 820 Z" opacity="0.7" />
            <path d="M1200 820 C 1140 650 1030 610 960 580 C 990 700 1070 770 1200 820 Z" />
            <path d="M1200 200 C 1110 190 1050 130 1030 60 C 1110 70 1170 120 1200 200 Z" opacity="0.7" />
          </g>
          <circle cx="1000" cy="170" r="14" fill="var(--w-glow)" opacity="0.7" />
          <circle cx="170" cy="200" r="10" fill="var(--w-glow)" opacity="0.6" />
        </svg>
      );
    case 'zon':
      return (
        <svg {...props}>
          <circle cx="1060" cy="120" r="78" fill="var(--w-deco)" />
          <g stroke="var(--w-deco)" stroke-width="10" stroke-linecap="round"><path d="M1060 10 V-10" /><path d="M940 120 H920" /><path d="M975 35 L960 20" /><path d="M975 205 L960 220" /><path d="M1060 230 V250" /></g>
          <g fill="var(--w-glow)" opacity="0.55">
            <path d="M60 700 a50 50 0 0 1 90 -30 a40 40 0 0 1 70 20 a35 35 0 0 1 10 68 H70 a40 40 0 0 1 -10 -58z" />
            <path d="M880 720 a40 40 0 0 1 72 -24 a32 32 0 0 1 56 16 a28 28 0 0 1 8 54 H888 a32 32 0 0 1 -8 -46z" />
          </g>
        </svg>
      );
    case 'bloemen':
      return (
        <svg {...props}>
          <g fill="var(--w-deco)"><circle cx="110" cy="690" r="30" /><circle cx="160" cy="720" r="30" /><circle cx="145" cy="775" r="30" /><circle cx="80" cy="775" r="30" /><circle cx="62" cy="722" r="30" /></g>
          <circle cx="112" cy="735" r="22" fill="var(--w-glow)" />
          <g fill="var(--w-deco)" opacity="0.8"><circle cx="1060" cy="120" r="22" /><circle cx="1094" cy="142" r="22" /><circle cx="1082" cy="180" r="22" /><circle cx="1040" cy="180" r="22" /><circle cx="1028" cy="142" r="22" /></g>
          <circle cx="1061" cy="152" r="16" fill="var(--w-glow)" />
        </svg>
      );
    case 'rustig':
      return (
        <svg {...props}>
          <circle cx="80" cy="760" r="220" fill="var(--w-deco)" opacity="0.6" />
          <circle cx="1120" cy="60" r="180" fill="var(--w-deco)" opacity="0.6" />
        </svg>
      );
  }
}
