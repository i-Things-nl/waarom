import type { JSX } from 'preact';

type P = { grootte?: number; dikte?: number };
const basis = (g: number, d: number) => ({
  'aria-hidden': true as const,
  width: g,
  height: g,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  'stroke-width': d,
  'stroke-linecap': 'round' as const,
  'stroke-linejoin': 'round' as const,
});

export const Vraagteken = ({ grootte = 34, dikte = 2 }: P): JSX.Element => (
  <svg {...basis(grootte, dikte)}>
    <circle cx="12" cy="12" r="9" />
    <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7" />
    <circle cx="12" cy="17" r=".6" />
  </svg>
);
export const Microfoon = ({ grootte = 104, dikte = 2 }: P): JSX.Element => (
  <svg {...basis(grootte, dikte)}>
    <rect x="9" y="2.5" width="6" height="11.5" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0" />
    <path d="M12 18v3.5" />
  </svg>
);
export const Speaker = ({ grootte = 40, dikte = 2.2 }: P): JSX.Element => (
  <svg {...basis(grootte, dikte)}>
    <path d="M4 9v6h4l5 4V5L8 9H4z" />
    <path d="M16 9a4 4 0 0 1 0 6" />
  </svg>
);
export const Terugpijl = ({ grootte = 40, dikte = 2.2 }: P): JSX.Element => (
  <svg {...basis(grootte, dikte)}>
    <path d="M3 12a9 9 0 1 0 3-6.7" />
    <path d="M3 4v5h5" />
  </svg>
);
export const Vink = ({ grootte = 40, dikte = 2.6 }: P): JSX.Element => (
  <svg {...basis(grootte, dikte)}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);
export const Chevron = ({ grootte = 48, dikte = 2.6 }: P): JSX.Element => (
  <svg {...basis(grootte, dikte)}>
    <path d="M15 5l-7 7 7 7" />
  </svg>
);
export const ChevronRechts = ({ grootte = 44, dikte = 2.6 }: P): JSX.Element => (
  <svg {...basis(grootte, dikte)}>
    <path d="M9 5l7 7-7 7" />
  </svg>
);
export const Oog = ({ grootte = 40, dikte = 2 }: P): JSX.Element => (
  <svg {...basis(grootte, dikte)}>
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);
export const Palet = ({ grootte = 40, dikte = 2 }: P): JSX.Element => (
  <svg {...basis(grootte, dikte)}>
    <path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.9 1.2-1.8-.5-1-.2-2.2 1.2-2.2H17a4 4 0 0 0 4-4c0-5-4-10-9-10z" />
    <circle cx="7.5" cy="11" r="1.2" />
    <circle cx="10" cy="7" r="1.2" />
    <circle cx="15" cy="7.5" r="1.2" />
  </svg>
);
export const Meter = ({ grootte = 40, dikte = 2.2 }: P): JSX.Element => (
  <svg {...basis(grootte, dikte)}>
    <path d="M4 17a8 8 0 1 1 16 0" />
    <path d="M12 17l-4.5-4" />
  </svg>
);
export const Loep = ({ grootte = 40, dikte = 2.2 }: P): JSX.Element => (
  <svg {...basis(grootte, dikte)}>
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-4-4" />
  </svg>
);
export const Stop = ({ grootte = 40, dikte = 2.2 }: P): JSX.Element => (
  <svg {...basis(grootte, dikte)}>
    <rect x="6" y="6" width="12" height="12" rx="2" />
  </svg>
);
export const Monitor = ({ grootte = 44, dikte = 2 }: P): JSX.Element => (
  <svg {...basis(grootte, dikte)}>
    <rect x="3" y="4" width="18" height="12" rx="2" />
    <path d="M8 20h8M12 16v4" />
  </svg>
);
export const Waarschuwing = ({ grootte = 44, dikte = 2 }: P): JSX.Element => (
  <svg {...basis(grootte, dikte)}>
    <path d="M12 3l9 16H3z" />
    <path d="M12 10v4M12 17v.5" />
  </svg>
);
export const Mensen = ({ grootte = 44, dikte = 2 }: P): JSX.Element => (
  <svg {...basis(grootte, dikte)}>
    <circle cx="9" cy="8" r="3" />
    <circle cx="17" cy="9" r="2.4" />
    <path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M14 15.5c.9-.6 1.9-1 3-1 2.5 0 4 2 4 5" />
  </svg>
);
export const Potlood = ({ grootte = 84, dikte = 1.8 }: P): JSX.Element => (
  <svg {...basis(grootte, dikte)}>
    <path d="M14.5 4.5l5 5L9 20H4v-5z" />
    <path d="M12.5 6.5l5 5" />
  </svg>
);
