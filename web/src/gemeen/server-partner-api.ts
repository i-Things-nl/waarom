// De echte server-aansluiting van de partnermodus (M7): inloggen van ouders en beheerders (magic link, passkey)
// en het beheerscherm. Contract: server-commit 9bc44a2 (routes onder /api/partner, /api/beheer en /api/ouder/ai).
//
// - Sessies zijn HttpOnly-cookies; deze code ziet ze nooit. Elke wijziging gaat met `Origin` (de browser zet die
//   zelf) en JSON.
// - Fouten van de server zijn Nederlandse zinnen (`{fout}`); die gooien we door als Error.
// - Het antwoord op `vraagLink` is altijd hetzelfde, ook als het adres onbekend is.
import { startAuthentication, startRegistration } from '@simplewebauthn/browser';
import type {
  AuditRegel,
  BeheerApi,
  BeheerGezin,
  BeheerKoppelingen,
  BeheerOverzicht,
  Bewaartermijnen,
  Huisstijl,
  IncidentVoorbeeld,
  LinkUitkomst,
  PartnerAuthApi,
  PartnerInfo,
  Sessie,
  SmtpInstelling,
  VraagLinkUitkomst,
} from './partner-api.ts';

type Json = Record<string, unknown>;

export interface ServerPartnerOpties {
  fetch?: typeof fetch;
  /** Het OpenRouter-maximum per maand dat de partner-onboarding instelt (de partnerflow heeft geen limietscherm). */
  limietEuro?: number | null;
}

/** Standaard maximum per maand bij OpenRouter in de partnerflow, tot de ouder het bij OpenRouter zelf verandert. */
export const PARTNER_STANDAARD_LIMIET_EURO = 10;

function maakHulp(doeFetch: typeof fetch) {
  async function vraag(methode: string, pad: string, body?: unknown): Promise<{ status: number; ok: boolean; data: Json }> {
    const res = await doeFetch(pad, {
      method: methode,
      credentials: 'same-origin',
      headers: body === undefined ? {} : { 'content-type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const data = (await res.json().catch(() => ({}))) as Json;
    return { status: res.status, ok: res.ok, data };
  }
  async function json<T = Json>(methode: string, pad: string, body?: unknown): Promise<T> {
    const r = await vraag(methode, pad, body);
    if (!r.ok) throw new Error(typeof r.data['fout'] === 'string' ? r.data['fout'] : `Er ging iets mis (${r.status}).`);
    return r.data as T;
  }
  return { vraag, json };
}

type RegistratieOpties = Parameters<typeof startRegistration>[0]['optionsJSON'];
type InlogOpties = Parameters<typeof startAuthentication>[0]['optionsJSON'];

/** Passkey maken of gebruiken: een afgebroken prompt of een toestel zonder passkey is `ok: false`, geen fout. */
async function ceremonie(f: () => Promise<unknown>): Promise<{ ok: boolean }> {
  try {
    await f();
    return { ok: true };
  } catch (e) {
    if (e instanceof Error && (e.name === 'NotAllowedError' || e.name === 'AbortError' || e.name === 'NotSupportedError' || e.name === 'InvalidStateError')) return { ok: false };
    throw e;
  }
}

/**
 * Inloggen voor ouders (`basis: 'ouder'`: /api/partner en /api/auth) of voor de beheerder van de partner
 * (`basis: 'beheer'`: alles onder /api/beheer/auth, een eigen cookie van 8 uur).
 */
export function maakServerPartnerAuth(basis: 'ouder' | 'beheer', o: ServerPartnerOpties = {}): PartnerAuthApi {
  const doeFetch = o.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  const { vraag, json } = maakHulp(doeFetch);
  const link = basis === 'ouder' ? '/api/partner/link' : '/api/beheer/auth/link';
  const sessiePad = basis === 'ouder' ? '/api/partner/sessie' : '/api/beheer/auth/sessie';
  const passkeyPad = basis === 'ouder' ? '/api/auth/passkey' : '/api/beheer/auth/passkey';
  const inlogPad = basis === 'ouder' ? '/api/auth/inloggen' : '/api/beheer/auth/inloggen';
  const limiet = o.limietEuro === undefined ? PARTNER_STANDAARD_LIMIET_EURO : o.limietEuro;

  return {
    partner: () => json<PartnerInfo>('GET', '/api/partner/info'),
    async sessie(): Promise<Sessie> {
      const r = await vraag('GET', sessiePad);
      if (r.status === 401) return { ingelogd: false, passkey: false, voornaam: null, nieuw: false };
      if (!r.ok) throw new Error(typeof r.data['fout'] === 'string' ? r.data['fout'] : `Er ging iets mis (${r.status}).`);
      return r.data as unknown as Sessie;
    },
    async vraagLink(email): Promise<VraagLinkUitkomst> {
      const r = await vraag('POST', link, { email });
      if (r.ok) return { ok: true };
      if (r.status === 429) return { ok: false, fout: 'te-vaak', opnieuwOverS: typeof r.data['opnieuwOverS'] === 'number' ? r.data['opnieuwOverS'] : 60 };
      throw new Error(typeof r.data['fout'] === 'string' ? r.data['fout'] : 'Dit e-mailadres lijkt niet te kloppen.');
    },
    async verifieerLink(token): Promise<LinkUitkomst> {
      const r = await vraag('POST', `${link}/verifieer`, { token });
      if (r.ok) return { ok: true, nieuw: r.data['nieuw'] === true };
      if (r.status === 403) return { ok: false, fout: 'geblokkeerd' };
      const fout = r.data['fout'];
      if (fout === 'verlopen' || fout === 'gebruikt') return { ok: false, fout };
      // Elke andere afwijzing leest de ouder als een link die niet meer werkt.
      return { ok: false, fout: 'verlopen' };
    },
    maakPasskey: () =>
      ceremonie(async () => {
        const start = await json<{ uitdagingId: string; opties: RegistratieOpties }>('POST', `${passkeyPad}/start`, {});
        const antwoord = await startRegistration({ optionsJSON: start.opties });
        await json('POST', `${passkeyPad}/voltooi`, { uitdagingId: start.uitdagingId, antwoord });
      }),
    loginMetPasskey: () =>
      ceremonie(async () => {
        const start = await json<{ uitdagingId: string; opties: InlogOpties }>('POST', `${inlogPad}/start`, {});
        const antwoord = await startAuthentication({ optionsJSON: start.opties });
        await json('POST', `${inlogPad}/voltooi`, { uitdagingId: start.uitdagingId, antwoord });
      }),
    async startOpenRouter() {
      // Terug komt de browser op /ouder/?code=…&state=…; main.tsx rondt dat af (verwerkAiTerugkeer), zoals in Thuis.
      return json<{ url: string }>('POST', '/api/ouder/ai/start', { limietEuro: limiet, vervalMaanden: 12, terug: 'ouder' });
    },
    async rondOpenRouterAf() {
      // Alleen de nep gebruikt `#oauth=`; de echte terugkeer loopt via ?code=&state= (verwerkAiTerugkeer).
      return { ok: false };
    },
  };
}

/** Het beheerscherm van de partner (alles onder /api/beheer, eigen cookie). Geen gesprekken, kinderen of sleutels. */
export function maakServerBeheerApi(o: ServerPartnerOpties = {}): BeheerApi & { uitloggen(): Promise<void> } {
  const doeFetch = o.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  const { json } = maakHulp(doeFetch);
  const B = '/api/beheer';
  return {
    partner: () => json<PartnerInfo>('GET', '/api/partner/info'),
    overzicht: () => json<BeheerOverzicht>('GET', `${B}/overzicht`),
    gezinnen: (zoek) => json<{ gezinnen?: BeheerGezin[] } | BeheerGezin[]>('GET', `${B}/gezinnen?zoek=${encodeURIComponent(zoek)}`).then((d) => (Array.isArray(d) ? d : (d.gezinnen ?? []))),
    async blokkeer(id, geblokkeerd) {
      await json('POST', `${B}/gezinnen/${encodeURIComponent(id)}/blokkeer`, { geblokkeerd });
    },
    verwijder: (id, bevestiging) => json<{ ok: boolean }>('POST', `${B}/gezinnen/${encodeURIComponent(id)}/verwijder`, { bevestiging }),
    toonEmail: (id) => json<{ email: string }>('POST', `${B}/gezinnen/${encodeURIComponent(id)}/email`, {}),
    auditlog: () => json<{ regels?: AuditRegel[] } | AuditRegel[]>('GET', `${B}/audit`).then((d) => (Array.isArray(d) ? d : (d.regels ?? []))),
    koppelingen: () => json<BeheerKoppelingen>('GET', `${B}/koppelingen`),
    async bewaarKoppelingen(k) {
      await json('PUT', `${B}/koppelingen`, k);
    },
    privacygegevens: async () => (await json<PartnerInfo>('GET', '/api/partner/info')).privacy ?? { adres: '', contact: '', links: '', contactBibliotheek: '' },
    bewaarPrivacygegevens: (p) => json<{ ok: true } | { ok: false; uitleg: string }>('PUT', `${B}/privacygegevens`, p),
    huisstijl: () => json<Huisstijl>('GET', `${B}/huisstijl`),
    bewaarHuisstijl: (h) => json<{ ok: true } | { ok: false; uitleg: string }>('PUT', `${B}/huisstijl`, h),
    smtp: () => json<SmtpInstelling>('GET', `${B}/smtp`),
    async bewaarSmtp(s, wachtwoord) {
      await json('PUT', `${B}/smtp`, { smtp: s, wachtwoord });
    },
    testmail: () => json<{ ok: boolean; melding: string }>('POST', `${B}/smtp/test`, {}),
    bewaartermijnen: () => json<Bewaartermijnen>('GET', `${B}/bewaartermijnen`),
    bewaarBewaartermijnen: (t) => json<{ ok: true } | { ok: false; uitleg: string }>('PUT', `${B}/bewaartermijnen`, t),
    incident: () => json<IncidentVoorbeeld>('GET', `${B}/incident`),
    verstuurIncident: (wat, bevestiging) => json<{ ok: boolean; aantal: number; op: string }>('POST', `${B}/incident`, { wat, bevestiging }),
    async uitloggen() {
      await json('POST', `${B}/auth/uitloggen`, {});
    },
  };
}
