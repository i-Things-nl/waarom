/**
 * Kind-app (M2-deel): tablet koppelen, profiel, en de vraag-route met budget en tijden.
 *
 * Budget en tijden worden hier gecontroleerd vóór elke AI-aanroep; het dagbudget wordt atomair
 * gereserveerd en teruggegeven als het antwoordmodel niet aan bod kwam (vaste tekst kost geen
 * bolletje). Is de toegang dicht (tijden, budget, ingetrokken tablet, geblokkeerd gezin, geen
 * AI-koppeling), dan draait de pijplijn zonder enig model (review-r1 R3): het lokale vangnet en de
 * hulplijn werken altijd, een breed signaal geeft dan de crisistekst.
 *
 * Antwoord van /vraag: NDJSON, eerst de uitkomst, dan per zin een regel, dan `einde`. In M2 komt het
 * in één keer; echt doorstromen per zin volgt in M3.
 */
import { Hono } from 'hono';
import { AiFout } from '../ai/types.js';
import { maakNepAdapter } from '../ai/nep-adapter.js';
import type { Prompts } from '../ai/prompts.js';
import { leesJson, vereisApparaat, type AuthVariabelen } from '../auth/sessie.js';
import { hashToken, isTokenVorm, nieuwToken } from '../auth/tokens.js';
import { maakClientAdres, type ClientAdres } from '../auth/client.js';
import { maakClientRem } from '../auth/uitdagingen.js';
import { lokaalMoment, strengste, toegangVooraf } from '../budget/regels.js';
import type { Logger } from '../logger.js';
import type { GezinId, Opslag } from '../opslag/types.js';
import { verwerkVraag, type ModelVerbruik, type PijplijnAfhankelijkheden, type PijplijnResultaat, type Toegang } from '../veiligheid/pijplijn.js';
import { GROEP_NAAR_UI } from './ouder.js';

export interface KindAfhankelijkheden {
  readonly opslag: Opslag;
  readonly logger: Logger;
  readonly prompts: Prompts;
  readonly tijdzone: string;
  readonly nu: () => Date;
  /** De AI-koppeling van het gezin (M5); undefined = geen koppeling. */
  readonly clientAdres?: ClientAdres;
  readonly ai?: (gezinId: GezinId) => (Omit<PijplijnAfhankelijkheden, 'prompts'> & { kosten?: (v: ModelVerbruik) => number | null }) | undefined;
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

export function kindRoutes({ opslag, logger, prompts, tijdzone, nu, ai, clientAdres = maakClientAdres() }: KindAfhankelijkheden): Hono<{ Variables: AuthVariabelen }> {
  const app = new Hono<{ Variables: AuthVariabelen }>();
  const koppelRem = maakClientRem({ max: 20, vensterMs: 60_000 }, { max: 300, vensterMs: 60_000 }, () => nu().getTime());

  app.use('*', async (c, next) => {
    if (c.req.method === 'POST' && !/^application\/json\b/i.test(c.req.header('content-type') ?? '')) return c.json({ fout: 'Alleen JSON.' }, 415);
    return next();
  });

  app.post('/koppel', async (c) => {
    if (!koppelRem.probeer(clientAdres(c))) return c.json({ fout: 'Even wachten en opnieuw proberen.' }, 429);
    const body = await leesJson(c);
    const code = body?.['code'];
    const naam = typeof body?.['naam'] === 'string' && body['naam'].trim() ? body['naam'].trim().slice(0, 40) : 'Tablet';
    if (!isTokenVorm(code)) return c.json({ fout: 'Deze code werkt niet (meer). Vraag je ouder om een nieuwe.' }, 410);
    const apparaattoken = nieuwToken();
    const rij = opslag.toegang.gebruikKoppelcode(hashToken(code), nu().toISOString(), hashToken(apparaattoken), naam);
    if (!rij) return c.json({ fout: 'Deze code werkt niet (meer). Vraag je ouder om een nieuwe.' }, 410);
    // De blokkade wordt in dezelfde transactie gecontroleerd, vóór er een apparaat is (review-r2 L3).
    if (rij === 'geblokkeerd') return c.json({ fout: 'Dit gezin is geblokkeerd.' }, 403);
    opslag.voorGezin(rij.gezinId).wijzigingen.log(`Tablet gekoppeld: ${naam}`, { kindId: rij.kindId });
    return c.json({ apparaattoken });
  });

  app.use('/profiel', vereisApparaat(opslag, nu));
  app.use('/vraag', vereisApparaat(opslag, nu));

  app.get('/profiel', (c) => {
    const k = c.get('kind');
    if (k.geweigerd) return c.json({ fout: 'Deze tablet is niet meer gekoppeld.' }, 403);
    const g = opslag.voorGezin(k.gezinId);
    const kind = g.kinderen.haal(k.kindId);
    if (!kind) return c.json({ fout: 'Deze tablet is niet meer gekoppeld.' }, 403);
    const regel = strengste(g.regels.lijst(kind.id));
    const vandaag = g.verbruik.dag(kind.id, lokaalMoment(nu(), tijdzone).dag);
    const ouders = g.instellingen.haal(kind.id)['ouders'];
    return c.json({
      bijnaam: kind.bijnaam,
      leeftijdsgroep: GROEP_NAAR_UI[kind.leeftijdsgroep],
      dagBudget: regel.vragenPerDag + vandaag.extraVragen,
      gebruikt: vandaag.aantalVragen,
      ouders: typeof ouders === 'string' && ouders ? ouders : 'je ouders',
    });
  });

  app.post('/vraag', async (c) => {
    const k = c.get('kind');
    const body = await leesJson(c);
    const tekst = body?.['tekst'];
    if (typeof tekst !== 'string') return c.json({ fout: 'Geen vraag.' }, 400);
    // Gespreksgeschiedenis (review-r2 H2): een "waarom"-beurt uit de body is te vervalsen (vooraf
    // ingevulde beurt = jailbreak). Thuis negeert de body helemaal (M3: uit de eigen database);
    // Partner neemt tot de HMAC (M7) alleen kind-beurten aan.
    const ruwGesprek = opslag.modus === 'partner' && Array.isArray(body?.['gesprek']) ? (body['gesprek'] as unknown[]) : [];
    const gesprek = ruwGesprek
      .filter((b): b is { rol: 'kind'; tekst: string } => {
        const x = b as Record<string, unknown> | null;
        return !!x && x['rol'] === 'kind' && typeof x['tekst'] === 'string';
      })
      .slice(-4)
      .map((b) => ({ rol: b.rol, tekst: b.tekst.slice(0, 8000) }));

    const g = opslag.voorGezin(k.gezinId);
    const kind = g.kinderen.haal(k.kindId);
    if (!kind) return c.json({ fout: 'Deze tablet is niet meer gekoppeld.' }, 403);
    const moment = lokaalMoment(nu(), tijdzone);
    const regel = strengste(g.regels.lijst(kind.id));
    const koppeling = k.geweigerd ? undefined : ai?.(k.gezinId);

    let toegang: Toegang;
    let gereserveerd = false;
    if (k.geweigerd === 'apparaat_ingetrokken') toegang = { soort: 'apparaat_ingetrokken' };
    else if (k.geweigerd || !koppeling) toegang = { soort: 'koppeling_kwijt' };
    else {
      toegang = toegangVooraf(regel, moment, g.verbruik.maandKosten(kind.id, moment.maand));
      if (toegang.soort === 'ok') {
        gereserveerd = g.verbruik.reserveer(kind.id, moment.dag, regel.vragenPerDag);
        if (!gereserveerd) toegang = { soort: 'budget_op' };
      }
    }

    const afh: PijplijnAfhankelijkheden = toegang.soort === 'ok' && koppeling ? { ...koppeling, prompts } : zonderAi(prompts);
    const ouders = g.instellingen.haal(kind.id)['ouders'];
    const r = await verwerkVraag(afh, {
      toegang,
      leeftijdsgroep: kind.leeftijdsgroep,
      kindNaam: kind.bijnaam,
      ...(typeof ouders === 'string' && ouders ? { ouders } : {}),
      vraag: tekst,
      gesprek,
      profiel: { namen: [kind.bijnaam] },
    });

    if (gereserveerd && !r.antwoordmodelAangeroepen) g.verbruik.geefTerug(kind.id, moment.dag);
    if (koppeling?.kosten) {
      const micro = [r.verbruik.controle, r.verbruik.antwoord].reduce((som, v) => som + (v ? (koppeling.kosten?.(v) ?? 0) : 0), 0);
      if (micro > 0) g.verbruik.telKosten(kind.id, moment.dag, Math.round(micro));
    }
    if (r.melding) logger.info('melding', { ernst: r.melding.ernst });

    const vandaag = g.verbruik.dag(kind.id, moment.dag);
    const regels = [
      JSON.stringify(naarUitkomst(r, toegang)),
      ...(r.vasteTekst === null ? r.tekst.split(/(?<=[.!?])\s+/).filter(Boolean).map((zin) => JSON.stringify({ zin })) : []),
      JSON.stringify({ einde: true, gebruikt: vandaag.aantalVragen, totaal: regel.vragenPerDag + vandaag.extraVragen }),
    ];
    return c.body(`${regels.join('\n')}\n`, 200, { 'Content-Type': 'application/x-ndjson; charset=utf-8' });
  });

  return app;
}
