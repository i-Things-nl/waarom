import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { maakApp } from '../src/app.js';
import type { Modus } from '../src/config.js';
import { maakLogger } from '../src/logger.js';
import { openSqliteOpslag } from '../src/opslag/index.js';
import { tijdelijkeMap } from './hulp.js';

function maakTestApp(modus: Modus, metWeb = false) {
  const regels: string[] = [];
  let webMap: string | undefined;
  if (metWeb) {
    webMap = tijdelijkeMap();
    for (const naam of ['kind', 'ouder', 'beheer']) {
      mkdirSync(join(webMap, naam));
      writeFileSync(join(webMap, naam, 'index.html'), `<!doctype html><title>${naam}</title>`);
    }
  }
  const opslag = openSqliteOpslag({ modus, bestand: ':memory:' });
  const app = maakApp({ config: { modus, webMap }, logger: maakLogger('debug', (r) => regels.push(r)), opslag });
  return { app, regels, opslag };
}

describe('app', () => {
  it('gezondheidscheck toont status en modus, geen versie, zonder cache', async () => {
    const { app } = maakTestApp('thuis');
    const res = await app.request('/api/gezondheid');
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(await res.json()).toEqual({ status: 'ok', modus: 'thuis' });
  });

  it('zet beveiligingsheaders', async () => {
    const { app } = maakTestApp('thuis');
    const res = await app.request('/api/gezondheid');
    expect(res.headers.get('content-security-policy')).toContain("default-src 'self'");
    expect(res.headers.get('x-frame-options')).toBe('SAMEORIGIN');
    expect(res.headers.get('referrer-policy')).toBe('no-referrer');
  });

  it('logt nooit request-body, querystring of headers', async () => {
    const { app, regels } = maakTestApp('thuis');
    await app.request('/api/iets?token=GEHEIM-TOKEN', {
      method: 'POST',
      body: JSON.stringify({ vraag: 'GEHEIME-VRAAG' }),
      headers: { 'content-type': 'application/json', authorization: 'Bearer GEHEIME-SLEUTEL' },
    });
    const log = regels.join('\n');
    expect(log).toContain('"route":"/api/*"');
    for (const geheim of ['GEHEIM-TOKEN', 'GEHEIME-VRAAG', 'GEHEIME-SLEUTEL', 'token=']) {
      expect(log).not.toContain(geheim);
    }
  });

  it('logt het routepatroon, nooit een token uit het pad', async () => {
    const { app, regels } = maakTestApp('thuis');
    app.get('/ouder/login/:token', (c) => c.text('ok'));
    expect((await app.request('/ouder/login/MAGIC-TOKEN-abc123?x=QSECRET')).status).toBe(200);
    await app.request('/bestaat/niet/GEHEIM-PADDEEL');
    const log = regels.join('\n');
    expect(log).toContain('"route":"/ouder/login/:token"');
    for (const geheim of ['MAGIC-TOKEN-abc123', 'QSECRET', 'GEHEIM-PADDEEL']) expect(log).not.toContain(geheim);
  });

  it('logt bij een fout alleen het soort fout en de route', async () => {
    const { app, regels } = maakTestApp('thuis');
    app.get('/test/kapot/:id', () => {
      throw new Error('GEHEIME-INHOUD in foutmelding');
    });
    expect((await app.request('/test/kapot/TOKEN-IN-PAD')).status).toBe(500);
    const log = regels.join('\n');
    expect(log).toContain('"soort":"Error"');
    expect(log).not.toContain('GEHEIME-INHOUD');
    expect(log).not.toContain('TOKEN-IN-PAD');
  });

  it('serveert kind en ouder; beheer alleen in partnermodus', async () => {
    const thuis = maakTestApp('thuis', true).app;
    expect((await thuis.request('/kind/')).status).toBe(200);
    expect((await thuis.request('/ouder/')).status).toBe(200);
    expect((await thuis.request('/beheer/')).status).toBe(404);
    expect((await thuis.request('/kind')).headers.get('location')).toBe('/kind/');

    const partner = maakTestApp('partner', true).app;
    expect((await partner.request('/beheer/')).status).toBe(200);
  });

  it('onbekende API-routes geven 404 in JSON', async () => {
    const { app } = maakTestApp('partner');
    const res = await app.request('/api/bestaat-niet');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ fout: 'Niet gevonden.' });
  });
});
