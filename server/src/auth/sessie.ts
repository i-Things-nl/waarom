/**
 * Ouder-sessies (cookie), CSRF-bescherming, rollen en het apparaattoken van de kind-app.
 *
 * - Cookie: HttpOnly, SameSite=Strict, Path=/; met https `Secure` en de `__Host-`-prefix.
 * - CSRF: elk verzoek dat iets verandert moet een `Origin` hebben die precies `config.origin` is en
 *   JSON sturen. Een formulier van een andere site kan geen van beide.
 * - Het `GezinId` komt alleen hieruit (sessie of apparaattoken), nooit uit het verzoek.
 */
import type { Context, MiddlewareHandler } from 'hono';
import { getCookie, setCookie } from 'hono/cookie';
import type { ApparaatId, GezinId, KindId, Opslag, OuderId, Rol } from '../opslag/types.js';
import { hashToken, isTokenVorm, nieuwToken } from './tokens.js';

export const SESSIE_VOLLEDIG_MS = 14 * 24 * 60 * 60_000;
export const SESSIE_HERSTEL_MS = 15 * 60_000;
/** Review-r2 O3: een apparaattoken werkt hooguit een jaar; na 300 dagen vraagt de server om een nieuw. */
const DAG = 24 * 60 * 60_000;
export const APPARAAT_TOKEN_MAX_MS = 365 * DAG;
export const APPARAAT_TOKEN_VERNIEUW_MS = 300 * DAG;
/** Na vernieuwen blijft het vorige token zo lang geldig (een verloren antwoord ontkoppelt de tablet niet). */
export const APPARAAT_VORIGE_MS = 7 * DAG;
/** Header in elk antwoord aan een tablet waarvan het token vernieuwd moet worden. */
export const VERNIEUW_HEADER = 'x-waarom-token';

export interface OuderContext {
  readonly gezinId: GezinId;
  readonly ouderId: OuderId;
  readonly rol: Rol;
  readonly soort: 'volledig' | 'herstel';
  readonly tokenHash: string;
}

export interface KindContext {
  readonly gezinId: GezinId;
  readonly kindId: KindId;
  readonly apparaatId: ApparaatId;
  /** Ingetrokken apparaat of geblokkeerd gezin: alleen nog vangnet en hulplijn, geen AI. */
  readonly geweigerd: 'apparaat_ingetrokken' | 'gezin_geblokkeerd' | null;
}

export interface AuthVariabelen {
  ouder: OuderContext;
  kind: KindContext;
}

export type AuthContext = Context<{ Variables: AuthVariabelen }>;

export function cookieNaam(origin: string): string {
  return origin.startsWith('https://') ? '__Host-waarom_sessie' : 'waarom_sessie';
}

export function startSessie(
  c: Context,
  opslag: Opslag,
  origin: string,
  nu: Date,
  wie: { gezinId: GezinId; ouderId: OuderId },
  soort: 'volledig' | 'herstel',
): string {
  const token = nieuwToken();
  const duur = soort === 'volledig' ? SESSIE_VOLLEDIG_MS : SESSIE_HERSTEL_MS;
  const tokenHash = hashToken(token);
  opslag.toegang.maakSessie(tokenHash, wie.gezinId, wie.ouderId, soort, new Date(nu.getTime() + duur).toISOString());
  setCookie(c, cookieNaam(origin), token, {
    httpOnly: true,
    sameSite: 'Strict',
    secure: origin.startsWith('https://'),
    path: '/',
    maxAge: Math.floor(duur / 1000),
  });
  return tokenHash;
}

export function wisSessieCookie(c: Context, origin: string): void {
  setCookie(c, cookieNaam(origin), '', { httpOnly: true, sameSite: 'Strict', secure: origin.startsWith('https://'), path: '/', maxAge: 0 });
}

/** Leest de sessie; `undefined` bij geen, verlopen of onbekende sessie, of een verwijderde ouder. */
export function leesSessie(c: Context, opslag: Opslag, origin: string, nu: Date): OuderContext | undefined {
  const token = getCookie(c, cookieNaam(origin));
  if (!isTokenVorm(token)) return undefined;
  const tokenHash = hashToken(token);
  const sessie = opslag.toegang.sessie(tokenHash);
  if (!sessie) return undefined;
  if (sessie.verlooptOp <= nu.toISOString()) {
    opslag.toegang.verwijderSessie(tokenHash);
    return undefined;
  }
  const gezin = opslag.gezinnen.haal(sessie.gezinId);
  if (!gezin) return undefined;
  const ouder = opslag.voorGezin(sessie.gezinId).ouders.haal(sessie.ouderId);
  if (!ouder) return undefined;
  return { gezinId: sessie.gezinId, ouderId: sessie.ouderId, rol: ouder.rol, soort: sessie.soort, tokenHash };
}

/**
 * Vereist een ingelogde ouder. Een herstelsessie mag alleen waar `herstelMag` staat (een nieuwe
 * passkey registreren). Een geblokkeerd gezin krijgt 403, ook met een geldige sessie.
 */
export function vereisOuder(opslag: Opslag, origin: string, nu: () => Date, herstelMag = false): MiddlewareHandler<{ Variables: AuthVariabelen }> {
  return async (c, next) => {
    const ouder = leesSessie(c, opslag, origin, nu());
    if (!ouder) return c.json({ fout: 'Log opnieuw in.' }, 401);
    if (opslag.gezinnen.haal(ouder.gezinId)?.geblokkeerdOp) return c.json({ fout: 'Dit gezin is geblokkeerd.' }, 403);
    if (ouder.soort === 'herstel' && !herstelMag) return c.json({ fout: 'Maak eerst een nieuwe passkey aan.' }, 403);
    c.set('ouder', ouder);
    await next();
  };
}

/** Rollen. De verzorger ziet en wijzigt alleen tijden en budget, nooit inhoud. */
export function vereisRol(...rollen: Rol[]): MiddlewareHandler<{ Variables: AuthVariabelen }> {
  return async (c, next) => {
    if (!rollen.includes(c.get('ouder').rol)) return c.json({ fout: 'Dat mag je rol niet.' }, 403);
    await next();
  };
}

/** CSRF: alles behalve GET/HEAD moet van ons eigen adres komen en JSON zijn. */
export function csrf(origin: string): MiddlewareHandler {
  return async (c, next) => {
    if (c.req.method === 'GET' || c.req.method === 'HEAD') return next();
    if (c.req.header('origin') !== origin) return c.json({ fout: 'Verzoek van een ander adres geweigerd.' }, 403);
    const soort = c.req.header('content-type') ?? '';
    if (c.req.method !== 'DELETE' && !/^application\/json\b/i.test(soort)) return c.json({ fout: 'Alleen JSON.' }, 415);
    return next();
  };
}

/** Apparaattoken van de kind-app: `Authorization: Bearer <token>`. Nooit in de URL. */
export function vereisApparaat(opslag: Opslag, nu: () => Date): MiddlewareHandler<{ Variables: AuthVariabelen }> {
  return async (c, next) => {
    const kop = c.req.header('authorization') ?? '';
    const token = kop.startsWith('Bearer ') ? kop.slice(7).trim() : undefined;
    if (!isTokenVorm(token)) return c.json({ fout: 'Deze tablet is niet gekoppeld.' }, 401);
    const apparaat = opslag.toegang.apparaat(hashToken(token), nu().toISOString());
    if (!apparaat) return c.json({ fout: 'Deze tablet is niet gekoppeld.' }, 401);
    const leeftijd = nu().getTime() - Date.parse(apparaat.tokenOp);
    if (leeftijd >= APPARAAT_TOKEN_MAX_MS) return c.json({ fout: 'Deze tablet moet opnieuw gekoppeld worden. Vraag je ouder.', verlopen: true }, 401);
    if (leeftijd >= APPARAAT_TOKEN_VERNIEUW_MS) c.header(VERNIEUW_HEADER, 'vernieuwen');
    const gezin = opslag.gezinnen.haal(apparaat.gezinId);
    if (!gezin) return c.json({ fout: 'Deze tablet is niet gekoppeld.' }, 401);
    if (!apparaat.ingetrokkenOp) opslag.toegang.zieApparaat(apparaat.apparaatId, nu().toISOString());
    c.set('kind', {
      gezinId: apparaat.gezinId,
      kindId: apparaat.kindId,
      apparaatId: apparaat.apparaatId,
      geweigerd: apparaat.ingetrokkenOp ? 'apparaat_ingetrokken' : gezin.geblokkeerdOp ? 'gezin_geblokkeerd' : null,
    });
    await next();
  };
}

/** Een JSON-body als object, of undefined (geen fout naar buiten over het waarom). */
export async function leesJson(c: Context): Promise<Record<string, unknown> | undefined> {
  try {
    const body: unknown = await c.req.json();
    return body !== null && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}
