import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';

// Entree: de schermen vóór het inloggen (welkom, inloggen, inloglink, herstel). Bovenaan (breed scherm: links) staat
// de "vragenlucht": vragen als tekstballonnen in de nachtlucht van de wereld Ruimte, de startwereld van de kind-app
// (web/thema/werelden.ts), met de glanskleuren uit het eigen-kleurenpalet. Bedoeld voor kinderen vanaf een jaar of 10
// en hun ouders: grafisch, geen plaatjesboek. Alleen decoratie: geen gezicht of mascotte (ontwerp §2.7) en verborgen
// voor schermlezers. De inhoud eronder blijft de rustige ouderstijl.

/** De ballonnen: de eerste drie staan ook op een telefoon, de laatste twee alleen op een breed scherm. */
const VRAGEN: readonly { tekst: string; kleur: 'geel' | 'blauw' | 'oranje' | 'groen' | 'roze' }[] = [
  { tekst: 'Waarom is de zee zout?', kleur: 'blauw' },
  { tekst: 'Hoe ontstaat een zwart gat?', kleur: 'geel' },
  { tekst: 'Waarom dromen we?', kleur: 'roze' },
  { tekst: 'Kan een computer denken?', kleur: 'oranje' },
  { tekst: 'Hoe oud is het heelal?', kleur: 'groen' },
];

/** Sterren: x, y (op een vlak van 600 × 600 dat de lucht vult) en straal. */
const STERREN: readonly (readonly [number, number, number])[] = [
  [40, 70, 2.5], [130, 30, 1.5], [215, 120, 2], [330, 50, 1.5], [420, 150, 2.5], [520, 60, 2], [575, 210, 1.5],
  [70, 250, 1.5], [180, 300, 2.5], [290, 240, 1.5], [380, 330, 2], [480, 290, 1.5], [560, 380, 2.5],
  [30, 420, 2], [140, 470, 1.5], [250, 410, 2], [340, 500, 1.5], [90, 560, 2.5], [220, 570, 1.5], [450, 450, 1.5],
];

// De ballonnen ploppen één keer per paginabezoek op; bij een volgend scherm staan ze er gewoon.
let introGespeeld = false;

function Vragenlucht(): JSX.Element {
  const intro = useRef(!introGespeeld).current;
  useEffect(() => { introGespeeld = true; }, []);
  return (
    <div class={intro ? 'lucht intro' : 'lucht'} aria-hidden="true">
      <svg class="lucht-sterren" viewBox="0 0 600 600" preserveAspectRatio="xMidYMid slice">
        <g fill="#fff" opacity="0.85">
          {STERREN.map(([x, y, r]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={r} />)}
        </g>
      </svg>
      <svg class="lucht-maan" viewBox="0 0 60 60"><circle cx="30" cy="30" r="30" fill="#C4B5FD" opacity="0.5" /></svg>
      <svg class="lucht-planeet" viewBox="0 0 300 220">
        {/* de bovenste helft van de planeet ligt over de ring: zo loopt de ring er achterlangs */}
        <g transform="rotate(-18 150 110)">
          <circle cx="150" cy="110" r="78" fill="#FF8A3D" />
          <path d="M150 188 A78 78 0 0 0 228 110 A100 100 0 0 1 150 188 Z" fill="#B3612B" opacity="0.6" />
          <ellipse cx="150" cy="110" rx="140" ry="26" fill="none" stroke="#FDE68A" stroke-width="7" />
          <path d="M72 110 A78 78 0 0 1 228 110 Z" fill="#FF8A3D" />
        </g>
      </svg>
      {VRAGEN.map((v, i) => (
        <span key={v.tekst} class={`vraag ${v.kleur} v${i + 1}`} style={{ '--i': i }}>{v.tekst}</span>
      ))}
    </div>
  );
}

/** Eén entreescherm: de vragenlucht met daaronder (breed: ernaast) het vel met de inhoud. */
export function Entree(p: { testid: string; children: ComponentChildren }): JSX.Element {
  return (
    <div class="entree">
      <Vragenlucht />
      <div class="entree-vel" data-testid={p.testid}>{p.children}</div>
    </div>
  );
}
