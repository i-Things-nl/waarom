import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach } from 'vitest';

const mappen: string[] = [];

/** Tijdelijke map die na elke test wordt opgeruimd. */
export function tijdelijkeMap(): string {
  const map = mkdtempSync(join(tmpdir(), 'waarom-test-'));
  mappen.push(map);
  return map;
}

afterEach(() => {
  for (const map of mappen.splice(0)) rmSync(map, { recursive: true, force: true });
});
