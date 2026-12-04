/**
 * Bewaking (QA-B1, M4): `docker build` brak omdat de web-build een bestand buiten web/ inleest
 * (`?raw`) dat de bouwstage van deploy/Dockerfile niet kopieerde. CI draait geen docker build,
 * dus hier: elk bestand dat web/src van buiten web/ importeert, moet in de bouwstage staan.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(import.meta.dirname, '..', '..');

function bestanden(map: string): string[] {
  return readdirSync(map, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? (e.name === 'node_modules' ? [] : bestanden(join(map, e.name))) : /\.(tsx?|css)$/.test(e.name) ? [join(map, e.name)] : [],
  );
}

/** Paden (t.o.v. de repo) die de COPY-regels van de bouwstage meenemen. */
function bouwstageKopieert(): string[] {
  const df = readFileSync(join(ROOT, 'deploy', 'Dockerfile'), 'utf8');
  const stage = df.slice(df.search(/^FROM .* AS bouw$/m), df.search(/^FROM .* AS afhankelijkheden$/m));
  return [...stage.matchAll(/^COPY (?!--from)(.+)$/gm)].flatMap((m) => m[1]!.trim().split(/\s+/).slice(0, -1));
}

describe('Dockerfile-bouwstage kopieert wat de web-build van buiten web/ leest', () => {
  it('elke import buiten web/ (bijv. prompts/, docs/ via ?raw) staat in een COPY van de bouwstage', () => {
    const kopie = bouwstageKopieert();
    expect(kopie).toContain('web');
    const buiten = new Set<string>();
    for (const f of bestanden(join(ROOT, 'web', 'src'))) {
      for (const m of readFileSync(f, 'utf8').matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]/g)) {
        const doel = relative(ROOT, resolve(dirname(f), m[1]!.replace(/\?.*$/, '')));
        if (!doel.startsWith('web/') && !doel.startsWith('..')) buiten.add(doel);
      }
    }
    expect(buiten.size).toBeGreaterThan(0); // de bewaking ziet echt iets (prompts/vast)
    const gemist = [...buiten].filter((d) => !kopie.some((k) => d === k || d.startsWith(`${k.replace(/\/$/, '')}/`)));
    expect(gemist, `ontbreekt in de bouwstage van deploy/Dockerfile: ${gemist.join(', ')}`).toEqual([]);
    // En .dockerignore mag ze niet wegfilteren (een uitgesloten map heeft een !uitzondering nodig).
    const negeer = readFileSync(join(ROOT, '.dockerignore'), 'utf8').split('\n').map((r) => r.trim()).filter((r) => r && !r.startsWith('#'));
    const weg = [...buiten].filter((d) => {
      let uit = false;
      for (const r of negeer) {
        const neg = r.startsWith('!');
        const p = (neg ? r.slice(1) : r).replace(/^\*\*\//, '').replace(/\/$/, '');
        if (d === p || d.startsWith(`${p}/`)) uit = !neg;
      }
      return uit;
    });
    expect(weg, `.dockerignore sluit uit wat de web-build nodig heeft: ${weg.join(', ')}`).toEqual([]);
  });
});
