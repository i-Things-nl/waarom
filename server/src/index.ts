/**
 * Startpunt van de Waarom-server. Fail-closed: elke fout tijdens het starten (configuratie,
 * serversleutel, database) stopt het proces met een duidelijke melding en exitcode 1, en een
 * onverwachte fout tijdens het draaien stopt het proces ook (zie `procesbewaking.ts`).
 */
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { hashToken, nieuweInstallatiecode } from './auth/tokens.js';
import type { Modus } from './config.js';
import type { Logger } from './logger.js';
import type { Opslag } from './opslag/index.js';
import { serve } from '@hono/node-server';
import { maakApp } from './app.js';
import { leesConfig } from './config.js';
import { zorgVoorServersleutel } from './geheim.js';
import { maakNepKoppeling } from './ai/nep-koppeling.js';
import { maakProductieAi } from './ai/koppeling.js';
import { maakPartnerInstellingen } from './partner/instellingen.js';
import { maakBestandMail } from './meldingen/bestand-mail.js';
import { nepOpenRouterFetch } from './ai/nep-openrouter.js';
import { maakBestandPush } from './meldingen/bestand-push.js';
import { maakBezorger } from './meldingen/bezorging.js';
import { maakSmtpMailer } from './meldingen/smtp.js';
import { maakGraphMailer } from './meldingen/graph-mail.js';
import { maakWebPush, zorgVoorVapid } from './meldingen/web-push.js';
import { planTaken } from './taken/nacht.js';
import { backupTik, backupWacht } from './thuis/backup-taak.js';
import { leesInstallatie, maakHttps } from './thuis/installatie.js';
import { maakTailscale } from './thuis/tailscale.js';
import { bewaakNetwerk } from './thuis/netwerk.js';
import { maakStemmen } from './spraak/piper.js';
import { maakGoogleStem } from './spraak/google.js';
import { maakLogger, type LogVelden } from './logger.js';
import { openSqliteOpslag } from './opslag/index.js';
import { installeerProcesbewaking, startfoutMelding } from './procesbewaking.js';
import { VERSIE } from './versie.js';

// Tot de logger er is: één JSON-regel naar stderr, met alleen de velden (nooit een melding of stack).
let logFout = (bericht: string, velden: LogVelden): void => {
  process.stderr.write(`${JSON.stringify({ tijd: new Date().toISOString(), niveau: 'fout', bericht, ...velden })}\n`);
};
installeerProcesbewaking((bericht, velden) => logFout(bericht, velden));

function start(): void {
  // Alles wat de server aanmaakt (database, sleutel, back-ups) is alleen voor de servergebruiker.
  process.umask(0o077);
  const config = leesConfig(process.env);
  const logger = maakLogger(config.logNiveau);
  logFout = (bericht, velden) => logger.fout(bericht, velden);

  const { sleutel: serversleutel, nieuw } = zorgVoorServersleutel(config.dataMap);
  if (nieuw) logger.info('serversleutel aangemaakt', { bestand: join(config.dataMap, 'secret') });

  const opslag = openSqliteOpslag({ modus: config.modus, bestand: join(config.dataMap, 'waarom.db') });
  const google = config.googleTtsSleutel ? maakGoogleStem(config.googleTtsSleutel, logger, config.googleTtsUrl ? { url: config.googleTtsUrl } : {}) : undefined;
  if (!google) logger.info('geen Google-stemsleutel: de Google-vrouwenstemmen worden Nathalie', {});
  const stemmen = config.piperMap ? maakStemmen(config.piperMap, logger, google) : undefined;
  if (!stemmen?.beschikbaar('nl_NL-pim-medium')) logger.waarschuwing('geen stem gevonden; de app toont dan alleen tekst', { map: config.piperMap ?? '' });
  // QA L-2: de standaardstem (beide tempo's) meteen laden, zodat de eerste zin niet op het model wacht.
  else void stemmen.voorverwarm?.('nl_NL-pim-medium');
  if (config.nepAi) logger.waarschuwing('NEP-AI staat aan: alleen voor tests', {});
  const nep = config.nepAi ? maakNepKoppeling() : undefined;
  // De AI-koppeling per gezin (OpenRouter, sleutel versleuteld in de database).
  // Partner (M7): de beheerder bepaalt welke koppeling en modellen mogen; per aanroep afgedwongen.
  const partnerRegels = opslag.partner ? maakPartnerInstellingen(opslag.partner, serversleutel) : undefined;
  const productie = maakProductieAi({ opslag, serversleutel, logger, ...(nep ? { fetch: nepOpenRouterFetch } : {}), ...(partnerRegels ? { partnerRegels: () => partnerRegels.koppelingen() } : {}) });

  // Meldingen: Web Push (VAPID-sleutels in de datamap) en e-mail als dat is ingesteld.
  const { vapid, nieuw: vapidNieuw } = zorgVoorVapid(config.dataMap);
  if (vapidNieuw) logger.info('VAPID-sleutels aangemaakt', { bestand: join(config.dataMap, 'vapid.json') });
  // Testhaak (e2e): e-mail naar een bestand.
  const e2eMail = process.env['WAAROM_E2E_MAIL_LOG'] && config.nepAi ? maakBestandMail(process.env['WAAROM_E2E_MAIL_LOG']) : undefined;
  const mail =
    e2eMail ??
    (config.mailVia === 'graph' && config.smtpOauth && config.mailVan
      ? maakGraphMailer(config.mailVan, config.smtpOauth)
      : config.smtpUrl && config.mailVan
        ? maakSmtpMailer(config.smtpUrl, config.mailVan, config.smtpOauth)
        : undefined);
  if (!mail) logger.waarschuwing('geen SMTP ingesteld: geen e-mail bij meldingen (wel push en dashboard)', {});
  // Testhaak (e2e): pushberichten naar een bestand in plaats van naar een pushdienst.
  const push = process.env['WAAROM_E2E_PUSH_LOG'] && config.nepAi ? maakBestandPush(process.env['WAAROM_E2E_PUSH_LOG'], vapid.publicKey) : maakWebPush(vapid, config.pushContact);
  // M5: Thuis met Tailscale. Het veilige adres (de origin) maakt de wizard; tot dan localhost.
  const thuis = config.modus === 'thuis';
  let origin = config.origin;
  const vastAdres = config.tailscale ? leesInstallatie(config.dataMap).adres : null;
  if (vastAdres) origin = vastAdres;
  const bezorger = maakBezorger({ opslag, logger, origin: () => origin, nu: () => new Date(), push, pushDiensten: config.pushDiensten, ...(mail ? { mail } : {}) });
  const taken = planTaken({
    opslag,
    logger,
    tijdzone: config.tijdzone,
    nu: () => new Date(),
    serversleutel,
    bezorger,
    tegoedLaag: (id) => productie.tegoedLaag(id),
    ...(thuis
      ? {
          backup: async () => {
            backupTik({ opslag, dataMap: config.dataMap, serversleutel, nu: () => new Date(), tijdzone: config.tijdzone, logger });
            await backupWacht({ opslag, dataMap: config.dataMap, bezorger, nu: () => new Date(), logger });
          },
        }
      : {}),
  });
  void taken.tik();

  const { tekst: installatiecodeTekst, ...code } = installatie(config.modus, config.dataMap, opslag, logger);
  // Het app-object hangt aan de origin (CSRF, WebAuthn, cookies): wordt het adres vastgesteld, dan
  // bouwen we de app opnieuw. Wat in het geheugen stond (open passkey-uitdagingen, remmen) begint dan
  // opnieuw; dat gebeurt alleen tijdens de installatie.
  const https = config.tailscale
    ? maakHttps({
        tailscale: maakTailscale({ socket: config.tailscale.socket, serveMap: config.tailscale.serveMap, poort: config.poort }),
        dataMap: config.dataMap,
        logger,
        opAdres: (adres) => {
          origin = adres;
          app = bouw();
        },
      })
    : undefined;
  if (config.tailscale) {
    logger.info('Tailscale-modus: het LAN krijgt alleen de wizard tot de installatie klaar is', {});
    // QA-B1: na een herstart van de tailscale-container zit de server in een dood netwerk; dan stoppen.
    bewaakNetwerk({ logger, stop: (code) => process.exit(code) });
  }
  const bouw = () => maakApp({
    config: { ...config, origin },
    logger,
    opslag,
    serversleutel,
    bezorger,
    ...(mail ? { mail } : {}),
    ...(stemmen ? { stemmen } : {}),
    ai: nep ? () => nep : (id) => productie.ai(id),
    aiSleutel: (id) => productie.sleutel(id),
    // Testhaak (e2e): de code-wissel van "AI koppelen" zonder echte OpenRouter.
    ...(nep ? { openRouterFetch: nepOpenRouterFetch } : {}),
    ...code,
    ...(thuis
      ? {
          thuis: {
            dataMap: config.dataMap,
            backupPaden: config.backupPaden,
            ...(https ? { https } : {}),
            ...(installatiecodeTekst ? { installatiecodeTekst } : {}),
          },
        }
      : {}),
  });
  let app = bouw();

  const server = serve({ fetch: (req, env) => app.fetch(req, env), port: config.poort, hostname: config.host }, (adres) => {
    logger.info('Waarom gestart', { versie: VERSIE, modus: config.modus, poort: adres.port });
  });

  const stop = (signaal: string): void => {
    logger.info('Waarom stopt', { signaal });
    stemmen?.sluit();
    taken.stop();
    server.close(() => {
      opslag.sluit();
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 5000).unref();
  };
  process.once('SIGTERM', () => stop('SIGTERM'));
  process.once('SIGINT', () => stop('SIGINT'));
}

/**
 * Thuis, nog geen gezin: een eenmalige installatiecode in de datamap. Wie die kan lezen, heeft
 * toegang tot de server zelf en mag de eerste beheerder worden. De code staat nooit in een log.
 */
function installatie(modus: Modus, dataMap: string, opslag: Opslag, logger: Logger) {
  if (modus !== 'thuis' || opslag.gezinnen.aantal() > 0) return {};
  const pad = join(dataMap, 'installatiecode');
  if (!existsSync(pad)) writeFileSync(pad, `${nieuweInstallatiecode()}\n`, { mode: 0o600 });
  logger.info('installatiecode klaar voor de eerste ouder', { bestand: pad });
  return {
    installatiecode: {
      hash: () => (existsSync(pad) ? hashToken(readFileSync(pad, 'utf8').trim()) : undefined),
      gebruikt: () => rmSync(pad, { force: true }),
    },
    /** De code zelf, voor de wizard op het LAN (Tailscale-modus); nooit in een log. */
    tekst: () => (existsSync(pad) && opslag.gezinnen.aantal() === 0 ? readFileSync(pad, 'utf8').trim() : undefined),
  };
}

try {
  start();
} catch (fout) {
  process.stderr.write(`${startfoutMelding(fout)}\n`);
  process.exit(1);
}
