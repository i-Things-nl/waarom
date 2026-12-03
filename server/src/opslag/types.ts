/**
 * Opslaginterface. Alle code buiten `opslag/` praat alleen hiermee, nooit rechtstreeks met SQL.
 *
 * Scheiding per gezin is structureel: gezinsgegevens zijn alleen bereikbaar via
 * `opslag.voorGezin(gezinId)`, en elke query daarachter filtert op dat gezin_id.
 * Er is geen methode die gegevens van meerdere gezinnen tegelijk teruggeeft, behalve tellingen
 * en gezinsmetadata voor het beheerscherm (M7), en dat bevat nooit inhoud.
 *
 * Twee modi:
 * - `thuis`: één gezin per server; gesprekken versleuteld op de server (`gesprekken` aanwezig).
 * - `partner`: veel gezinnen; géén gespreksinhoud op de server (`gesprekken` is `undefined`,
 *   en de tabellen bestaan niet eens).
 */
import type { Modus } from '../config.js';

declare const merk: unique symbol;
type Gemerkt<T, M extends string> = T & { readonly [merk]: M };

export type GezinId = Gemerkt<string, 'GezinId'>;
export type KindId = Gemerkt<string, 'KindId'>;

export const LEEFTIJDSGROEPEN = ['3-6', '6-9', '9-12', '12+'] as const;
export type Leeftijdsgroep = (typeof LEEFTIJDSGROEPEN)[number];

export interface Gezin {
  readonly id: GezinId;
  readonly naam: string;
  readonly gemaaktOp: string;
  readonly geblokkeerdOp: string | null;
}

export interface Kind {
  readonly id: KindId;
  readonly gezinId: GezinId;
  readonly bijnaam: string;
  readonly leeftijdsgroep: Leeftijdsgroep;
  readonly gemaaktOp: string;
}

export interface NieuwKind {
  readonly bijnaam: string;
  readonly leeftijdsgroep: Leeftijdsgroep;
}

export class OpslagFout extends Error {
  override readonly name = 'OpslagFout';
}

/** Gezinnen aanmaken en tellen. Bevat nooit inhoud van een gezin. */
export interface Gezinnen {
  maak(naam: string): Gezin;
  haal(id: GezinId): Gezin | undefined;
  aantal(): number;
}

export interface Kinderen {
  voegToe(nieuw: NieuwKind): Kind;
  haal(id: KindId): Kind | undefined;
  lijst(): Kind[];
  wijzigBijnaam(id: KindId, bijnaam: string): boolean;
  verwijder(id: KindId): boolean;
}

/**
 * Gespreksopslag, alleen in Thuis. Inhoud is altijd al versleuteld (gezinssleutel) voordat hij
 * hier binnenkomt; deze laag ziet nooit leesbare tekst. Wordt in M1/M2 ingevuld.
 */
export interface Gesprekken {
  aantal(): number;
}

export interface GezinOpslag {
  readonly gezinId: GezinId;
  readonly kinderen: Kinderen;
  /** `undefined` in partnermodus: daar bestaat geen gespreksopslag op de server. */
  readonly gesprekken: Gesprekken | undefined;
}

export interface Opslag {
  readonly modus: Modus;
  readonly gezinnen: Gezinnen;
  /** Toegang tot de gegevens van één gezin. Gooit `OpslagFout` als het gezin niet bestaat. */
  voorGezin(gezinId: GezinId): GezinOpslag;
  sluit(): void;
}
