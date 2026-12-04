/**
 * Inloggen zonder wachtwoord: passkeys (WebAuthn), in Thuis met een herstelcode als reserve.
 *
 * - `/api/installatie/*` (alleen Thuis, alleen zolang er geen gezin is): de eerste beheerder, met
 *   de installatiecode die de server bij de eerste start in de datamap zet.
 * - `/api/auth/inloggen/*`: passkey (discoverable; de server zoekt de ouder op credential-id).
 * - `/api/auth/herstel`: herstelcode → herstelsessie van 15 minuten die alleen een nieuwe passkey
 *   mag registreren; daarna een volledige sessie en een nieuwe herstelcode.
 * - `/api/auth/uitnodiging/*`: tweede ouder of verzorger via een link met het token in het #fragment.
 * - `/api/auth/passkey/*`: extra passkey voor de ingelogde ouder.
 */
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from '@simplewebauthn/server';
import { Hono } from 'hono';
import type { Logger } from '../logger.js';
import { type GezinId, type GezinOpslag, type Opslag, type OuderId, type Rol } from '../opslag/types.js';
import { csrf, leesJson, leesSessie, startSessie, vereisOuder, wisSessieCookie, type AuthVariabelen } from '../auth/sessie.js';
import { randomBytes } from 'node:crypto';
import { hashHerstelcode, hashToken, isTokenVorm, isTrageHerstelhash, kloptHerstelcode, nieuweHerstelcode, normaliseerInstallatiecode } from '../auth/tokens.js';
import { maakClientAdres, type ClientAdres } from '../auth/client.js';
import { maakClientRem, maakRemmer, maakUitdagingen } from '../auth/uitdagingen.js';

export interface AuthAfhankelijkheden {
  readonly opslag: Opslag;
  readonly logger: Logger;
  readonly origin: string;
  readonly nu: () => Date;
  /** Thuis: hash van de installatiecode, zolang er nog geen gezin is. */
  readonly installatiecode?: { hash: () => string | undefined; gebruikt: () => void };
  /** Wie de client is, voor de remmen (standaard: het TCP-adres). */
  readonly clientAdres?: ClientAdres;
  /** Thuis (M5): na elke nieuwe herstelcode de herstelkaart en de back-upwikkel bewaren. */
  readonly opHerstelcode?: (g: GezinOpslag, ouderId: OuderId, code: string) => void;
}

type Registratie =
  | { soort: 'installatie'; gezinsnaam: string; naam: string; webauthnId: string }
  | { soort: 'uitnodiging'; tokenHash: string; naam: string; webauthnId: string }
  | { soort: 'extra'; gezinId: GezinId; ouderId: OuderId; herstel: boolean };

function naam(waarde: unknown, max: number): string | undefined {
  if (typeof waarde !== 'string') return undefined;
  const t = waarde.trim();
  return t.length >= 1 && t.length <= max ? t : undefined;
}

/** WebAuthn user.id: 16 willekeurige bytes per ouder (review-r2 L2). */
function nieuweWebauthnId(): string {
  return randomBytes(16).toString('base64url');
}

export function authRoutes({ opslag, logger, origin, nu, installatiecode, clientAdres = maakClientAdres(), opHerstelcode }: AuthAfhankelijkheden): Hono<{ Variables: AuthVariabelen }> {
  const app = new Hono<{ Variables: AuthVariabelen }>();
  const rpID = new URL(origin).hostname;
  const registraties = maakUitdagingen<Registratie>(() => nu().getTime());
  const inloggen = maakUitdagingen<null>(() => nu().getTime());
  // Per client remmen, plus een ruim globaal plafond (review-r2 H1). Raden heeft geen zin (passkeys,
  // 100–256 bits), dus de remmen sparen vooral CPU (Argon2) en mogen nooit één aanvaller de
  // enige herstelweg laten dichtzetten.
  const t = () => nu().getTime();
  const KWARTIER = 15 * 60_000;
  // Review-r2 O2: per client 10 per kwartier. Het globale plafond (dat iedereen via Funnel kon vullen)
  // geldt alleen nog als het gezin een oude Argon2-hash heeft; nieuwe hashes zijn SHA-256 en kosten niets.
  const herstelRem = maakClientRem({ max: 10, vensterMs: KWARTIER }, null, t);
  const argon2Rem = maakRemmer(100, KWARTIER, t);
  // Review-r2 nit (M5): geen globaal plafond voor de installatiecode. Via Funnel kan iedereen op internet
  // het vullen en zo de ouder buitensluiten; per client 10 per kwartier tegen 40 bits is ruim genoeg, en
  // de code vervalt bij de eerste beheerder (een SHA-256-vergelijking, geen Argon2: geen CPU te sparen).
  const installatieRem = maakClientRem({ max: 10, vensterMs: KWARTIER }, null, t);
  const algemeneRem = maakClientRem({ max: 60, vensterMs: 60_000 }, null, t);
  // Herstelsessie → de hash van de herstelcode die werd bewezen; die wordt pas bij een geslaagde
  // nieuwe passkey verbruikt (review-r2 M1). In het geheugen: na een herstart opnieuw herstellen.
  const herstelBewijs = new Map<string, { ouderId: OuderId; hash: string }>();

  // Alleen op de eigen paden: deze app hangt aan /api, een '*' zou ook /api/kind raken.
  for (const pad of ['/installatie/*', '/auth/*']) {
    app.use(pad, csrf(origin));
    app.use(pad, async (c, next) => {
      if (c.req.method !== 'GET' && !algemeneRem.probeer(clientAdres(c))) return c.json({ fout: 'Even wachten en opnieuw proberen.' }, 429);
      return next();
    });
  }

  const registratieOpties = async (gebruiker: { webauthnId: string; naam: string }, uitsluiten: string[], gegevens: Registratie) => {
    const { uitdagingId, uitdaging } = registraties.maak(gegevens);
    const opties = await generateRegistrationOptions({
      rpName: 'Waarom',
      rpID,
      userName: gebruiker.naam,
      userDisplayName: gebruiker.naam,
      userID: new Uint8Array(Buffer.from(gebruiker.webauthnId, 'base64url')),
      challenge: new Uint8Array(Buffer.from(uitdaging, 'base64url')),
      attestationType: 'none',
      excludeCredentials: uitsluiten.map((id) => ({ id })),
      authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
      timeout: 5 * 60_000,
    });
    return { uitdagingId, opties };
  };

  /** Controleert een registratie; geeft de passkey terug of undefined. */
  const controleerRegistratie = async (antwoord: unknown, uitdaging: string) => {
    try {
      const uit = await verifyRegistrationResponse({
        response: antwoord as RegistrationResponseJSON,
        expectedChallenge: uitdaging,
        expectedOrigin: origin,
        expectedRPID: rpID,
        requireUserVerification: true,
      });
      if (!uit.verified) return undefined;
      const k = uit.registrationInfo.credential;
      return { credentialId: k.id, publiekeSleutel: k.publicKey, teller: k.counter, transports: k.transports ?? [] };
    } catch {
      return undefined;
    }
  };

  // --- Installatie (Thuis, eerste beheerder) ---------------------------------------------------
  /** Moet de eerste ouder nog installeren? (Thuis, nog geen gezin, code aanwezig.) */
  app.get('/installatie/status', (c) => c.json({ nodig: opslag.gezinnen.aantal() === 0 && Boolean(installatiecode?.hash()) }));

  app.post('/installatie/start', async (c) => {
    const hash = installatiecode?.hash();
    if (!hash || opslag.gezinnen.aantal() > 0) return c.json({ fout: 'Waarom is al ingesteld.' }, 409);
    if (!installatieRem.probeer(clientAdres(c))) return c.json({ fout: 'Te veel pogingen. Probeer het over een kwartier opnieuw.' }, 429);
    const body = await leesJson(c);
    const gezinsnaam = naam(body?.['gezinsnaam'], 80);
    const ouderNaam = naam(body?.['naam'], 40);
    const code = body?.['installatiecode'];
    if (typeof code !== 'string' || code.length > 100 || hashToken(normaliseerInstallatiecode(code)) !== hash) return c.json({ fout: 'Deze installatiecode klopt niet.' }, 403);
    if (!gezinsnaam || !ouderNaam) return c.json({ fout: 'Vul een gezinsnaam en je naam in.' }, 400);
    const webauthnId = nieuweWebauthnId();
    return c.json(await registratieOpties({ webauthnId, naam: ouderNaam }, [], { soort: 'installatie', gezinsnaam, naam: ouderNaam, webauthnId }));
  });

  // M5 wizard: beheerder zonder passkey (dit apparaat kan geen passkey maken). Zelfde slot als hierboven;
  // de herstelcode komt op de herstelkaart (GET /api/ouder/herstelkaart), niet in dit antwoord.
  app.post('/installatie/herstelcode', async (c) => {
    const hash = installatiecode?.hash();
    if (!hash || opslag.gezinnen.aantal() > 0) return c.json({ fout: 'Waarom is al ingesteld.' }, 409);
    if (!installatieRem.probeer(clientAdres(c))) return c.json({ fout: 'Te veel pogingen. Probeer het over een kwartier opnieuw.' }, 429);
    const body = await leesJson(c);
    const gezinsnaam = naam(body?.['gezinsnaam'], 80);
    const ouderNaam = naam(body?.['naam'], 40);
    const code = body?.['installatiecode'];
    if (typeof code !== 'string' || code.length > 100 || hashToken(normaliseerInstallatiecode(code)) !== hash) return c.json({ fout: 'Deze installatiecode klopt niet.' }, 403);
    if (!gezinsnaam || !ouderNaam) return c.json({ fout: 'Vul een gezinsnaam en je naam in.' }, 400);
    const gezin = opslag.gezinnen.maak(gezinsnaam);
    const g = opslag.voorGezin(gezin.id);
    const ouder = g.ouders.voegToe('beheerder', ouderNaam, nieuweWebauthnId());
    const herstelcode = nieuweHerstelcode();
    g.ouders.zetHerstelcode(ouder.id, hashHerstelcode(herstelcode));
    opHerstelcode?.(g, ouder.id, herstelcode);
    g.wijzigingen.log('Waarom ingesteld (inloggen met de herstelcode)', { ouderId: ouder.id });
    installatiecode?.gebruikt();
    startSessie(c, opslag, origin, nu(), { gezinId: gezin.id, ouderId: ouder.id }, 'volledig');
    logger.info('gezin aangemaakt zonder passkey', {});
    return c.json({ ok: true });
  });

  app.post('/installatie/voltooi', async (c) => {
    const body = await leesJson(c);
    const open = registraties.neem(body?.['uitdagingId']);
    if (!open || open.gegevens.soort !== 'installatie') return c.json({ fout: 'Begin opnieuw.' }, 400);
    if (opslag.gezinnen.aantal() > 0) return c.json({ fout: 'Waarom is al ingesteld.' }, 409);
    const passkey = await controleerRegistratie(body?.['antwoord'], open.uitdaging);
    if (!passkey) return c.json({ fout: 'De passkey kon niet worden bevestigd.' }, 400);
    const gezin = opslag.gezinnen.maak(open.gegevens.gezinsnaam);
    const g = opslag.voorGezin(gezin.id);
    const ouder = g.ouders.voegToe('beheerder', open.gegevens.naam, open.gegevens.webauthnId);
    g.ouders.voegPasskeyToe(ouder.id, passkey);
    const herstelcode = nieuweHerstelcode();
    g.ouders.zetHerstelcode(ouder.id, hashHerstelcode(herstelcode));
    opHerstelcode?.(g, ouder.id, herstelcode);
    g.wijzigingen.log('Waarom ingesteld', { ouderId: ouder.id });
    installatiecode?.gebruikt();
    startSessie(c, opslag, origin, nu(), { gezinId: gezin.id, ouderId: ouder.id }, 'volledig');
    logger.info('gezin aangemaakt', {});
    return c.json({ herstelcode });
  });

  // --- Inloggen met passkey -------------------------------------------------------------------
  app.post('/auth/inloggen/start', async (c) => {
    const { uitdagingId, uitdaging } = inloggen.maak(null);
    const opties = await generateAuthenticationOptions({ rpID, challenge: new Uint8Array(Buffer.from(uitdaging, 'base64url')), userVerification: 'required', timeout: 5 * 60_000 });
    return c.json({ uitdagingId, opties });
  });

  app.post('/auth/inloggen/voltooi', async (c) => {
    const body = await leesJson(c);
    const open = inloggen.neem(body?.['uitdagingId']);
    const antwoord = body?.['antwoord'] as AuthenticationResponseJSON | undefined;
    const geweigerd = () => c.json({ fout: 'Inloggen lukte niet. Probeer het opnieuw.' }, 401);
    if (!open || typeof antwoord?.id !== 'string') return geweigerd();
    const passkey = opslag.toegang.passkey(antwoord.id);
    if (!passkey) return geweigerd();
    let uit;
    try {
      uit = await verifyAuthenticationResponse({
        response: antwoord,
        expectedChallenge: open.uitdaging,
        expectedOrigin: origin,
        expectedRPID: rpID,
        credential: { id: passkey.credentialId, publicKey: new Uint8Array(passkey.publiekeSleutel), counter: passkey.teller, transports: [...passkey.transports] },
        requireUserVerification: true,
      });
    } catch {
      return geweigerd();
    }
    if (!uit.verified) return geweigerd();
    opslag.toegang.werkPasskeyBij(passkey.credentialId, uit.authenticationInfo.newCounter);
    if (opslag.gezinnen.haal(passkey.gezinId)?.geblokkeerdOp) return c.json({ fout: 'Dit gezin is geblokkeerd.' }, 403);
    startSessie(c, opslag, origin, nu(), passkey, 'volledig');
    return c.json({ ok: true });
  });

  // --- Herstelcode (Thuis) --------------------------------------------------------------------
  app.post('/auth/herstel', async (c) => {
    if (opslag.modus !== 'thuis') return c.json({ fout: 'Niet gevonden.' }, 404);
    if (!herstelRem.probeer(clientAdres(c))) return c.json({ fout: 'Te veel pogingen. Probeer het over een kwartier opnieuw.' }, 429);
    const body = await leesJson(c);
    const code = body?.['herstelcode'];
    if (typeof code !== 'string' || code.length > 64) return c.json({ fout: 'Deze herstelcode klopt niet.' }, 401);
    const gezinId = opslag.gezinnen.enige();
    if (!gezinId) return c.json({ fout: 'Deze herstelcode klopt niet.' }, 401);
    const g = opslag.voorGezin(gezinId);
    const codes = g.ouders.herstelcodes();
    if (codes.some((h) => isTrageHerstelhash(h.hash)) && !argon2Rem.probeer('*')) return c.json({ fout: 'Te veel pogingen. Probeer het over een kwartier opnieuw.' }, 429);
    const treffer = codes.find((h) => kloptHerstelcode(code, h.hash));
    if (!treffer) return c.json({ fout: 'Deze herstelcode klopt niet.' }, 401);
    // De code blijft geldig tot er een nieuwe passkey is (review-r2 M1): een mislukte of verlopen
    // herstelsessie sluit de ouder zo niet buiten. Verbruiken gebeurt atomair in passkey/voltooi.
    g.wijzigingen.log('Herstel begonnen', { ouderId: treffer.ouderId });
    const sessie = startSessie(c, opslag, origin, nu(), { gezinId, ouderId: treffer.ouderId }, 'herstel');
    herstelBewijs.set(sessie, treffer);
    if (herstelBewijs.size > 1000) herstelBewijs.delete(herstelBewijs.keys().next().value ?? '');
    return c.json({ ok: true, volgende: 'nieuwe-passkey' });
  });

  // --- Uitnodiging ----------------------------------------------------------------------------
  app.post('/auth/uitnodiging/start', async (c) => {
    const body = await leesJson(c);
    const token = body?.['token'];
    const ouderNaam = naam(body?.['naam'], 40);
    if (!isTokenVorm(token)) return c.json({ fout: 'Deze uitnodiging is niet (meer) geldig.' }, 410);
    const tokenHash = hashToken(token);
    const u = opslag.toegang.uitnodiging(tokenHash);
    if (!u || u.gebruiktOp || u.verlooptOp <= nu().toISOString()) return c.json({ fout: 'Deze uitnodiging is niet (meer) geldig.' }, 410);
    if (opslag.gezinnen.haal(u.gezinId)?.geblokkeerdOp) return c.json({ fout: 'Dit gezin is geblokkeerd.' }, 403);
    if (!ouderNaam) return c.json({ fout: 'Vul je naam in.' }, 400);
    const webauthnId = nieuweWebauthnId();
    return c.json({ rol: u.rol, ...(await registratieOpties({ webauthnId, naam: ouderNaam }, [], { soort: 'uitnodiging', tokenHash, naam: ouderNaam, webauthnId })) });
  });

  app.post('/auth/uitnodiging/voltooi', async (c) => {
    const body = await leesJson(c);
    const open = registraties.neem(body?.['uitdagingId']);
    if (!open || open.gegevens.soort !== 'uitnodiging') return c.json({ fout: 'Begin opnieuw.' }, 400);
    const passkey = await controleerRegistratie(body?.['antwoord'], open.uitdaging);
    if (!passkey) return c.json({ fout: 'De passkey kon niet worden bevestigd.' }, 400);
    // Pas nu de uitnodiging gebruiken (atomair): twee gelijktijdige pogingen → één ouder.
    const u = opslag.toegang.gebruikUitnodiging(open.gegevens.tokenHash, nu().toISOString());
    if (!u) return c.json({ fout: 'Deze uitnodiging is niet (meer) geldig.' }, 410);
    if (opslag.gezinnen.haal(u.gezinId)?.geblokkeerdOp) return c.json({ fout: 'Dit gezin is geblokkeerd.' }, 403);
    const g = opslag.voorGezin(u.gezinId);
    const ouder = g.ouders.voegToe(u.rol, open.gegevens.naam, open.gegevens.webauthnId);
    g.ouders.voegPasskeyToe(ouder.id, passkey);
    let herstelcode: string | null = null;
    if (opslag.modus === 'thuis') {
      herstelcode = nieuweHerstelcode();
      g.ouders.zetHerstelcode(ouder.id, hashHerstelcode(herstelcode));
      opHerstelcode?.(g, ouder.id, herstelcode);
    }
    g.wijzigingen.log(`${ouder.weergavenaam} doet mee als ${u.rol}`, { ouderId: ouder.id });
    startSessie(c, opslag, origin, nu(), { gezinId: u.gezinId, ouderId: ouder.id }, 'volledig');
    return c.json({ rol: u.rol, herstelcode });
  });

  // --- Extra passkey (ook vanuit een herstelsessie) --------------------------------------------
  app.post('/auth/passkey/start', vereisOuder(opslag, origin, nu, true), async (c) => {
    const ouder = c.get('ouder');
    const g = opslag.voorGezin(ouder.gezinId);
    const bestaand = g.ouders.passkeys(ouder.ouderId).map((p) => p.credentialId);
    const persoon = g.ouders.haal(ouder.ouderId);
    return c.json(
      await registratieOpties({ webauthnId: persoon?.webauthnId || nieuweWebauthnId(), naam: persoon?.weergavenaam ?? 'Ouder' }, bestaand, {
        soort: 'extra',
        gezinId: ouder.gezinId,
        ouderId: ouder.ouderId,
        herstel: ouder.soort === 'herstel',
      }),
    );
  });

  app.post('/auth/passkey/voltooi', vereisOuder(opslag, origin, nu, true), async (c) => {
    const ouder = c.get('ouder');
    const body = await leesJson(c);
    const open = registraties.neem(body?.['uitdagingId']);
    if (!open || open.gegevens.soort !== 'extra' || open.gegevens.ouderId !== ouder.ouderId) return c.json({ fout: 'Begin opnieuw.' }, 400);
    const passkey = await controleerRegistratie(body?.['antwoord'], open.uitdaging);
    if (!passkey) return c.json({ fout: 'De passkey kon niet worden bevestigd.' }, 400);
    const g = opslag.voorGezin(ouder.gezinId);
    if (opslag.toegang.passkey(passkey.credentialId)) return c.json({ fout: 'Deze passkey bestaat al.' }, 409);
    let herstelcode: string | null = null;
    if (ouder.soort === 'herstel') {
      // Nu pas de herstelcode verbruiken, atomair en samen met de uitgifte van de nieuwe. Een
      // tweede herstelsessie met dezelfde code faalt hier (de hash is dan al vervangen).
      const bewijs = herstelBewijs.get(ouder.tokenHash);
      if (!bewijs || bewijs.ouderId !== ouder.ouderId) return c.json({ fout: 'Begin opnieuw met je herstelcode.' }, 400);
      herstelcode = nieuweHerstelcode();
      const gelukt = g.ouders.herstelMetPasskey(ouder.ouderId, bewijs.hash, hashHerstelcode(herstelcode), passkey);
      herstelBewijs.delete(ouder.tokenHash);
      if (!gelukt) return c.json({ fout: 'Deze herstelcode is al gebruikt.' }, 409);
      opHerstelcode?.(g, ouder.ouderId, herstelcode);
    } else {
      g.ouders.voegPasskeyToe(ouder.ouderId, passkey);
    }
    g.wijzigingen.log(ouder.soort === 'herstel' ? 'Herstelcode gebruikt, nieuwe passkey' : 'Passkey toegevoegd', { ouderId: ouder.ouderId });
    if (ouder.soort === 'herstel') {
      // Na herstel: alle oude sessies weg en een volledige sessie.
      opslag.toegang.verwijderSessiesVanOuder(ouder.ouderId);
      startSessie(c, opslag, origin, nu(), ouder, 'volledig');
    }
    return c.json({ ok: true, herstelcode });
  });

  app.post('/auth/uitloggen', async (c) => {
    const sessie = leesSessie(c, opslag, origin, nu());
    if (sessie) opslag.toegang.verwijderSessie(sessie.tokenHash);
    wisSessieCookie(c, origin);
    return c.json({ ok: true });
  });

  app.get('/auth/ik', vereisOuder(opslag, origin, nu, true), (c) => {
    const ouder = c.get('ouder');
    const persoon = opslag.voorGezin(ouder.gezinId).ouders.haal(ouder.ouderId);
    return c.json({ id: ouder.ouderId, naam: persoon?.weergavenaam ?? '', rol: ouder.rol satisfies Rol, sessie: ouder.soort });
  });

  return app;
}
