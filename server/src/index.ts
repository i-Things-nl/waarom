/**
 * Startpunt van de Waarom-server. Fail-closed: elke fout tijdens het starten (configuratie,
 * serversleutel, database) stopt het proces met een duidelijke melding en exitcode 1.
 */
import { join } from 'node:path';
import { serve } from '@hono/node-server';
import { maakApp } from './app.js';
import { leesConfig } from './config.js';
import { zorgVoorServersleutel } from './geheim.js';
import { maakLogger } from './logger.js';
import { openSqliteOpslag } from './opslag/index.js';
import { VERSIE } from './versie.js';

function start(): void {
  // Alles wat de server aanmaakt (database, sleutel, back-ups) is alleen voor de servergebruiker.
  process.umask(0o077);
  const config = leesConfig(process.env);
  const logger = maakLogger(config.logNiveau);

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
  const melding = fout instanceof Error ? fout.message : String(fout);
  process.stderr.write(`${melding}\n`);
  process.exit(1);
}
