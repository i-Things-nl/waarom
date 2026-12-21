/**
 * HTTP-app (Hono). Bevat geen globale toestand: alles komt binnen via `AppAfhankelijkheden`,
 * zodat tests de app zonder netwerk kunnen aanroepen met `app.request(...)`.
 */
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { gezinssleutel, gezinssleutelLeesbaar } from './opslag/gezinssleutel.js';
import { verbergOudeCrisisbeurten } from './ouder/verbergen.js';
import { migreerAiSleutel } from './ai/koppeling.js';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { maakRelais } from './partner/relais.js';
import { routePath } from 'hono/route';
import { secureHeaders } from 'hono/secure-headers';
import type { Config } from './config.js';
import { STANDAARD_PUSH_DIENSTEN } from './meldingen/push-diensten.js';
import type { Logger } from './logger.js';
import type { GezinId, Opslag } from './opslag/index.js';
import { soortFout } from './procesbewaking.js';
import { MAX_AUDIO_BYTES } from './ai/stt.js';
import type { AiStand } from './ai/koppeling.js';
import { laadPrompts, type Prompts } from './ai/prompts.js';
import { authRoutes, type AuthAfhankelijkheden } from './routes/auth.js';
import { maakBezorger, type Bezorger } from './meldingen/bezorging.js';
import { kindRoutes, MAX_BACKUP_BYTES, type KindAfhankelijkheden } from './routes/kind.js';
import { ouderRoutes } from './routes/ouder.js';
import { maakClientAdres, type ClientAdres } from './auth/client.js';
import type { GezinOpslag, OuderId } from './opslag/types.js';
import type { BeveiligingSoort } from './opslag/partner-sqlite.js';
import { backupGezondheid, leesStand, wisAlleBackups } from './backup/backup.js';
import { wizardRoutes } from './routes/wizard.js';
import { partnerRoutes } from './routes/partner.js';
import { beheerRoutes } from './routes/beheer.js';
import { maakPartnerInstellingen } from './partner/instellingen.js';
import { maakPartnerMailer } from './partner/mail.js';
import { maakInloglinks } from './partner/inloglink.js';
import type { Mailer } from './meldingen/bezorging.js';
import { maakHerkomst, socketAdres, type SocketAdres } from './thuis/herkomst.js';
import { bewaarHerstelkaart } from './thuis/herstelkaart.js';
import { leesInstallatie, type Https } from './thuis/installatie.js';

export interface AppAfhankelijkheden {
  readonly config: Pick<Config, 'modus' | 'webMap'> & Partial<Pick<Config, 'origin' | 'tijdzone' | 'vertrouwdeProxies' | 'tijdslimieten' | 'pushDiensten' | 'beheerEmails' | 'demo' | 'bronUrl'>>;
  /** E-mail uit de omgeving (WAAROM_SMTP_URL); in Partner gaat de SMTP uit het beheerscherm voor. */
  readonly mail?: Mailer;
  /** Tests: de client zelf bepalen (er is dan geen socket). */
  readonly clientAdres?: ClientAdres;
  readonly logger: Logger;
  readonly opslag: Opslag;
  readonly nu?: () => Date;
  /** Standaard: de prompts uit /prompts. */
  readonly prompts?: Prompts;
  readonly ai?: KindAfhankelijkheden['ai'];
  readonly serversleutel?: Uint8Array;
  readonly stemmen?: KindAfhankelijkheden['stemmen'];
  readonly deadlineMs?: number;
  /** OAuth-wissel met OpenRouter (tests: nep). */
  readonly openRouterFetch?: (url: string, init?: RequestInit) => Promise<Response>;
  readonly aiSleutel?: (gezinId: GezinId) => string | undefined;
  /** Welke modellen gelden en wie ze laatst draaide (voor de ouder). */
  readonly aiStand?: (gezinId: GezinId) => AiStand;
  /** Bezorging van meldingen (push, e-mail; M4). Zonder: alleen het dashboard. */
  readonly bezorger?: Bezorger;
  readonly installatiecode?: AuthAfhankelijkheden['installatiecode'];
  /**
   * Thuis (M5): de installatiewizard. Met `https` (Tailscale, compose) ook de poort: het LAN alleen
   * tijdens de installatie, daarna alleen het veilige adres.
   */
  readonly thuis?: {
    readonly dataMap: string;
    readonly https?: Https;
    readonly installatiecodeTekst?: () => string | undefined;
    readonly backupPaden: readonly string[];
    /** Tests: het socketadres zelf bepalen. */
    readonly socket?: SocketAdres;
  };
}

/** Webapps per modus. `/beheer` (partnerbeheer, M7) bestaat alleen in partnermodus. */
/** Review-r2 H1: grootste JSON-body voor de API (de grootste echte is een gezinslaag, < 4 KB). */
export const MAX_BODY_BYTES = 64 * 1024;

export function webappsVoorModus(modus: Config['modus']): readonly string[] {
  return modus === 'partner' ? ['kind', 'ouder', 'beheer'] : ['kind', 'ouder'];
}

export function maakApp({ config, logger, opslag, nu = () => new Date(), prompts, ai, installatiecode, clientAdres, serversleutel, stemmen, deadlineMs, bezorger: gegevenBezorger, openRouterFetch, aiSleutel, aiStand, thuis, mail }: AppAfhankelijkheden): Hono {
  const client = clientAdres ?? maakClientAdres(config.vertrouwdeProxies ?? []);
  const origin = config.origin ?? 'http://localhost:8080';
  const tijdzone = config.tijdzone ?? 'Europe/Amsterdam';
  const app = new Hono();

  // Request-log: methode, routepatroon, status, duur. Nooit het ruwe pad (daar kunnen tokens in
  // staan, bijvoorbeeld een magic link), nooit body, headers of querystring.
  app.use('*', async (c, next) => {
    const start = performance.now();
    await next();
    const velden = {
      methode: c.req.method,
      route: logRoute(c),
      status: c.res.status,
      ms: Math.round(performance.now() - start),
    };
    // De healthcheck van Docker loopt elke 30 s; die alleen op debug-niveau loggen.
    if (velden.route === '/api/gezondheid' && c.res.ok) logger.debug('verzoek', velden);
    else logger.info('verzoek', velden);
  });

  app.use(
    '*',
    secureHeaders({
      referrerPolicy: 'no-referrer',
      crossOriginEmbedderPolicy: false,
      contentSecurityPolicy: {
        defaultSrc: ["'self'"],
        // 'wasm-unsafe-eval': alleen WebAssembly (libsodium in de partner-app), geen eval() van tekst
        scriptSrc: ["'self'", "'wasm-unsafe-eval'"],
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
        // Microfoon voor de kind-app; camera voor het scannen van de QR-code (koppelen, M2/M7). Verder niets.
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

  // M5: Thuis met Tailscale. Tijdens de installatie bedient de server het LAN alleen voor de wizard;
  // daarna alleen het veilige adres (het LAN krijgt een doorverwijzing). De gezondheidscheck en de
  // proef van de wizard zijn altijd open. Zie docs/beslissingen.md, "Installatie Thuis".
  const socket = thuis?.socket ?? socketAdres;
  const herkomst = maakHerkomst({ vertrouwd: config.vertrouwdeProxies ?? [], adres: () => thuis?.https?.adres() ?? null, socket });
  const tsHttps = thuis?.https;
  if (tsHttps) {
    app.use('*', async (c, next) => {
      const pad = c.req.path;
      if (pad === '/api/gezondheid' || pad === '/api/wizard/proef') return next();
      const h = herkomst(c);
      if (h === 'veilig') return next();
      const klaar = leesInstallatie(thuis.dataMap).klaar;
      if (h === 'lan' && !klaar && (pad === '/' || pad === '/wizard' || pad.startsWith('/wizard/') || pad.startsWith('/assets/') || pad.startsWith('/api/wizard/'))) return next();
      const adres = tsHttps.adres();
      // QA-F3: de querystring gaat mee (bijv. /wizard/?alleenbackup=1).
      const zoek = new URL(c.req.url).search;
      if (h === 'lan' && adres && c.req.method === 'GET' && !pad.startsWith('/api/')) return c.redirect(`${adres}${pad === '/' ? '/ouder/' : pad}${zoek}`, 302);
      if (pad.startsWith('/api/')) return c.json({ fout: 'Gebruik het veilige adres van Waarom.' }, 403);
      return c.text('Open Waarom via het veilige adres (https://…ts.net).', 403);
    });
  }

  // Review-r2 H1: elke body begrensd, ook chunked zonder Content-Length (de limiet telt de bytes
  // tijdens het lezen). /api/kind/spraak heeft een eigen, grotere limiet voor de opname.
  const teGroot = (c: Context) => c.json({ fout: 'Dit is te groot.' }, 413);
  const algemeen = bodyLimit({ maxSize: MAX_BODY_BYTES, onError: teGroot });
  const spraak = bodyLimit({ maxSize: MAX_AUDIO_BYTES, onError: teGroot });
  // M7 punt 4: een back-up van een tablet is hooguit 5 MB (als base64 in JSON iets meer).
  const backupLimiet = bodyLimit({ maxSize: Math.ceil((MAX_BACKUP_BYTES * 4) / 3) + 1024, onError: teGroot });
  app.use('/api/*', (c, next) => (c.req.path === '/api/kind/spraak' ? spraak(c, next) : c.req.path === '/api/kind/backup' && opslag.modus === 'partner' ? backupLimiet(c, next) : algemeen(c, next)));
  // M7 punt 4 (Partner): het relais telefoon → apparaat, alleen in het geheugen.
  const relais = opslag.modus === 'partner' ? maakRelais() : undefined;

  // Eén serversleutel voor alle routes; zonder (tests) een sleutel per proces.
  const sleutel = serversleutel ?? randomBytes(32);

  // Review-r2 nit: de gezinssleutel uit M3 wordt bij het starten opnieuw ingepakt, niet via een GET.
  if (opslag.modus === 'thuis') {
    const gezinId = opslag.gezinnen.enige();
    if (gezinId) {
      try {
        const g = opslag.voorGezin(gezinId);
        const s = gezinssleutel(g, sleutel, false);
        // Review-r1 B1: oude crisis- en hulplijnbeurten alsnog verbergen voor ouders.
        if (s) verbergOudeCrisisbeurten(g, s, prompts ?? laadPrompts(), logger);
        // Review-r2 nit: AI-sleutel naar de eigen HKDF-subsleutel.
        try {
          migreerAiSleutel(g, sleutel);
        } catch {
          logger.fout('AI-sleutel niet te openen met deze serversleutel; koppel AI opnieuw', {});
        }
      } catch {
        logger.fout('gezinssleutel niet te openen met deze serversleutel (/data/secret); gesprekken worden niet bewaard', {});
      }
    }
  }

  app.get('/api/gezondheid', (c) => {
    // Geen versienummer zonder login (geen fingerprinting); dat komt in de ouderomgeving.
    // Review-r2 L2(c): een gezinssleutel die niet te openen is (andere serversleutel) is een storing,
    // geen stille toestand: de gesprekken worden dan niet bewaard.
    const gezinId = opslag.modus === 'thuis' ? opslag.gezinnen.enige() : undefined;
    // Zonder login alleen 'fout' (review-r2 nit: geen details zonder login); de reden staat in het log.
    if (gezinId && !gezinssleutelLeesbaar(opslag.voorGezin(gezinId), sleutel)) return c.json({ status: 'fout', modus: opslag.modus }, 503);
    // M5-aanvulling: de back-upstand zonder details (geen login nodig). Blijft 200: de server werkt; een
    // back-upprobleem is geen reden om de container te herstarten. controleer-thuis.sh leest dit veld.
    if (thuis) {
      const st = backupGezondheid(leesStand(thuis.dataMap), nu()).status;
      return c.json({ status: 'ok', modus: opslag.modus, backup: st === 'ok' || st === 'uit' ? st : 'probleem' });
    }
    return c.json({ status: 'ok', modus: opslag.modus });
  });

  app.route(
    '/api',
    authRoutes({
      opslag,
      logger,
      origin,
      nu,
      clientAdres: client,
      ...(installatiecode ? { installatiecode } : {}),
      ...(opslag.modus === 'thuis' ? { opHerstelcode: (g: GezinOpslag, ouderId: OuderId, code: string) => bewaarHerstelkaart(g, ouderId, code, sleutel) } : {}),
    }),
  );
  if (thuis) {
    app.route(
      '/api/wizard',
      wizardRoutes({
        opslag,
        logger,
        origin,
        nu,
        dataMap: thuis.dataMap,
        serversleutel: sleutel,
        herkomst,
        backupPaden: thuis.backupPaden,
        vertrouwdeProxies: config.vertrouwdeProxies ?? [],
        socket,
        ...(tsHttps ? { https: tsHttps } : {}),
        ...(thuis.installatiecodeTekst ? { installatiecode: thuis.installatiecodeTekst } : {}),
      }),
    );
  }
  const p = prompts ?? laadPrompts();
  const pushDiensten = config.pushDiensten ?? STANDAARD_PUSH_DIENSTEN;
  const bezorger = gegevenBezorger ?? maakBezorger({ opslag, logger, origin, nu, pushDiensten });
  // M7: instellingen van de partner (ook nodig voor de ouderroutes: welke koppeling mag).
  const partnerInstellingen = config.modus === 'partner' && opslag.partner ? maakPartnerInstellingen(opslag.partner, sleutel) : undefined;
  // Review-r2 B1 (Partner): elke login met een e-maillink en elke nieuwe AI-koppeling ziet het hele gezin
  // (gebeurtenis voor de banner, en push; nooit via SMTP, want die kan de partnerbeheerder lezen).
  const partnerOpslag = config.modus === 'partner' ? opslag.partner : undefined;
  const meldBeveiliging = partnerOpslag
    ? (gezinId: GezinId, soort: BeveiligingSoort, sessieHash: string) => {
        partnerOpslag.beveiligingNieuw(gezinId, soort, nu().toISOString(), sessieHash);
        void bezorger.beveiliging(gezinId, soort).catch(() => logger.waarschuwing('beveiligingspush mislukt', {}));
      }
    : undefined;
  const backupNu = thuis ? () => backupGezondheid(leesStand(thuis.dataMap), nu()) : undefined;
  app.route('/api/ouder', ouderRoutes({ opslag, origin, tijdzone, nu, ...(relais ? { relais } : {}), ...(backupNu && thuis ? { backup: backupNu, wisBackups: () => wisAlleBackups(thuis.dataMap) } : {}), m4: { prompts: p, logger, serversleutel: sleutel, bezorger, pushDiensten, ...(partnerInstellingen ? { openRouterToegestaan: () => partnerInstellingen.koppelingen().openrouter } : {}), ...(meldBeveiliging ? { meldBeveiliging } : {}), ...(ai ? { ai } : {}), ...(openRouterFetch ? { openRouterFetch } : {}), ...(aiSleutel ? { aiSleutel } : {}), ...(aiStand ? { aiStand } : {}), ...(stemmen ? { stemmen } : {}) } }));
  app.route('/api/kind', kindRoutes({ ...(relais ? { relais } : {}), opslag, logger, prompts: p, tijdzone, nu, clientAdres: client, serversleutel: sleutel, bezorger, ...(ai ? { ai } : {}), ...(stemmen ? { stemmen } : {}), ...(deadlineMs ? { deadlineMs } : config.tijdslimieten ? { deadlineMs: config.tijdslimieten.totaalMs } : {}), ...(config.tijdslimieten ? { tijdslimieten: config.tijdslimieten } : {}) }));

  // M7: partnermodus. Inloggen met een magic link (ouders en beheer) en het beheerscherm.
  if (partnerInstellingen && opslag.partner) {
    const instellingen = partnerInstellingen;
    const pm = maakPartnerMailer(instellingen, mail);
    const links = maakInloglinks({
      partner: opslag.partner,
      mail: pm.mailer,
      logger,
      origin,
      nu,
      minuten: () => instellingen.bewaartermijnen().magicLinkMinuten,
      afzender: () => instellingen.huisstijl().naam,
    });
    app.route('/api/partner', partnerRoutes({ opslag, partner: opslag.partner, instellingen, links, logger, origin, nu, clientAdres: client, demo: config.demo ?? false, ...(config.bronUrl ? { bronUrl: config.bronUrl } : {}), ...(meldBeveiliging ? { meldBeveiliging } : {}) }));
    app.route('/api/beheer', beheerRoutes({ opslag, partner: opslag.partner, instellingen, links, mail: pm.mailer, logger, origin, nu, tijdzone, beheerders: config.beheerEmails ?? [], clientAdres: client }));
  }

  app.all('/api/*', (c) => c.json({ fout: 'Niet gevonden.' }, 404));

  const apps = webappsVoorModus(config.modus);
  if (config.modus !== 'partner') {
    app.all('/beheer', (c) => c.notFound());
    app.all('/beheer/*', (c) => c.notFound());
  }

  const webMap = config.webMap;
  if (webMap !== undefined && existsSync(webMap)) {
    const statisch = serveStatic({ root: webMap });
    if (thuis) {
      app.get('/wizard', (c) => c.redirect(`/wizard/${new URL(c.req.url).search}`, 301));
      app.use('/wizard/*', async (c, next) => {
        if (leesInstallatie(thuis.dataMap).klaar && c.req.query('alleenbackup') !== '1' && !c.req.path.startsWith('/wizard/assets/')) return c.redirect('/ouder/', 302);
        await next();
      });
      app.get('/wizard/*', statisch);
    }
    for (const naam of apps) {
      // De query blijft: OpenRouter stuurt na "AI koppelen" terug naar /ouder?code=… (zonder slash).
      app.get(`/${naam}`, (c) => c.redirect(`/${naam}/${new URL(c.req.url).search}`, 301));
      app.get(`/${naam}/*`, statisch);
    }
    app.get('/assets/*', statisch);
  } else if (webMap !== undefined) {
    logger.waarschuwing('webapp-map niet gevonden; alleen de API draait', { webMap });
  }

  // M5: Thuis opent de wizard tot de installatie klaar is; daarna de ouderomgeving. Na het afronden
  // is de wizard dicht, behalve de back-uppagina (?alleenbackup=1, de API vraagt de beheerder).
  app.get('/', (c) => c.redirect(thuis && !leesInstallatie(thuis.dataMap).klaar ? '/wizard/' : '/ouder/', 302));

  app.notFound((c) => c.text('Niet gevonden.', 404));

  app.onError((fout, c) => {
    // Alleen het type fout loggen, nooit de melding: daar kan inhoud in zitten.
    logger.fout('onverwachte fout', { soort: soortFout(fout), route: logRoute(c) });
    return c.json({ fout: 'Er ging iets mis.' }, 500);
  });

  return app;
}

/**
 * Het routepatroon van de handler die antwoordde (bijvoorbeeld `/ouder/login/:token`), nooit het
 * ruwe pad. Zonder passende handler: `*`.
 */
function logRoute(c: Context): string {
  try {
    return routePath(c);
  } catch {
    return '*';
  }
}
