/**
 * Budget en tijden: welke regel geldt (de strengste van alle ouders) en of het kind nu een vraag
 * aan de AI mag stellen. Wordt vóór elke AI-aanroep gecontroleerd, in de server, nooit in de app.
 */
import type { KindRegel, Tijden, Venster } from '../opslag/types.js';
import type { Toegang } from '../veiligheid/pijplijn.js';

/** Zonder enige regel: 5 vragen per dag, geen maandgrens, geen tijden (de onboarding zet ze altijd). */
export const STANDAARD_VRAGEN_PER_DAG = 5;

export interface GeldendeRegel {
  readonly vragenPerDag: number;
  readonly maxMaandMicroEur: number | null;
  /** null = geen tijdgrens. Een leeg venster (van ≥ tot) betekent: nooit. */
  readonly tijden: Tijden | null;
}

function doorsnede(a: Venster, b: Venster): Venster {
  return { van: a.van > b.van ? a.van : b.van, tot: a.tot < b.tot ? a.tot : b.tot };
}

/** Strengste wint, per instelling: minste vragen, laagste maandbedrag, kleinste tijdvenster. */
export function strengste(regels: readonly KindRegel[]): GeldendeRegel {
  const vragen = regels.map((r) => r.vragenPerDag).filter((v): v is number => v !== null);
  const maand = regels.map((r) => r.maxMaandMicroEur).filter((v): v is number => v !== null);
  const tijden = regels.map((r) => r.tijden).filter((t): t is Tijden => t !== null);
  return {
    vragenPerDag: vragen.length ? Math.min(...vragen) : STANDAARD_VRAGEN_PER_DAG,
    maxMaandMicroEur: maand.length ? Math.min(...maand) : null,
    tijden: tijden.length
      ? tijden.reduce((a, b) => ({ doordeweeks: doorsnede(a.doordeweeks, b.doordeweeks), weekend: doorsnede(a.weekend, b.weekend) }))
      : null,
  };
}

export interface LokaalMoment {
  /** JJJJ-MM-DD in de tijdzone van het gezin. */
  readonly dag: string;
  /** JJJJ-MM */
  readonly maand: string;
  /** HH:MM */
  readonly tijd: string;
  readonly weekend: boolean;
  /** Is morgen een weekenddag (vrijdag → zaterdag, zaterdag → zondag)? */
  readonly morgenWeekend: boolean;
}

export function lokaalMoment(nu: Date, tijdzone: string): LokaalMoment {
  const delen = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: tijdzone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      weekday: 'short',
      hourCycle: 'h23',
    })
      .formatToParts(nu)
      .map((p) => [p.type, p.value]),
  ) as Record<string, string>;
  const dag = `${delen['year']}-${delen['month']}-${delen['day']}`;
  return { dag, maand: dag.slice(0, 7), tijd: `${delen['hour']}:${delen['minute']}`, weekend: delen['weekday'] === 'Sat' || delen['weekday'] === 'Sun',
    morgenWeekend: delen['weekday'] === 'Fri' || delen['weekday'] === 'Sat',
  };
}

/** Buiten het venster: wanneer kan het weer ("07:00", of "morgen 07:00"). */
export function binnenTijden(regel: GeldendeRegel, moment: LokaalMoment): { ok: true } | { ok: false; vanaf: string | null } {
  if (regel.tijden === null) return { ok: true };
  const venster = moment.weekend ? regel.tijden.weekend : regel.tijden.doordeweeks;
  // Leeg venster (strengste-wint-doorsnede zonder overlap): vandaag niet, eigen tekst (r1 F3).
  if (venster.van >= venster.tot) return { ok: false, vanaf: null };
  if (moment.tijd >= venster.van && moment.tijd < venster.tot) return { ok: true };
  if (moment.tijd < venster.van) return { ok: false, vanaf: venster.van };
  // Na het venster: het venster van morgen, dat het weekendvenster kan zijn (QA F3).
  const morgen = moment.morgenWeekend ? regel.tijden.weekend : regel.tijden.doordeweeks;
  return { ok: false, vanaf: morgen.van >= morgen.tot ? null : `morgen ${morgen.van}` };
}

/**
 * Toegang vóór de reservering: tijden en maandbudget. Het dagbudget wordt daarna atomair
 * gereserveerd (`VerbruikOpslag.reserveer`), zodat twee tablets tegelijk er niet overheen kunnen.
 */
export function toegangVooraf(regel: GeldendeRegel, moment: LokaalMoment, maandKostenMicroEur: number): Toegang {
  const tijden = binnenTijden(regel, moment);
  if (!tijden.ok) return { soort: 'buiten_tijden', vanaf: tijden.vanaf };
  if (regel.maxMaandMicroEur !== null && maandKostenMicroEur >= regel.maxMaandMicroEur) return { soort: 'maandbudget_op' };
  return { soort: 'ok' };
}
