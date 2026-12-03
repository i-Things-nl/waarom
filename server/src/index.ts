/**
 * Startpunt van de Waarom-server. Fail-closed: elke fout tijdens het starten (configuratie,
 * serversleutel, database) stopt het proces met een duidelijke melding en exitcode 1, en een
 * onverwachte fout tijdens het draaien stopt het proces ook (zie `procesbewaking.ts`).
 */
import { join } from 'node:path';
import { serve } from '@hono/node-server';
import { maakApp } from './app.js';
import { leesConfig } from './config.js';
import { zorgVoorServersleutel } from './geheim.js';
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

  const { nieuw } = zorgVoorServersleutel(config.dataMap);
  if (nieuw) logger.info('serversleutel aangemaakt', { bestand: join(config.dataMap, 'secret') });

  const opslag = openSqliteOpslag({ modus: config.modus, bestand: join(config.dataMap, 'waarom.db') });
  const app = maakApp({ config, logger, opslag });

  const server = serve({ fetch: app.fetch, port: config.poort, hostname: config.host }, (adres) => {
    logger.info('Waarom gestart', { versie: VERSIE, modus: config.modus, poort: adres.port });
  });

  const stop = (signaal: string): void => {
    logger.info('Waarom stopt', { signaal });
    server.close(() => {
      opslag.sluit();
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 5000).unref();
  };
  process.once('SIGTERM', () => stop('SIGTERM'));
  process.once('SIGINT', () => stop('SIGINT'));
}

try {
  start();
} catch (fout) {
  process.stderr.write(`${startfoutMelding(fout)}\n`);
  process.exit(1);
}
