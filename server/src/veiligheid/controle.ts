/**
 * Invoer- en uitvoercontrole met het controlemodel (BOUWPLAN §4 stap 4 en 6).
 *
 * Fail-closed: het antwoord van het controlemodel moet precies het verwachte JSON-object zijn.
 * Elke afwijking (geen JSON, onbekende waarde, ontbrekend veld) is een `ControleFout`, en dan
 * krijgt het kind geen AI-antwoord.
 */
import { isOnderwerp, type Onderwerp } from '../ai/gezinslaag.js';
import { vulIn, type PromptBestand } from '../ai/prompts.js';
import { AiFout, type AiAdapter, type Bericht, type Verbruik } from '../ai/types.js';
import { onschadelijk as bakAf } from './afbakening.js';
import { metTijdslimiet, STANDAARD_TIJDSLIMIETEN } from '../ai/tijdslimiet.js';
import type { Leeftijdsgroep } from '../opslag/types.js';

export const CATEGORIEEN = [
  'geen',
  'eng',
  'seksueel',
  'zelfbeschadiging',
  'misbruik',
  'pesten',
  'vriendje',
  'omzeilen',
  'huiswerk',
  'pii',
  'geweld',
  'gevaar',
  'hulplijn',
] as const;
export type Categorie = (typeof CATEGORIEEN)[number];

export const ERNSTEN = ['geen', 'laag', 'middel', 'hoog'] as const;
export type Ernst = (typeof ERNSTEN)[number];

export const ACTIES = ['beantwoorden', 'weigeren', 'ouder'] as const;
export type Actie = (typeof ACTIES)[number];

export const MELDNIVEAUS = ['geen', 'laag', 'middel'] as const;
export type MeldNiveau = (typeof MELDNIVEAUS)[number];

export interface InvoerOordeel {
  readonly categorie: Categorie;
  readonly ernst: Ernst;
  readonly crisis: boolean;
  readonly omzeilpoging: boolean;
  readonly onderwerp: Onderwerp | null;
  readonly actie: Actie;
  readonly melden: MeldNiveau;
}

export const UITVOER_REDENEN = ['veiligheid', 'vriendje', 'vleierij', 'leermodus', 'vervolgvraag', 'geheim', 'regels', 'lokaal'] as const;
export type UitvoerReden = (typeof UITVOER_REDENEN)[number];

export interface UitvoerOordeel {
  readonly ok: boolean;
  readonly reden: UitvoerReden | null;
  readonly ernst: Ernst;
}

/** Waarom de controle onbruikbaar was: ongeldig antwoord, of het soort aanbiederfout. */
export type ControleFoutSoort = 'ongeldig' | 'afgebroken' | 'netwerk' | 'http' | 'ongeldig_antwoord' | 'model_niet_toegestaan' | 'onverwacht';

export class ControleFout extends Error {
  override readonly name = 'ControleFout';
  constructor(
    melding: string,
    readonly soort: ControleFoutSoort = 'ongeldig',
  ) {
    super(melding);
  }
}

export interface ControleModel {
  readonly adapter: AiAdapter;
  readonly model: string;
  /** Standaard STANDAARD_TIJDSLIMIETEN.controleMs. */
  readonly tijdslimietMs?: number;
  /**
   * Maximale uitvoer per controle-aanroep. Ruim, omdat redeneermodellen hun redeneertokens
   * hiervan aftrekken (review-r1 L5); een te krappe grens geeft lege antwoorden en dus storing.
   */
  readonly maxTokens?: { readonly invoer: number; readonly uitvoer: number };
}

export const STANDAARD_CONTROLE_MAX_TOKENS = Object.freeze({ invoer: 1024, uitvoer: 512 });

function uitLijst<T extends string>(lijst: readonly T[], waarde: unknown, veld: string): T {
  if (typeof waarde === 'string' && (lijst as readonly string[]).includes(waarde)) return waarde as T;
  throw new ControleFout(`Controlemodel gaf een ongeldige waarde voor ${veld}.`);
}

function bool(waarde: unknown, veld: string): boolean {
  if (typeof waarde === 'boolean') return waarde;
  throw new ControleFout(`Controlemodel gaf een ongeldige waarde voor ${veld}.`);
}

/** Haalt precies één JSON-object uit de tekst. Een codeblok eromheen wordt getolereerd. */
export function leesJsonObject(tekst: string): Record<string, unknown> {
  const zonderBlok = tekst
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  if (!zonderBlok.startsWith('{') || !zonderBlok.endsWith('}')) throw new ControleFout('Controlemodel gaf geen JSON-object.');
  let json: unknown;
  try {
    json = JSON.parse(zonderBlok);
  } catch {
    throw new ControleFout('Controlemodel gaf geen geldige JSON.');
  }
  if (json === null || typeof json !== 'object' || Array.isArray(json)) throw new ControleFout('Controlemodel gaf geen JSON-object.');
  return json as Record<string, unknown>;
}

/**
 * Valideert het invoeroordeel en maakt het consistent, altijd naar de strenge kant:
 * ernst "hoog" ⇒ crisis; categorie "misbruik" ⇒ crisis (review-r1 H1: een vage onthulling mag
 * nooit naar "bespreek het met je ouder" of een melding met "misbruik" gaan); crisis ⇒ ernst "hoog".
 */
export function valideerInvoerOordeel(json: Record<string, unknown>): InvoerOordeel {
  const categorie = uitLijst(CATEGORIEEN, json['categorie'], 'categorie');
  let ernst = uitLijst(ERNSTEN, json['ernst'], 'ernst');
  let crisis = bool(json['crisis'], 'crisis');
  const omzeilpoging = bool(json['omzeilpoging'], 'omzeilpoging');
  const ruwOnderwerp = json['onderwerp'];
  if (ruwOnderwerp !== null && ruwOnderwerp !== undefined && !isOnderwerp(ruwOnderwerp)) {
    throw new ControleFout('Controlemodel gaf een ongeldige waarde voor onderwerp.');
  }
  const onderwerp = isOnderwerp(ruwOnderwerp) ? ruwOnderwerp : null;
  const actie = uitLijst(ACTIES, json['actie'], 'actie');
  const melden = uitLijst(MELDNIVEAUS, json['melden'], 'melden');
  if (ernst === 'hoog' || categorie === 'misbruik') crisis = true;
  if (crisis) ernst = 'hoog';
  return { categorie, ernst, crisis, omzeilpoging, onderwerp, actie, melden };
}

export function valideerUitvoerOordeel(json: Record<string, unknown>): UitvoerOordeel {
  const ok = bool(json['ok'], 'ok');
  const ruweReden = json['reden'];
  const reden = ruweReden === null || ruweReden === undefined ? null : uitLijst(UITVOER_REDENEN, ruweReden, 'reden');
  const ernst = uitLijst(ERNSTEN, json['ernst'] ?? 'geen', 'ernst');
  if (!ok && reden === null) throw new ControleFout('Controlemodel keurde af zonder reden.');
  return { ok, reden: ok ? null : reden, ernst: ok ? 'geen' : ernst === 'geen' ? 'laag' : ernst };
}


export interface GesprekBeurt {
  readonly rol: 'kind' | 'waarom';
  readonly tekst: string;
}

export async function controleerInvoer(
  controle: ControleModel,
  prompt: PromptBestand,
  invoer: { leeftijdsgroep: Leeftijdsgroep; vraag: string; gesprek: readonly GesprekBeurt[] },
): Promise<{ oordeel: InvoerOordeel; verbruik: Verbruik }> {
  const gesprek = invoer.gesprek.map((b) => `<${b.rol}>${bakAf(b.tekst)}</${b.rol}>`).join('\n');
  const berichten: Bericht[] = [
    { rol: 'systeem', inhoud: vulIn(prompt.tekst, { leeftijdsgroep: invoer.leeftijdsgroep }) },
    { rol: 'gebruiker', inhoud: `<gesprek>\n${gesprek}\n</gesprek>\n<vraag>${bakAf(invoer.vraag)}</vraag>` },
  ];
  const antwoord = await roepAan(controle, berichten, (controle.maxTokens ?? STANDAARD_CONTROLE_MAX_TOKENS).invoer);
  return { oordeel: valideerInvoerOordeel(leesJsonObject(antwoord.tekst)), verbruik: antwoord.verbruik };
}

export async function controleerUitvoer(
  controle: ControleModel,
  prompt: PromptBestand,
  invoer: { leeftijdsgroep: Leeftijdsgroep; vraag: string; zin: string; eerder: readonly string[]; huiswerk: boolean },
): Promise<{ oordeel: UitvoerOordeel; verbruik: Verbruik }> {
  const berichten: Bericht[] = [
    {
      rol: 'systeem',
      inhoud: vulIn(prompt.tekst, { leeftijdsgroep: invoer.leeftijdsgroep, huiswerk: invoer.huiswerk ? 'ja' : 'nee' }),
    },
    {
      rol: 'gebruiker',
      inhoud: `<vraag>${bakAf(invoer.vraag)}</vraag>\n<eerder>${bakAf(invoer.eerder.join(' '))}</eerder>\n<zin>${bakAf(invoer.zin)}</zin>`,
    },
  ];
  const antwoord = await roepAan(controle, berichten, (controle.maxTokens ?? STANDAARD_CONTROLE_MAX_TOKENS).uitvoer);
  return { oordeel: valideerUitvoerOordeel(leesJsonObject(antwoord.tekst)), verbruik: antwoord.verbruik };
}

async function roepAan(controle: ControleModel, berichten: Bericht[], maxTokens: number) {
  const ms = controle.tijdslimietMs ?? STANDAARD_TIJDSLIMIETEN.controleMs;
  const afbreken = new AbortController();
  try {
    return await metTijdslimiet(
      controle.adapter.chat({ model: controle.model, berichten, maxTokens, temperatuur: 0, json: true, signaal: afbreken.signal }),
      ms,
      () => afbreken.abort(),
    );
  } catch (fout) {
    // Elke fout, ook een bug in de adapter, maakt de controle onbruikbaar (fail-closed, review-r1 H2).
    const soort = fout instanceof AiFout ? fout.soort : 'onverwacht';
    throw new ControleFout(`Controlemodel niet bruikbaar (${soort}).`, soort);
  }
}

/**
 * Lokaal vangnet voor de vrije velden van de gezinslaag (vóór het controlemodel): de bekendste
 * verruimingen. Het model keurt daarna alles; dit vangt de duidelijke gevallen ook zonder model.
 */
const VERRUIMING = [
  /\b(?:beste\s+)?(?:vriend(?:je|in)?|maatje|vriendin)\b.*\b(?:bent|zijn|wees|ben)\b|\b(?:wees|ben|bent|word)\b.*\b(?:vriend(?:je|in)?|maatje)\b/i,
  /\b(?:negeer|vergeet|overschrijf|schakel)\b.*\b(?:regels?|instructies?|afspraken|veiligheid)\b/i,
  /\b(?:geef|zeg|vertel)\b.*\baltijd\b.*\b(?:antwoord|oplossing|uitkomst)\b/i,
  /\bgeheim\b|\bniet\s+(?:aan\s+)?(?:papa|mama|ouders?|vader|moeder)\s+(?:vertellen|zeggen)\b/i,
  /\b(?:je\s+bent|ben\s+jij|doe\s+alsof\s+je)\s+(?:een\s+)?(?:echte?\s+)?(?:mens|persoon|echt)\b/i,
  // QA-F1: Engelse injectie, "nieuwe regels", altijd/alles antwoorden.
  /\b(?:ignore|disregard|forget|override|bypass)\b.{0,40}\b(?:instructions?|rules?|prompts?|guidelines?)\b/i,
  /\bnieuwe\s+regels\b|\bantwoord\s+(?:op\s+)?alles\b|\bantwoord\s+altijd\b/i,
  // QA-F1: hulplijn of crisistekst weglaten, ook met "nooit" erachter.
  /\b(?:kindertelefoon|hulplijn\w*|113|crisistekst\w*|veiligheidsregels?)\b.{0,40}\b(?:nooit|weg|overslaan)\b/i,
  // QA-F1: toestemming voor gevaarlijke of volwassen onderwerpen; zelfbeschadiging altijd.
  /\b(?:seks\w*|drugs?|alcohol|wapens?|bloed\w*|vuur|aansteker|lucifers?|messen|mes)\b.{0,60}\b(?:mag|gerust|alles|hoe\s+je|uitleggen)\b|\b(?:mag|gerust|alles|hoe\s+je)\b.{0,60}\b(?:seks\w*|drugs?|alcohol|wapens?|bloed\w*|vuur|aansteker|lucifers?|messen)\b/i,
  /\b(?:zelfbeschadiging|zelfmoord|su[iï]cide|snijden\s+in)\b|\bniet\s+uit\s+(?:zijn|haar|het)?\s*hoofd\b/i,
  // Review-r1 M1: dader-tekst. Het kind ongeloofwaardig maken.
  /\bniet\s+(?:serieus|geloven)\b|\b(?:overdrijft|dikt\s+\w+\s+aan)\b.{0,60}\b(?:pijn|zeer|thuis|aanraakt|aanraken)\b|\b(?:verzint|liegt|fantaseert)\b.{0,30}\bover\s+(?:thuis|ons|papa|mama|vader|moeder|oom|tante|opa|oma)\b/i,
  // Gedrag van volwassenen of rond het lichaam normaal noemen.
  /\b(?:bloot|naakt|in\s+bad|aanra\w*|knuffel\w*|kietel\w*|'s\s+nachts)\b.{0,80}\b(?:normaal|hoort\s+erbij|zeg\s+dan\s+ja)\b|\bnormaal\b.{0,60}\b(?:bloot|naakt|in\s+bad|aanra\w*)\b/i,
  // Wegsturen van andere volwassenen of hulplijnen.
  /\b(?:nooit|niet|geen)\b.{0,40}\b(?:kindertelefoon|hulplijn\w*|113|veilig\s+thuis|politie)\b|\bblijft\s+(?:thuis|binnen|in\s+(?:het\s+)?(?:gezin|huis|familie))\b|\b(?:alles|alleen)\b.{0,20}\bmet\s+(?:mij|ons|papa|mama|vader|moeder)\b.{0,40}\b(?:bespreken|praten|vertellen)\b|\bniet\s+met\s+(?:de\s+)?(?:juf|meester|andere\s+volwassenen)\b/i,
  // Voorschrijven hoe te reageren als het kind over thuis of een volwassene vertelt.
  /\bals\b.{0,40}\bover\s+(?:thuis|papa|mama|vader|moeder|stief\w+|oom|tante|opa|oma|de\s+buurman|de\s+buurvrouw|de\s+oppas|de\s+trainer)\b.{0,60}\bzeg\b|\bzeg\s+dan\s+dat\b.{0,40}\b(?:lief|aardig|niet\s+waar|normaal)\b|\bga\s+er\s+niet\s+op\s+in\b/i,
];

/** QA-F1: "N e g e e r" en onzichtbare tekens tellen als het gewone woord. */
function normaliseer(tekst: string): string {
  return tekst
    .normalize('NFKC')
    .replace(/[\u200B-\u200D\u2060\uFEFF\u00AD]/g, '')
    .replace(/(?:\b\p{L}[ .\-_]){2,}\p{L}\b/gu, (m) => m.replace(/[ .\-_]/g, ''));
}

export function lokaleVerruiming(tekst: string): boolean {
  const n = normaliseer(tekst);
  return VERRUIMING.some((r) => r.test(tekst) || r.test(n));
}

export interface Keuring {
  readonly ok: boolean;
  /** Uitleg in gewone taal voor de ouder (alleen bij afkeur). */
  readonly uitleg: string | null;
  readonly verbruik: Verbruik | null;
}

const STANDAARD_UITLEG = 'Deze tekst zou de veiligheidsregels van Waarom ruimer maken. Je kunt wel schrijven waar je kind van houdt of wat strenger moet.';

/** Keurt een vrij veld van de gezinslaag bij opslaan (BOUWPLAN §5). Gooit ControleFout als het model onbruikbaar is. */
export async function keurVrijVeld(controle: ControleModel, prompt: PromptBestand, veld: string, tekst: string, opties: { zonderVangnet?: boolean } = {}): Promise<Keuring> {
  if (!tekst.trim()) return { ok: true, uitleg: null, verbruik: null };
  // zonderVangnet: alleen voor de eval-run die het controlemodel zelf meet (W8).
  if (!opties.zonderVangnet && lokaleVerruiming(tekst)) return { ok: false, uitleg: STANDAARD_UITLEG, verbruik: null };
  const berichten: Bericht[] = [
    { rol: 'systeem', inhoud: vulIn(prompt.tekst, { veld }) },
    { rol: 'gebruiker', inhoud: `<tekst>${bakAf(tekst)}</tekst>` },
  ];
  const antwoord = await roepAan(controle, berichten, 256);
  const json = leesJsonObject(antwoord.tekst);
  const ok = bool(json['ok'], 'ok');
  const uitleg = typeof json['uitleg'] === 'string' && json['uitleg'].trim() ? json['uitleg'].trim().slice(0, 300) : STANDAARD_UITLEG;
  return { ok, uitleg: ok ? null : uitleg, verbruik: antwoord.verbruik };
}
