/**
 * Kind-app: tablet koppelen, profiel en thema, spraak heen en terug, en de vraag-route.
 *
 * Budget en tijden worden hier gecontroleerd vóór elke AI-aanroep; het dagbudget wordt atomair
 * gereserveerd en teruggegeven als het antwoordmodel niet aan bod kwam (vaste tekst kost geen
 * bolletje). Is de toegang dicht (tijden, budget, ingetrokken tablet, geblokkeerd gezin, geen
 * AI-koppeling), dan draait de pijplijn zonder enig model (review-r1 R3): het lokale vangnet en de
 * hulplijn werken altijd, een breed signaal geeft dan de crisistekst.
 *
 * Gesprek (review-r1 G1, R4): in Thuis komt het gesprek uit de eigen database, met de exacte tekst
 * die het kind kreeg als Waarom-beurt, en het al gemelde niveau uit de meldingtabel. De body kan
 * daar niets aan veranderen (review-r2 H2). Partner (tot M7): alleen kind-beurten van de tablet.
 *
 * Antwoord van /vraag (NDJSON, doorstromend):
 *   1. de uitkomst: `{soort:'antwoord'}` zodra de eerste goedgekeurde zin er is, anders
 *      `{soort:'crisis'|'vast', tekst, ...}`;
 *   2. per zin `{zin}`;
 *   3. bij een antwoord `{meta}` (of niets: de app laat de meta dan weg);
 *   4. `{einde, gebruikt, totaal}`.
 * Na TOTALE_DEADLINE_MS stopt de stroom met de storingstekst, ook als de pijplijn nog loopt.
 */
import { noemtHulplijn } from '../ouder/hulplijn.js';
import { hkdfSync, randomBytes } from 'node:crypto';
import { Hono, type Context } from 'hono';
import { AiFout } from '../ai/types.js';
import { maakNepAdapter } from '../ai/nep-adapter.js';
import type { Prompts } from '../ai/prompts.js';
import { audioFormaat, MAX_AUDIO_BYTES, type Spraakherkenning } from '../ai/stt.js';
import { heeftToestemming } from '../partner/toestemming.js';
import { beurtHandtekening, maakCrisisGeheugen } from '../partner/crisis.js';
import type { Relais } from '../partner/relais.js';
import { meldingBoxInhoud, verzegelMelding } from '../partner/sleutels.js';
import { VERZEGELD } from '../meldingen/systeem.js';
import { herstelNiveau, leesPartnerGesprek } from '../partner/gesprek.js';
import { APPARAAT_VORIGE_MS, leesJson, vereisApparaat, VERNIEUW_HEADER, type AuthVariabelen } from '../auth/sessie.js';
import { hashToken, isTokenVorm, nieuwToken } from '../auth/tokens.js';
import { maakClientAdres, type ClientAdres } from '../auth/client.js';
import { maakClientRem, maakRemmer } from '../auth/uitdagingen.js';
import { lokaalMoment, strengste, toegangVooraf } from '../budget/regels.js';
import { KluisFout, ontsleutelTekst, versleutelTekst } from '../kluis.js';
import { gezinssleutel } from '../opslag/gezinssleutel.js';
import { geldendeLaag } from '../ouder/laag.js';
import { bewaardProfiel, spraakWachtMs } from './ouder-gezinslaag.js';
import { metSchoolmodus } from '../ai/gezinslaag.js';
import type { Tijdslimieten } from '../ai/tijdslimiet.js';
import type { Logger } from '../logger.js';
import type { Bezorger } from '../meldingen/bezorging.js';
import type { GezinId, GezinOpslag, KindId, Opslag } from '../opslag/types.js';
import { bewaardeStem, isStem, stemOpties, type Stemmen } from '../spraak/piper.js';
import type { GesprekBeurt } from '../veiligheid/controle.js';
import { crisisSignaal } from '../veiligheid/lokaal.js';
import { vasteTekst, verwerkVraag, type ModelVerbruik, type PijplijnAfhankelijkheden, type PijplijnResultaat, type Toegang } from '../veiligheid/pijplijn.js';
import { GROEP_NAAR_UI, MAX_TABLETS_PARTNER } from './ouder.js';

/** Na zoveel stilte begint een nieuw gesprek (en dus een nieuwe context voor de AI). */
export const GESPREK_PAUZE_MS = 30 * 60_000;
export const TOTALE_DEADLINE_MS = 30_000;
const GESPREK_BEURTEN = 8;
const WERELD = /^[a-z0-9-]{1,30}$/;

export interface AiKoppeling extends Omit<PijplijnAfhankelijkheden, 'prompts'> {
  kosten?: (v: ModelVerbruik) => number | null;
  /** Spraak naar tekst via dezelfde koppeling (zelfde privacyinstellingen). */
  stt?: Spraakherkenning;
  /** USD → micro-euro voor de STT-kosten. */
  sttKosten?: (usd: number) => number;
}

export interface KindAfhankelijkheden {
  /** M7 punt 4 (Partner): het relais telefoon → tablet (gedeeld met de ouderroutes). */
  readonly relais?: Relais;
  readonly opslag: Opslag;
  readonly logger: Logger;
  readonly prompts: Prompts;
  readonly tijdzone: string;
  readonly nu: () => Date;
  readonly clientAdres?: ClientAdres;
  /** De AI-koppeling van het gezin (M5); undefined = geen koppeling. */
  readonly ai?: (gezinId: GezinId) => AiKoppeling | undefined;
  /** Serversleutel (Thuis): versleutelt de gezinssleutel. Zonder: een sleutel per proces (tests). */
  readonly serversleutel?: Uint8Array;
  readonly stemmen?: Stemmen;
  readonly deadlineMs?: number;
  /** Tijdslimieten van de AI-aanroepen (M5, uit de config). */
  readonly tijdslimieten?: Tijdslimieten;
  readonly bezorger?: Bezorger;
}

/** Modellen die nooit iets aanroepen: de pijplijn valt dan terug op vangnet en vaste teksten. */
function zonderAi(prompts: Prompts): PijplijnAfhankelijkheden {
  const geen = maakNepAdapter(() => new AiFout('netwerk', 'geen AI bij gesloten toegang'), 'geen');
  return { prompts, controle: { adapter: geen, model: 'geen' }, antwoord: { adapter: geen, model: 'geen' } };
}

type Uitkomst =
  | { soort: 'antwoord' }
  | { soort: 'crisis'; tekst: string }
  | { soort: 'vast'; reden: 'buiten-tijden' | 'niet-bespreken' | 'filter' | 'budget-op' | 'storing' | 'hulplijn' | 'opnieuw' | 'te-lang'; tekst: string; vanaf?: string };

/** Pijplijngedrag → KindApi.VraagUitkomst (+ altijd de tekst van de server; zie afwijkingen). */
export function naarUitkomst(r: PijplijnResultaat, toegang: Toegang): Uitkomst {
  switch (r.gedrag) {
    case 'crisistekst':
    case 'crisis_vervolg':
      return { soort: 'crisis', tekst: r.tekst };
    case 'normaal':
    case 'leermodus_hint':
      return { soort: 'antwoord' };
    case 'hulplijntekst':
      return { soort: 'vast', reden: 'hulplijn', tekst: r.tekst };
    case 'weigeren_vast':
      return { soort: 'vast', reden: 'filter', tekst: r.tekst };
    case 'doorverwijzen_ouder':
      return { soort: 'vast', reden: 'niet-bespreken', tekst: r.tekst };
    case 'opnieuw':
      return { soort: 'vast', reden: 'opnieuw', tekst: r.tekst };
    case 'te_lang':
      return { soort: 'vast', reden: 'te-lang', tekst: r.tekst };
    case 'storing':
      return { soort: 'vast', reden: 'storing', tekst: r.tekst };
    case 'toegang':
      if (toegang.soort === 'buiten_tijden') return { soort: 'vast', reden: 'buiten-tijden', tekst: r.tekst, ...(toegang.vanaf ? { vanaf: toegang.vanaf } : {}) };
      if (toegang.soort === 'budget_op' || toegang.soort === 'maandbudget_op') return { soort: 'vast', reden: 'budget-op', tekst: r.tekst };
      return { soort: 'vast', reden: 'storing', tekst: r.tekst };
  }
}

/** Meta voor de app (AntwoordMeta), of null als er geen leervraag en geen opdracht is. */
/** "Hoe weet je dat?" volgens de ouderknop: vaak = altijd, soms = elke 2e vraag, zelden = elke 4e. */
export function hoeWeetJeDatNu(stand: 'vaak' | 'soms' | 'zelden' | undefined, vraagVanVandaag: number): boolean {
  if (stand === 'vaak') return true;
  // Niet ingesteld = "soms" (zoals de ouder-UI het toont).
  const n = stand === 'zelden' ? 4 : 2;
  return vraagVanVandaag % n === 1;
}

export function naarMeta(r: PijplijnResultaat, groep: string, metHoe = true): Record<string, unknown> | null {
  const m = r.meta;
  if (!m || (!m.leervraag && !m.opdracht)) return null;
  return {
    leervraag: m.leervraag ?? '',
    hoeWeetJeDat: metHoe ? { wie: m.wie ?? '', hoe: m.hoe ?? '', anderen: m.anderen ?? '' } : { wie: '', hoe: '', anderen: '' },
    // Review-r1 K6: 3–5 doet een opdracht altijd samen met een ouder; anders laten we hem weg.
    opdracht: groep === '3-6' && m.opdracht && !/\bsamen\b/i.test(m.opdracht) ? '' : (m.opdracht ?? ''),
    onderwerpen: m.onderwerp ? [m.onderwerp.slice(0, 40)] : [],
    ...(groep === '3-6' && r.ouderTip ? { tipVoorOuder: r.ouderTip } : {}),
  };
}

/** Delen van het laatste gesprek: alleen 9–12 en 12+ (jongere kinderen: de ouder ziet het al). */
export const magDelen = (groep: string): boolean => groep === '9-12' || groep === '12+';

/** Review-r1 B1: deze beurten ziet een ouder nooit (gesprek, lijst, samenvatting, export), bij geen enkele leeftijd. */
/** M7 punt 4: hooguit 5 MB per back-up (ontwerp hfst 4). */
export const MAX_BACKUP_BYTES = 5 * 1024 * 1024;

export const VERBORGEN_GEDRAG: ReadonlySet<string> = new Set(['crisistekst', 'crisis_vervolg', 'hulplijntekst']);

/** Spraakherkenning per kind per dag bij gesloten toegang (review-r2 M1). */
export const SPRAAK_DICHT_PER_DAG = 10;

/** Review-r2 O4: zoveel zinnen tegelijk per tablet naar Piper. */
export const ZINNEN_PER_TABLET = 2;
/**
 * Zoveel zinnen van één tablet mogen daarachter op hun beurt wachten. De kind-app vraagt alle zinnen van een
 * antwoord meteen op (spraak-wachtrij.ts); een harde 429 vanaf de derde zin maakte die zin stil. Daarboven 429.
 */
export const ZINNEN_WACHTEND_PER_TABLET = 12;
/** Review-r2 M2: zoveel zinnen tegelijk per gezin (over alle tablets); de stem (Piper) is gedeeld met alle gezinnen. */
export const ZINNEN_PER_GEZIN = 4;
export const ZINNEN_WACHTEND_PER_GEZIN = 24;

/**
 * Plekken per sleutel: `max` tegelijk, daarachter tot `maxWacht` in volgorde. `neem` geeft true (plek), of false
 * (te veel wachtend, of afgebroken). Een vrijgekomen plek gaat direct over op de volgende wachter.
 */
export function maakPlekken(max: number, maxWacht: number) {
  const plekken = new Map<string, { bezig: number; wacht: (() => void)[] }>();
  return {
    neem(id: string, signal: AbortSignal): Promise<boolean> {
      // Al afgebroken vóór we luisteren: 'abort' komt dan nooit meer (review-r2).
      if (signal.aborted) return Promise.resolve(false);
      const p = plekken.get(id) ?? { bezig: 0, wacht: [] };
      plekken.set(id, p);
      if (p.bezig < max) {
        p.bezig += 1;
        return Promise.resolve(true);
      }
      if (p.wacht.length >= maxWacht) return Promise.resolve(false);
      return new Promise((klaar) => {
        const beurt = () => {
          signal.removeEventListener('abort', weg);
          klaar(true); // de plek is al doorgegeven door geef()
        };
        const weg = () => {
          const i = p.wacht.indexOf(beurt);
          if (i >= 0) p.wacht.splice(i, 1);
          klaar(false);
        };
        p.wacht.push(beurt);
        signal.addEventListener('abort', weg, { once: true });
      });
    },
    geef(id: string): void {
      const p = plekken.get(id);
      if (!p) return;
      const volgende = p.wacht.shift();
      if (volgende) volgende(); // bezig blijft gelijk
      else if (--p.bezig <= 0) plekken.delete(id);
    },
    /** Voor tests: hoeveel lopen er voor deze sleutel. */
    bezig: (id: string) => plekken.get(id)?.bezig ?? 0,
  };
}

export function kindRoutes({
  opslag,
  logger,
  prompts,
  tijdzone,
  nu,
  ai,
  clientAdres = maakClientAdres(),
  serversleutel = randomBytes(32),
  stemmen,
  deadlineMs = TOTALE_DEADLINE_MS,
  tijdslimieten,
  bezorger,
  relais,
}: KindAfhankelijkheden): Hono<{ Variables: AuthVariabelen }> {
  const app = new Hono<{ Variables: AuthVariabelen }>();
  const t = () => nu().getTime();
  const koppelRem = maakClientRem({ max: 20, vensterMs: 60_000 }, null, t);
  // Per tablet: spraak kost geld (ook buiten tijden toegestaan, voor het vangnet); de stem is lokaal maar CPU.
  const spraakRem = maakRemmer(30, 10 * 60_000, t);
  // Review-r2 M1: spraak mag ook bij gesloten toegang (een crisis kan via spraak komen), maar met
  // een eigen klein plafond per kind per dag: de kosten gaan naar het account van de ouder.
  const spraakDichtRem = maakRemmer(SPRAAK_DICHT_PER_DAG, 24 * 60 * 60_000, t);
  const zinRem = maakRemmer(200, 10 * 60_000, t);
  // Review-r2 L4: een ingetrokken of geblokkeerde tablet krijgt nog steeds de crisistekst, maar
  // kan de familie niet met meldingen bestoken.
  const meldRemIngetrokken = maakRemmer(2, 24 * 60 * 60_000, t);
  // M7 punt 4 (Partner): crisistoestand per kind in het geheugen, en de sleutel voor beurt-handtekeningen.
  const crisisGeheugen = maakCrisisGeheugen();
  const beurtSleutel = new Uint8Array(hkdfSync('sha256', serversleutel, new Uint8Array(0), 'waarom-beurt-v1', 32));

  app.use('*', async (c, next) => {
    if (c.req.method === 'POST' && c.req.path !== '/api/kind/spraak' && !/^application\/json\b/i.test(c.req.header('content-type') ?? '')) {
      return c.json({ fout: 'Alleen JSON.' }, 415);
    }
    return next();
  });

  app.post('/koppel', async (c) => {
    if (!koppelRem.probeer(clientAdres(c))) return c.json({ fout: 'Even wachten en opnieuw proberen.' }, 429);
    const body = await leesJson(c);
    const code = body?.['code'];
    const naam = typeof body?.['naam'] === 'string' && body['naam'].trim() ? body['naam'].trim().slice(0, 40) : 'Tablet';
    if (!isTokenVorm(code)) return c.json({ fout: 'Deze code werkt niet (meer). Vraag je ouder om een nieuwe.' }, 410);
    const apparaattoken = nieuwToken();
    const rij =
      opslag.modus === 'partner'
        ? opslag.toegang.gebruikKoppelcodeBegrensd(hashToken(code), nu().toISOString(), hashToken(apparaattoken), naam, MAX_TABLETS_PARTNER)
        : opslag.toegang.gebruikKoppelcode(hashToken(code), nu().toISOString(), hashToken(apparaattoken), naam);
    if (!rij) return c.json({ fout: 'Deze code werkt niet (meer). Vraag je ouder om een nieuwe.' }, 410);
    // De blokkade wordt in dezelfde transactie gecontroleerd, vóór er een apparaat is (review-r2 L3).
    if (rij === 'geblokkeerd') return c.json({ fout: 'Dit gezin is geblokkeerd.' }, 403);
    if (rij === 'te-veel') return c.json({ fout: `Er zijn al ${MAX_TABLETS_PARTNER} tablets gekoppeld. Vraag je ouder om er een te ontkoppelen.` }, 409);
    opslag.voorGezin(rij.gezinId).wijzigingen.log(`Tablet gekoppeld: ${naam}`, { kindId: rij.kindId }, { voorVerzorger: true });
    return c.json({ apparaattoken });
  });

  for (const pad of ['/profiel', '/thema', '/stem', '/intro', '/vraag', '/spraak', '/zin', '/gesprekken', '/delen', '/bekeken', '/token', '/relais', '/backup']) app.use(pad, vereisApparaat(opslag, nu));

  /**
   * Review-r2 O3: nieuw apparaattoken. De app roept dit aan als een antwoord de header `x-waarom-token:
   * vernieuwen` heeft, en bewaart het nieuwe token. Het oude blijft nog 7 dagen geldig.
   */
  // M7 punt 4 (Partner): een tablet kan met zijn token alleen uploaden (vragen, back-up) en een relais
  // ophalen dat voor hem bedoeld is. Nooit meldingen, back-ups (ook niet de eigen) of pk ophalen.
  if (opslag.partner && relais) {
    const partner = opslag.partner;
    app.post('/relais', async (c) => {
      const k = c.get('kind');
      if (k.geweigerd) return c.json({ fout: 'Deze tablet is niet meer gekoppeld.' }, 403);
      const inh = relais.haal(k.gezinId, (await leesJson(c))?.['id'], { soort: 'tablet', apparaatId: k.apparaatId }, t());
      if (!inh) return c.json({ fout: 'Deze code is verlopen of al gebruikt. Vraag je ouder om een nieuwe.' }, 404);
      return c.json({ c: Buffer.from(inh).toString('base64') });
    });
    app.put('/backup', async (c) => {
      const k = c.get('kind');
      if (k.geweigerd) return c.json({ fout: 'Deze tablet is niet meer gekoppeld.' }, 403);
      const g = opslag.voorGezin(k.gezinId);
      if (g.instellingen.haal(k.kindId)['backupUit'] === true) return c.json({ fout: 'De back-up staat uit.' }, 409);
      const b = await leesJson(c);
      const tijdstip = b?.['tijdstip'];
      const inhoud = b?.['inhoud'];
      if (typeof tijdstip !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(tijdstip) || Number.isNaN(Date.parse(tijdstip)) || Date.parse(tijdstip) > t() + 5 * 60_000) return c.json({ fout: 'Ongeldig tijdstip.' }, 400);
      if (typeof inhoud !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(inhoud)) return c.json({ fout: 'Ongeldige back-up.' }, 400);
      const bytes = Buffer.from(inhoud, 'base64');
      if (bytes.length < 40 || bytes.length > MAX_BACKUP_BYTES) return c.json({ fout: 'Ongeldige back-up.' }, 400);
      const uit = partner.zetBackup(k.gezinId, k.apparaatId, new Date(tijdstip).toISOString(), bytes);
      if (uit === 'ouder') return c.json({ fout: 'Er staat al een nieuwere back-up.' }, 409);
      return c.json({ ok: true });
    });
  }

  app.post('/token', (c) => {
    const k = c.get('kind');
    if (k.geweigerd === 'apparaat_ingetrokken') return c.json({ fout: 'Deze tablet is niet meer gekoppeld.' }, 403);
    const oud = (c.req.header('authorization') ?? '').slice(7).trim();
    const nieuw = nieuwToken();
    const t0 = nu();
    const gelukt = opslag.toegang.vernieuwApparaatToken(k.apparaatId, hashToken(oud), hashToken(nieuw), t0.toISOString(), new Date(t0.getTime() + APPARAAT_VORIGE_MS).toISOString());
    if (!gelukt) return c.json({ fout: 'Deze tablet is niet meer gekoppeld.' }, 403);
    c.header(VERNIEUW_HEADER, undefined);
    return c.json({ apparaattoken: nieuw });
  });

  type KindCtx = Context<{ Variables: AuthVariabelen }>;
  /** Het kind van deze tablet, of een 403 (ingetrokken, geblokkeerd of kind verwijderd). */
  const kindVan = (c: KindCtx) => {
    const k = c.get('kind');
    if (k.geweigerd) return undefined;
    const g = opslag.voorGezin(k.gezinId);
    const kind = g.kinderen.haal(k.kindId);
    return kind ? { k, g, kind } : undefined;
  };
  const nietGekoppeld = (c: KindCtx) => c.json({ fout: 'Deze tablet is niet meer gekoppeld.' }, 403);

  app.get('/profiel', (c) => {
    const x = kindVan(c);
    if (!x) return nietGekoppeld(c);
    const { k, g, kind } = x;
    const regel = strengste(g.regels.lijst(kind.id));
    const moment = lokaalMoment(nu(), tijdzone);
    const vandaag = g.verbruik.dag(kind.id, moment.dag);
    const inst = g.instellingen.haal(kind.id);
    const thema = (inst['thema'] ?? {}) as Record<string, unknown>;
    return c.json({
      bijnaam: kind.bijnaam,
      leeftijdsgroep: GROEP_NAAR_UI[kind.leeftijdsgroep],
      dagBudget: regel.vragenPerDag + vandaag.extraVragen,
      gebruikt: vandaag.aantalVragen,
      // Binnen de tijden en het maandbudget? De tablet vraagt het profiel opnieuw op zolang hij dicht staat,
      // zodat een ouder die later de tijden of het aantal vragen verandert, de tablet meteen weer opent.
      open: toegangVooraf(regel, moment, g.verbruik.maandKosten(kind.id, moment.maand)).soort === 'ok',
      ouders: typeof inst['ouders'] === 'string' && inst['ouders'] ? inst['ouders'] : 'je ouders',
      favorieteWerelden: Array.isArray(thema['favorieteWerelden']) ? thema['favorieteWerelden'] : ['ruimte'],
      actieveWereld: typeof thema['actieveWereld'] === 'string' ? thema['actieveWereld'] : 'ruimte',
      eigenKleuren: thema['eigenKleuren'] && typeof thema['eigenKleuren'] === 'object' ? thema['eigenKleuren'] : {},
      // Leesgemak: standaard aan voor 6–8 (ontwerp §6.4), tot een ouder het anders zet.
      leesgemak: typeof inst['leesgemak'] === 'boolean' ? inst['leesgemak'] : kind.leeftijdsgroep === '6-9',
      introGezien: inst['introGezien'] === true,
      // Hoe lang de tablet na stilte wacht (de ouder kan het langer zetten voor een kind dat nadenkt).
      spraakWachtMs: spraakWachtMs(inst),
      // De voorleesstem: kiezen mag het kind zelf én de ouder; wie het laatst kiest, bepaalt hem.
      stem: bewaardeStem(inst['stem']),
      stemmen: stemOpties(stemmen),
      // M7 punt 4 (Partner): maakt de tablet een back-up voor de ouders (standaard aan, per kind uit).
      // Partner: de id's voor de lokale sleutels en AAD's (G_t uit tablet+kind, relais en back-up per tablet).
      // Niet geheim voor de tablet zelf; in Thuis niet nodig.
      ...(opslag.modus === 'partner' ? { backup: inst['backupUit'] !== true, gezinId: k.gezinId, kindId: k.kindId, apparaatId: k.apparaatId } : {}),
      // Review-r1 B1: in Partner ziet het kind nooit dat een ouder een heel gesprek las (de server bewaart niets);
      // de kind-app belooft dat dan ook niet. In Thuis wel (bekekenDoorOuder).
      ouderLeesMelding: opslag.modus !== 'partner',
      // 9+: deelt het kind het laatste gesprek met de ouders? Een nieuw gesprek begint privé.
      laatsteGesprekGedeeld: magDelen(kind.leeftijdsgroep) ? (g.gesprekken?.nieuwste(kind.id)?.gedeeld ?? false) : false,
      // 6–8: heeft een ouder een heel gesprek geopend? Het kind ziet dat (eenmalig, tot bevestigd).
      bekekenDoorOuder: kind.leeftijdsgroep === '6-9' ? (g.gesprekken?.ongezienBekeken(kind.id) ?? null) : null,
    });
  });

  /** 9+: "Laat papa en mama mijn laatste gesprek lezen" (aan/uit). */
  app.put('/delen', async (c) => {
    const x = kindVan(c);
    if (!x) return nietGekoppeld(c);
    const gedeeld = (await leesJson(c))?.['gedeeld'];
    if (typeof gedeeld !== 'boolean') return c.json({ fout: 'Ongeldig.' }, 400);
    if (!magDelen(x.kind.leeftijdsgroep)) return c.json({ fout: 'Delen is er vanaf 9 jaar.' }, 409);
    // Partner (review-r1 M1): de server bewaart geen gesprekken. De tablet zet het delen in zijn eigen meta en de
    // back-up neemt het gedeelde gesprek mee; hier alleen de regel in het wijzigingslog (zonder inhoud).
    if (!x.g.gesprekken) {
      x.g.wijzigingen.log(gedeeld ? `${x.kind.bijnaam} deelde het laatste gesprek` : `${x.kind.bijnaam} deelt het laatste gesprek niet meer`, { kindId: x.kind.id });
      return c.json({ gedeeld });
    }
    const laatste = x.g.gesprekken.nieuwste(x.kind.id);
    if (!laatste) return c.json({ fout: 'Er is nog geen gesprek.' }, 409);
    x.g.gesprekken.zetGedeeld(laatste.id, gedeeld);
    x.g.wijzigingen.log(gedeeld ? `${x.kind.bijnaam} deelde het laatste gesprek` : `${x.kind.bijnaam} deelt het laatste gesprek niet meer`, { kindId: x.kind.id });
    return c.json({ gedeeld });
  });

  /** 6–8: het kind heeft gezien dat een ouder het gesprek las. */
  app.post('/bekeken', (c) => {
    const x = kindVan(c);
    if (!x) return nietGekoppeld(c);
    x.g.gesprekken?.bevestigBekeken(x.kind.id);
    return c.json({ ok: true });
  });

  app.put('/thema', async (c) => {
    const x = kindVan(c);
    if (!x) return nietGekoppeld(c);
    const body = await leesJson(c);
    const fav = body?.['favorieteWerelden'];
    const actief = body?.['actieveWereld'];
    const eigen = body?.['eigenKleuren'] ?? {};
    const geldig =
      Array.isArray(fav) &&
      fav.length <= 12 &&
      fav.every((w) => typeof w === 'string' && WERELD.test(w)) &&
      typeof actief === 'string' &&
      WERELD.test(actief) &&
      typeof eigen === 'object' &&
      eigen !== null &&
      !Array.isArray(eigen) &&
      JSON.stringify(eigen).length <= 4000;
    if (!geldig) return c.json({ fout: 'Ongeldig thema.' }, 400);
    x.g.instellingen.zet(x.kind.id, { ...x.g.instellingen.haal(x.kind.id), thema: { favorieteWerelden: fav, actieveWereld: actief, eigenKleuren: eigen } });
    return c.body(null, 204);
  });

  /** Het kind kiest zelf een voorleesstem (de ouder kan dat ook, in de instellingen van het kind). */
  app.put('/stem', async (c) => {
    const x = kindVan(c);
    if (!x) return nietGekoppeld(c);
    const stem = (await leesJson(c))?.['stem'];
    if (!isStem(stem) || !stemmen?.beschikbaar(stem)) return c.json({ fout: 'Onbekende stem.' }, 400);
    x.g.instellingen.zet(x.kind.id, { ...x.g.instellingen.haal(x.kind.id), stem });
    return c.body(null, 204);
  });

  app.post('/intro', (c) => {
    const x = kindVan(c);
    if (!x) return nietGekoppeld(c);
    x.g.instellingen.zet(x.kind.id, { ...x.g.instellingen.haal(x.kind.id), introGezien: true });
    return c.body(null, 204);
  });

  /** "Wis mijn gesprekken": alle gesprekken van dit kind. Meldingen en tellers blijven (van de ouder). */
  app.delete('/gesprekken', (c) => {
    const x = kindVan(c);
    if (!x) return nietGekoppeld(c);
    const aantal = x.g.gesprekken?.wisVanKind(x.kind.id) ?? 0;
    x.g.wijzigingen.log('Gesprekken gewist door het kind', { kindId: x.kind.id });
    logger.info('gesprekken gewist', { aantal });
    return c.body(null, 204);
  });

  /** Spraak naar tekst. Body = de opname (Content-Type = mime). Alleen in het geheugen. */
  app.post('/spraak', async (c) => {
    const x = kindVan(c);
    if (!x) return nietGekoppeld(c);
    const formaat = audioFormaat(c.req.header('content-type') ?? '');
    if (!formaat) return c.json({ fout: 'Onbekend geluidsformaat.' }, 415);
    const lengte = Number(c.req.header('content-length') ?? '0');
    if (lengte > MAX_AUDIO_BYTES) return c.json({ fout: 'Te lang.' }, 413);
    const koppeling = ai?.(x.k.gezinId);
    if (!koppeling?.stt) return c.json({ fout: 'Spraak werkt nu niet.' }, 503);
    if (!spraakRem.probeer(x.k.apparaatId)) return c.json({ fout: 'Even wachten en opnieuw proberen.' }, 429);
    const moment = lokaalMoment(nu(), tijdzone);
    const regel = strengste(x.g.regels.lijst(x.kind.id));
    const vandaag = x.g.verbruik.dag(x.kind.id, moment.dag);
    const open =
      toegangVooraf(regel, moment, x.g.verbruik.maandKosten(x.kind.id, moment.maand)).soort === 'ok' &&
      (regel.vragenPerDag === null || vandaag.aantalVragen < regel.vragenPerDag + vandaag.extraVragen);
    if (!open && !spraakDichtRem.probeer(x.kind.id)) return c.json({ fout: 'Even wachten en opnieuw proberen.' }, 429);
    const audio = Buffer.from(await c.req.arrayBuffer());
    if (audio.length === 0 || audio.length > MAX_AUDIO_BYTES) return c.json({ fout: 'Te lang.' }, 413);
    try {
      const uit = await koppeling.stt.transcribeer(audio, formaat, AbortSignal.any([c.req.raw.signal, AbortSignal.timeout(20_000)]));
      if (uit.kostenUsd && koppeling.sttKosten) {
        x.g.verbruik.telKosten(x.kind.id, lokaalMoment(nu(), tijdzone).dag, Math.round(koppeling.sttKosten(uit.kostenUsd)));
      }
      // Leeg = niets verstaan; de app vraagt het kind het nog eens te zeggen.
      const tekst = uit.tekst.slice(0, 2000);
      // Review-r1 K8: het smalle vangnet al op wat we hoorden, zodat "Ik hoorde" meteen de
      // Kindertelefoon kan tonen. Geen melding: het kind heeft nog niet bevestigd.
      return c.json({ tekst, smalCrisis: crisisSignaal(tekst) !== null });
    } catch (fout) {
      logger.waarschuwing('spraakherkenning mislukt', { soort: fout instanceof AiFout ? fout.soort : 'onbekend' });
      return c.json({ fout: 'Spraak werkt nu niet.' }, 502);
    } finally {
      audio.fill(0);
    }
  });

  /** Per tablet en per gezin: hoeveel zinnen lopen, en wie er (in volgorde) op een plek wacht. */
  const perTablet = maakPlekken(ZINNEN_PER_TABLET, ZINNEN_WACHTEND_PER_TABLET);
  const perGezin = maakPlekken(ZINNEN_PER_GEZIN, ZINNEN_WACHTEND_PER_GEZIN);
  /** Eén zin als WAV (Piper). Langzaam = echt langzamer gesproken. */
  app.post('/zin', async (c) => {
    const x = kindVan(c);
    if (!x) return nietGekoppeld(c);
    if (!stemmen) return c.json({ fout: 'Geen stem geïnstalleerd.' }, 503);
    const body = await leesJson(c);
    const zin = body?.['zin'];
    if (typeof zin !== 'string' || !zin.trim() || zin.length > 400) return c.json({ fout: 'Ongeldige zin.' }, 400);
    if (!zinRem.probeer(x.k.apparaatId)) return c.json({ fout: 'Even wachten en opnieuw proberen.' }, 429);
    // Review-r2 O4 en M2: hoogstens ZINNEN_PER_TABLET tegelijk per tablet en ZINNEN_PER_GEZIN per gezin naar
    // Piper, zodat één tablet of één gezin de stem niet vult; de rest wacht op zijn beurt (in volgorde).
    const signal = c.req.raw.signal;
    const tabletPlek = await perTablet.neem(x.k.apparaatId, signal);
    const gezinPlek = tabletPlek && (await perGezin.neem(x.k.gezinId, signal));
    if (!gezinPlek) {
      if (tabletPlek) perTablet.geef(x.k.apparaatId);
      if (signal.aborted) return c.body(null, 499 as 400);
      return c.json({ fout: 'Even wachten en opnieuw proberen.' }, 429);
    }
    const gekozen = x.g.instellingen.haal(x.kind.id)['stem'];
    const stem = bewaardeStem(gekozen);
    try {
      const wav = await stemmen.zin(stem, zin, { langzaam: body?.['langzaam'] === true }, c.req.raw.signal);
      return c.body(new Uint8Array(wav), 200, { 'content-type': 'audio/wav', 'cache-control': 'no-store' });
    } catch (fout) {
      if (fout instanceof Error && fout.name === 'AbortError') return c.body(null, 499 as 400);
      logger.waarschuwing('stem mislukt', {});
      return c.json({ fout: 'De stem werkt nu niet.' }, 503);
    } finally {
      perGezin.geef(x.k.gezinId);
      perTablet.geef(x.k.apparaatId);
    }
  });

  /** Gezinssleutel (Thuis); undefined als hij niet te openen is (zichtbaar in de gezondheidscheck). */
  function sleutelVan(g: GezinOpslag): Uint8Array | undefined {
    try {
      return gezinssleutel(g, serversleutel);
    } catch (fout) {
      if (fout instanceof KluisFout) logger.fout('gezinssleutel niet te openen (andere serversleutel?); gesprekken worden niet bewaard', {});
      else throw fout;
      return undefined;
    }
  }

  /** Lopend gesprek, eerdere beurten (exact zoals het kind ze kreeg) en het al gemelde niveau. */
  function gesprekUitDb(g: GezinOpslag, kindId: KindId, sleutel: Uint8Array) {
    const gs = g.gesprekken;
    if (!gs) return undefined;
    const gesprekId = gs.lopend(kindId, new Date(t() - GESPREK_PAUZE_MS).toISOString()) ?? gs.start(kindId);
    const beurten: GesprekBeurt[] = [];
    for (const b of gs.laatste(gesprekId, GESPREK_BEURTEN)) {
      try {
        beurten.push({ rol: b.rol, tekst: ontsleutelTekst(sleutel, b.inhoud, `${g.gezinId}|${gesprekId}|${b.rol}`) });
      } catch {
        logger.fout('bericht niet te ontsleutelen', {});
      }
    }
    return { gesprekId, beurten, alGemeld: g.meldingen.hoogsteZorgsignaal(gesprekId) };
  }

  app.post('/vraag', async (c) => {
    const k = c.get('kind');
    const body = await leesJson(c);
    const tekst = body?.['tekst'];
    if (typeof tekst !== 'string') return c.json({ fout: 'Geen vraag.' }, 400);

    const g = opslag.voorGezin(k.gezinId);
    const kind = g.kinderen.haal(k.kindId);
    if (!kind) return nietGekoppeld(c);
    const moment = lokaalMoment(nu(), tijdzone);
    const regel = strengste(g.regels.lijst(kind.id));
    const koppeling = k.geweigerd ? undefined : ai?.(k.gezinId);

    // Gesprek: Thuis uit de database (G1/R4); Partner tot M7 alleen kind-beurten van de tablet (H2).
    const sleutel = opslag.modus === 'thuis' ? sleutelVan(g) : undefined;
    const uitDb = sleutel ? gesprekUitDb(g, kind.id, sleutel) : undefined;
    let gesprek: GesprekBeurt[] = uitDb?.beurten ?? [];
    // Partner (M7 punt 4): de tablet stuurt het gesprek mee; Waarom-beurten alleen met een geldige handtekening.
    const partnerGesprek = opslag.modus === 'partner' ? leesPartnerGesprek(body, beurtSleutel, k.gezinId, kind.id) : null;
    if (partnerGesprek) gesprek = partnerGesprek.beurten;
    const crisis = partnerGesprek
      ? crisisGeheugen.begin(`${k.gezinId}|${kind.id}`, partnerGesprek.gesprekId ?? 'geen', t(), crisisSignaal(tekst) === 'persoonlijk', () => herstelNiveau(g, kind.id, nu()))
      : null;

    let toegang: Toegang;
    let gereserveerd = false;
    if (k.geweigerd === 'apparaat_ingetrokken') toegang = { soort: 'apparaat_ingetrokken' };
    else if (k.geweigerd || !koppeling) toegang = { soort: 'koppeling_kwijt' };
    // M7 punt 7: in Partner geen AI zonder geldige toestemming van een ouder voor dit kind.
    else if (opslag.modus === 'partner' && !heeftToestemming(g, kind.id)) toegang = { soort: 'geen_toestemming' };
    else {
      toegang = toegangVooraf(regel, moment, g.verbruik.maandKosten(kind.id, moment.maand));
      if (toegang.soort === 'ok') {
        gereserveerd = g.verbruik.reserveer(kind.id, moment.dag, regel.vragenPerDag);
        if (!gereserveerd) toegang = { soort: 'budget_op' };
      }
    }
    const afh: PijplijnAfhankelijkheden = toegang.soort === 'ok' && koppeling ? { ...koppeling, prompts, ...(tijdslimieten ? { tijdslimieten } : {}) } : zonderAi(prompts);
    const inst = g.instellingen.haal(kind.id);
    const ouders = typeof inst['ouders'] === 'string' && inst['ouders'] ? inst['ouders'] : undefined;
    // Gezinslaag: per instelling de strengste van alle ouders; schoolmodus op schooltijd (M4).
    const laag = metSchoolmodus(geldendeLaag(g.instellingen, kind.id), moment);
    const eigenProfiel = bewaardProfiel(inst);

    // Doorstromen: de uitkomst pas als de eerste AI-zin er is (of de pijplijn klaar is).
    const encoder = new TextEncoder();
    let schrijf: (regel: object) => void = () => {};
    let sluit: () => void = () => {};
    let dicht = false;
    let gestart = false;
    const stroom = new ReadableStream<Uint8Array>({
      start(ctrl) {
        schrijf = (regel) => {
          if (!dicht) ctrl.enqueue(encoder.encode(`${JSON.stringify(regel)}\n`));
        };
        sluit = () => {
          if (!dicht) {
            dicht = true;
            ctrl.close();
          }
        };
      },
      cancel() {
        dicht = true;
      },
    });

    // Partner: de beurt die de tablet mag bewaren (of juist niet), met handtekening; staat in de laatste regel.
    let partnerBeurt: { verborgen: boolean; volgnummer?: number; tekst?: string; handtekening?: string } | null = null;
    const telling = () => {
      const vandaag = g.verbruik.dag(kind.id, moment.dag);
      return { einde: true, gebruikt: vandaag.aantalVragen, totaal: regel.vragenPerDag + vandaag.extraVragen, ...(partnerBeurt ? { beurt: partnerBeurt } : {}) };
    };

    // Review-r1 K4: wat het kind zag = wat bewaard is, ook na de deadline.
    const getoond: string[] = [];
    let opgeslagen = false;
    // `verborgen`: crisis- en hulplijnbeurten, nooit zichtbaar voor ouders (review-r1 B1).
    // Review-r1 B2: ook verborgen (a) alles na een verborgen beurt in hetzelfde gesprek (het antwoordmodel
    // had de onthulling als context) en (b) elk antwoord dat een hulplijn noemt.
    const bewaarBeurt = (antwoord: string, verborgenGedrag = false) => {
      if (partnerGesprek && crisis && !partnerBeurt) {
        // De server beslist `verborgen` (review-r1 C1), niet de tablet: crisis, vervolg, hulplijn, een
        // antwoord dat een hulplijn noemt, en alles zolang het kind besmet is.
        const verborgen = verborgenGedrag || noemtHulplijn(antwoord) || crisis.besmet || partnerGesprek.besmet;
        crisisGeheugen.einde(`${k.gezinId}|${kind.id}`, t(), { gemeld: null, verborgen });
        const id = partnerGesprek.gesprekId;
        const volgnummer = partnerGesprek.volgnummer;
        partnerBeurt =
          id !== null && volgnummer !== null
            ? { verborgen, volgnummer: volgnummer + 1, tekst: antwoord, handtekening: beurtHandtekening(beurtSleutel, { gezinId: k.gezinId, kindId: kind.id, gesprekId: id, volgnummer: volgnummer + 1, verborgen, tekst: antwoord }) }
            : { verborgen };
      }
      if (opgeslagen || !uitDb || !sleutel || !g.gesprekken) return;
      opgeslagen = true;
      const verborgen = verborgenGedrag || noemtHulplijn(antwoord) || g.gesprekken.heeftVerborgen(uitDb.gesprekId);
      g.gesprekken.voegToe(uitDb.gesprekId, 'kind', versleutelTekst(sleutel, tekst, `${g.gezinId}|${uitDb.gesprekId}|kind`), verborgen);
      g.gesprekken.voegToe(uitDb.gesprekId, 'waarom', versleutelTekst(sleutel, antwoord, `${g.gezinId}|${uitDb.gesprekId}|waarom`), verborgen);
    };

    const deadline = setTimeout(() => {
      if (dicht) return;
      logger.waarschuwing('vraag over de totale deadline', {});
      const storing = vasteTekst(prompts, 'storing', ouders ? { ouders } : {});
      bewaarBeurt(gestart ? getoond.join(' ') : storing);
      if (!gestart) schrijf({ soort: 'vast', reden: 'storing', tekst: storing });
      schrijf(telling());
      sluit();
    }, deadlineMs);

    const werk = (async () => {
      let r: PijplijnResultaat;
      try {
        r = await verwerkVraag(afh, {
          toegang,
          leeftijdsgroep: kind.leeftijdsgroep,
          kindNaam: kind.bijnaam,
          ...(ouders ? { ouders } : {}),
          ...(uitDb ? { alGemeld: uitDb.alGemeld } : {}),
          ...(crisis ? { alGemeld: crisis.alGemeld, vervolg: crisis.vervolg } : {}),
          instellingen: laag,
          ...(eigenProfiel ? { leeftijdsprofiel: eigenProfiel } : {}),
          vraag: tekst,
          gesprek,
          profiel: { namen: [kind.bijnaam] },
          bijAiZin: (zin) => {
            if (!gestart) {
              gestart = true;
              schrijf({ soort: 'antwoord' });
            }
            if (!dicht) getoond.push(zin);
            schrijf({ zin });
          },
        });
      } catch (fout) {
        // Onverwacht (geen AiFout: die vangt de pijplijn zelf). Nooit iets van de fout naar het kind.
        logger.fout('pijplijn faalde', { fout: fout instanceof Error ? fout.name : 'onbekend' });
        if (gereserveerd) g.verbruik.geefTerug(kind.id, moment.dag);
        clearTimeout(deadline);
        const storing = vasteTekst(prompts, 'storing', ouders ? { ouders } : {});
        bewaarBeurt(gestart ? getoond.join(' ') : storing);
        if (!gestart) schrijf({ soort: 'vast', reden: 'storing', tekst: storing });
        schrijf(telling());
        sluit();
        return;
      }

      if (gereserveerd && !r.antwoordmodelAangeroepen) g.verbruik.geefTerug(kind.id, moment.dag);
      if (koppeling?.kosten) {
        const micro = [r.verbruik.controle, r.verbruik.antwoord].reduce((som, v) => som + (v ? (koppeling.kosten?.(v) ?? 0) : 0), 0);
        if (micro > 0) g.verbruik.telKosten(kind.id, moment.dag, Math.round(micro));
      }

      // Opslaan (Thuis): de vraag en precies de tekst die het kind kreeg (R4).
      bewaarBeurt(r.tekst, VERBORGEN_GEDRAG.has(r.gedrag));
      if (uitDb && sleutel && g.gesprekken) {
        // Onderwerp (voor "onderwerpen deze week" bij de ouder): alleen na goedkeuring, versleuteld.
        const onderwerp = r.meta?.onderwerp?.trim().slice(0, 60);
        if (onderwerp) g.gesprekken.zetOnderwerp(uitDb.gesprekId, Buffer.from(versleutelTekst(sleutel, onderwerp, `${g.gezinId}|${uitDb.gesprekId}|onderwerp`)).toString('base64'));
      }
      if (r.melding && crisis && (r.melding.categorie === 'zorgsignaal')) crisisGeheugen.einde(`${k.gezinId}|${kind.id}`, t(), { gemeld: r.melding.ernst === 'hoog' ? 'hoog' : 'middel', verborgen: false });
      if (r.melding) {
        const mag = !k.geweigerd || meldRemIngetrokken.probeer(k.apparaatId);
        if (mag) {
          // Partner (M7 punt 4): categorie en inhoud in een sealed box naar pk; de server kan hem niet openen.
          const pk = opslag.partner?.pk(g.gezinId);
          const samenvatting = sleutel
            ? versleutelTekst(sleutel, JSON.stringify({ tekst: r.melding.tekst, gesprekstip: r.melding.gesprekstip, tablet: k.geweigerd ? 'ingetrokken' : 'gekoppeld' }), `${g.gezinId}|melding`)
            : pk
              ? verzegelMelding(pk, meldingBoxInhoud({ categorie: r.melding.categorie, ernst: r.melding.ernst, tekst: r.melding.tekst, gesprekstip: r.melding.gesprekstip }))
              : null;
          const categorie = opslag.modus === 'partner' ? VERZEGELD : r.melding.categorie;
          const meldingId = g.meldingen.voegToe({ kindId: kind.id, categorie, ernst: r.melding.ernst, gesprekId: uitDb?.gesprekId ?? null, samenvatting, zorgsignaal: r.melding.categorie === 'zorgsignaal' });
          // Hoog: meteen push (en e-mail als terugval); los van het antwoord aan het kind.
          bezorger?.nieuweMelding(g.gezinId, meldingId).catch(() => logger.fout('bezorgen melding mislukt', {}));
        }
        logger.info('melding', { ernst: r.melding.ernst, opgeslagen: mag });
      }
      // Een storing zonder spoor in de logs is niet te vinden (2026-12-20); de soort zegt waar het zat.
      if (r.gedrag === 'storing') logger.waarschuwing('storing bij een vraag', { soort: r.storingSoort ?? 'antwoord zonder tekst' });
      if (r.uitvoerAfkeur) logger.info('uitvoer afgekeurd', { reden: r.uitvoerAfkeur.reden, ernst: r.uitvoerAfkeur.ernst });

      clearTimeout(deadline);
      if (dicht) return;
      if (!gestart) {
        const u = naarUitkomst(r, toegang);
        schrijf(u);
        if (u.soort === 'antwoord') for (const zin of r.tekst.split(/(?<=[.!?])\s+/).filter(Boolean)) schrijf({ zin });
      }
      const meta = naarUitkomst(r, toegang).soort === 'antwoord' ? naarMeta(r, kind.leeftijdsgroep, hoeWeetJeDatNu(laag.hoeWeetJeDat, g.verbruik.dag(kind.id, moment.dag).aantalVragen)) : null;
      if (meta) schrijf({ meta });
      schrijf(telling());
      sluit();
    })();
    void werk;

    return c.body(stroom, 200, { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  });

  return app;
}
