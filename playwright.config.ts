import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defineConfig, devices } from '@playwright/test';

// Willekeurige poort per run (doorgegeven aan de workers via de omgeving), zodat runs in
// verschillende worktrees elkaar niet in de weg zitten. Vast zetten kan met WAAROM_E2E_POORT.
process.env['WAAROM_E2E_POORT'] ??= String(20000 + Math.floor(Math.random() * 20000));
const POORT = Number(process.env['WAAROM_E2E_POORT']);
// Tweede server in partnermodus (M7): alleen daar bestaat /beheer. Aparte poort en datamap.
process.env['WAAROM_E2E_PARTNER_POORT'] ??= String(40001 + Math.floor(Math.random() * 20000));
const PARTNER_POORT = Number(process.env['WAAROM_E2E_PARTNER_POORT']);
process.env['WAAROM_E2E_PARTNER_URL'] ??= `http://127.0.0.1:${PARTNER_POORT}`;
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
  projects: [{ name: 'ipad', use: { ...iPad, browserName: 'chromium' } }],
  webServer: [
    {
      command: 'node server/dist/index.js',
      url: `http://127.0.0.1:${POORT}/api/gezondheid`,
      reuseExistingServer: false,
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
    {
      command: 'node server/dist/index.js',
      url: `http://127.0.0.1:${PARTNER_POORT}/api/gezondheid`,
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        WAAROM_MODUS: 'partner',
        WAAROM_POORT: String(PARTNER_POORT),
        WAAROM_HOST: '127.0.0.1',
        WAAROM_DATA_MAP: mkdtempSync(join(tmpdir(), 'waarom-e2e-partner-')),
        WAAROM_WEB_MAP: 'web/dist',
        WAAROM_LOGNIVEAU: 'waarschuwing',
      },
    },
  ],
});
