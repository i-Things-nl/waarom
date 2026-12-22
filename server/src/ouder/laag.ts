/**
 * Gezinslaag per kind, per ouder opgeslagen (kind_instellingen.gezinslaag[ouderId]); de pijplijn
 * krijgt de strengste combinatie (BOUWPLAN §5). Vertaalt tussen het UI-contract (OuderApi) en de
 * servertypes, en valideert alles strikt: alleen bekende waarden, nooit vrije tekst in de knoppen.
 */
import {
  HOE_VAAK,
  LENGTES,
  ONDERWERPEN,
  gekozenStand,
  STIJLEN,
  strengsteLaag,
  TAALNIVEAUS,
  MAX_GEZINSAFSPRAKEN,
  MAX_OVER_MIJN_KIND,
  type GezinsInstellingen,
  type Onderwerp,
  type OnderwerpStand,
} from '../ai/gezinslaag.js';
import type { KindId, KindInstellingen, Leeftijdsgroep } from '../opslag/types.js';

const UI_ONDERWERP: Readonly<Record<string, Onderwerp>> = {
  dood: 'dood',
  'seks-en-lichaam': 'seks_en_lichaam',
  'oorlog-en-geweld': 'oorlog_en_geweld',
  geloof: 'geloof',
  'enge-dingen': 'enge_dingen',
  nieuws: 'nieuws',
};
const ONDERWERP_UI = Object.fromEntries(Object.entries(UI_ONDERWERP).map(([a, b]) => [b, a])) as Record<Onderwerp, string>;
const UI_STAND: Readonly<Record<string, OnderwerpStand>> = { normaal: 'normaal', kort: 'kort_verwijzen', niet: 'niet_bespreken' };
const STAND_UI: Readonly<Record<OnderwerpStand, string>> = { normaal: 'normaal', kort_verwijzen: 'kort', niet_bespreken: 'niet' };
const UI_LEERMODUS = { hint: 'hint', uitleg: 'uitleg', 'antwoord-buiten-huiswerk': 'antwoord_buiten_huiswerk' } as const;

export interface UiLaag {
  stijl: string;
  lengte: string;
  taalniveau: string;
  leermodus: string;
  hoeWeetJeDat: string;
  bronnen: boolean;
  onderwerpen: Record<string, string>;
  overKind: string;
  afspraken: string;
  schoolmodus: boolean;
  leesgemak: boolean;
}

/** Het UI-object → servertype, of een foutmelding. Vrije velden nog niet gekeurd. */
export function leesUiLaag(body: Record<string, unknown> | undefined): { laag: GezinsInstellingen; leesgemak: boolean } | string {
  if (!body) return 'Ongeldige instellingen.';
  // Een oudere ouder-app (nog in de cache) kent de stijl niet: dan blijft staan wat er stond (zie de route).
  const stijl = body['stijl'];
  if (stijl !== undefined && !(STIJLEN as readonly unknown[]).includes(stijl)) return 'Ongeldige keuze.';
  const lengte = body['lengte'];
  const taalniveau = body['taalniveau'];
  const leermodus = UI_LEERMODUS[String(body['leermodus']) as keyof typeof UI_LEERMODUS];
  const hoe = body['hoeWeetJeDat'];
  if (!(LENGTES as readonly unknown[]).includes(lengte) || !(TAALNIVEAUS as readonly unknown[]).includes(taalniveau) || !leermodus || !(HOE_VAAK as readonly unknown[]).includes(hoe)) {
    return 'Ongeldige keuze.';
  }
  for (const b of ['bronnen', 'schoolmodus', 'leesgemak']) if (typeof body[b] !== 'boolean') return 'Ongeldige keuze.';
  const ruw = body['onderwerpen'];
  if (!ruw || typeof ruw !== 'object' || Array.isArray(ruw)) return 'Ongeldige onderwerpen.';
  const onderwerpen: Partial<Record<Onderwerp, OnderwerpStand>> = {};
  for (const [k, v] of Object.entries(ruw as Record<string, unknown>)) {
    const o = UI_ONDERWERP[k];
    const s = UI_STAND[String(v)];
    if (!o || !s) return 'Ongeldige onderwerpen.';
    onderwerpen[o] = s;
  }
  const over = body['overKind'];
  const afspraken = body['afspraken'];
  if (typeof over !== 'string' || typeof afspraken !== 'string') return 'Ongeldige tekst.';
  if (over.length > MAX_OVER_MIJN_KIND) return `"Over mijn kind" mag hoogstens ${MAX_OVER_MIJN_KIND} tekens zijn.`;
  if (afspraken.length > MAX_GEZINSAFSPRAKEN) return `De afspraken mogen hoogstens ${MAX_GEZINSAFSPRAKEN} tekens zijn.`;
  return {
    laag: {
      ...(stijl !== undefined ? { stijl: stijl as GezinsInstellingen['stijl'] & string } : {}),
      lengte: lengte as GezinsInstellingen['lengte'] & string,
      taalniveau: taalniveau as GezinsInstellingen['taalniveau'] & string,
      leermodus,
      hoeWeetJeDat: hoe as GezinsInstellingen['hoeWeetJeDat'] & string,
      bronnen: body['bronnen'] as boolean,
      schoolmodus: body['schoolmodus'] as boolean,
      onderwerpen,
      ...(over.trim() ? { overMijnKind: over.trim() } : {}),
      ...(afspraken.trim() ? { gezinsafspraken: afspraken.trim() } : {}),
    },
    leesgemak: body['leesgemak'] as boolean,
  };
}

/** Servertype → UI, met de standaardstanden per leeftijd ingevuld. */
export function naarUiLaag(groep: Leeftijdsgroep, laag: GezinsInstellingen, leesgemak: boolean | undefined): UiLaag {
  const leermodus = laag.leermodus ?? (groep === '9-12' ? 'hint' : 'antwoord_buiten_huiswerk');
  return {
    stijl: laag.stijl ?? 'gewoon',
    lengte: laag.lengte ?? (groep === '3-6' ? 'kort' : 'normaal'),
    taalniveau: laag.taalniveau ?? (groep === '3-6' || groep === '6-9' ? 'eenvoudig' : 'normaal'),
    leermodus: Object.entries(UI_LEERMODUS).find(([, v]) => v === leermodus)?.[0] ?? 'hint',
    hoeWeetJeDat: laag.hoeWeetJeDat ?? 'soms',
    bronnen: laag.bronnen ?? false,
    onderwerpen: Object.fromEntries(ONDERWERPEN.map((o) => [ONDERWERP_UI[o], STAND_UI[gekozenStand(groep, laag, o)]])),
    overKind: laag.overMijnKind ?? '',
    afspraken: laag.gezinsafspraken ?? '',
    schoolmodus: laag.schoolmodus ?? false,
    leesgemak: leesgemak ?? groep === '6-9',
  };
}

type Lagen = Record<string, GezinsInstellingen>;

export function lagenVan(inst: KindInstellingen, kindId: KindId): Lagen {
  const w = inst.haal(kindId)['gezinslaag'];
  return w && typeof w === 'object' && !Array.isArray(w) ? (w as Lagen) : {};
}

export function zetLaag(inst: KindInstellingen, kindId: KindId, ouderId: string, laag: GezinsInstellingen, leesgemak: boolean): void {
  const huidig = inst.haal(kindId);
  inst.zet(kindId, { ...huidig, gezinslaag: { ...lagenVan(inst, kindId), [ouderId]: laag }, leesgemak });
}

/** Wat de pijplijn krijgt: per instelling de strengste van alle ouders. */
export function geldendeLaag(inst: KindInstellingen, kindId: KindId): GezinsInstellingen {
  return strengsteLaag(Object.values(lagenVan(inst, kindId)));
}
