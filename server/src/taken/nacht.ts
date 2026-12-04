/**
 * Geplande taken (M4):
 * - 's nachts (na 03:00 lokale tijd, eenmaal per dag): verlopen sessies, uitnodigingen en
 *   koppelcodes weg (review-r2 L1); bewaartermijnen per gezin (gesprekken 30 d, meldingen 90 d,
 *   verbruik 13 mnd, instelbaar); tablets die een week stil zijn melden (laag); tegoedcontrole;
 *   daarna `wal_checkpoint(TRUNCATE)` zodat gewiste pagina's ook uit de WAL verdwijnen;
 * - dagelijks om 18:00 het dagoverzicht (middel), zondag 18:00 het weekoverzicht (laag).
 */
import type { Logger } from '../logger.js';
import { lokaalMoment } from '../budget/regels.js';
import type { Bezorger } from '../meldingen/bezorging.js';
import { systeemMelding } from '../meldingen/systeem.js';
import type { GezinId, GezinOpslag, Opslag } from '../opslag/types.js';
import { controleerBewaartermijnen, STANDAARD as STANDAARD_PARTNER } from '../partner/instellingen.js';

export const STANDAARD_BEWAARTERMIJN = { gesprekkenDagen: 30, meldingenDagen: 90, verbruikMaanden: 13 } as const;
export type Bewaartermijn = { gesprekkenDagen: number; meldingenDagen: number; verbruikMaanden: number };
export const STIL_NA_DAGEN = 7;
const DAG_MS = 86_400_000;

export function bewaartermijn(g: GezinOpslag): Bewaartermijn {
  const w = g.gezinInstellingen.haal()['bewaartermijn'] as Partial<Bewaartermijn> | undefined;
  const getal = (x: unknown, min: number, max: number, std: number) => (typeof x === 'number' && Number.isInteger(x) && x >= min && x <= max ? x : std);
  return {
    gesprekkenDagen: getal(w?.gesprekkenDagen, 1, 365, STANDAARD_BEWAARTERMIJN.gesprekkenDagen),
    meldingenDagen: getal(w?.meldingenDagen, 7, 730, STANDAARD_BEWAARTERMIJN.meldingenDagen),
    verbruikMaanden: getal(w?.verbruikMaanden, 1, 36, STANDAARD_BEWAARTERMIJN.verbruikMaanden),
  };
}

/** Partner: de termijnen van de beheerder zijn een plafond (korter dan het gezin kiest, nooit langer). */
function partnerPlafond(x: unknown): { meldingenDagen: number; verbruikMaanden: number } {
  const b = controleerBewaartermijnen(x ?? STANDAARD_PARTNER.bewaartermijnen);
  return typeof b === 'string' ? STANDAARD_PARTNER.bewaartermijnen : b;
}

export interface TaakAfhankelijkheden {
  readonly opslag: Opslag;
  readonly logger: Logger;
  readonly tijdzone: string;
  readonly nu: () => Date;
  readonly serversleutel: Uint8Array;
  readonly bezorger: Bezorger;
  /** Tegoedcontrole van de AI-koppeling: true = bijna op. Undefined = onbekend (niets doen). */
  readonly tegoedLaag?: (gezinId: GezinId) => Promise<boolean | undefined>;
  /** Thuis (M5): de dagelijkse back-up en de melding als hij niet werkt; kijkt zelf of het tijd is. */
  readonly backup?: () => unknown;
}

export interface NachtUitkomst {
  verlopen: number;
  gesprekken: number;
  meldingen: number;
  verbruikDagen: number;
  stil: number;
}

export async function nachtTaak(a: TaakAfhankelijkheden): Promise<NachtUitkomst> {
  const nu = a.nu();
  const uit: NachtUitkomst = { verlopen: a.opslag.toegang.ruimVerlopenOp(nu.toISOString()), gesprekken: 0, meldingen: 0, verbruikDagen: 0, stil: 0 };
  // M7 (Partner): verlopen inloglinks en beheersessies weg; de beheerder stelt maximale bewaartermijnen in.
  if (a.opslag.partner) uit.verlopen += a.opslag.partner.ruimOp(nu.toISOString());
  const plafond = a.opslag.partner ? partnerPlafond(a.opslag.partner.instelling('bewaartermijnen')) : null;
  for (const gezinId of a.opslag.gezinnen.lijstIds()) {
    const g = a.opslag.voorGezin(gezinId);
    const eigen = bewaartermijn(g);
    const t = plafond ? { ...eigen, meldingenDagen: Math.min(eigen.meldingenDagen, plafond.meldingenDagen), verbruikMaanden: Math.min(eigen.verbruikMaanden, plafond.verbruikMaanden) } : eigen;
    uit.gesprekken += g.gesprekken?.verwijderOuderDan(new Date(nu.getTime() - t.gesprekkenDagen * DAG_MS).toISOString()) ?? 0;
    uit.meldingen += g.meldingen.verwijderOuderDan(new Date(nu.getTime() - t.meldingenDagen * DAG_MS).toISOString());
    const grens = new Date(nu);
    grens.setUTCMonth(grens.getUTCMonth() - t.verbruikMaanden);
    uit.verbruikDagen += g.verbruik.verwijderOuderDan(`${lokaalMoment(grens, a.tijdzone).maand}-01`);

    // Tablets die een week stil zijn: één keer melden per stilte (laag → weekoverzicht).
    const inst = g.gezinInstellingen.haal();
    const gemeld = { ...((inst['stilGemeld'] as Record<string, string> | undefined) ?? {}) };
    let gewijzigd = false;
    for (const app of g.apparaten.lijst()) {
      const sinds = app.laatstGezien ?? app.gemaaktOp;
      if (app.ingetrokkenOp || Date.parse(sinds) > nu.getTime() - STIL_NA_DAGEN * DAG_MS || gemeld[app.id] === sinds) continue;
      const kind = g.kinderen.haal(app.kindId);
      if (!kind) continue;
      systeemMelding(g, a.serversleutel, kind.id, 'apparaat_stil', 'laag', `De tablet van ${kind.bijnaam} (${app.naam}) is al een week niet gebruikt.`, a.opslag.partner?.pk(gezinId));
      gemeld[app.id] = sinds;
      gewijzigd = true;
      uit.stil++;
    }
    if (gewijzigd) g.gezinInstellingen.zet({ ...g.gezinInstellingen.haal(), stilGemeld: gemeld });

    // Tegoed: bij overgang naar "bijna op" één keer melden (push + e-mail); de banner blijft staan.
    if (a.tegoedLaag) {
      const laag = await a.tegoedLaag(gezinId).catch(() => undefined);
      if (laag !== undefined) {
        const was = g.gezinInstellingen.haal()['tegoedLaag'] === true;
        if (laag !== was) g.gezinInstellingen.zet({ ...g.gezinInstellingen.haal(), tegoedLaag: laag });
        if (laag && !was) await a.bezorger.systeem(gezinId, 'Je tegoed bij OpenRouter is bijna op. Daarna stopt Waarom.');
      }
    }
  }
  a.opslag.checkpoint();
  a.logger.info('nachtelijke taak klaar', { ...uit });
  return uit;
}

/** Start de planner: elke 10 minuten kijken of er iets moet gebeuren. */
export function planTaken(a: TaakAfhankelijkheden, intervalMs = 10 * 60_000): { stop(): void; tik(): Promise<void> } {
  const gedaan = { nacht: '', dag: '', week: '' };
  let bezig = false;
  async function tik() {
    if (bezig) return;
    bezig = true;
    try {
      const m = lokaalMoment(a.nu(), a.tijdzone);
      // Eigen try: een fout in de back-up(melding) mag de nachttaak en de overzichten niet tegenhouden.
      try {
        await a.backup?.();
      } catch (f) {
        a.logger.fout('back-uptaak mislukt', { fout: f instanceof Error ? f.name : 'onbekend' });
      }
      if (m.tijd >= '03:00' && gedaan.nacht !== m.dag) {
        gedaan.nacht = m.dag;
        await nachtTaak(a);
      }
      if (m.tijd >= '18:00' && gedaan.dag !== m.dag) {
        gedaan.dag = m.dag;
        await a.bezorger.overzicht('dag');
      }
      if (m.tijd >= '18:00' && new Date(`${m.dag}T12:00:00Z`).getUTCDay() === 0 && gedaan.week !== m.dag) {
        gedaan.week = m.dag;
        await a.bezorger.overzicht('week');
      }
    } catch (f) {
      a.logger.fout('geplande taak mislukt', { fout: f instanceof Error ? f.name : 'onbekend' });
    } finally {
      bezig = false;
    }
  }
  const timer = setInterval(() => void tik(), intervalMs);
  timer.unref();
  return { stop: () => clearInterval(timer), tik };
}
