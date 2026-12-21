/**
 * De AI-koppeling van een gezin in productie (M4, BOUWPLAN §3): OpenRouter via OAuth PKCE. De
 * sleutel staat versleuteld met de serversleutel in `koppeling_ai`; alleen toegestane modellen
 * (review-r2 P4); spraak via dezelfde sleutel met dezelfde privacyinstellingen.
 */
import { createHash, hkdfSync, randomBytes } from 'node:crypto';
import { KluisFout, ontsleutelTekst, versleutelTekst } from '../kluis.js';
import type { Logger } from '../logger.js';
import type { GezinId, GezinOpslag, KoppelingRij, Opslag } from '../opslag/types.js';
import type { AiKoppeling } from '../routes/kind.js';
import { kostenMicroEur, STANDAARD_EUR_PER_USD } from './kosten.js';
import { aanbiedersVoor, ANTWOORDMODELLEN, leesVoorkeur, STANDAARD_SPRAAKMODEL, type AiVoorkeur } from './modellen.js';
import { maakOpenAiAdapter } from './openai-adapter.js';
import { maakOpenRouterStt } from './stt.js';
import type { AiAdapter } from './types.js';

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

/** Aanbevolen (en standaard) modellen; alleen deze zijn toegestaan bij OpenRouter (review-r2 P4). */
export const STANDAARD_ANTWOORDMODEL = 'anthropic/claude-haiku-5.5';
export const STANDAARD_CONTROLEMODEL = 'anthropic/claude-haiku-5.5';
/** Alle modellen uit de catalogus (ai/modellen.ts): alleen met een ZDR-aanbieder. */
export const TOEGESTANE_MODELLEN_OPENROUTER: readonly string[] = ANTWOORDMODELLEN.map((m) => m.id);
/** De lijst van vóór 2026-12-21: een partner die precies deze had, krijgt de nieuwe er automatisch bij. */
export const OUDE_STANDAARD_MODELLEN: readonly string[] = ['anthropic/claude-haiku-5.5', 'openai/gpt-5-mini'];

export const OPENROUTER_AUTH = 'https://openrouter.ai/auth';
export const OPENROUTER_API = 'https://openrouter.ai/api/v1';
/** In-region routing (alleen OpenRouter Business/Enterprise): de hele verwerking blijft in de EU. */
export const OPENROUTER_API_EU = 'https://eu.openrouter.ai/api/v1';
/** Verval van de sleutel, zoals OpenRouter het in het formulier invult. */
const VERVAL: Readonly<Record<number, string>> = { 1: '30-days', 3: '90-days', 6: '180-days', 12: '1-year', 0: 'never' };
export const VERVAL_MAANDEN = Object.keys(VERVAL).map(Number);

// Review-r2 nit: de AI-sleutel met een eigen HKDF-subsleutel van de serversleutel (niet de serversleutel
// zelf). De oude vorm (M4 vóór de nit: serversleutel, context `ai-sleutel|<gezin>`) wordt nog gelezen
// en bij het starten en bij het eerste gebruik opnieuw ingepakt.
const AI_INFO = 'waarom-ai-sleutel-v1';
const aiSubsleutel = (serversleutel: Uint8Array) => new Uint8Array(hkdfSync('sha256', serversleutel, new Uint8Array(0), AI_INFO, 32));
const context = (gezinId: GezinId) => `ai-sleutel-v1|${gezinId}`;
const oudeContext = (gezinId: GezinId) => `ai-sleutel|${gezinId}`;

export function versleutelAiSleutel(serversleutel: Uint8Array, gezinId: GezinId, sleutel: string): Uint8Array {
  return versleutelTekst(aiSubsleutel(serversleutel), sleutel, context(gezinId));
}

/** Ontsleutelt; een sleutel in de oude vorm wordt meteen opnieuw ingepakt. Gooit KluisFout als geen van beide past. */
export function ontsleutelAiSleutel(g: GezinOpslag, serversleutel: Uint8Array, k: KoppelingRij & { sleutel: Uint8Array }): string {
  try {
    return ontsleutelTekst(aiSubsleutel(serversleutel), k.sleutel, context(g.gezinId));
  } catch (fout) {
    if (!(fout instanceof KluisFout)) throw fout;
    const tekst = ontsleutelTekst(serversleutel, k.sleutel, oudeContext(g.gezinId));
    g.koppelingen.vervangSleutel(k.id, k.sleutel, versleutelAiSleutel(serversleutel, g.gezinId, tekst));
    return tekst;
  }
}

/** Bij het starten: een AI-sleutel in de oude vorm opnieuw inpakken. Stil als er niets te doen is. */
export function migreerAiSleutel(g: GezinOpslag, serversleutel: Uint8Array): void {
  const k = g.koppelingen.actief();
  if (k?.sleutel) ontsleutelAiSleutel(g, serversleutel, { ...k, sleutel: k.sleutel });
}

/** PKCE: een verifier per poging, de challenge = base64url(sha256(verifier)). */
export function nieuwePkce(): { verifier: string; challenge: string; state: string } {
  const verifier = randomBytes(32).toString('base64url');
  return { verifier, challenge: createHash('sha256').update(verifier).digest('base64url'), state: randomBytes(16).toString('base64url') };
}

export function autorisatieUrl(o: { callback: string; challenge: string; state: string; limietUsd: number | null; vervalMaanden: number }): string {
  const q = new URLSearchParams({ callback_url: o.callback, code_challenge: o.challenge, code_challenge_method: 'S256', state: o.state, key_label: 'Waarom' });
  if (o.limietUsd !== null) q.set('limit', o.limietUsd.toFixed(2));
  const verval = VERVAL[o.vervalMaanden];
  if (verval) q.set('expiration', verval);
  return `${OPENROUTER_AUTH}?${q.toString()}`;
}

/** Wisselt de code (met de verifier) voor een sleutel op het account van de ouder. */
export async function wisselCode(doeFetch: Fetch, code: string, verifier: string): Promise<string> {
  const res = await doeFetch(`${OPENROUTER_API}/auth/keys`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ code, code_verifier: verifier, code_challenge_method: 'S256' }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`OpenRouter weigerde de code (HTTP ${res.status}).`);
  const json = (await res.json()) as { key?: unknown };
  if (typeof json.key !== 'string' || json.key.length < 20 || json.key.length > 500) throw new Error('OpenRouter gaf geen bruikbare sleutel.');
  return json.key;
}

/** Link naar de sleutel op OpenRouter (om hem daar ook te verwijderen): sha256 van de sleutel. */
export const sleutelPagina = (sleutel: string) => `https://openrouter.ai/keys/${createHash('sha256').update(sleutel).digest('hex')}`;

export interface ProductieAiOpties {
  readonly opslag: Opslag;
  readonly serversleutel: Uint8Array;
  readonly logger: Logger;
  readonly nu?: () => Date;
  readonly eurPerUsd?: number;
  readonly fetch?: Fetch;
  /**
   * Partner (M7 punt 3/6): wat de beheerder toestaat. Niet toegestaan = geen AI; modellen = een deel van
   * TOEGESTANE_MODELLEN_OPENROUTER, per aanroep afgedwongen door de adapter.
   */
  readonly partnerRegels?: () => { readonly openrouter: boolean; readonly modellen: readonly string[] };
}

/** Het opgeslagen model als het mag, anders het eerste toegestane (de voorkeur eerst). */
export function kiesModel(gewenst: string | null, standaard: string, toegestaan: readonly string[]): string | undefined {
  for (const m of [gewenst, standaard, ...toegestaan]) if (m && toegestaan.includes(m)) return m;
  return undefined;
}

/** Wat er bij de laatste aanroep echt gebeurde: model en aanbieder zoals OpenRouter ze terugmeldt. */
export interface LaatsteAanroep {
  readonly model: string;
  readonly aanbieder: string;
  readonly op: string;
}

/** Wat de ouder ziet: welke modellen nu gelden (na de regels van de server) en wie ze laatst draaide. */
export interface AiStand {
  readonly voorkeur: AiVoorkeur;
  readonly toegestaan: readonly string[];
  readonly antwoordModel: string | null;
  readonly controleModel: string | null;
  readonly spraakModel: string;
  readonly laatst: { antwoord?: LaatsteAanroep; controle?: LaatsteAanroep; spraak?: LaatsteAanroep };
}

export interface ProductieAi {
  ai(gezinId: GezinId): AiKoppeling | undefined;
  /** Huidige keuze en wat er laatst echt gebeurde (zonder sleutel). */
  stand(gezinId: GezinId): AiStand;
  /** De sleutel (alleen voor de tegoedcontrole en de link naar OpenRouter). */
  sleutel(gezinId: GezinId): string | undefined;
  /** true = tegoed van de sleutel bijna op (< 10% of < $1); undefined = onbekend of geen limiet. */
  tegoedLaag(gezinId: GezinId): Promise<boolean | undefined>;
}

export function maakProductieAi({ opslag, serversleutel, logger, nu = () => new Date(), eurPerUsd = STANDAARD_EUR_PER_USD, fetch: f, partnerRegels }: ProductieAiOpties): ProductieAi {
  const doeFetch: Fetch = f ?? ((url, init) => fetch(url, init));
  const cache = new Map<string, AiKoppeling>();
  const perGezin = new Map<GezinId, string>();
  /** Alleen in het geheugen: na een herstart is "laatst" leeg tot de volgende vraag. */
  const laatst = new Map<GezinId, AiStand['laatst']>();
  const voorkeurVan = (gezinId: GezinId): AiVoorkeur => leesVoorkeur(opslag.voorGezin(gezinId).gezinInstellingen.haal()['ai']);
  const toegestaanNu = (): readonly string[] => {
    const regels = partnerRegels?.();
    if (regels && !regels.openrouter) return [];
    return regels ? TOEGESTANE_MODELLEN_OPENROUTER.filter((m) => regels.modellen.includes(m)) : TOEGESTANE_MODELLEN_OPENROUTER;
  };

  const geldig = (gezinId: GezinId): KoppelingRij | undefined => {
    const k = opslag.voorGezin(gezinId).koppelingen.actief();
    if (!k || k.soort !== 'openrouter' || !k.sleutel) return undefined;
    if (k.vervaltOp && Date.parse(k.vervaltOp) <= nu().getTime()) return undefined;
    return k;
  };
  const sleutel = (gezinId: GezinId): string | undefined => {
    const k = geldig(gezinId);
    if (!k?.sleutel) return undefined;
    try {
      return ontsleutelAiSleutel(opslag.voorGezin(gezinId), serversleutel, { ...k, sleutel: k.sleutel });
    } catch (fout) {
      if (fout instanceof KluisFout) logger.fout('AI-sleutel niet te openen (andere serversleutel?)', {});
      return undefined;
    }
  };

  return {
    sleutel,
    stand(gezinId) {
      const voorkeur = voorkeurVan(gezinId);
      const k = opslag.voorGezin(gezinId).koppelingen.actief();
      const toegestaan = toegestaanNu();
      return {
        voorkeur,
        toegestaan,
        antwoordModel: kiesModel(voorkeur.antwoordModel ?? k?.modelAntwoord ?? null, STANDAARD_ANTWOORDMODEL, toegestaan) ?? null,
        controleModel: kiesModel(voorkeur.controleModel ?? k?.modelControle ?? null, STANDAARD_CONTROLEMODEL, toegestaan) ?? null,
        spraakModel: voorkeur.spraakModel ?? STANDAARD_SPRAAKMODEL,
        laatst: laatst.get(gezinId) ?? {},
      };
    },
    ai(gezinId) {
      const k = geldig(gezinId);
      if (!k) return undefined;
      const regels = partnerRegels?.();
      if (regels && !regels.openrouter) return undefined;
      const toegestaan = regels ? TOEGESTANE_MODELLEN_OPENROUTER.filter((m) => regels.modellen.includes(m)) : TOEGESTANE_MODELLEN_OPENROUTER;
      const voorkeur = voorkeurVan(gezinId);
      const controleModel = kiesModel(voorkeur.controleModel ?? k.modelControle, STANDAARD_CONTROLEMODEL, toegestaan);
      const antwoordModel = kiesModel(voorkeur.antwoordModel ?? k.modelAntwoord, STANDAARD_ANTWOORDMODEL, toegestaan);
      if (!controleModel || !antwoordModel) return undefined;
      const spraakModel = voorkeur.spraakModel ?? STANDAARD_SPRAAKMODEL;
      const sleutelCache = `${k.id}|${toegestaan.join(',')}|${JSON.stringify(voorkeur)}`;
      const bewaard = cache.get(sleutelCache);
      if (bewaard) return bewaard;
      const s = sleutel(gezinId);
      if (!s) return undefined;
      const basisUrl = voorkeur.euRegio ? OPENROUTER_API_EU : OPENROUTER_API;
      const onthoud = (rol: 'antwoord' | 'controle' | 'spraak') => (model: string, aanbieder: string) => {
        const l = laatst.get(gezinId) ?? {};
        laatst.set(gezinId, { ...l, [rol]: { model, aanbieder, op: nu().toISOString() } });
      };
      const maak = (rol: 'antwoord' | 'controle') =>
        maakOpenAiAdapter({ soort: 'openrouter', basisUrl, sleutel: s, toegestaneModellen: toegestaan, fetch: doeFetch, aanbieders: (m) => aanbiedersVoor(m, voorkeur), bijAanbieder: onthoud(rol) });
      const creativiteit = voorkeur.creativiteit;
      const antwoordAdapter: AiAdapter = creativiteit === undefined ? maak('antwoord') : metTemperatuur(maak('antwoord'), creativiteit);
      const koppeling: AiKoppeling = {
        controle: { adapter: maak('controle'), model: controleModel },
        antwoord: { adapter: antwoordAdapter, model: antwoordModel },
        kosten: (v) => kostenMicroEur(v.verbruik, v.model, { eurPerUsd }),
        stt: maakOpenRouterStt({ sleutel: s, basisUrl, fetch: doeFetch, model: spraakModel, bijAanbieder: onthoud('spraak') }),
        sttKosten: (usd) => Math.ceil(usd * eurPerUsd * 1_000_000),
      };
      // Eén koppeling per id; een nieuwe of ingetrokken koppeling krijgt een ander id.
      // Partner: veel gezinnen tegelijk, dus een begrensde cache. Een oude (ingetrokken of vervangen)
      // koppeling van dit gezin gaat er meteen uit, zodat die sleutel niet in het geheugen blijft.
      const vorige = perGezin.get(gezinId);
      if (vorige) cache.delete(vorige);
      if (cache.size >= 500) cache.delete(cache.keys().next().value ?? '');
      cache.set(sleutelCache, koppeling);
      perGezin.set(gezinId, sleutelCache);
      return koppeling;
    },
    async tegoedLaag(gezinId) {
      const s = sleutel(gezinId);
      if (!s) return undefined;
      const res = await doeFetch(`${OPENROUTER_API}/key`, { headers: { authorization: `Bearer ${s}` }, signal: AbortSignal.timeout(10_000) });
      if (!res.ok) return undefined;
      const d = ((await res.json()) as { data?: { limit?: unknown; limit_remaining?: unknown } }).data;
      if (typeof d?.limit !== 'number' || typeof d.limit_remaining !== 'number') return undefined;
      return d.limit_remaining < Math.max(1, d.limit * 0.1);
    },
  };
}

/** Zet de temperatuur van elk verzoek op de keuze van de ouder (alleen het antwoordmodel). */
export function metTemperatuur(adapter: AiAdapter, temperatuur: number): AiAdapter {
  return {
    naam: adapter.naam,
    chat: (v) => adapter.chat({ ...v, temperatuur }),
    stream: (v) => adapter.stream({ ...v, temperatuur }),
  };
}
