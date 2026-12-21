/**
 * Welke AI-modellen een gezin kan kiezen, wie ze draait en waar (december 2026).
 *
 * Alleen modellen met een "Zero Data Retention"-aanbieder op OpenRouter: Waarom stuurt bij elke aanroep
 * `zdr: true` mee, dus een model zonder zo'n aanbieder zou altijd falen. Gecontroleerd op 2026-12-21 met
 * `GET https://openrouter.ai/api/v1/endpoints/zdr`.
 *
 * Regio: OpenRouter publiceert niet in welk datacenter een aanroep precies landt. Wat hier staat is wat de
 * aanbieder zelf zegt of wat de naam van het eindpunt laat zien ("global" = de aanbieder kiest). Alleen met
 * een OpenRouter Business- of Enterprise-account is verwerking in de EU gegarandeerd (eu.openrouter.ai); dat
 * is de schakelaar `euRegio`.
 */

export interface Aanbieder {
  /** OpenRouter-slug voor `provider.only`. */
  readonly id: string;
  readonly naam: string;
  /** Waar de verwerking plaatsvindt, in gewone taal. */
  readonly regio: string;
  /** true als de aanbieder zelf verwerking in de EU belooft. */
  readonly eu: boolean;
}

export interface ModelInfo {
  readonly id: string;
  readonly naam: string;
  /** Het bedrijf dat het model maakt. */
  readonly maker: string;
  /** Eén zin voor de ouder. */
  readonly uitleg: string;
  /** Ruwe prijsindicatie: 1 = goedkoop, 3 = duur. */
  readonly prijs: 1 | 2 | 3;
  readonly aanbieders: readonly Aanbieder[];
  /** Met de veiligheidsevals van Waarom getest (BOUWPLAN §9). */
  readonly getest: boolean;
}

const BEDROCK: Aanbieder = { id: 'amazon-bedrock', naam: 'Amazon Bedrock (AWS)', regio: 'Meestal de VS; AWS kiest het datacenter', eu: false };
const VERTEX: Aanbieder = { id: 'google-vertex', naam: 'Google Cloud Vertex', regio: 'Wereldwijd; Google kiest het datacenter', eu: false };
const AZURE: Aanbieder = { id: 'azure', naam: 'Microsoft Azure', regio: 'Wereldwijd; Microsoft kiest het datacenter', eu: false };
const MISTRAL: Aanbieder = { id: 'mistral', naam: 'Mistral AI', regio: 'Europa (Mistral draait in de EU)', eu: true };

export const ANTWOORDMODELLEN: readonly ModelInfo[] = [
  { id: 'anthropic/claude-haiku-5.5', naam: 'Claude Haiku 5.5', maker: 'Anthropic (VS)', uitleg: 'Aanbevolen. Snel, zorgvuldig en goed in Nederlands.', prijs: 1, aanbieders: [BEDROCK, VERTEX], getest: true },
  { id: 'anthropic/claude-sonnet-5.5', naam: 'Claude Sonnet 5.5', maker: 'Anthropic (VS)', uitleg: 'Slimmer en uitgebreider, maar ongeveer drie keer zo duur.', prijs: 3, aanbieders: [BEDROCK, VERTEX], getest: false },
  { id: 'openai/gpt-5-mini', naam: 'GPT-5 mini', maker: 'OpenAI (VS)', uitleg: 'Goedkoop alternatief van OpenAI.', prijs: 1, aanbieders: [AZURE], getest: true },
  { id: 'mistralai/mistral-medium-3-5', naam: 'Mistral Medium 3.5', maker: 'Mistral AI (Frankrijk)', uitleg: 'Europees model, verwerkt in de EU.', prijs: 2, aanbieders: [MISTRAL], getest: false },
  { id: 'mistralai/mistral-small-2603', naam: 'Mistral Small', maker: 'Mistral AI (Frankrijk)', uitleg: 'Europees en goedkoop; eenvoudiger antwoorden.', prijs: 1, aanbieders: [MISTRAL], getest: false },
  { id: 'google/gemini-3.5-flash', naam: 'Gemini 3.5 Flash', maker: 'Google (VS)', uitleg: 'Snel model van Google.', prijs: 1, aanbieders: [VERTEX], getest: false },
];

const DEEPINFRA: Aanbieder = { id: 'deepinfra', naam: 'DeepInfra', regio: 'VS', eu: false };
const GROQ: Aanbieder = { id: 'groq', naam: 'Groq', regio: 'VS', eu: false };
const TOGETHER: Aanbieder = { id: 'together', naam: 'Together AI', regio: 'VS', eu: false };
const ELEVENLABS: Aanbieder = { id: 'elevenlabs', naam: 'ElevenLabs', regio: 'VS of EU; ElevenLabs kiest', eu: false };

export const SPRAAKMODELLEN: readonly ModelInfo[] = [
  { id: 'openai/whisper-large-v3', naam: 'Whisper Large v3', maker: 'OpenAI (open source)', uitleg: 'Aanbevolen. Het volledige Whisper-model: verstaat kinderen en Nederlands beter dan de Turbo-versie.', prijs: 1, aanbieders: [GROQ, TOGETHER, DEEPINFRA], getest: true },
  { id: 'mistralai/voxtral-small-transcribe-3-0', naam: 'Voxtral Small Transcribe', maker: 'Mistral AI (Frankrijk)', uitleg: 'Europees spraakmodel, verwerkt in de EU.', prijs: 1, aanbieders: [MISTRAL], getest: false },
  { id: 'elevenlabs/scribe-v3', naam: 'ElevenLabs Scribe v3', maker: 'ElevenLabs', uitleg: 'Zeer nauwkeurig, ook bij rommelige of zachte spraak. Iets duurder.', prijs: 2, aanbieders: [ELEVENLABS], getest: false },
  { id: 'openai/whisper-large-v3-turbo', naam: 'Whisper Large v3 Turbo', maker: 'OpenAI (open source)', uitleg: 'Sneller, maar verstaat kinderstemmen minder goed. Was de standaard tot december 2026.', prijs: 1, aanbieders: [GROQ, DEEPINFRA], getest: true },
];

export const STANDAARD_SPRAAKMODEL = 'openai/whisper-large-v3';
export const STANDAARD_CREATIVITEIT = 0.4;

/** Wat een ouder (beheerder of ouder) per gezin kiest. Alles is optioneel: leeg = standaard. */
export interface AiVoorkeur {
  readonly antwoordModel?: string;
  readonly controleModel?: string;
  readonly spraakModel?: string;
  /** OpenRouter-slug of afwezig (= OpenRouter kiest uit de ZDR-aanbieders). */
  readonly aanbieder?: string;
  /** Via eu.openrouter.ai: alleen met een OpenRouter Business- of Enterprise-account. */
  readonly euRegio?: boolean;
  /** Temperatuur van het antwoordmodel, 0..1. De controle blijft altijd op de vaste stand. */
  readonly creativiteit?: number;
}

export const modelInfo = (id: string): ModelInfo | undefined => [...ANTWOORDMODELLEN, ...SPRAAKMODELLEN].find((m) => m.id === id);

/** Leest de voorkeur uit de gezinsinstellingen (`ai`); onbekende waarden vallen weg. */
export function leesVoorkeur(ruw: unknown): AiVoorkeur {
  if (!ruw || typeof ruw !== 'object' || Array.isArray(ruw)) return {};
  const r = ruw as Record<string, unknown>;
  const chat = (x: unknown) => (typeof x === 'string' && ANTWOORDMODELLEN.some((m) => m.id === x) ? x : undefined);
  const spraak = typeof r['spraakModel'] === 'string' && SPRAAKMODELLEN.some((m) => m.id === r['spraakModel']) ? (r['spraakModel'] as string) : undefined;
  const alleAanbieders = new Set(ANTWOORDMODELLEN.flatMap((m) => m.aanbieders.map((a) => a.id)));
  const aanbieder = typeof r['aanbieder'] === 'string' && alleAanbieders.has(r['aanbieder']) ? r['aanbieder'] : undefined;
  const cr = r['creativiteit'];
  const creativiteit = typeof cr === 'number' && Number.isFinite(cr) && cr >= 0 && cr <= 1 ? Math.round(cr * 100) / 100 : undefined;
  const a = chat(r['antwoordModel']);
  const c = chat(r['controleModel']);
  return {
    ...(a ? { antwoordModel: a } : {}),
    ...(c ? { controleModel: c } : {}),
    ...(spraak ? { spraakModel: spraak } : {}),
    ...(aanbieder ? { aanbieder } : {}),
    ...(r['euRegio'] === true ? { euRegio: true } : {}),
    ...(creativiteit !== undefined ? { creativiteit } : {}),
  };
}

/** Controleert wat de ouder stuurt; geeft de voorkeur of een foutmelding in gewone taal. */
export function controleerVoorkeur(body: Record<string, unknown> | undefined, toegestaan: readonly string[]): AiVoorkeur | string {
  if (!body) return 'Ongeldige keuze.';
  const v = leesVoorkeur(body);
  for (const veld of ['antwoordModel', 'controleModel'] as const) {
    if (body[veld] !== undefined && body[veld] !== null && body[veld] !== '' && !v[veld]) return 'Dit model kan Waarom niet gebruiken.';
    const m = v[veld];
    if (m && !toegestaan.includes(m)) return 'Dit model is op deze server niet toegestaan.';
  }
  if (body['spraakModel'] && !v.spraakModel) return 'Dit spraakmodel kan Waarom niet gebruiken.';
  if (body['aanbieder'] && body['aanbieder'] !== 'auto' && !v.aanbieder) return 'Onbekende aanbieder.';
  if (body['creativiteit'] !== undefined && body['creativiteit'] !== null && v.creativiteit === undefined) return 'Kies een creativiteit van 0 tot 1.';
  return v;
}

/** De aanbieders waartoe een aanroep beperkt wordt: alleen als het gekozen model die aanbieder kent. */
export function aanbiedersVoor(model: string, voorkeur: AiVoorkeur): string[] | undefined {
  if (!voorkeur.aanbieder) return undefined;
  const info = ANTWOORDMODELLEN.find((m) => m.id === model);
  return info?.aanbieders.some((a) => a.id === voorkeur.aanbieder) ? [voorkeur.aanbieder] : undefined;
}

/** Naam van een aanbieder zoals OpenRouter hem terugmeldt ("Amazon Bedrock") → onze info, als we hem kennen. */
export function aanbiederInfo(naamOfId: string): Aanbieder | undefined {
  const x = naamOfId.toLowerCase();
  const alle = [...ANTWOORDMODELLEN, ...SPRAAKMODELLEN].flatMap((m) => m.aanbieders);
  return alle.find((a) => a.id === x || a.naam.toLowerCase().startsWith(x) || x.startsWith(a.id) || a.naam.toLowerCase().includes(x));
}
