import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig } from '@playwright/test';

// Schermafbeeldingen voor docs/ouderhandleiding.md, gemaakt van onze eigen app tegen de echte server
// (verse datamap, nep-AI, geen netwerk naar buiten). Opnieuw maken: `npm run build && npm run handleiding`.
// Dit is bewust een aparte config: `npm run e2e` draait het niet mee.
process.env['WAAROM_HB_POORT'] ??= execFileSync(
  process.execPath,
  ['-e', "const s=require('node:net').createServer();s.listen(0,'127.0.0.1',()=>{process.stdout.write(String(s.address().port));s.close();})"],
  { encoding: 'utf8' },
).trim();
const POORT = Number(process.env['WAAROM_HB_POORT']);
process.env['WAAROM_HB_DATA_MAP'] ??= mkdtempSync(join(tmpdir(), 'waarom-hb-'));
process.env['WAAROM_HB_BACKUP'] ??= mkdtempSync(join(tmpdir(), 'waarom-hb-backup-'));
const map = process.env['WAAROM_HB_DATA_MAP'];
const backup = process.env['WAAROM_HB_BACKUP'];

export default defineConfig({
  testDir: 'scripts/handleiding',
  testMatch: /.*\.spec\.ts/,
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: { baseURL: `http://localhost:${POORT}` },
  webServer: {
    command: 'node server/dist/index.js',
    url: `http://127.0.0.1:${POORT}/api/gezondheid`,
    reuseExistingServer: false,
    stdout: 'ignore',
    stderr: 'pipe',
    timeout: 30_000,
    env: {
      WAAROM_MODUS: 'thuis',
      WAAROM_POORT: String(POORT),
      WAAROM_HOST: '127.0.0.1',
      WAAROM_DATA_MAP: map,
      WAAROM_WEB_MAP: 'web/dist-test',
      WAAROM_ORIGIN: `http://localhost:${POORT}`,
      WAAROM_BACKUP_PADEN: backup,
      WAAROM_LOGNIVEAU: 'waarschuwing',
      WAAROM_NEP_AI: '1',
    },
  },
});
