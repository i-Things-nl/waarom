/**
 * Partnermodus (M7 punt 1 en 2): ouders melden zich aan en loggen in met een magic link; daarna kunnen
 * ze een passkey maken (/api/auth/passkey/*) en inloggen met een passkey (/api/auth/inloggen/*).
 *
 * - Een onbekend adres krijgt dezelfde mail-met-link als een bekend adres; pas bij het openen van de
 *   link ontstaat het gezin. Zo verraadt niets of een adres al bij een gezin op deze server hoort.
 * - Het `GezinId` komt alleen uit de sessie (of, bij het openen van een link, uit het adres in de link).
 */
import { randomBytes } from 'node:crypto';
import { Hono } from 'hono';
import { csrf, leesJson, leesSessie, startSessie, vereisOuder, type AuthVariabelen } from '../auth/sessie.js';
import { maakClientAdres, type ClientAdres } from '../auth/client.js';
import { maakClientRem } from '../auth/uitdagingen.js';
import type { Logger } from '../logger.js';
import type { GezinId, Opslag } from '../opslag/types.js';
import type { PartnerOpslag } from '../opslag/partner-sqlite.js';
import type { Inloglinks } from '../partner/inloglink.js';
import type { PartnerInstellingen } from '../partner/instellingen.js';

export const NIEUW_GEZIN_NAAM = 'Mijn gezin';
export const NAAM_VOORLOPIG = 'Ouder';

export interface PartnerRouteAfhankelijkheden {
  readonly opslag: Opslag;
  readonly partner: PartnerOpslag;
  readonly instellingen: PartnerInstellingen;
  readonly links: Inloglinks;
  readonly logger: Logger;
  readonly origin: string;
  readonly nu: () => Date;
  readonly clientAdres?: ClientAdres;
  /** Deze server is een demo; de beginpagina van de ouder-app zegt dat (WAAROM_DEMO). */
  readonly demo?: boolean;
  /** Waar de broncode en de installatie-uitleg staan (WAAROM_BRON_URL). */
  readonly bronUrl?: string;
  /** Review-r2 B1: een login met een e-maillink melden aan het hele gezin. */
  readonly meldBeveiliging?: (gezinId: GezinId, soort: 'inloglink', sessieHash: string) => void;
}

export function partnerRoutes(a: PartnerRouteAfhankelijkheden): Hono<{ Variables: AuthVariabelen }> {
  const app = new Hono<{ Variables: AuthVariabelen }>();
  const client = a.clientAdres ?? maakClientAdres();
  const rem = maakClientRem({ max: 60, vensterMs: 60_000 }, null, () => a.nu().getTime());
  app.use('*', csrf(a.origin));
  app.use('*', async (c, next) => {
    if (c.req.method !== 'GET' && !rem.probeer(client(c))) return c.json({ fout: 'Even wachten en opnieuw proberen.' }, 429);
    return next();
  });

  /** Naam en logo van de partner, voor de ouder- en beheerschermen (nooit op kindschermen). */
  app.get('/info', (c) => {
    const h = a.instellingen.huisstijl();
    return c.json({ naam: h.naam, logo: h.logo, privacy: a.instellingen.privacy(), ...(a.demo ? { demo: true } : {}), ...(a.bronUrl ? { bron: a.bronUrl } : {}) });
  });

  app.get('/sessie', (c) => {
    const s = leesSessie(c, a.opslag, a.origin, a.nu());
    if (!s || s.soort !== 'volledig') return c.json({ ingelogd: false, passkey: false, voornaam: null, nieuw: false });
    const g = a.opslag.voorGezin(s.gezinId);
    const nieuw = a.partner.naamNodig(s.ouderId);
    return c.json({
      ingelogd: true,
      passkey: g.ouders.passkeys(s.ouderId).length > 0,
      voornaam: nieuw ? null : (g.ouders.haal(s.ouderId)?.weergavenaam ?? null),
      nieuw,
    });
  });

  app.post('/link', async (c) => {
    const body = await leesJson(c);
    // Review-r2 B1 (d): een ouder die inloggen met een e-maillink uitzette, krijgt geen link (zelfde antwoord).
    const uit = a.links.vraag(body?.['email'], 'ouder', client(c), (email) => {
      const wie = a.partner.ouderMetEmail(email);
      return !(wie && a.partner.inloglinkUit(wie.ouderId));
    });
    if (!uit.ok && uit.fout === 'ongeldig') return c.json({ fout: 'Dat is geen geldig e-mailadres.' }, 400);
    return c.json(uit, uit.ok ? 200 : 429);
  });

  app.post('/link/verifieer', async (c) => {
    const body = await leesJson(c);
    const uit = a.links.gebruik(body?.['token'], 'ouder');
    if (uit === 'verlopen' || uit === 'gebruikt') return c.json({ ok: false, fout: uit });
    let wie = a.partner.ouderMetEmail(uit.email);
    let nieuw = false;
    if (!wie) {
      // Eerste keer: nu pas het gezin. De ouder is beheerder van het eigen gezin.
      try {
        const gezin = a.opslag.gezinnen.maak(NIEUW_GEZIN_NAAM);
        const g = a.opslag.voorGezin(gezin.id);
        const ouder = g.ouders.voegToe('beheerder', NAAM_VOORLOPIG, randomBytes(16).toString('base64url'));
        g.ouders.zetEmail(ouder.id, uit.email);
        a.partner.zetNaamNodig(ouder.id, true);
        g.wijzigingen.log('Gezin aangemaakt (inloglink)', { ouderId: ouder.id });
        wie = { gezinId: gezin.id, ouderId: ouder.id };
        nieuw = true;
        a.logger.info('gezin aangemaakt', {});
      } catch {
        // Twee links tegelijk geopend: het adres hoort intussen bij een gezin.
        wie = a.partner.ouderMetEmail(uit.email);
        if (!wie) return c.json({ ok: false, fout: 'verlopen' });
      }
    }
    if (a.opslag.gezinnen.haal(wie.gezinId)?.geblokkeerdOp) return c.json({ ok: false, fout: 'geblokkeerd' }, 403);
    // Een link van vóór het uitzetten werkt ook niet meer (dezelfde fout als een verlopen link).
    if (!nieuw && a.partner.inloglinkUit(wie.ouderId)) return c.json({ ok: false, fout: 'verlopen' });
    const sessieHash = startSessie(c, a.opslag, a.origin, a.nu(), wie, 'volledig');
    if (!nieuw) a.meldBeveiliging?.(wie.gezinId, 'inloglink', sessieHash);
    return c.json({ ok: true, nieuw: nieuw || a.partner.naamNodig(wie.ouderId) });
  });

  /** De voornaam na de eerste aanmelding (en later wijzigen). */
  app.put('/naam', vereisOuder(a.opslag, a.origin, a.nu), async (c) => {
    const naam = (await leesJson(c))?.['naam'];
    const ouder = c.get('ouder');
    if (typeof naam !== 'string' || naam.trim().length < 1 || naam.trim().length > 20) return c.json({ fout: 'Kies een voornaam van 1 tot 20 tekens.' }, 400);
    a.opslag.voorGezin(ouder.gezinId).ouders.zetNaam(ouder.ouderId, naam.trim());
    a.partner.zetNaamNodig(ouder.ouderId, false);
    return c.json({ ok: true });
  });

  return app;
}
