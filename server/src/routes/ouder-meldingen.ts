/**
 * Push en e-mail van de ouder (M4): VAPID-sleutel ophalen, abonnement registreren (pas na de uitleg in
 * de app), "Werken meldingen?" testen, e-mail voor de terugval. Elke ouder beheert alleen zijn eigen
 * apparaten; de verzorger krijgt geen zorgmeldingen en registreert dus geen push.
 */
import type { Hono } from 'hono';
import { leesJson, type AuthVariabelen } from '../auth/sessie.js';
import type { Bezorger } from '../meldingen/bezorging.js';
import { OpslagFout } from '../opslag/types.js';
import type { OuderHulp } from './ouder.js';
import { maakRemmer } from '../auth/uitdagingen.js';
import { pushEndpointToegestaan, STANDAARD_PUSH_DIENSTEN } from '../meldingen/push-diensten.js';

/** Review-r2 M1/L1: hoogstens 10 apparaten met meldingen per ouder; "Werken meldingen?" 10 keer per uur. */
export const MAX_PUSH_PER_OUDER = 10;
const TEST_PER_UUR = 10;

export function meldingRoutes(app: Hono<{ Variables: AuthVariabelen }>, h: OuderHulp, bezorger: Bezorger | undefined, pushDiensten: readonly string[] = STANDAARD_PUSH_DIENSTEN): void {
  const testRem = maakRemmer(TEST_PER_UUR, 60 * 60_000, () => h.nu().getTime());
  /** QA-F4: een onbezorgde hoog-melding alsnog naar het nieuwe kanaal; een fout breekt de route niet. */
  const alsnog = async (c: Parameters<OuderHulp['gezin']>[0]) => {
    if (!bezorger || c.get('ouder').rol === 'verzorger') return;
    try {
      await bezorger.naKanaal(c.get('ouder').gezinId, c.get('ouder').ouderId);
    } catch {
      /* gelogd door de bezorger; de ouder ziet de melding hoe dan ook op het dashboard */
    }
  };

  app.get('/push/sleutel', h.inhoud, (c) => {
    if (!bezorger?.push) return h.fout(c, 503, 'Pushmeldingen zijn op deze server niet ingesteld.');
    return c.json({ publiekeSleutel: bezorger.push.publiekeSleutel });
  });

  app.post('/push/abonnement', h.inhoud, async (c) => {
    const body = await leesJson(c);
    const keys = body?.['keys'] as Record<string, unknown> | undefined;
    const endpoint = body?.['endpoint'];
    const naam = typeof body?.['naam'] === 'string' && body['naam'].trim() ? body['naam'].trim() : 'Telefoon';
    if (typeof endpoint !== 'string' || typeof keys?.['p256dh'] !== 'string' || typeof keys['auth'] !== 'string') return h.fout(c, 400, 'Ongeldig abonnement.');
    // Review-r2 M1 (SSRF): alleen bekende pushdiensten, https op 443, geen IP-adres.
    if (!pushEndpointToegestaan(endpoint, pushDiensten)) return h.fout(c, 400, 'Deze browser gebruikt een onbekende pushdienst.');
    try {
      const r = h.gezin(c).push.zet(c.get('ouder').ouderId, { endpoint, p256dh: keys['p256dh'], auth: keys['auth'] }, naam, MAX_PUSH_PER_OUDER);
      if (r === 'ander-gezin') return h.fout(c, 409, 'Dit apparaat krijgt al meldingen van een ander gezin.');
      if (r === 'te-veel') return h.fout(c, 409, `Je hebt al ${MAX_PUSH_PER_OUDER} apparaten met meldingen. Zet er eerst een uit.`);
    } catch (f) {
      if (f instanceof OpslagFout) return h.fout(c, 400, f.message);
      throw f;
    }
    h.log(c, `Meldingen aangezet op ${naam.slice(0, 40)}`, undefined, true);
    await alsnog(c);
    return c.json({ ok: true });
  });

  app.delete('/push/abonnement', h.inhoud, async (c) => {
    const endpoint = (await leesJson(c))?.['endpoint'];
    if (typeof endpoint !== 'string') return h.fout(c, 400, 'Ongeldig abonnement.');
    const g = h.gezin(c);
    if (!g.push.lijst().some((a) => a.endpoint === endpoint && a.ouderId === c.get('ouder').ouderId)) return h.fout(c, 404, 'Niet gevonden.');
    g.push.verwijder(endpoint);
    return c.json({ ok: true });
  });

  /** Een ouderapparaat (push) intrekken: je eigen, of als beheerder elk. */
  app.delete('/ouder-apparaten/:apparaatId', h.inhoud, (c) => {
    const g = h.gezin(c);
    const a = g.push.apparaten().find((x) => x.id === (c.req.param('apparaatId') as string));
    if (!a || (a.ouderId !== c.get('ouder').ouderId && c.get('ouder').rol !== 'beheerder')) return h.fout(c, 404, 'Niet gevonden.');
    g.push.verwijderApparaat(a.id);
    h.log(c, `Meldingen uitgezet op ${a.naam}`, undefined, true);
    return c.json({ ok: true });
  });

  /** "Werken meldingen?": een vaste testmelding naar je eigen apparaten. */
  app.post('/push/test', h.inhoud, async (c) => {
    if (!bezorger?.push) return h.fout(c, 503, 'Pushmeldingen zijn op deze server niet ingesteld.');
    if (!testRem.probeer(c.get('ouder').ouderId)) return h.fout(c, 429, 'Even wachten: je hebt dit uur al vaak getest.');
    const r = await bezorger.test(c.get('ouder').gezinId, c.get('ouder').ouderId);
    return c.json({ apparaten: r.push, gelukt: r.gelukt });
  });

  /** E-mail voor de terugval (alleen je eigen adres). Leeg = uit. */
  app.put('/email', async (c) => {
    const e = (await leesJson(c))?.['email'];
    if (!(e === null || typeof e === 'string')) return h.fout(c, 400, 'Ongeldig e-mailadres.');
    const email = typeof e === 'string' && e.trim() ? e.trim().toLowerCase() : null;
    try {
      h.gezin(c).ouders.zetEmail(c.get('ouder').ouderId, email);
    } catch (f) {
      if (f instanceof OpslagFout) return h.fout(c, 400, f.message);
      throw f;
    }
    h.log(c, email ? 'E-mail voor meldingen ingesteld' : 'E-mail voor meldingen uitgezet');
    if (email) await alsnog(c);
    return c.json({ ok: true });
  });
}
