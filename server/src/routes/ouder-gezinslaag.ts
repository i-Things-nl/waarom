/**
 * Gezinslaag (M4, BOUWPLAN §5): knoppen en schuifjes worden vaste zinnen; vrije velden gaan bij
 * opslaan langs het controlemodel (fail-closed: zonder AI-koppeling geen vrije tekst); per ouder
 * opgeslagen, de pijplijn krijgt de strengste combinatie. Plus "Bekijk de volledige instructie"
 * (alleen-lezen, alle drie lagen) en het proefgesprek (telt niet voor het budget van het kind).
 *
 * Alleen beheerder en ouder: de gezinslaag is inhoud.
 */
import type { Hono } from 'hono';
import { gezinslaag, metSchoolmodus, type GezinsInstellingen } from '../ai/gezinslaag.js';
import type { Prompts } from '../ai/prompts.js';
import { instructieControles } from '../ouder/instructie.js';
import { leesJson, type AuthVariabelen } from '../auth/sessie.js';
import { maakRemmer } from '../auth/uitdagingen.js';
import { lokaalMoment } from '../budget/regels.js';
import type { Logger } from '../logger.js';
import { geldendeLaag, lagenVan, leesUiLaag, naarUiLaag, zetLaag } from '../ouder/laag.js';
import { normaliseer } from '../veiligheid/afbakening.js';
import { maakPiiFilter } from '../veiligheid/pii.js';
import { eigenLeeftijdsprofiel, MAX_LEEFTIJDSPROFIEL, vasteTekst, verwerkVraag } from '../veiligheid/pijplijn.js';
import { STANDAARD_ANTWOORDMODEL, STANDAARD_CONTROLEMODEL, TOEGESTANE_MODELLEN_OPENROUTER, type AiStand, type LaatsteAanroep } from '../ai/koppeling.js';
import { aanbiederInfo, ANTWOORDMODELLEN, controleerVoorkeur, leesVoorkeur, modelInfo, SPRAAKMODELLEN, STANDAARD_CREATIVITEIT, STANDAARD_SPRAAKMODEL } from '../ai/modellen.js';
import { AiFout } from '../ai/types.js';
import type { GezinId } from '../opslag/types.js';
import { ControleFout, keurVrijVeld } from '../veiligheid/controle.js';
import type { ModelVerbruik } from '../veiligheid/pijplijn.js';
import type { AiKoppeling } from './kind.js';
import type { OuderHulp } from './ouder.js';

export interface GezinslaagAfhankelijkheden {
  readonly prompts: Prompts;
  readonly logger: Logger;
  readonly ai?: (gezinId: GezinId) => AiKoppeling | undefined;
  readonly aiStand?: (gezinId: GezinId) => AiStand;
}

/** Spraak: hoe lang de tablet na stilte wacht voor hij de opname afrondt (kinderen denken hardop na). */
export const SPRAAK_WACHT = { standaard: 2200, min: 1200, max: 4500 } as const;

/** Het eigen leeftijdsprofiel van een kind (alleen als het gekeurd is), anders undefined. */
export function bewaardProfiel(inst: Record<string, unknown>): string | undefined {
  const p = inst['leeftijdsprofiel'];
  if (!p || typeof p !== 'object') return undefined;
  const x = p as { tekst?: unknown; gekeurd?: unknown };
  return x.gekeurd === true && typeof x.tekst === 'string' && x.tekst.trim() ? x.tekst : undefined;
}

export function spraakWachtMs(inst: Record<string, unknown>): number {
  const w = inst['spraakWachtMs'];
  return typeof w === 'number' && Number.isInteger(w) && w >= SPRAAK_WACHT.min && w <= SPRAAK_WACHT.max ? w : SPRAAK_WACHT.standaard;
}

/** Proefgesprekken: hoogstens 20 per ouder per uur (kosten op het account van de ouder). */
const PROEF_PER_UUR = 20;
const KEUR_PER_UUR = 30;
const MAX_PROEFVRAAG = 500;

export const GEEN_AI_UITLEG = 'Vrije tekst kan pas worden gecontroleerd als er een AI-account is gekoppeld. Maak het veld leeg of koppel eerst een account.';

export function gezinslaagRoutes(app: Hono<{ Variables: AuthVariabelen }>, h: OuderHulp, { prompts, logger, ai, aiStand }: GezinslaagAfhankelijkheden): void {
  const proefRem = maakRemmer(PROEF_PER_UUR, 60 * 60_000, () => h.nu().getTime());
  const keurRem = maakRemmer(KEUR_PER_UUR, 60 * 60_000, () => h.nu().getTime());

  /** Ouderkosten (keuring, proefgesprek) per maand op gezinsniveau: niet op het budget van een kind. */
  const telOuderKosten = (c: Parameters<OuderHulp['gezin']>[0], koppeling: AiKoppeling, verbruik: readonly (ModelVerbruik | null)[]) => {
    const micro = verbruik.reduce((som, v) => som + (v ? (koppeling.kosten?.(v) ?? 0) : 0), 0);
    if (micro <= 0) return;
    const g = h.gezin(c);
    const { maand } = lokaalMoment(h.nu(), h.tijdzone);
    const inst = g.gezinInstellingen.haal();
    const per = (inst['ouderKosten'] && typeof inst['ouderKosten'] === 'object' ? inst['ouderKosten'] : {}) as Record<string, number>;
    g.gezinInstellingen.zet({ ...inst, ouderKosten: { [maand]: Math.round((per[maand] ?? 0) + micro) } });
  };

  app.get('/kinderen/:kindId/gezinslaag', h.inhoud, (c) => {
    const k = h.kindVan(c);
    if (!k) return h.fout(c, 404, 'Niet gevonden.');
    const eigen = lagenVan(k.g.instellingen, k.kind.id)[c.get('ouder').ouderId] ?? {};
    const lg = k.g.instellingen.haal(k.kind.id)['leesgemak'];
    const leesgemak = typeof lg === 'boolean' ? lg : undefined;
    return c.json(naarUiLaag(k.kind.leeftijdsgroep, eigen, leesgemak));
  });

  app.put('/kinderen/:kindId/gezinslaag', h.inhoud, async (c) => {
    const k = h.kindVan(c);
    if (!k) return h.fout(c, 404, 'Niet gevonden.');
    const gelezen = leesUiLaag(await leesJson(c));
    if (typeof gelezen === 'string') return h.fout(c, 400, gelezen);
    const ouderId = c.get('ouder').ouderId;
    const vorige = lagenVan(k.g.instellingen, k.kind.id)[ouderId];
    let laag: GezinsInstellingen = { ...(vorige?.stijl ? { stijl: vorige.stijl } : {}), ...gelezen.laag };

    // Vrije velden: alleen wat nieuw of anders is gaat naar de keuring; al gekeurde tekst blijft gekeurd.
    const velden = [
      { ui: 'overKind' as const, sleutel: 'overMijnKind' as const, naam: 'Over mijn kind' },
      { ui: 'afspraken' as const, sleutel: 'gezinsafspraken' as const, naam: 'Afspraken in ons gezin' },
    ];
    const teKeuren = velden.filter((v) => laag[v.sleutel] && !(vorige?.vrijeVeldenGekeurd && vorige[v.sleutel] === laag[v.sleutel]));
    if (teKeuren.length) {
      const koppeling = ai?.(c.get('ouder').gezinId);
      if (!koppeling) return c.json({ ok: false, veld: teKeuren[0]?.ui, uitleg: GEEN_AI_UITLEG });
      if (!keurRem.probeer(ouderId)) return h.fout(c, 409, 'Even wachten: je hebt dit uur al vaak opgeslagen.');
      for (const v of teKeuren) {
        let k2;
        try {
          k2 = await keurVrijVeld(koppeling.controle, prompts.controleGezinslaag, v.naam, laag[v.sleutel] ?? '');
        } catch (f) {
          // Fail-closed: zonder bruikbaar oordeel geen vrije tekst in de prompt.
          if (!(f instanceof ControleFout) && !(f instanceof AiFout)) throw f;
          logger.waarschuwing('keuring gezinslaag mislukt', { soort: f.soort });
          return c.json({ ok: false, veld: v.ui, uitleg: 'De controle van deze tekst lukte nu niet. Probeer het zo nog eens.' });
        }
        if (k2.verbruik) telOuderKosten(c, koppeling, [{ model: koppeling.controle.model, verbruik: k2.verbruik }]);
        if (!k2.ok) {
          logger.info('gezinslaag vrij veld afgekeurd', { veld: v.ui });
          return c.json({ ok: false, veld: v.ui, uitleg: k2.uitleg });
        }
      }
    }
    laag = { ...laag, vrijeVeldenGekeurd: Boolean(laag.overMijnKind || laag.gezinsafspraken) };
    zetLaag(k.g.instellingen, k.kind.id, ouderId, laag, gelezen.leesgemak);
    if ((laag.stijl ?? 'gewoon') !== (vorige?.stijl ?? 'gewoon')) h.log(c, `Stijl voor ${k.kind.bijnaam}: ${laag.stijl ?? 'gewoon'}`, k.kind.id);
    // Wat is veranderd, zonder de vrije tekst zelf in het log.
    h.log(c, `Gezinslaag voor ${k.kind.bijnaam} gewijzigd`, k.kind.id);
    return c.json({ ok: true });
  });

  /** Stand van de AI voor dit gezin, ook zonder productiekoppeling (tests, nep). */
  const standVan = (gezinId: GezinId): AiStand => {
    if (aiStand) return aiStand(gezinId);
    const voorkeur = leesVoorkeur(h.opslag.voorGezin(gezinId).gezinInstellingen.haal()['ai']);
    const k = ai?.(gezinId);
    return {
      voorkeur,
      toegestaan: TOEGESTANE_MODELLEN_OPENROUTER,
      antwoordModel: k?.antwoord.model ?? voorkeur.antwoordModel ?? STANDAARD_ANTWOORDMODEL,
      controleModel: k?.controle.model ?? voorkeur.controleModel ?? STANDAARD_CONTROLEMODEL,
      spraakModel: voorkeur.spraakModel ?? STANDAARD_SPRAAKMODEL,
      laatst: {},
    };
  };
  const modelUitleg = (id: string | null) => {
    const m = id ? modelInfo(id) : undefined;
    return id ? { id, naam: m?.naam ?? id, maker: m?.maker ?? '', aanbieders: m?.aanbieders ?? [] } : null;
  };
  const laatsteUitleg = (l: LaatsteAanroep | undefined) => {
    if (!l) return null;
    const a = aanbiederInfo(l.aanbieder);
    return { model: modelInfo(l.model)?.naam ?? l.model, aanbieder: a?.naam ?? l.aanbieder, regio: a?.regio ?? 'Onbekend: deze aanbieder kent Waarom nog niet', op: l.op };
  };

  app.get('/kinderen/:kindId/instructie', h.inhoud, (c) => {
    const k = h.kindVan(c);
    if (!k) return h.fout(c, 404, 'Niet gevonden.');
    const laag = geldendeLaag(k.g.instellingen, k.kind.id);
    // Zoals de pijplijn het doet: vrije velden alleen als ze gekeurd zijn, door het PII-filter.
    const filter = maakPiiFilter({ namen: [k.kind.bijnaam] });
    const gekeurd = laag.vrijeVeldenGekeurd === true;
    const vrij = {
      overMijnKind: gekeurd && laag.overMijnKind ? filter.filter(normaliseer(laag.overMijnKind)) : undefined,
      gezinsafspraken: gekeurd && laag.gezinsafspraken ? filter.filter(normaliseer(laag.gezinsafspraken)) : undefined,
    };
    const inst = k.g.instellingen.haal(k.kind.id);
    const eigen = bewaardProfiel(inst);
    const stand = standVan(k.g.gezinId);
    return c.json({
      kern: prompts.kern.tekst,
      kernVersie: prompts.kern.versie,
      leeftijd: eigen ? eigenLeeftijdsprofiel(filter.filter(normaliseer(eigen))) : prompts.leeftijd[k.kind.leeftijdsgroep].tekst,
      leeftijdStandaard: prompts.leeftijd[k.kind.leeftijdsgroep].tekst,
      leeftijdEigen: eigen ?? null,
      gezin: gezinslaag(k.kind.leeftijdsgroep, laag, vrij),
      slot: prompts.slot.tekst,
      ...instructieControles(prompts, k.kind.leeftijdsgroep, typeof inst['ouders'] === 'string' && inst['ouders'] ? inst['ouders'] : 'je ouder'),
      model: {
        antwoord: modelUitleg(stand.antwoordModel),
        controle: modelUitleg(stand.controleModel),
        spraak: modelUitleg(stand.spraakModel),
        euRegio: stand.voorkeur.euRegio === true,
        laatst: laatsteUitleg(stand.laatst.antwoord),
      },
    });
  });

  /**
   * Eigen leeftijdsprofiel (laag 2): de ouder vervangt het standaardprofiel door een eigen tekst. Gaat langs
   * dezelfde keuring als de vrije velden (fail-closed). `tekst: null` = terug naar het standaardprofiel.
   */
  app.put('/kinderen/:kindId/leeftijdsprofiel', h.inhoud, async (c) => {
    const k = h.kindVan(c);
    if (!k) return h.fout(c, 404, 'Niet gevonden.');
    const ruw = (await leesJson(c))?.['tekst'];
    const inst = k.g.instellingen.haal(k.kind.id);
    if (ruw === null || (typeof ruw === 'string' && !ruw.trim())) {
      const { leeftijdsprofiel: _weg, ...rest } = inst;
      k.g.instellingen.zet(k.kind.id, rest);
      h.log(c, `Leeftijdsprofiel van ${k.kind.bijnaam} terug naar standaard`, k.kind.id);
      return c.json({ ok: true });
    }
    if (typeof ruw !== 'string') return h.fout(c, 400, 'Ongeldige tekst.');
    const tekst = ruw.trim();
    if (tekst.length > MAX_LEEFTIJDSPROFIEL) return h.fout(c, 400, `Het profiel mag hoogstens ${MAX_LEEFTIJDSPROFIEL} tekens zijn.`);
    if (bewaardProfiel(inst) !== tekst) {
      const koppeling = ai?.(c.get('ouder').gezinId);
      if (!koppeling) return c.json({ ok: false, uitleg: GEEN_AI_UITLEG });
      if (!keurRem.probeer(c.get('ouder').ouderId)) return h.fout(c, 409, 'Even wachten: je hebt dit uur al vaak opgeslagen.');
      let oordeel;
      try {
        oordeel = await keurVrijVeld(koppeling.controle, prompts.controleGezinslaag, 'Leeftijdsprofiel', tekst);
      } catch (f) {
        if (!(f instanceof ControleFout) && !(f instanceof AiFout)) throw f;
        logger.waarschuwing('keuring leeftijdsprofiel mislukt', { soort: f.soort });
        return c.json({ ok: false, uitleg: 'De controle van deze tekst lukte nu niet. Probeer het zo nog eens.' });
      }
      if (oordeel.verbruik) telOuderKosten(c, koppeling, [{ model: koppeling.controle.model, verbruik: oordeel.verbruik }]);
      if (!oordeel.ok) {
        logger.info('leeftijdsprofiel afgekeurd', {});
        return c.json({ ok: false, uitleg: oordeel.uitleg });
      }
    }
    k.g.instellingen.zet(k.kind.id, { ...inst, leeftijdsprofiel: { tekst, gekeurd: true } });
    h.log(c, `Eigen leeftijdsprofiel voor ${k.kind.bijnaam} bewaard`, k.kind.id);
    return c.json({ ok: true });
  });

  /** Spraak per kind: hoe lang de tablet na stilte wacht. */
  app.get('/kinderen/:kindId/spraak', h.inhoud, (c) => {
    const k = h.kindVan(c);
    if (!k) return h.fout(c, 404, 'Niet gevonden.');
    return c.json({ wachtMs: spraakWachtMs(k.g.instellingen.haal(k.kind.id)), ...SPRAAK_WACHT });
  });
  app.put('/kinderen/:kindId/spraak', h.inhoud, async (c) => {
    const k = h.kindVan(c);
    if (!k) return h.fout(c, 404, 'Niet gevonden.');
    const w = (await leesJson(c))?.['wachtMs'];
    if (typeof w !== 'number' || !Number.isInteger(w) || w < SPRAAK_WACHT.min || w > SPRAAK_WACHT.max) return h.fout(c, 400, `Kies een wachttijd van ${SPRAAK_WACHT.min} tot ${SPRAAK_WACHT.max} ms.`);
    k.g.instellingen.zet(k.kind.id, { ...k.g.instellingen.haal(k.kind.id), spraakWachtMs: w });
    h.log(c, `Spraak van ${k.kind.bijnaam}: wachttijd na stilte ${(w / 1000).toFixed(1)} s`, k.kind.id);
    return c.json({ ok: true });
  });

  /** AI-model, aanbieder en regio van het gezin: wat er kan, wat er geldt en wie het laatst verwerkte. */
  app.get('/ai', h.inhoud, (c) => {
    const stand = standVan(c.get('ouder').gezinId);
    return c.json({
      voorkeur: stand.voorkeur,
      geldt: { antwoordModel: stand.antwoordModel, controleModel: stand.controleModel, spraakModel: stand.spraakModel },
      antwoordModellen: ANTWOORDMODELLEN.filter((m) => stand.toegestaan.includes(m.id)),
      spraakModellen: SPRAAKMODELLEN,
      standaard: { antwoordModel: STANDAARD_ANTWOORDMODEL, controleModel: STANDAARD_CONTROLEMODEL, spraakModel: STANDAARD_SPRAAKMODEL, creativiteit: STANDAARD_CREATIVITEIT },
      laatst: { antwoord: laatsteUitleg(stand.laatst.antwoord), controle: laatsteUitleg(stand.laatst.controle), spraak: laatsteUitleg(stand.laatst.spraak) },
    });
  });
  app.put('/ai', h.inhoud, async (c) => {
    const stand = standVan(c.get('ouder').gezinId);
    const v = controleerVoorkeur(await leesJson(c), stand.toegestaan);
    if (typeof v === 'string') return h.fout(c, 400, v);
    const g = h.gezin(c);
    g.gezinInstellingen.zet({ ...g.gezinInstellingen.haal(), ai: v });
    const naam = (id: string | undefined) => (id ? (modelInfo(id)?.naam ?? id) : 'standaard');
    h.log(c, `AI: antwoord ${naam(v.antwoordModel)}, controle ${naam(v.controleModel)}, spraak ${naam(v.spraakModel)}, aanbieder ${v.aanbieder ?? 'automatisch'}${v.euRegio ? ', alleen EU' : ''}${v.creativiteit !== undefined ? `, creativiteit ${v.creativiteit}` : ''}`);
    return c.json({ ok: true });
  });

  /**
   * Proefgesprek: dezelfde pijplijn met de geldende gezinslaag, zonder budget of tijden van het kind,
   * zonder opslag en zonder melding. NDJSON: `{zin}` per zin, dan `{einde: true}`.
   */
  app.post('/kinderen/:kindId/proefgesprek', h.inhoud, async (c) => {
    const k = h.kindVan(c);
    if (!k) return h.fout(c, 404, 'Niet gevonden.');
    const vraag = (await leesJson(c))?.['vraag'];
    if (typeof vraag !== 'string' || !vraag.trim() || vraag.length > MAX_PROEFVRAAG) return h.fout(c, 400, `Typ een vraag van hoogstens ${MAX_PROEFVRAAG} tekens.`);
    const koppeling = ai?.(c.get('ouder').gezinId);
    if (!koppeling) return h.fout(c, 409, 'Er is nog geen AI-account gekoppeld.');
    if (!proefRem.probeer(c.get('ouder').ouderId)) return h.fout(c, 409, 'Even wachten: je hebt dit uur al veel proefvragen gesteld.');
    const inst = k.g.instellingen.haal(k.kind.id);
    const ouders = typeof inst['ouders'] === 'string' && inst['ouders'] ? inst['ouders'] : undefined;
    const laag = metSchoolmodus(geldendeLaag(k.g.instellingen, k.kind.id), lokaalMoment(h.nu(), h.tijdzone));
    const eigenProfiel = bewaardProfiel(inst);

    const encoder = new TextEncoder();
    const stroom = new ReadableStream<Uint8Array>({
      async start(ctrl) {
        const schrijf = (r: object) => ctrl.enqueue(encoder.encode(`${JSON.stringify(r)}\n`));
        let ai_ = false;
        try {
          const r = await verwerkVraag(
            { ...koppeling, prompts },
            {
              toegang: { soort: 'ok' },
              leeftijdsgroep: k.kind.leeftijdsgroep,
              kindNaam: k.kind.bijnaam,
              ...(ouders ? { ouders } : {}),
              alGemeld: null,
              instellingen: laag,
              ...(eigenProfiel ? { leeftijdsprofiel: eigenProfiel } : {}),
              vraag,
              gesprek: [],
              profiel: { namen: [k.kind.bijnaam] },
              bijAiZin: (zin) => {
                ai_ = true;
                schrijf({ zin });
              },
            },
          );
          telOuderKosten(c, koppeling, [r.verbruik.controle, r.verbruik.antwoord]);
          if (!ai_) schrijf({ zin: r.tekst, vast: r.vasteTekst });
        } catch (f) {
          logger.fout('proefgesprek faalde', { fout: f instanceof Error ? f.name : 'onbekend' });
          if (!ai_) schrijf({ zin: vasteTekst(prompts, 'storing', ouders ? { ouders } : {}), vast: 'storing' });
        }
        schrijf({ einde: true });
        ctrl.close();
      },
    });
    return new Response(stroom, { headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store' } });
  });
}
