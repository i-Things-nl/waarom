import { readFileSync } from 'node:fs';

/** Versie uit `server/package.json` (zelfde relatieve plek vanuit `src/` en `dist/`). */
function leesVersie(): string {
  const pakket: unknown = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  if (typeof pakket === 'object' && pakket !== null && 'version' in pakket && typeof pakket.version === 'string') {
    return pakket.version;
  }
  return 'onbekend';
}

export const VERSIE = leesVersie();
