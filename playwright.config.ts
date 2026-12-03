import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig, devices } from '@playwright/test';

// Een poort die het besturingssysteem nu vrij geeft (listen(0)), doorgegeven aan de workers via de
// omgeving, zodat parallelle runs in andere worktrees niet botsen. De config is synchroon, dus de
// vraag gaat via een kort kindproces. Vast zetten kan met WAAROM_E2E_POORT.
process.env['WAAROM_E2E_POORT'] ??= execFileSync(
  process.execPath,
  ['-e', "const s=require('node:net').createServer();s.listen(0,'127.0.0.1',()=>{process.stdout.write(String(s.address().port));s.close();})"],
  { encoding: 'utf8' },
).trim();
const POORT = Number(process.env['WAAROM_E2E_POORT']);
// Elke run een verse datamap, zodat de rooktest ook de eerste start (sleutel, migraties) dekt.
const dataMap = process.env['WAAROM_E2E_DATA_MAP'] ?? mkdtempSync(join(tmpdir(), 'waarom-e2e-'));
process.env['WAAROM_E2E_DATA_MAP'] = dataMap;

// iPad-viewport met aanraking. WebKit (dichter bij Safari op de iPad) heeft op deze machine een
// systeembibliotheek nodig (libavif16); tot die er is draait de rooktest in Chromium.
const { defaultBrowserType: _webkit, ...iPad } = devices['iPad (gen 7)'];

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: true,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: `http://127.0.0.1:${POORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'ipad',
      use: {
        ...iPad,
        browserName: 'chromium',
      },
    },
  ],
  webServer: {
    command: 'node server/dist/index.js',
    url: `http://127.0.0.1:${POORT}/api/gezondheid`,
    reuseExistingServer: false,
    // Startfouten van de server zichtbaar maken (anders alleen "was not able to start").
    stdout: 'ignore',
    stderr: 'pipe',
    timeout: 30_000,
    env: {
      WAAROM_MODUS: 'thuis',
      WAAROM_POORT: String(POORT),
      WAAROM_HOST: '127.0.0.1',
      WAAROM_DATA_MAP: dataMap,
      WAAROM_WEB_MAP: 'web/dist',
      WAAROM_LOGNIVEAU: 'waarschuwing',
    },
  },
});
