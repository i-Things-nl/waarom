/**
 * Instellingen van de partner (M7 punt 6): huisstijl, SMTP, toegestane koppelingen en modellen,
 * bewaartermijnen. Opgeslagen in `partner_instelling` (JSON). Het SMTP-wachtwoord staat er versleuteld
 * in met een eigen subsleutel van de serversleutel; het beheerscherm kan het nooit teruglezen.
 */
import { hkdfSync } from 'node:crypto';
import { ontsleutelTekst, versleutelTekst } from '../kluis.js';
import { OUDE_STANDAARD_MODELLEN, TOEGESTANE_MODELLEN_OPENROUTER } from '../ai/koppeling.js';
import { ANTWOORDMODELLEN } from '../ai/modellen.js';
import type { PartnerOpslag } from '../opslag/partner-sqlite.js';

export interface Huisstijl {
  naam: string;
  /** data-URL (png, jpeg of webp) of null */
  logo: string | null;
  domein: string;
}

export interface Smtp {
  host: string;
  poort: number;
  gebruiker: string;
  afzenderNaam: string;
  afzenderAdres: string;
  /** versleuteld (base64) of null */
  wachtwoord: string | null;
}

/** Velden van docs/partner/privacyverklaring.md die de partner invult (de app vult de [ ] ermee). */
export interface PrivacyGegevens {
  adres: string;
  contact: string;
  links: string;
  contactBibliotheek: string;
}

export interface Koppelingen {
  openrouter: boolean;
  eigenAanbieder: boolean;
  lokaalModel: boolean;
  /** ids uit TOEGESTANE_MODELLEN_OPENROUTER die deze partner toestaat */
  modellen: string[];
}

export interface Bewaartermijnen {
  meldingenDagen: number;
  verbruikMaanden: number;
  magicLinkMinuten: number;
}

export interface Incident {
  aantal: number;
  op: string;
}

/** Strengste standaard: alleen OpenRouter, alle ingebouwde modellen, korte bewaartermijnen. */
export const STANDAARD = {
  huisstijl: { naam: 'Waarom', logo: null, domein: '' } as Huisstijl,
  smtp: { host: '', poort: 587, gebruiker: '', afzenderNaam: 'Waarom', afzenderAdres: '', wachtwoord: null } as Smtp,
  koppelingen: { openrouter: true, eigenAanbieder: false, lokaalModel: false, modellen: [...TOEGESTANE_MODELLEN_OPENROUTER] } as Koppelingen,
  bewaartermijnen: { meldingenDagen: 30, verbruikMaanden: 12, magicLinkMinuten: 15 } as Bewaartermijnen,
  privacy: { adres: '', contact: '', links: '', contactBibliotheek: '' } as PrivacyGegevens,
};

/** Korter mag, langer niet: langer bewaren hoort in de privacyverklaring en de DPIA (dan: code aanpassen). */
export const GRENZEN = {
  meldingenDagen: [1, 30],
  verbruikMaanden: [1, 12],
  magicLinkMinuten: [5, 15],
} as const;

/** Leesbare namen van de ingebouwde modellen (de lijst zelf staat in ai/koppeling.ts). */
export const MODEL_NAMEN: Readonly<Record<string, string>> = Object.fromEntries(ANTWOORDMODELLEN.map((m) => [m.id, `${m.naam} (${m.maker.replace(/ \(.*\)$/, '')})`]));

const SMTP_INFO = 'waarom-partner-smtp-v1';
const smtpSleutel = (serversleutel: Uint8Array) => new Uint8Array(hkdfSync('sha256', serversleutel, new Uint8Array(0), SMTP_INFO, 32));

export interface PartnerInstellingen {
  huisstijl(): Huisstijl;
  zetHuisstijl(h: Huisstijl): void;
  smtp(): Smtp;
  /** `wachtwoord`: null = ongewijzigd laten, '' = wissen, anders nieuw. */
  zetSmtp(s: Omit<Smtp, 'wachtwoord'>, wachtwoord: string | null): void;
  smtpWachtwoord(): string | null;
  koppelingen(): Koppelingen;
  zetKoppelingen(k: Koppelingen): void;
  bewaartermijnen(): Bewaartermijnen;
  zetBewaartermijnen(b: Bewaartermijnen): void;
  incident(): Incident | null;
  zetIncident(i: Incident): void;
  privacy(): PrivacyGegevens;
  zetPrivacy(p: PrivacyGegevens): void;
}

export function maakPartnerInstellingen(p: PartnerOpslag, serversleutel: Uint8Array): PartnerInstellingen {
  const lees = <T extends object>(sleutel: string, standaard: T): T => ({ ...standaard, ...((p.instelling(sleutel) as Partial<T> | undefined) ?? {}) });
  return {
    huisstijl: () => lees('huisstijl', STANDAARD.huisstijl),
    zetHuisstijl: (h) => p.zetInstelling('huisstijl', h),
    smtp: () => lees('smtp', STANDAARD.smtp),
    zetSmtp(s, wachtwoord) {
      const oud = lees('smtp', STANDAARD.smtp);
      const ww = wachtwoord === null ? oud.wachtwoord : wachtwoord === '' ? null : Buffer.from(versleutelTekst(smtpSleutel(serversleutel), wachtwoord, 'smtp')).toString('base64');
      p.zetInstelling('smtp', { ...s, wachtwoord: ww });
    },
    smtpWachtwoord() {
      const ww = lees('smtp', STANDAARD.smtp).wachtwoord;
      return ww ? ontsleutelTekst(smtpSleutel(serversleutel), Buffer.from(ww, 'base64'), 'smtp') : null;
    },
    koppelingen() {
      const k = lees('koppelingen', STANDAARD.koppelingen);
      // Wie nooit iets aan de modellen veranderde (precies de oude standaardlijst), krijgt de nieuwe er
      // vanzelf bij (2026-12-21). Een bewuste keuze van de beheerder blijft staan.
      const oud = (p.instelling('koppelingen') as { modellenV2?: unknown } | undefined)?.modellenV2 !== true && k.modellen.length === OUDE_STANDAARD_MODELLEN.length && OUDE_STANDAARD_MODELLEN.every((m) => k.modellen.includes(m));
      const modellen = oud ? [...TOEGESTANE_MODELLEN_OPENROUTER] : k.modellen;
      // Alleen ingebouwde modellen: een id die uit de code verdwijnt, valt hier ook weg.
      return { ...k, modellen: modellen.filter((m) => TOEGESTANE_MODELLEN_OPENROUTER.includes(m)) };
    },
    zetKoppelingen: (k) => p.zetInstelling('koppelingen', { ...k, modellenV2: true }),
    bewaartermijnen: () => lees('bewaartermijnen', STANDAARD.bewaartermijnen),
    zetBewaartermijnen: (b) => p.zetInstelling('bewaartermijnen', b),
    incident: () => (p.instelling('incident') as Incident | undefined) ?? null,
    zetIncident: (i) => p.zetInstelling('incident', i),
    privacy: () => lees('privacy', STANDAARD.privacy),
    zetPrivacy: (x) => p.zetInstelling('privacy', x),
  };
}

/** Platte tekst (geen opmaak, geen HTML): de app zet hem in de verklaring, en die toont geen HTML. */
export function controleerPrivacy(x: unknown): PrivacyGegevens | string {
  const p = x as Record<string, unknown> | null;
  const uit: Record<string, string> = {};
  for (const [veld, max] of [['adres', 200], ['contact', 200], ['links', 500], ['contactBibliotheek', 200]] as const) {
    const w = p?.[veld];
    if (typeof w !== 'string') return 'Vul alle velden in (leeg mag).';
    const t = w.trim();
    if (t.length > max) return `Dit veld is te lang (hooguit ${max} tekens).`;
    // eslint-disable-next-line no-control-regex
    if (/[\u0000-\u0008\u000b-\u001f\u007f<>]/.test(t)) return 'Gebruik geen < of > en geen speciale tekens.';
    uit[veld] = t;
  }
  return uit as unknown as PrivacyGegevens;
}

// ---------- Validatie (het beheerscherm stuurt dit; de server vertrouwt het niet) ----------

const LOGO = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const EMAIL = /^[^\s@<>"]{1,64}@[^\s@<>"]{1,189}\.[^\s@<>"]{2,}$/;
const HOST = /^[a-z0-9.-]{1,253}$/i;

export function controleerHuisstijl(x: unknown): Huisstijl | string {
  const h = x as Partial<Huisstijl> | null;
  const naam = typeof h?.naam === 'string' ? h.naam.trim() : '';
  if (naam.length < 2 || naam.length > 60) return 'Geef een naam van 2 tot 60 tekens.';
  if (h?.logo !== null && (typeof h?.logo !== 'string' || h.logo.length > 300_000 || !LOGO.test(h.logo))) return 'Het logo moet een PNG, JPEG of WebP van hooguit 200 kB zijn.';
  // Review-r2 L2: het domein komt uit de configuratie (WAAROM_DOMEIN/WAAROM_ORIGIN), niet uit het beheerscherm.
  // Een meegestuurd domein wordt genegeerd; GET /api/beheer/huisstijl toont het echte.
  return { naam, logo: h.logo ?? null, domein: '' };
}

export function controleerSmtp(x: unknown): Omit<Smtp, 'wachtwoord'> | string {
  const s = x as Partial<Smtp> | null;
  const host = typeof s?.host === 'string' ? s.host.trim() : '';
  if (host !== '' && !HOST.test(host)) return 'Dat is geen geldige servernaam.';
  const poort = s?.poort;
  if (typeof poort !== 'number' || !Number.isInteger(poort) || poort < 1 || poort > 65535) return 'Kies een poort tussen 1 en 65535.';
  const gebruiker = typeof s?.gebruiker === 'string' ? s.gebruiker.trim().slice(0, 254) : '';
  const afzenderNaam = typeof s?.afzenderNaam === 'string' ? s.afzenderNaam.trim() : '';
  if (afzenderNaam.length > 60 || /[\r\n<>"]/.test(afzenderNaam)) return 'De afzendernaam is te lang of bevat vreemde tekens.';
  const afzenderAdres = typeof s?.afzenderAdres === 'string' ? s.afzenderAdres.trim() : '';
  if (afzenderAdres !== '' && !EMAIL.test(afzenderAdres)) return 'Dat is geen geldig afzenderadres.';
  return { host, poort, gebruiker, afzenderNaam, afzenderAdres };
}

export function controleerKoppelingen(x: unknown): Koppelingen | string {
  const k = x as { openrouter?: unknown; eigenAanbieder?: unknown; lokaalModel?: unknown; modellen?: unknown } | null;
  if (typeof k?.openrouter !== 'boolean' || typeof k.eigenAanbieder !== 'boolean' || typeof k.lokaalModel !== 'boolean') return 'Ongeldige koppelingen.';
  if (!k.openrouter && !k.eigenAanbieder && !k.lokaalModel) return 'Sta minstens één koppeling toe.';
  if (!Array.isArray(k.modellen)) return 'Ongeldige modellen.';
  // Het scherm stuurt Model-objecten ({id, toegestaan}); alleen ingebouwde ids tellen.
  const ids = (k.modellen as unknown[])
    .map((m) => (typeof m === 'string' ? m : m && typeof m === 'object' && (m as { toegestaan?: unknown }).toegestaan === true ? (m as { id?: unknown }).id : undefined))
    .filter((m): m is string => typeof m === 'string' && TOEGESTANE_MODELLEN_OPENROUTER.includes(m));
  if (ids.length === 0) return 'Sta minstens één model toe.';
  return { openrouter: k.openrouter, eigenAanbieder: k.eigenAanbieder, lokaalModel: k.lokaalModel, modellen: [...new Set(ids)] };
}

export function controleerBewaartermijnen(x: unknown): Bewaartermijnen | string {
  const b = x as Partial<Bewaartermijnen> | null;
  for (const [veld, [min, max]] of Object.entries(GRENZEN) as [keyof Bewaartermijnen, readonly [number, number]][]) {
    const w = b?.[veld];
    if (typeof w !== 'number' || !Number.isInteger(w) || w < min || w > max) {
      const wat = veld === 'meldingenDagen' ? `meldingen ${min} tot ${max} dagen` : veld === 'verbruikMaanden' ? `verbruik ${min} tot ${max} maanden` : `inloglink ${min} tot ${max} minuten`;
      return `Korter mag, langer niet zonder dit in je privacyverklaring te zetten (${wat}).`;
    }
  }
  return { meldingenDagen: b!.meldingenDagen!, verbruikMaanden: b!.verbruikMaanden!, magicLinkMinuten: b!.magicLinkMinuten! };
}
