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
import { leesJson, type AuthVariabelen } from '../auth/sessie.js';
import { maakRemmer } from '../auth/uitdagingen.js';
import { lokaalMoment } from '../budget/regels.js';
import type { Logger } from '../logger.js';
import { geldendeLaag, lagenVan, leesUiLaag, naarUiLaag, zetLaag } from '../ouder/laag.js';
import { normaliseer } from '../veiligheid/afbakening.js';
import { maakPiiFilter } from '../veiligheid/pii.js';
import { vasteTekst, verwerkVraag } from '../veiligheid/pijplijn.js';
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
}

/** Proefgesprekken: hoogstens 20 per ouder per uur (kosten op het account van de ouder). */
const PROEF_PER_UUR = 20;
const KEUR_PER_UUR = 30;
const MAX_PROEFVRAAG = 500;

export const GEEN_AI_UITLEG = 'Vrije tekst kan pas worden gecontroleerd als er een AI-account is gekoppeld. Maak het veld leeg of koppel eerst een account.';

export function gezinslaagRoutes(app: Hono<{ Variables: AuthVariabelen }>, h: OuderHulp, { prompts, logger, ai }: GezinslaagAfhankelijkheden): void {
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
    let laag: GezinsInstellingen = gelezen.laag;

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
    // Wat is veranderd, zonder de vrije tekst zelf in het log.
    h.log(c, `Gezinslaag voor ${k.kind.bijnaam} gewijzigd`, k.kind.id);
    return c.json({ ok: true });
  });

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
    return c.json({ kern: prompts.kern.tekst, leeftijd: prompts.leeftijd[k.kind.leeftijdsgroep].tekst, gezin: gezinslaag(k.kind.leeftijdsgroep, laag, vrij) });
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
