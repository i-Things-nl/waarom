/**
 * HTTP-app (Hono). Bevat geen globale toestand: alles komt binnen via `AppAfhankelijkheden`,
 * zodat tests de app zonder netwerk kunnen aanroepen met `app.request(...)`.
 */
import { existsSync } from 'node:fs';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { secureHeaders } from 'hono/secure-headers';
import type { Config } from './config.js';
import type { Logger } from './logger.js';
import type { Opslag } from './opslag/index.js';
import { VERSIE } from './versie.js';

export interface AppAfhankelijkheden {
  readonly config: Pick<Config, 'modus' | 'webMap'>;
  readonly logger: Logger;
  readonly opslag: Opslag;
}

/** Webapps per modus. `/beheer` (partnerbeheer, M7) bestaat alleen in partnermodus. */
export function webappsVoorModus(modus: Config['modus']): readonly string[] {
  return modus === 'partner' ? ['kind', 'ouder', 'beheer'] : ['kind', 'ouder'];
}

export function maakApp({ config, logger, opslag }: AppAfhankelijkheden): Hono {
  const app = new Hono();

  // Request-log: methode, pad zonder querystring, status, duur. Nooit body, headers of query.
  app.use('*', async (c, next) => {
    const start = performance.now();
    await next();
    const velden = {
      methode: c.req.method,
      pad: c.req.path,
      status: c.res.status,
      ms: Math.round(performance.now() - start),
    };
    // De healthcheck van Docker loopt elke 30 s; die alleen op debug-niveau loggen.
    if (c.req.path === '/api/gezondheid' && c.res.ok) logger.debug('verzoek', velden);
    else logger.info('verzoek', velden);
  });

  app.use(
    '*',
    secureHeaders({
      referrerPolicy: 'no-referrer',
      crossOriginEmbedderPolicy: false,
      contentSecurityPolicy: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'blob:'],
        mediaSrc: ["'self'", 'blob:'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        frameAncestors: ["'none'"],
        formAction: ["'self'"],
      },
      permissionsPolicy: {
        // De kind-app heeft de microfoon nodig; verder niets.
        microphone: ['self'],
        camera: ['self'],
        geolocation: [],
      },
    }),
  );

  app.use('/api/*', async (c, next) => {
    await next();
    c.header('Cache-Control', 'no-store');
  });

  app.get('/api/gezondheid', (c) => {
    return c.json({ status: 'ok', modus: opslag.modus, versie: VERSIE });
  });

  app.all('/api/*', (c) => c.json({ fout: 'Niet gevonden.' }, 404));

  const apps = webappsVoorModus(config.modus);
  if (config.modus !== 'partner') {
    app.all('/beheer', (c) => c.notFound());
    app.all('/beheer/*', (c) => c.notFound());
  }

  const webMap = config.webMap;
  if (webMap !== undefined && existsSync(webMap)) {
    const statisch = serveStatic({ root: webMap });
    for (const naam of apps) {
      app.get(`/${naam}`, (c) => c.redirect(`/${naam}/`, 301));
      app.get(`/${naam}/*`, statisch);
    }
    app.get('/assets/*', statisch);
  } else if (webMap !== undefined) {
    logger.waarschuwing('webapp-map niet gevonden; alleen de API draait', { webMap });
  }

  // Tot de installatiewizard er is (M5) opent de hoofdpagina de ouderomgeving.
  app.get('/', (c) => c.redirect('/ouder/', 302));

  app.notFound((c) => c.text('Niet gevonden.', 404));

  app.onError((fout, c) => {
    // Alleen het type fout loggen, nooit de melding: daar kan inhoud in zitten.
    logger.fout('onverwachte fout', { soort: fout.name, pad: c.req.path });
    return c.json({ fout: 'Er ging iets mis.' }, 500);
  });

  return app;
}
