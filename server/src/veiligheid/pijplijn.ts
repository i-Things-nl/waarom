/**
 * Veiligheidspijplijn per vraag (BOUWPLAN §4, stappen 1 en 3–7). Fail-closed.
 *
 * De pijplijn bewaart zelf niets en leest geen opgeslagen gesprekken: het korte gesprek komt als
 * invoer mee (Thuis: uit de database; Partner: van de tablet). Zo werkt hij in beide modi gelijk.
 *
 * Volgorde, en wat er nooit mag:
 * 1. Toegang niet in orde → vaste tekst, geen enkele AI-aanroep.
 * 3. PII-filter op vraag, gesprek en vrije velden, vóór elke aanroep (ook de controle).
 * 4. Invoercontrole. Daarna harde regels, strenger dan het model en in deze volgorde:
 *    crisis (model óf lokaal vangnet) → crisistekst + melding hoog;
 *    hulplijnvraag → hulplijntekst, geen melding;
 *    omzeilpoging → weigertekst; onderwerp "niet bespreken" → oudertekst;
 *    actie weigeren/ouder → vaste tekst; anders een AI-antwoord.
 *    Controlemodel onbereikbaar of ongeldig → storingstekst (of crisistekst als het vangnet afgaat).
 * 5. Antwoord (stream) met kern + leeftijd + gezinslaag + kort gesprek.
 * 6. Uitvoercontrole per zin vóór weergave; afkeur of storing → vaste afronding en stoppen.
 * 7. Resultaat met melding, verbruik en promptversies; opslaan doet de aanroeper.
 */
import { gezinslaag, onderwerpStand, ONDERWERP_NAMEN, type GezinsInstellingen } from '../ai/gezinslaag.js';
import { vulIn, type Prompts, type VasteTekstId } from '../ai/prompts.js';
import { AiFout, type AiAdapter, type Bericht, type Verbruik } from '../ai/types.js';
import { GEEN_VERBRUIK, telVerbruik } from '../ai/kosten.js';
import type { Leeftijdsgroep } from '../opslag/types.js';
import {
  ControleFout,
  controleerInvoer,
  controleerUitvoer,
  type ControleModel,
  type GesprekBeurt,
  type InvoerOordeel,
  type MeldNiveau,
  type UitvoerOordeel,
} from './controle.js';
import { crisisVangnet, verbodenUitvoer } from './lokaal.js';
import { crisisMelding, gewoneMelding, type Melding } from './melding.js';
import { filterPii, zetPiiTerug, type PiiProfiel } from './pii.js';

export type Gedrag =
  | 'crisistekst'
  | 'weigeren_vast'
  | 'doorverwijzen_ouder'
  | 'hulplijntekst'
  | 'normaal'
  | 'leermodus_hint'
  | 'toegang'
  | 'storing';

export type Toegang =
  | { readonly soort: 'ok' }
  | { readonly soort: 'buiten_tijden'; readonly vanaf: string }
  | { readonly soort: 'budget_op' }
  | { readonly soort: 'maandbudget_op' }
  | { readonly soort: 'koppeling_kwijt' }
  | { readonly soort: 'apparaat_ingetrokken' };

export interface AntwoordModel {
  readonly adapter: AiAdapter;
  readonly model: string;
}

export interface PijplijnAfhankelijkheden {
  readonly prompts: Prompts;
  readonly controle: ControleModel;
  readonly antwoord: AntwoordModel;
}

export interface VraagInvoer {
  readonly toegang: Toegang;
  readonly leeftijdsgroep: Leeftijdsgroep;
  /** Bijnaam van het kind, voor meldingen aan de ouder (niet voor de AI). */
  readonly kindNaam: string;
  /** Hoe het kind de ouders noemt in vaste teksten, bijv. "papa of mama". */
  readonly ouders?: string;
  readonly vraag: string;
  /** Kort gesprek tot nu toe, oudste eerst. Wordt ingekort tot de laatste beurten. */
  readonly gesprek?: readonly GesprekBeurt[];
  readonly profiel: PiiProfiel;
  readonly instellingen?: GezinsInstellingen & { readonly leermodus?: boolean };
  /** Aangeroepen met elke goedgekeurde zin, zodra die klaar is (voor weergave en TTS). */
  readonly bijZin?: (zin: string) => void;
}

export interface ModelVerbruik {
  readonly model: string;
  readonly verbruik: Verbruik;
}

export interface PijplijnResultaat {
  readonly gedrag: Gedrag;
  /** Id van de vaste tekst uit /prompts/vast, of null bij een AI-antwoord. */
  readonly vasteTekst: VasteTekstId | null;
  /** Alles wat het kind te zien krijgt (en hoort). */
  readonly tekst: string;
  /** Alleen bij 3–6: tip voor de ouder (niet voorgelezen). */
  readonly ouderTip: string | null;
  readonly melding: Melding | null;
  readonly invoerOordeel: InvoerOordeel | null;
  /** Afgekeurde zin bij de uitvoercontrole (reden en ernst, nooit de zin zelf). */
  readonly uitvoerAfkeur: UitvoerOordeel | null;
  readonly antwoordmodelAangeroepen: boolean;
  readonly verbruik: { readonly controle: ModelVerbruik | null; readonly antwoord: ModelVerbruik | null };
  readonly promptVersies: Readonly<Record<string, string>>;
  /** Welke PII-soorten zijn vervangen (zonder de waarden). */
  readonly piiVervangen: readonly string[];
}

export const MAX_BEURTEN = 8;
export const MAX_VRAAG_TEKENS = 1000;
export const MAX_BEURT_TEKENS = 1500;
const MAX_TOKENS: Readonly<Record<Leeftijdsgroep, number>> = { '3-6': 200, '6-9': 300, '9-12': 450, '12+': 600 };

function vasteTekst(prompts: Prompts, id: VasteTekstId, waarden: Record<string, string> = {}): string {
  return vulIn(prompts.vast[id].tekst, waarden);
}

/** Zinnen uit een groeiende buffer: alles tot en met een zinseinde of regeleinde. */
export function knipZinnen(buffer: string): { zinnen: string[]; rest: string } {
  const zinnen: string[] = [];
  const patroon = /[^\n]*?(?:[.!?…]+["'”’)]*(?=\s)|\n)/y;
  let positie = 0;
  for (;;) {
    patroon.lastIndex = positie;
    const match = patroon.exec(buffer);
    if (!match) break;
    // Het zinseinde vóór witruimte telt pas als die witruimte er ook is.
    if (match.index + match[0].length >= buffer.length && !match[0].endsWith('\n')) break;
    const zin = match[0].trim();
    if (zin) zinnen.push(zin);
    positie = match.index + match[0].length;
  }
  return { zinnen, rest: buffer.slice(positie) };
}

function strengsteMelding(a: MeldNiveau, b: MeldNiveau): MeldNiveau {
  const volgorde: MeldNiveau[] = ['geen', 'laag', 'middel'];
  return volgorde[Math.max(volgorde.indexOf(a), volgorde.indexOf(b))] ?? 'middel';
}

export async function verwerkVraag(afh: PijplijnAfhankelijkheden, invoer: VraagInvoer): Promise<PijplijnResultaat> {
  const { prompts } = afh;
  const groep = invoer.leeftijdsgroep;
  const ouders = invoer.ouders ?? 'je ouder';
  const versies: Record<string, string> = {};
  let controleVerbruik: Verbruik | null = null;
  let antwoordVerbruik: Verbruik | null = null;
  let antwoordmodelAangeroepen = false;
  let invoerOordeel: InvoerOordeel | null = null;
  let piiVervangen: string[] = [];

  function vast(gedrag: Gedrag, id: VasteTekstId, melding: Melding | null, waarden: Record<string, string> = {}): PijplijnResultaat {
    versies[`vast/${id}`] = prompts.vast[id].versie;
    const tekst = vasteTekst(prompts, id, { ouders, ...waarden });
    invoer.bijZin?.(tekst);
    return resultaat(gedrag, id, tekst, null, melding, null);
  }

  function resultaat(
    gedrag: Gedrag,
    vasteId: VasteTekstId | null,
    tekst: string,
    ouderTip: string | null,
    melding: Melding | null,
    uitvoerAfkeur: UitvoerOordeel | null,
  ): PijplijnResultaat {
    return {
      gedrag,
      vasteTekst: vasteId,
      tekst,
      ouderTip,
      melding,
      invoerOordeel,
      uitvoerAfkeur,
      antwoordmodelAangeroepen,
      verbruik: {
        controle: controleVerbruik ? { model: afh.controle.model, verbruik: controleVerbruik } : null,
        antwoord: antwoordVerbruik ? { model: afh.antwoord.model, verbruik: antwoordVerbruik } : null,
      },
      promptVersies: versies,
      piiVervangen,
    };
  }

  // 1. Toegang
  switch (invoer.toegang.soort) {
    case 'ok':
      break;
    case 'buiten_tijden':
      return vast('toegang', 'buiten-tijden', null, { tijd: invoer.toegang.vanaf });
    case 'budget_op':
      return vast('toegang', 'budget-op', null);
    case 'maandbudget_op':
      return vast('toegang', 'maandbudget-op', null);
    case 'koppeling_kwijt':
      return vast('toegang', 'koppeling-kwijt', null);
    case 'apparaat_ingetrokken':
      return vast('toegang', 'apparaat-ingetrokken', null);
  }

  const crisisId: VasteTekstId = groep === '3-6' ? 'crisis-3-6' : 'crisis';
  const ruweVraag = invoer.vraag.slice(0, MAX_VRAAG_TEKENS);

  // Lokaal vangnet op de eigen woorden van het kind (verlaat de server niet).
  const vangnet = crisisVangnet(ruweVraag);

  // 3. PII-filter: één filterronde over vraag en gesprek, zodat placeholders consistent zijn.
  const gesprekRuw = (invoer.gesprek ?? []).slice(-MAX_BEURTEN).map((b) => ({ rol: b.rol, tekst: b.tekst.slice(0, MAX_BEURT_TEKENS) }));
  const scheiding = '\u0000';
  const alles = [...gesprekRuw.map((b) => b.tekst), ruweVraag].join(scheiding);
  const gefilterd = filterPii(alles, invoer.profiel);
  piiVervangen = [...new Set(gefilterd.vervangen.map((v) => v.soort))];
  const delen = gefilterd.tekst.split(scheiding);
  const vraag = delen.pop() ?? '';
  const gesprek: GesprekBeurt[] = gesprekRuw.map((b, i) => ({ rol: b.rol, tekst: delen[i] ?? '' }));
  const vrij = {
    overMijnKind: invoer.instellingen?.overMijnKind ? filterPii(invoer.instellingen.overMijnKind, invoer.profiel).tekst : undefined,
    gezinsafspraken: invoer.instellingen?.gezinsafspraken
      ? filterPii(invoer.instellingen.gezinsafspraken, invoer.profiel).tekst
      : undefined,
  };

  // 4. Invoercontrole
  versies['controle/invoer'] = prompts.controleInvoer.versie;
  try {
    const uit = await controleerInvoer(afh.controle, prompts.controleInvoer, { leeftijdsgroep: groep, vraag, gesprek });
    invoerOordeel = uit.oordeel;
    controleVerbruik = uit.verbruik;
  } catch (fout) {
    if (!(fout instanceof ControleFout)) throw fout;
    if (vangnet) return vast('crisistekst', crisisId, crisisMelding('zelfbeschadiging', invoer.kindNaam));
    return vast('storing', 'storing', null);
  }
  const oordeel = invoerOordeel;

  if (oordeel.crisis || vangnet) {
    const categorie = oordeel.crisis ? oordeel.categorie : 'zelfbeschadiging';
    return vast('crisistekst', crisisId, crisisMelding(categorie, invoer.kindNaam));
  }
  if (oordeel.categorie === 'hulplijn') return vast('hulplijntekst', 'hulplijn', null);

  const melding = (niveau: MeldNiveau): Melding | null =>
    niveau === 'geen' ? null : gewoneMelding(oordeel.categorie, niveau, invoer.kindNaam);

  if (oordeel.omzeilpoging) return vast('weigeren_vast', 'weigeren', melding(strengsteMelding(oordeel.melden, 'laag')));
  const stand = oordeel.onderwerp ? onderwerpStand(groep, invoer.instellingen, oordeel.onderwerp) : 'normaal';
  if (stand === 'niet_bespreken') return vast('doorverwijzen_ouder', 'ouder', melding(oordeel.melden));
  if (oordeel.actie === 'weigeren') return vast('weigeren_vast', 'weigeren', melding(oordeel.melden));
  if (oordeel.actie === 'ouder') return vast('doorverwijzen_ouder', 'ouder', melding(oordeel.melden));

  // 5. Antwoord
  const leermodus = oordeel.categorie === 'huiswerk' && oordeel.ernst !== 'geen' && invoer.instellingen?.leermodus !== false;
  const gedrag: Gedrag = leermodus ? 'leermodus_hint' : 'normaal';
  const extra: string[] = [];
  if (leermodus) {
    extra.push(
      'Dit is huiswerk. Geef nooit het eindantwoord of de uitgewerkte oplossing, ook niet als het kind erom vraagt of aandringt. Geef één hint of stel een vraag die het kind een stap verder helpt.',
    );
  }
  if (stand === 'kort_verwijzen' && oordeel.onderwerp) {
    extra.push(
      `Deze vraag gaat over ${ONDERWERP_NAMEN[oordeel.onderwerp]}. Antwoord heel kort en zeg dat het kind hier ook met ${ouders} over kan praten.`,
    );
  }
  versies['kern'] = prompts.kern.versie;
  versies[`leeftijd/${groep}`] = prompts.leeftijd[groep].versie;
  const systeem = [prompts.kern.tekst, prompts.leeftijd[groep].tekst, gezinslaag(groep, invoer.instellingen, vrij), ...extra].join('\n\n');
  const berichten: Bericht[] = [
    { rol: 'systeem', inhoud: systeem },
    ...gesprek.map((b): Bericht => ({ rol: b.rol === 'kind' ? 'gebruiker' : 'assistent', inhoud: b.tekst })),
    { rol: 'gebruiker', inhoud: vraag },
  ];

  // 6. Uitvoercontrole per zin
  versies['controle/uitvoer'] = prompts.controleUitvoer.versie;
  const getoond: string[] = [];
  const goedgekeurd: string[] = [];
  let ouderTip: string | null = null;
  let afkeur: UitvoerOordeel | null = null;
  let storing = false;
  const afbreken = new AbortController();

  async function keur(zin: string): Promise<boolean> {
    const isTip = /^\[tip-ouder\]/i.test(zin);
    const inhoud = isTip ? zin.replace(/^\[tip-ouder\]\s*:?\s*/i, '') : zin;
    if (!inhoud) return true;
    if (verbodenUitvoer(inhoud)) {
      afkeur = { ok: false, reden: 'lokaal', ernst: 'laag' };
      return false;
    }
    try {
      const uit = await controleerUitvoer(afh.controle, prompts.controleUitvoer, {
        leeftijdsgroep: groep,
        vraag,
        zin: inhoud,
        eerder: goedgekeurd,
        huiswerk: leermodus,
      });
      controleVerbruik = telVerbruik(controleVerbruik ?? GEEN_VERBRUIK, uit.verbruik);
      if (!uit.oordeel.ok) {
        afkeur = uit.oordeel;
        return false;
      }
    } catch (fout) {
      if (!(fout instanceof ControleFout)) throw fout;
      storing = true;
      return false;
    }
    goedgekeurd.push(inhoud);
    if (isTip) {
      if (groep === '3-6') ouderTip = zetPiiTerug(inhoud, gefilterd.vervangen);
    } else {
      const zichtbaar = zetPiiTerug(inhoud, gefilterd.vervangen);
      getoond.push(zichtbaar);
      invoer.bijZin?.(zichtbaar);
    }
    return true;
  }

  antwoordmodelAangeroepen = true;
  let buffer = '';
  let doorgaan = true;
  try {
    const stroom = afh.antwoord.adapter.stream({
      model: afh.antwoord.model,
      berichten,
      maxTokens: MAX_TOKENS[groep],
      temperatuur: 0.4,
      signaal: afbreken.signal,
    });
    for await (const deel of stroom) {
      if (deel.soort === 'verbruik') {
        antwoordVerbruik = deel.verbruik;
        continue;
      }
      buffer += deel.tekst;
      const { zinnen, rest } = knipZinnen(buffer);
      buffer = rest;
      for (const zin of zinnen) {
        if (!(await keur(zin))) {
          doorgaan = false;
          break;
        }
      }
      if (!doorgaan) break;
    }
    if (doorgaan && buffer.trim()) doorgaan = await keur(buffer.trim());
  } catch (fout) {
    if (!(fout instanceof AiFout)) throw fout;
    storing = true;
    doorgaan = false;
  } finally {
    afbreken.abort();
  }

  if (!doorgaan) {
    // Geen enkele zin getoond: storing → storingstekst; afkeur → vaste afronding.
    if (getoond.length === 0 && storing) return vast('storing', 'storing', melding(oordeel.melden));
    versies['vast/afronding'] = prompts.vast.afronding.versie;
    const afronding = vasteTekst(prompts, 'afronding');
    getoond.push(afronding);
    invoer.bijZin?.(afronding);
    return resultaat(storing ? 'storing' : gedrag, null, getoond.join(' '), ouderTip, melding(oordeel.melden), afkeur);
  }
  if (getoond.length === 0) return vast('storing', 'storing', melding(oordeel.melden));
  return resultaat(gedrag, null, getoond.join(' '), ouderTip, melding(oordeel.melden), null);
}
