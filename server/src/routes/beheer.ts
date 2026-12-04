/**
 * Beheer van de partner (M7 punt 6), onder /api/beheer. Alleen in partnermodus.
 *
 * - Wie beheerder is, staat in de config (WAAROM_BEHEER_EMAILS). Inloggen met een magic link naar zo'n
 *   adres, daarna eventueel een passkey. Eigen cookie, los van de ouder-sessie, 8 uur geldig.
 * - De beheerder ziet **nooit** gesprekken, kinderen, meldingen of sleutels: geen enkele route hier
 *   leest die tabellen (behalve aantallen). E-mailadressen gemaskeerd; tonen schrijft een auditregel.
 * - Gezinnen heten hier G-XXXXXX (afgeleid uit het id); het echte id verlaat de server niet.
 */
import { createHash, randomBytes } from 'node:crypto';
import { Hono, type Context, type MiddlewareHandler } from 'hono';
import { getCookie, setCookie } from 'hono/cookie';
import type { AuthenticationResponseJSON } from '@simplewebauthn/server';
import { csrf, leesJson } from '../auth/sessie.js';
import { hashToken, isTokenVorm, nieuwToken } from '../auth/tokens.js';
import { maakClientAdres, type ClientAdres } from '../auth/client.js';
import { maakClientRem, maakUitdagingen } from '../auth/uitdagingen.js';
import { maakWebauthn } from '../auth/webauthn.js';
import type { Logger } from '../logger.js';
import type { Mailer } from '../meldingen/bezorging.js';
import type { GezinId, Opslag } from '../opslag/types.js';
import { normaliseerEmail, type PartnerOpslag } from '../opslag/partner-sqlite.js';
import type { Inloglinks } from '../partner/inloglink.js';
import { controleerBewaartermijnen, controleerHuisstijl, controleerKoppelingen, controleerPrivacy, controleerSmtp, MODEL_NAMEN, type PartnerInstellingen } from '../partner/instellingen.js';
import { STANDAARD_ANTWOORDMODEL, TOEGESTANE_MODELLEN_OPENROUTER } from '../ai/koppeling.js';
import { VERSIE } from '../versie.js';

export const BEHEER_SESSIE_MS = 8 * 60 * 60_000;
export const INCIDENT_TITEL = 'Belangrijk: trek je OpenRouter-sleutel in';
const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** Korte, vaste code voor een gezin (G-XXXXXX); 30 bits, dus botsingen pas bij tienduizenden gezinnen. */
export function gezinCode(id: GezinId): string {
  const h = createHash('sha256').update(`waarom-gezincode|${id}`).digest();
  let n = h.readUInt32BE(0);
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += CROCKFORD[n & 31];
    n >>>= 5;
  }
  return `G-${code}`;
}

export function maskeer(email: string | null): string {
  if (!email) return '';
  const [lokaal, domein] = email.split('@');
  return `${(lokaal ?? '').slice(0, 1)}***@${domein ?? ''}`;
}

export interface BeheerAfhankelijkheden {
  readonly opslag: Opslag;
  readonly partner: PartnerOpslag;
  readonly instellingen: PartnerInstellingen;
  readonly links: Inloglinks;
  readonly mail: () => Mailer | undefined;
  readonly logger: Logger;
  readonly origin: string;
  readonly nu: () => Date;
  readonly tijdzone: string;
  readonly beheerders: readonly string[];
  readonly clientAdres?: ClientAdres;
  /** Vrije schijfruimte van de datamap (optioneel). */
  readonly schijf?: () => 'ok' | 'bijna-vol';
}

type Var = { beheerder: { email: string; tokenHash: string } };

export function beheerRoutes(a: BeheerAfhankelijkheden): Hono<{ Variables: Var }> {
  const app = new Hono<{ Variables: Var }>();
  const client = a.clientAdres ?? maakClientAdres();
  const t = () => a.nu().getTime();
  const rem = maakClientRem({ max: 60, vensterMs: 60_000 }, null, t);
  const lijst = new Set(a.beheerders.map(normaliseerEmail));
  const webauthn = maakWebauthn(a.origin);
  const registraties = maakUitdagingen<{ email: string }>(t);
  const inloggen = maakUitdagingen<null>(t);
  const cookie = a.origin.startsWith('https://') ? '__Host-waarom_beheer' : 'waarom_beheer';
  const veilig = a.origin.startsWith('https://');
  const datum = (iso: string) => new Date(iso).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short', year: 'numeric', timeZone: a.tijdzone });

  app.use('*', csrf(a.origin));
  app.use('*', async (c, next) => {
    if (c.req.method !== 'GET' && !rem.probeer(client(c))) return c.json({ fout: 'Even wachten en opnieuw proberen.' }, 429);
    c.header('cache-control', 'no-store');
    return next();
  });

  const start = (c: Context, email: string) => {
    const token = nieuwToken();
    a.partner.maakBeheerSessie(hashToken(token), email, new Date(t() + BEHEER_SESSIE_MS).toISOString());
    setCookie(c, cookie, token, { httpOnly: true, sameSite: 'Strict', secure: veilig, path: '/', maxAge: BEHEER_SESSIE_MS / 1000 });
    a.partner.audit(email, 'Ingelogd');
  };
  const lees = (c: Context): { email: string; tokenHash: string } | undefined => {
    const token = getCookie(c, cookie);
    if (!isTokenVorm(token)) return undefined;
    const tokenHash = hashToken(token);
    const s = a.partner.beheerSessie(tokenHash);
    if (!s) return undefined;
    // Van de lijst gehaald = meteen geen toegang meer, ook met een lopende sessie.
    if (s.verlooptOp <= a.nu().toISOString() || !lijst.has(s.email)) {
      a.partner.verwijderBeheerSessie(tokenHash);
      return undefined;
    }
    return { email: s.email, tokenHash };
  };
  const vereis: MiddlewareHandler<{ Variables: Var }> = async (c, next) => {
    const b = lees(c);
    if (!b) return c.json({ fout: 'Log opnieuw in.' }, 401);
    c.set('beheerder', b);
    await next();
  };

  // ---------- Inloggen ----------
  app.get('/auth/sessie', (c) => {
    const b = lees(c);
    return c.json({ ingelogd: Boolean(b), passkey: b ? a.partner.beheerPasskeys(b.email).length > 0 : false, voornaam: null, nieuw: false });
  });
  app.post('/auth/link', async (c) => {
    const uit = a.links.vraag((await leesJson(c))?.['email'], 'beheer', client(c), (email) => lijst.has(email));
    if (!uit.ok && uit.fout === 'ongeldig') return c.json({ fout: 'Dat is geen geldig e-mailadres.' }, 400);
    return c.json(uit, uit.ok ? 200 : 429);
  });
  app.post('/auth/link/verifieer', async (c) => {
    const uit = a.links.gebruik((await leesJson(c))?.['token'], 'beheer');
    if (uit === 'verlopen' || uit === 'gebruikt') return c.json({ ok: false, fout: uit });
    if (!lijst.has(uit.email)) return c.json({ ok: false, fout: 'verlopen' });
    start(c, uit.email);
    return c.json({ ok: true, nieuw: false });
  });
  app.post('/auth/passkey/start', vereis, async (c) => {
    const email = c.get('beheerder').email;
    const { uitdagingId, uitdaging } = registraties.maak({ email });
    const opties = await webauthn.registratieOpties({ webauthnId: randomBytes(16).toString('base64url'), naam: email, uitdaging, uitsluiten: a.partner.beheerPasskeys(email).map((p) => p.credentialId) });
    return c.json({ uitdagingId, opties });
  });
  app.post('/auth/passkey/voltooi', vereis, async (c) => {
    const body = await leesJson(c);
    const open = registraties.neem(body?.['uitdagingId']);
    const email = c.get('beheerder').email;
    if (!open || open.gegevens.email !== email) return c.json({ fout: 'Begin opnieuw.' }, 400);
    const p = await webauthn.controleerRegistratie(body?.['antwoord'], open.uitdaging);
    if (!p || a.partner.beheerPasskey(p.credentialId)) return c.json({ fout: 'De passkey kon niet worden bevestigd.' }, 400);
    a.partner.voegBeheerPasskeyToe({ ...p, email });
    a.partner.audit(email, 'Passkey toegevoegd');
    return c.json({ ok: true });
  });
  app.post('/auth/inloggen/start', async (c) => {
    const { uitdagingId, uitdaging } = inloggen.maak(null);
    return c.json({ uitdagingId, opties: await webauthn.inlogOpties(uitdaging) });
  });
  app.post('/auth/inloggen/voltooi', async (c) => {
    const body = await leesJson(c);
    const open = inloggen.neem(body?.['uitdagingId']);
    const antwoord = body?.['antwoord'] as AuthenticationResponseJSON | undefined;
    const nee = () => c.json({ fout: 'Inloggen lukte niet. Probeer het opnieuw.' }, 401);
    if (!open || typeof antwoord?.id !== 'string') return nee();
    const p = a.partner.beheerPasskey(antwoord.id);
    if (!p || !lijst.has(p.email)) return nee();
    const teller = await webauthn.controleerInloggen(antwoord, open.uitdaging, p);
    if (teller === undefined) return nee();
    a.partner.werkBeheerPasskeyBij(p.credentialId, teller);
    start(c, p.email);
    return c.json({ ok: true });
  });
  app.post('/auth/uitloggen', (c) => {
    const b = lees(c);
    if (b) a.partner.verwijderBeheerSessie(b.tokenHash);
    setCookie(c, cookie, '', { httpOnly: true, sameSite: 'Strict', secure: veilig, path: '/', maxAge: 0 });
    return c.json({ ok: true });
  });

  // ---------- Beheer ----------
  const zoekGezin = (code: string) => a.partner.gezinnenOverzicht().find((g) => gezinCode(g.gezinId) === code);
  const wie = (c: Context<{ Variables: Var }>) => c.get('beheerder').email;

  app.get('/overzicht', vereis, (c) => {
    const lijstG = a.partner.gezinnenOverzicht();
    const maand = a.nu().toISOString().slice(0, 7);
    return c.json({
      gezinnenActief: lijstG.filter((g) => !g.geblokkeerd).length,
      gezinnenGeblokkeerd: lijstG.filter((g) => g.geblokkeerd).length,
      apparaten: a.partner.aantalApparaten(),
      vragenDezeMaand: a.partner.vragenSinds(`${maand}-01`),
      schijf: a.schijf?.() ?? 'ok',
      // De database-back-up is in Partner de taak van de hoster (handleiding); Waarom weet de stand niet.
      backup: 'onbekend',
      versie: VERSIE,
    });
  });

  app.get('/gezinnen', vereis, (c) => {
    const zoek = (c.req.query('zoek') ?? '').trim();
    const z = zoek.toUpperCase();
    const em = normaliseerEmail(zoek);
    return c.json(
      a.partner
        .gezinnenOverzicht()
        // Zoeken op (het begin van) de code, of op het volledige e-mailadres; niet op een stukje adres.
        .filter((g) => !zoek || gezinCode(g.gezinId).startsWith(z.startsWith('G-') ? z : `G-${z}`) || (g.email !== null && g.email === em))
        .map((g) => ({
          id: gezinCode(g.gezinId),
          aangemaakt: datum(g.aangemaakt),
          laatstActief: datum(g.laatstActief),
          status: g.geblokkeerd ? 'geblokkeerd' : 'actief',
          aantalKinderen: g.aantalKinderen,
          aantalApparaten: g.aantalApparaten,
          emailGemaskeerd: maskeer(g.email),
        })),
    );
  });

  app.post('/gezinnen/:code/blokkeer', vereis, async (c) => {
    const g = zoekGezin(c.req.param('code'));
    const geblokkeerd = (await leesJson(c))?.['geblokkeerd'];
    if (!g || typeof geblokkeerd !== 'boolean') return c.json({ fout: 'Onbekend gezin.' }, 404);
    a.opslag.gezinnen.blokkeer(g.gezinId, geblokkeerd);
    a.partner.audit(wie(c), `${geblokkeerd ? 'Geblokkeerd' : 'Vrijgegeven'}: ${gezinCode(g.gezinId)}`);
    return c.json({ ok: true });
  });

  app.post('/gezinnen/:code/verwijder', vereis, async (c) => {
    const code = c.req.param('code');
    const g = zoekGezin(code);
    if (!g) return c.json({ ok: false }, 404);
    if ((await leesJson(c))?.['bevestiging'] !== code) return c.json({ ok: false });
    a.opslag.gezinnen.verwijder(g.gezinId);
    a.partner.audit(wie(c), `Verwijderd: ${code}`);
    return c.json({ ok: true });
  });

  app.post('/gezinnen/:code/email', vereis, (c) => {
    const code = c.req.param('code');
    const g = zoekGezin(code);
    if (!g) return c.json({ fout: 'Onbekend gezin.' }, 404);
    a.partner.audit(wie(c), `E-mailadres getoond: ${code}`);
    return c.json({ email: g.email ?? '' });
  });

  app.get('/audit', vereis, (c) => c.json(a.partner.auditLijst(200).map((r) => ({ tijd: new Date(r.tijd).toLocaleString('nl-NL', { timeZone: a.tijdzone }), wat: `${r.wie}: ${r.wat}` }))));

  app.get('/koppelingen', vereis, (c) => {
    const k = a.instellingen.koppelingen();
    return c.json({
      openrouter: k.openrouter,
      eigenAanbieder: k.eigenAanbieder,
      lokaalModel: k.lokaalModel,
      modellen: TOEGESTANE_MODELLEN_OPENROUTER.map((id) => ({ id, naam: MODEL_NAMEN[id] ?? id, aanbevolen: id === STANDAARD_ANTWOORDMODEL, toegestaan: k.modellen.includes(id) })),
    });
  });
  app.put('/koppelingen', vereis, async (c) => {
    const k = controleerKoppelingen(await leesJson(c));
    if (typeof k === 'string') return c.json({ ok: false, uitleg: k }, 400);
    a.instellingen.zetKoppelingen(k);
    a.partner.audit(wie(c), `Koppelingen: ${[k.openrouter && 'OpenRouter', k.eigenAanbieder && 'eigen aanbieder', k.lokaalModel && 'lokaal model'].filter(Boolean).join(', ')}; modellen: ${k.modellen.join(', ')}`);
    return c.json({ ok: true });
  });

  // Review-r2 L2: het domein is alleen-lezen en altijd het echte adres van deze server.
  app.get('/huisstijl', vereis, (c) => c.json({ ...a.instellingen.huisstijl(), domein: new URL(a.origin).host }));
  app.put('/huisstijl', vereis, async (c) => {
    const h = controleerHuisstijl(await leesJson(c));
    if (typeof h === 'string') return c.json({ ok: false, uitleg: h });
    a.instellingen.zetHuisstijl(h);
    a.partner.audit(wie(c), 'Huisstijl gewijzigd');
    return c.json({ ok: true });
  });

  app.get('/privacygegevens', vereis, (c) => c.json(a.instellingen.privacy()));
  app.put('/privacygegevens', vereis, async (c) => {
    const p = controleerPrivacy(await leesJson(c));
    if (typeof p === 'string') return c.json({ ok: false, uitleg: p });
    a.instellingen.zetPrivacy(p);
    a.partner.audit(wie(c), 'Gegevens voor de privacyverklaring gewijzigd');
    return c.json({ ok: true });
  });

  app.get('/smtp', vereis, (c) => {
    const { wachtwoord, ...rest } = a.instellingen.smtp();
    return c.json({ ...rest, wachtwoordIngesteld: wachtwoord !== null });
  });
  app.put('/smtp', vereis, async (c) => {
    const body = await leesJson(c);
    const s = controleerSmtp(body?.['smtp']);
    const ww = body?.['wachtwoord'];
    if (typeof s === 'string') return c.json({ ok: false, uitleg: s }, 400);
    if (!(ww === null || ww === undefined || (typeof ww === 'string' && ww.length <= 500))) return c.json({ ok: false, uitleg: 'Ongeldig wachtwoord.' }, 400);
    a.instellingen.zetSmtp(s, typeof ww === 'string' ? ww : null);
    a.partner.audit(wie(c), 'SMTP gewijzigd');
    return c.json({ ok: true });
  });
  app.post('/smtp/test', vereis, async (c) => {
    const m = a.mail();
    if (!m) return c.json({ ok: false, melding: 'Er is nog geen SMTP-server ingesteld.' });
    try {
      await m.stuur(wie(c), `Testmail van ${a.instellingen.huisstijl().naam}`, 'Dit is een testmail van het beheerscherm van Waarom. De e-mail werkt.');
      return c.json({ ok: true, melding: `Verstuurd naar ${wie(c)}.` });
    } catch (f) {
      a.logger.waarschuwing('testmail mislukt', { soort: f instanceof Error ? f.name : 'onbekend' });
      return c.json({ ok: false, melding: 'Versturen lukte niet. Controleer server, poort, gebruiker en wachtwoord.' });
    }
  });

  app.get('/bewaartermijnen', vereis, (c) => c.json(a.instellingen.bewaartermijnen()));
  app.put('/bewaartermijnen', vereis, async (c) => {
    const b = controleerBewaartermijnen(await leesJson(c));
    if (typeof b === 'string') return c.json({ ok: false, uitleg: b });
    a.instellingen.zetBewaartermijnen(b);
    a.partner.audit(wie(c), `Bewaartermijnen: meldingen ${b.meldingenDagen} d, verbruik ${b.verbruikMaanden} mnd, inloglink ${b.magicLinkMinuten} min`);
    return c.json({ ok: true });
  });

  // ---------- Incident: alle ouders waarschuwen om de AI-sleutel in te trekken ----------
  const ontvangers = () => {
    const uit: string[] = [];
    for (const id of a.opslag.gezinnen.lijstIds()) {
      for (const o of a.opslag.voorGezin(id).ouders.lijst()) if (o.email && o.rol !== 'verzorger') uit.push(o.email);
    }
    return uit;
  };
  app.get('/incident', vereis, (c) => {
    const v = a.instellingen.incident();
    return c.json({ afzender: a.instellingen.huisstijl().naam, mailtitel: INCIDENT_TITEL, aantalOntvangers: a.opslag.gezinnen.aantal(), verstuurd: v ? { aantal: v.aantal, op: new Date(v.op).toLocaleString('nl-NL', { timeZone: a.tijdzone }) } : null });
  });
  app.post('/incident', vereis, async (c) => {
    const body = await leesJson(c);
    const wat = typeof body?.['wat'] === 'string' ? body['wat'].trim() : '';
    if (body?.['bevestiging'] !== 'WAARSCHUW' || wat.length < 1 || wat.length > 1000) return c.json({ ok: false, aantal: 0, op: '' }, 400);
    const m = a.mail();
    if (!m) return c.json({ ok: false, aantal: 0, op: '', uitleg: 'Er is geen SMTP-server ingesteld.' }, 409);
    const naam = a.instellingen.huisstijl().naam;
    const tekst = [
      `${naam} heeft een beveiligingsprobleem gemeld:`,
      '',
      wat,
      '',
      'Trek voor de zekerheid je OpenRouter-sleutel in. Dat kan op twee plekken:',
      '- in Waarom: Instellingen → AI-koppeling → Sleutel intrekken;',
      '- bij OpenRouter: https://openrouter.ai/settings/keys (verwijder de sleutel van Waarom).',
      '',
      'Daarna kun je opnieuw koppelen. Je gesprekken staan niet op de server en zijn niet geraakt.',
    ].join('\n');
    let aantal = 0;
    for (const email of ontvangers()) {
      try {
        await m.stuur(email, INCIDENT_TITEL, tekst);
        aantal++;
      } catch {
        // Verder met de rest; het aantal laat zien hoeveel er lukten.
      }
    }
    const op = a.nu().toISOString();
    a.instellingen.zetIncident({ aantal, op });
    a.partner.audit(wie(c), `Incident verstuurd aan ${aantal} ouders`);
    return c.json({ ok: true, aantal, op: new Date(op).toLocaleString('nl-NL', { timeZone: a.tijdzone }) });
  });

  return app;
}
