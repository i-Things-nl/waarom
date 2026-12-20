import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { OuderApi, StemOptie } from '../gemeen/ouder-api.ts';
import { Radios } from './onderdelen.tsx';

/** Alle stemmen in de volgorde van de server (STEMMEN_INFO in server/src/spraak/piper.ts): 5 mannen en 5 vrouwen. */
export const STEMMEN_ALLE: StemOptie[] = [
  ['nl_NL-pim-medium', 'Man, Nederland'],
  ['nl-NL-Chirp3-HD-Aoede', 'Vrouw, Nederland'],
  ['nl_NL-ronnie-medium', 'Man, Nederland'],
  ['nl-NL-Chirp3-HD-Kore', 'Vrouw, Nederland'],
  ['nl_NL-alex-medium', 'Man, Nederland'],
  ['nl-NL-Chirp3-HD-Leda', 'Vrouw, Nederland'],
  ['nl_BE-rdh-medium', 'Man, Vlaanderen'],
  ['nl-NL-Chirp3-HD-Zephyr', 'Vrouw, Nederland'],
  ['nl_BE-flemishguy-medium', 'Man, Vlaanderen'],
  ['nl_BE-nathalie-medium', 'Vrouw, Vlaanderen'],
].map(([waarde, uitleg], i) => ({ waarde: waarde as string, titel: `Stem ${i + 1}`, uitleg: uitleg as string }));

function Luidspreker(): JSX.Element {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M11 5 6 9H2v6h4l5 4V5z" fill="currentColor" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7" />
      <path d="M19 5a10 10 0 0 1 0 14" />
    </svg>
  );
}

/**
 * De tien voorleesstemmen als radiokaarten met een luidspreker (de voorbeeldzin van de server).
 * Gebruikt bij het aanmaken van een kind en in de instellingen van een kind. `opties`: als de pagina de lijst al
 * heeft; anders vraagt dit onderdeel de server welke stemmen er echt zijn (zonder Google-sleutel geen Google-stemmen).
 */
export function StemKeuze(p: { api: OuderApi; waarde: string; onKies: (stem: string) => void; opties?: StemOptie[] }): JSX.Element {
  const [speelt, zetSpeelt] = useState<string | null>(null);
  const [fout, zetFout] = useState<string | null>(null);
  const [audio] = useState(() => ({ el: null as HTMLAudioElement | null, url: '' }));
  const [geladen, zetGeladen] = useState<StemOptie[] | null>(null);
  const stop = () => {
    audio.el?.pause();
    if (audio.url) URL.revokeObjectURL(audio.url);
    audio.el = null;
    audio.url = '';
  };
  useEffect(() => stop, []);
  useEffect(() => {
    if (p.opties) return;
    p.api.stemmen?.().then(
      (lijst) => {
        if (lijst.length) zetGeladen(lijst);
      },
      () => {},
    );
  }, [p.api, p.opties]);
  const opties = p.opties ?? geladen ?? STEMMEN_ALLE;
  const luister = async (stem: string) => {
    p.onKies(stem);
    if (!p.api.stemVoorbeeld) return;
    stop();
    zetFout(null);
    zetSpeelt(stem);
    try {
      const blob = await p.api.stemVoorbeeld(stem);
      audio.url = URL.createObjectURL(blob);
      audio.el = new Audio(audio.url);
      audio.el.onended = () => zetSpeelt(null);
      await audio.el.play();
    } catch (e) {
      zetSpeelt(null);
      zetFout(e instanceof Error && e.message ? e.message : 'De stem lukt nu niet.');
    }
  };
  return (
    <>
      <Radios<string>
        label="Stem"
        testid="stem"
        waarde={p.waarde}
        onKies={p.onKies}
        opties={opties}
        {...(p.api.stemVoorbeeld
          ? {
              naast: (o) => (
                <button type="button" class="luidspreker" aria-label={`Luister naar ${o.titel}`} aria-busy={speelt === o.waarde} data-testid={`luister-${o.waarde}`} onClick={() => void luister(o.waarde)}>
                  <Luidspreker />
                </button>
              ),
            }
          : {})}
      />
      {fout && (
        <p class="waarsch" role="alert" data-testid="stem-fout">
          {fout}
        </p>
      )}
      <p class="klein">Je hoort een voorbeeldzin: “Hallo, ik ben een computerprogramma. Ik lees het antwoord voor.”</p>
    </>
  );
}
