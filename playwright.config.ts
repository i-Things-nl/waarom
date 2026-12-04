import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync } from 'node:fs';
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
// Piper voor de echte stem: WAAROM_PIPER_MAP, anders de spike-cache als die er is (CI zonder Piper: alleen tekst).
const spikePiper = join(import.meta.dirname, 'docs/spikes/d-piper/.cache');
const PIPER = process.env['WAAROM_PIPER_MAP'] ?? (existsSync(join(spikePiper, 'piper', 'piper')) ? spikePiper : undefined);
if (PIPER) process.env['WAAROM_PIPER_MAP'] = PIPER;
// Derde server: de wizard (M5). De echte server serveert /wizard/ pas als dev-build dat in M5 toevoegt; tot dan
// draait de wizard-UI tegen de nep-API via vite preview op de testbouw (web/dist-test, met de nep-API).
process.env['WAAROM_E2E_WIZARD_POORT'] ??= String(60001 + Math.floor(Math.random() * 4000));
const WIZARD_POORT = Number(process.env['WAAROM_E2E_WIZARD_POORT']);
process.env['WAAROM_E2E_WIZARD_URL'] ??= `http://127.0.0.1:${WIZARD_POORT}`;
// Tweede server in partnermodus (M7): alleen daar bestaat /beheer. Aparte poort en datamap.
process.env['WAAROM_E2E_PARTNER_POORT'] ??= String(40001 + Math.floor(Math.random() * 20000));
const PARTNER_POORT = Number(process.env['WAAROM_E2E_PARTNER_POORT']);
process.env['WAAROM_E2E_PARTNER_URL'] ??= `http://127.0.0.1:${PARTNER_POORT}`;
// Elke run een verse datamap, zodat de rooktest ook de eerste start (sleutel, migraties) dekt.
// M7 punt 10: een echte partnerserver met de echte web-build (web/dist), nep-AI, mail en push naar bestanden.
process.env['WAAROM_E2E_PARTNER_ECHT_POORT'] ??= String(30001 + Math.floor(Math.random() * 9000));
const PARTNER_ECHT_POORT = Number(process.env['WAAROM_E2E_PARTNER_ECHT_POORT']);
const partnerEchtMap = process.env['WAAROM_E2E_PARTNER_ECHT_MAP'] ?? mkdtempSync(join(tmpdir(), 'waarom-e2e-partner-echt-'));
process.env['WAAROM_E2E_PARTNER_ECHT_MAP'] = partnerEchtMap;

const dataMap = process.env['WAAROM_E2E_DATA_MAP'] ?? mkdtempSync(join(tmpdir(), 'waarom-e2e-'));
process.env['WAAROM_E2E_DATA_MAP'] = dataMap;

// iPad-viewport met aanraking. WebKit (dichter bij Safari op de iPad) heeft op deze machine een
// systeembibliotheek nodig (libavif16); tot die er is draait de rooktest in Chromium.
// M4: een eigen server voor de ouder-app-e2e (leeg gezin, push en e-mail naar bestanden).
process.env['WAAROM_E2E_M4_POORT'] ??= execFileSync(
  process.execPath,
  ['-e', "const s=require('node:net').createServer();s.listen(0,'127.0.0.1',()=>{process.stdout.write(String(s.address().port));s.close();})"],
  { encoding: 'utf8' },
).trim();
const M4_POORT = Number(process.env['WAAROM_E2E_M4_POORT']);
const m4Map = process.env['WAAROM_E2E_M4_DATA_MAP'] ?? mkdtempSync(join(tmpdir(), 'waarom-e2e-m4-'));
process.env['WAAROM_E2E_M4_DATA_MAP'] = m4Map;

// M5: een verse installatie voor de wizard tegen de echte server (zonder Tailscale: localhost is het veilige adres).
process.env['WAAROM_E2E_M5_POORT'] ??= execFileSync(
  process.execPath,
  ['-e', "const s=require('node:net').createServer();s.listen(0,'127.0.0.1',()=>{process.stdout.write(String(s.address().port));s.close();})"],
  { encoding: 'utf8' },
).trim();
const M5_POORT = Number(process.env['WAAROM_E2E_M5_POORT']);
const m5Map = process.env['WAAROM_E2E_M5_DATA_MAP'] ?? mkdtempSync(join(tmpdir(), 'waarom-e2e-m5-'));
process.env['WAAROM_E2E_M5_DATA_MAP'] = m5Map;
const m5Backup = process.env['WAAROM_E2E_M5_BACKUP'] ?? mkdtempSync(join(tmpdir(), 'waarom-e2e-m5-backup-'));
process.env['WAAROM_E2E_M5_BACKUP'] = m5Backup;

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
  webServer: [
    {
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
      WAAROM_WEB_MAP: 'web/dist-test', // testbouw met de nep-API's (review-r2)
      WAAROM_LOGNIVEAU: 'waarschuwing',
      // M3: nep-AI en nep-spraakherkenning op de server (geen netwerk); de stem is echt als Piper er is.
      WAAROM_NEP_AI: '1',
      ...(PIPER ? { WAAROM_PIPER_MAP: PIPER } : {}),
    },
  },
    {
      command: 'node server/dist/index.js',
      url: `http://127.0.0.1:${M4_POORT}/api/gezondheid`,
      reuseExistingServer: false,
      stdout: 'ignore',
      stderr: 'pipe',
      timeout: 30_000,
      env: {
        WAAROM_MODUS: 'thuis',
        WAAROM_POORT: String(M4_POORT),
        WAAROM_HOST: '127.0.0.1',
        WAAROM_DATA_MAP: m4Map,
        WAAROM_WEB_MAP: 'web/dist-test', // testbouw met de nep-API's (review-r2)
        WAAROM_LOGNIVEAU: 'waarschuwing',
        WAAROM_NEP_AI: '1',
        WAAROM_E2E_PUSH_LOG: join(m4Map, 'push.log'),
        WAAROM_E2E_MAIL_LOG: join(m4Map, 'mail.log'),
      },
    },
    {
      command: 'node server/dist/index.js',
      url: `http://127.0.0.1:${M5_POORT}/api/gezondheid`,
      reuseExistingServer: false,
      stdout: 'ignore',
      stderr: 'pipe',
      timeout: 30_000,
      env: {
        WAAROM_MODUS: 'thuis',
        WAAROM_POORT: String(M5_POORT),
        WAAROM_HOST: '127.0.0.1',
        WAAROM_DATA_MAP: m5Map,
        WAAROM_WEB_MAP: 'web/dist-test',
        WAAROM_ORIGIN: `http://localhost:${M5_POORT}`,
        WAAROM_BACKUP_PADEN: m5Backup,
        WAAROM_LOGNIVEAU: 'waarschuwing',
        WAAROM_NEP_AI: '1',
      },
    },
    {
      command: `npx vite preview --outDir dist-test --host 127.0.0.1 --port ${WIZARD_POORT} --strictPort`,
      cwd: 'web',
      url: `http://127.0.0.1:${WIZARD_POORT}/wizard/`,
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      command: 'node server/dist/index.js',
      url: `http://127.0.0.1:${PARTNER_POORT}/api/gezondheid`,
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        WAAROM_MODUS: 'partner',
        WAAROM_BEHEER_EMAILS: 'beheer@voorbeeld.nl',
        WAAROM_POORT: String(PARTNER_POORT),
        WAAROM_HOST: '127.0.0.1',
        WAAROM_DATA_MAP: mkdtempSync(join(tmpdir(), 'waarom-e2e-partner-')),
        WAAROM_WEB_MAP: 'web/dist-test',
        WAAROM_LOGNIVEAU: 'waarschuwing',
      },
    },
    {
      command: 'node server/dist/index.js',
      url: `http://127.0.0.1:${PARTNER_ECHT_POORT}/api/gezondheid`,
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        WAAROM_MODUS: 'partner',
        WAAROM_BEHEER_EMAILS: 'beheer@voorbeeld.nl',
        WAAROM_POORT: String(PARTNER_ECHT_POORT),
        WAAROM_HOST: '127.0.0.1',
        WAAROM_ORIGIN: `http://localhost:${PARTNER_ECHT_POORT}`,
        WAAROM_DATA_MAP: partnerEchtMap,
        WAAROM_WEB_MAP: 'web/dist',
        WAAROM_LOGNIVEAU: 'waarschuwing',
        WAAROM_NEP_AI: '1',
        WAAROM_E2E_MAIL_LOG: join(partnerEchtMap, 'mail.log'),
        WAAROM_E2E_PUSH_LOG: join(partnerEchtMap, 'push.log'),
      },
    },
  ],
});
