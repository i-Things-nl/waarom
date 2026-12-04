/**
 * Installatiewizard Thuis (M5): `/api/wizard/*`, het contract van web/src/gemeen/wizard-api.ts.
 *
 * Toegang (zie ook de poort in app.ts en docs/beslissingen.md, "Installatie Thuis"):
 * - Vóór de beheerder: alleen `stand`, `https/*` en `proef`, vanaf het LAN of het veilige adres. De
 *   installatiecode staat alleen in de stand op het LAN; de beheerder maken (/api/installatie/*) kan
 *   alleen op het veilige adres, met die code.
 * - Daarna: alles behalve `stand` en `proef` alleen voor de ingelogde beheerder.
 * - CSRF: alles wat iets verandert moet van hetzelfde adres komen als waar het heen gaat (LAN:
 *   http://<Host>; veilig: de origin) en JSON zijn.
 */
import type { Context } from 'hono';
import { Hono } from 'hono';
import { leesSessie, type AuthVariabelen } from '../auth/sessie.js';
import { bewaarStand, controleerPad, leesStand, maakBackup, metRun, testTerugzetten } from '../backup/backup.js';
import type { Logger } from '../logger.js';
import type { Opslag } from '../opslag/types.js';
import type { Herkomst } from '../thuis/herkomst.js';
import { bewaarInstallatie, leesInstallatie, type Https, type HttpsStand } from '../thuis/installatie.js';

export interface WizardAfhankelijkheden {
  readonly opslag: Opslag;
  readonly logger: Logger;
  readonly origin: string;
  readonly nu: () => Date;
  readonly dataMap: string;
  readonly serversleutel: Uint8Array;
  /** Alleen met Tailscale (compose); zonder is het adres de vaste origin. */
  readonly https?: Https;
  readonly herkomst: (c: Context) => Herkomst;
  /** De installatiecode zelf (Thuis, zolang er geen gezin is). */
  readonly installatiecode?: () => string | undefined;
  /** Paden die de compose-file als back-upmap mount. */
  readonly backupPaden: readonly string[];
  readonly vertrouwdeProxies: readonly string[];
  readonly socket: (c: Context) => string;
}

const UUR = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export function wizardRoutes(w: WizardAfhankelijkheden): Hono<{ Variables: AuthVariabelen }> {
  const app = new Hono<{ Variables: AuthVariabelen }>();
  const proxies = new Set(w.vertrouwdeProxies);
  const heeftGezin = () => w.opslag.gezinnen.aantal() > 0;

  // CSRF voor de wizard: zelfde adres als de pagina die het vraagt.
  app.use('*', async (c, next) => {
    if (c.req.method === 'GET' || c.req.method === 'HEAD') return next();
    const herkomst = w.herkomst(c);
    const verwacht = w.https && herkomst === 'lan' ? `http://${c.req.header('host') ?? ''}` : w.origin;
    if (c.req.header('origin') !== verwacht) return c.json({ fout: 'Verzoek van een ander adres geweigerd.' }, 403);
    if (!/^application\/json\b/i.test(c.req.header('content-type') ?? '')) return c.json({ fout: 'Alleen JSON.' }, 415);
    return next();
  });

  const beheerder = (c: Context) => {
    const o = leesSessie(c, w.opslag, w.origin, w.nu());
    return o && o.soort === 'volledig' && o.rol === 'beheerder' && (!w.https || w.herkomst(c) === 'veilig') ? o : undefined;
  };
  const geenToegang = (c: Context) => c.json({ fout: 'Log in als beheerder.' }, 401);

  const httpsStand = (): HttpsStand => {
    if (w.https) return w.https.stand();
    // Zonder Tailscale: een eigen https-adres (WAAROM_ORIGIN), of localhost bij ontwikkelen en e2e.
    return /^https:\/\/|^http:\/\/localhost(?::\d+)?$/.test(w.origin) ? { status: 'werkt', adres: w.origin } : { status: 'fout', fout: 'niet-bereikbaar' };
  };
  const beheerderStand = (): 'geen' | 'passkey' | 'herstelcode' => {
    const id = w.opslag.modus === 'thuis' ? w.opslag.gezinnen.enige() : undefined;
    if (!id) return 'geen';
    const g = w.opslag.voorGezin(id);
    const b = g.ouders.lijst().find((o) => o.rol === 'beheerder');
    return b && g.ouders.passkeys(b.id).length > 0 ? 'passkey' : 'herstelcode';
  };

  // De proef van het HTTPS-deel: hoe kwam dit verzoek binnen? Antwoordt alleen op een verwacht getal.
  app.get('/proef', (c) => {
    const getal = c.req.header('x-waarom-proef') ?? '';
    if (!w.https || !/^[0-9a-f]{32}$/.test(getal)) return c.json({ fout: 'Niet gevonden.' }, 404);
    const viaProxy = proxies.has(w.socket(c));
    const keten = (c.req.header('x-forwarded-for') ?? '').split(',').map((x) => x.trim()).filter(Boolean);
    const client = keten.at(-1);
    const gezien = w.https.neemWaar(getal, {
      viaProxy,
      https: c.req.header('x-forwarded-proto') === 'https',
      host: (c.req.header('x-forwarded-host') ?? '').toLowerCase(),
      funnel: c.req.header('tailscale-funnel-request') === '?1',
      echteClient: client !== undefined && !proxies.has(client),
    });
    return gezien ? c.body(null, 204) : c.json({ fout: 'Niet gevonden.' }, 404);
  });

  app.get('/stand', (c) => {
    const herkomst = w.herkomst(c);
    const b = leesStand(w.dataMap);
    const code = w.https && herkomst === 'lan' && !heeftGezin() ? w.installatiecode?.() : undefined;
    return c.json({
      https: httpsStand(),
      // Met Tailscale: alleen via het veilige adres. Zonder: de vaste origin (https, of localhost bij ontwikkelen).
      opVeiligAdres: w.https ? herkomst === 'veilig' : /^https:\/\/|^http:\/\/localhost[:/]/.test(w.origin),
      beheerder: beheerderStand(),
      backup: b.pad ? 'ingesteld' : b.overgeslagen ? 'overgeslagen' : 'open',
      klaar: leesInstallatie(w.dataMap).klaar,
      ...(code ? { installatiecode: code } : {}),
    });
  });

  // QA-B2: na terugzetten (gezin aanwezig, nog geen veilig adres, niet klaar) kan niemand beheerder zijn
  // op het veilige adres, want dat bestaat nog niet. Dan mag het LAN (met de Host-regels van r2-B1) het
  // adres maken, net als bij de eerste installatie. Dat geeft geen toegang tot gegevens: inloggen kan
  // daarna alleen met de herstelkaart, op het veilige adres.
  const naTerugzetten = (c: Context) => !!w.https && w.herkomst(c) === 'lan' && w.https.adres() === null && !leesInstallatie(w.dataMap).klaar;
  const https = async (c: Context) => {
    if (heeftGezin() && !beheerder(c) && !naTerugzetten(c)) return geenToegang(c);
    if (!w.https) return c.json(httpsStand());
    if (w.herkomst(c) === 'extern') return c.json({ fout: 'Niet toegestaan.' }, 403);
    return c.json(await w.https.controleer());
  };
  app.post('/https/start', https);
  app.post('/https/controleer', https);

  // ---------- Na de beheerder ----------
  app.post('/rondaf', (c) => {
    if (!beheerder(c)) return geenToegang(c);
    bewaarInstallatie(w.dataMap, { ...leesInstallatie(w.dataMap), klaar: true });
    w.logger.info('installatie afgerond', {});
    return c.body(null, 204);
  });

  const kiesbaar = (pad: unknown): pad is string => typeof pad === 'string' && w.backupPaden.includes(pad);

  app.get('/backup', (c) => {
    if (!beheerder(c)) return geenToegang(c);
    const b = leesStand(w.dataMap);
    return c.json({ pad: b.pad, uur: b.uur, bewaar: b.bewaar, laatste: b.laatste, kiesbarePaden: [...w.backupPaden] });
  });

  app.post('/backup/pad', async (c) => {
    if (!beheerder(c)) return geenToegang(c);
    const body = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!kiesbaar(body?.['pad'])) return c.json({ ok: false, fout: 'bestaat-niet' });
    return c.json(controleerPad(body['pad'], w.dataMap));
  });

  app.put('/backup', async (c) => {
    if (!beheerder(c)) return geenToegang(c);
    const body = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
    const pad = body?.['pad'];
    const uur = body?.['uur'];
    const bewaar = body?.['bewaar'];
    if (!kiesbaar(pad)) return c.json({ ok: false, fout: 'bestaat-niet' });
    if (typeof uur !== 'string' || !UUR.test(uur) || typeof bewaar !== 'number' || !Number.isInteger(bewaar) || bewaar < 1 || bewaar > 90) return c.json({ fout: 'Kies een tijd en hoeveel back-ups blijven staan (1 tot 90).' }, 400);
    const p = controleerPad(pad, w.dataMap);
    // 'zelfde-schijf' is een waarschuwing, geen weigering (de UI zegt het erbij).
    if (!p.ok && p.fout !== 'zelfde-schijf') return c.json(p);
    const oud = leesStand(w.dataMap);
    // Een (ander) pad: "uitgebleven" telt vanaf nu, zodat een nieuw pad een dag krijgt voor de eerste back-up.
    bewaarStand(w.dataMap, { ...oud, pad, uur, bewaar, overgeslagen: false, ingesteldOp: oud.pad === pad && oud.ingesteldOp ? oud.ingesteldOp : w.nu().toISOString() });
    return c.json({ ok: true });
  });

  app.post('/backup/nu', (c) => {
    if (!beheerder(c)) return geenToegang(c);
    const b = leesStand(w.dataMap);
    if (!b.pad) return c.json({ ok: false, fout: 'pad-weg' });
    const r = maakBackup({ opslag: w.opslag, dataMap: w.dataMap, pad: b.pad, serversleutel: w.serversleutel, bewaar: b.bewaar, nu: w.nu(), wikkels: wikkels(w.opslag) });
    bewaarStand(w.dataMap, metRun(b, r));
    if (!r.ok) w.logger.waarschuwing('back-up mislukt', { fout: r.fout ?? '' });
    return c.json(r.ok ? { ok: true, run: r } : { ok: false, fout: r.fout });
  });

  app.post('/backup/test', (c) => {
    if (!beheerder(c)) return geenToegang(c);
    return c.json(testTerugzetten({ pad: leesStand(w.dataMap).pad, dataMap: w.dataMap, serversleutel: w.serversleutel }));
  });

  app.post('/backup/overslaan', (c) => {
    if (!beheerder(c)) return geenToegang(c);
    bewaarStand(w.dataMap, { ...leesStand(w.dataMap), overgeslagen: true });
    return c.body(null, 204);
  });

  return app;
}

/** De herstelkaart-wikkels van het gezin (Thuis), voor in de back-up. */
export function wikkels(opslag: Opslag): { wikkel: Uint8Array; zout: Uint8Array }[] {
  const id = opslag.modus === 'thuis' ? opslag.gezinnen.enige() : undefined;
  return id ? (opslag.voorGezin(id).herstelkaarten?.wikkels() ?? []) : [];
}
