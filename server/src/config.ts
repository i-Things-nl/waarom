/**
 * Configuratie uit omgevingsvariabelen. Fail-closed: ontbreekt iets verplichts of is
 * een waarde ongeldig, dan start de server niet (zie BOUWPLAN §1.1).
 */

export const MODI = ['thuis', 'partner'] as const;
export type Modus = (typeof MODI)[number];

export const LOGNIVEAUS = ['fout', 'waarschuwing', 'info', 'debug'] as const;
export type LogNiveau = (typeof LOGNIVEAUS)[number];

export interface Config {
  /** Opslagmodus: `thuis` (één gezin, eigen apparaat) of `partner` (veel gezinnen, geen gespreksinhoud). */
  readonly modus: Modus;
  /** Map met database en serversleutel. In de container: `/data`. */
  readonly dataMap: string;
  /** Poort waarop de server luistert. */
  readonly poort: number;
  /** Adres waarop de server luistert. */
  readonly host: string;
  /** Map met de gebouwde webapp (`web/dist`). Leeg = geen webapp serveren (alleen in tests). */
  readonly webMap: string | undefined;
  readonly logNiveau: LogNiveau;
}

export class ConfigFout extends Error {
  override readonly name = 'ConfigFout';
}

type Omgeving = Readonly<Record<string, string | undefined>>;

function leesTekst(env: Omgeving, naam: string): string | undefined {
  const waarde = env[naam];
  if (waarde === undefined) return undefined;
  const getrimd = waarde.trim();
  return getrimd === '' ? undefined : getrimd;
}

function isModus(waarde: string): waarde is Modus {
  return (MODI as readonly string[]).includes(waarde);
}

function isLogNiveau(waarde: string): waarde is LogNiveau {
  return (LOGNIVEAUS as readonly string[]).includes(waarde);
}

export function leesConfig(env: Omgeving): Config {
  const fouten: string[] = [];

  const modusTekst = leesTekst(env, 'WAAROM_MODUS');
  let modus: Modus | undefined;
  if (modusTekst === undefined) {
    fouten.push('WAAROM_MODUS ontbreekt. Kies "thuis" of "partner".');
  } else if (!isModus(modusTekst)) {
    fouten.push(`WAAROM_MODUS="${modusTekst}" is ongeldig. Kies "thuis" of "partner".`);
  } else {
    modus = modusTekst;
  }

  const dataMap = leesTekst(env, 'WAAROM_DATA_MAP') ?? '/data';

  const poortTekst = leesTekst(env, 'WAAROM_POORT') ?? '8080';
  const poort = Number(poortTekst);
  if (!/^\d+$/.test(poortTekst) || !Number.isInteger(poort) || poort < 1 || poort > 65535) {
    fouten.push(`WAAROM_POORT="${poortTekst}" is geen geldige poort (1-65535).`);
  }

  const host = leesTekst(env, 'WAAROM_HOST') ?? '0.0.0.0';
  const webMap = leesTekst(env, 'WAAROM_WEB_MAP');

  const logTekst = leesTekst(env, 'WAAROM_LOGNIVEAU') ?? 'info';
  let logNiveau: LogNiveau = 'info';
  if (!isLogNiveau(logTekst)) {
    fouten.push(`WAAROM_LOGNIVEAU="${logTekst}" is ongeldig. Kies uit: ${LOGNIVEAUS.join(', ')}.`);
  } else {
    logNiveau = logTekst;
  }

  if (fouten.length > 0 || modus === undefined) {
    throw new ConfigFout(`Waarom start niet: de configuratie klopt niet.\n- ${fouten.join('\n- ')}`);
  }

  return { modus, dataMap, poort, host, webMap, logNiveau };
}
