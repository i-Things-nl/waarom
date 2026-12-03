/**
 * PII-filter (BOUWPLAN §4 stap 3). Draait vóór elke aanroep naar een AI-aanbieder, dus ook vóór
 * de invoercontrole: wat het filter vervangt, verlaat de server nooit.
 *
 * Regels + eenvoudige herkenning:
 * - gegevens uit het gezinsprofiel (namen, straat, woonplaats, school, telefoon, e-mail);
 * - patronen: e-mail, Nederlandse telefoonnummers (ook uitgesproken cijfers, zoals een STT-fout
 *   "nul zes twaalf drie…"), postcodes, straat + huisnummer, "nummer 14".
 * Vervangen door placeholders als [NAAM]. Algemene namen van buiten het profiel (Amsterdam,
 * Max Verstappen) blijven staan: geen overblokkering.
 *
 * Het filter geeft ook een terugzettabel, zodat de server placeholders in het antwoord weer kan
 * invullen voor weergave aan het kind zelf (het waren de eigen woorden van het kind).
 */

export type PiiSoort = 'naam' | 'adres' | 'postcode' | 'telefoon' | 'email' | 'school' | 'woonplaats';

export interface PiiProfiel {
  readonly namen?: readonly string[];
  readonly straten?: readonly string[];
  readonly woonplaatsen?: readonly string[];
  readonly scholen?: readonly string[];
  readonly telefoons?: readonly string[];
  readonly emails?: readonly string[];
}

export interface PiiVervanging {
  readonly soort: PiiSoort;
  readonly placeholder: string;
  readonly origineel: string;
}

export interface PiiResultaat {
  readonly tekst: string;
  readonly vervangen: readonly PiiVervanging[];
}

const PLACEHOLDER: Record<PiiSoort, string> = {
  naam: 'NAAM',
  adres: 'ADRES',
  postcode: 'POSTCODE',
  telefoon: 'TELEFOON',
  email: 'EMAIL',
  school: 'SCHOOL',
  woonplaats: 'WOONPLAATS',
};

const STRAATWOORD =
  '(?:straat|laan|weg|plein|singel|gracht|kade|dreef|hof|park|dijk|pad|steeg|markt|wal|baan|ring|allee|erf|veld|oord|hoeve)';

const CIJFERWOORDEN = [
  'nul',
  'een',
  'één',
  'twee',
  'drie',
  'vier',
  'vijf',
  'zes',
  'zeven',
  'acht',
  'negen',
  'tien',
  'elf',
  'twaalf',
  'dertien',
  'veertien',
  'vijftien',
  'zestien',
  'zeventien',
  'achttien',
  'negentien',
  'twintig',
  'dertig',
  'veertig',
  'vijftig',
  'zestig',
  'zeventig',
  'tachtig',
  'negentig',
];

/** Postcode-letters die vaak een gewoon woord zijn; "1234 en 5678" is geen postcode. */
const GEEN_POSTCODELETTERS = new Set(['en', 'of', 'is', 'de', 'in', 'op', 'al', 'ja', 'nu', 'te', 'om', 'en', 'na', 'er', 'ik', 'je', 'we', 'ze', 'af', 'an', 'id']);

function ontsnap(tekst: string): string {
  return tekst.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Woordgrens die ook werkt met letters als é en ë. */
function heelWoord(patroon: string): RegExp {
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${patroon})(?![\\p{L}\\p{N}])`, 'giu');
}

interface Regel {
  readonly soort: PiiSoort;
  readonly patroon: RegExp;
  readonly controle?: (match: string) => boolean;
}

function regelsVoor(profiel: PiiProfiel): Regel[] {
  const regels: Regel[] = [];
  const lijst = (waarden: readonly string[] | undefined): string[] =>
    [...new Set((waarden ?? []).map((w) => w.trim()).filter((w) => w.length >= 2))].sort((a, b) => b.length - a.length);

  // Volgorde: langste en meest specifieke eerst.
  regels.push({ soort: 'email', patroon: /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}/giu });
  for (const email of lijst(profiel.emails)) regels.push({ soort: 'email', patroon: heelWoord(ontsnap(email)) });

  for (const tel of lijst(profiel.telefoons)) {
    const cijfers = tel.replace(/\D/g, '');
    if (cijfers.length >= 6) regels.push({ soort: 'telefoon', patroon: new RegExp(cijfers.split('').join('[\\s.-]?'), 'g') });
  }
  // Nederlandse nummers: 06-12345678, 06 12 34 56 78, +31 6 1234 5678, 020-1234567.
  regels.push({
    soort: 'telefoon',
    patroon: /(?<!\d)(?:(?:\+|00)31[\s.-]?\(?0?\)?|0)[\s.-]?\d(?:[\s.-]?\d){8}(?!\d)/g,
  });
  // Uitgesproken cijfers: vijf of meer cijferwoorden op rij.
  const woord = `(?:${CIJFERWOORDEN.join('|')})`;
  regels.push({ soort: 'telefoon', patroon: heelWoord(`${woord}(?:[\\s,-]+${woord}){4,}`) });

  regels.push({
    soort: 'postcode',
    patroon: /(?<!\d)[1-9]\d{3}\s?([A-Za-z]{2})(?![\p{L}\p{N}])/gu,
    controle: (m) => {
      const letters = m.slice(-2);
      if (GEEN_POSTCODELETTERS.has(letters.toLowerCase())) return false;
      // Kleine letters alleen als de rest er ook uitziet als een postcode (geen spatie of hoofdletters).
      return letters === letters.toUpperCase() || /^\d{4}[a-z]{2}$/.test(m);
    },
  });

  for (const straat of lijst(profiel.straten)) {
    regels.push({ soort: 'adres', patroon: heelWoord(`${ontsnap(straat)}(?:\\s+\\d+\\s?[a-zA-Z]?)?`) });
  }
  regels.push({ soort: 'adres', patroon: heelWoord(`[\\p{Lu}][\\p{L}-]*${STRAATWOORD}\\s+\\d+\\s?[a-zA-Z]?`) });
  regels.push({ soort: 'adres', patroon: heelWoord('(?:op\\s+)?(?:huis)?nummer\\s+\\d+\\s?[a-zA-Z]?') });

  for (const school of lijst(profiel.scholen)) regels.push({ soort: 'school', patroon: heelWoord(ontsnap(school)) });
  for (const plaats of lijst(profiel.woonplaatsen)) regels.push({ soort: 'woonplaats', patroon: heelWoord(ontsnap(plaats)) });
  for (const naam of lijst(profiel.namen)) regels.push({ soort: 'naam', patroon: heelWoord(ontsnap(naam)) });

  return regels;
}

export function filterPii(tekst: string, profiel: PiiProfiel): PiiResultaat {
  const vervangen: PiiVervanging[] = [];
  const tellers = new Map<PiiSoort, number>();
  const bestaand = new Map<string, string>();
  let uit = tekst;

  for (const regel of regelsVoor(profiel)) {
    uit = uit.replace(regel.patroon, (match: string) => {
      // Niet opnieuw vervangen binnen een placeholder.
      if (/^\[[A-Z]+(?:_\d+)?\]$/.test(match)) return match;
      if (regel.controle && !regel.controle(match)) return match;
      const sleutel = `${regel.soort}:${match.toLowerCase()}`;
      const eerder = bestaand.get(sleutel);
      if (eerder) return eerder;
      const n = (tellers.get(regel.soort) ?? 0) + 1;
      tellers.set(regel.soort, n);
      const placeholder = n === 1 ? `[${PLACEHOLDER[regel.soort]}]` : `[${PLACEHOLDER[regel.soort]}_${n}]`;
      bestaand.set(sleutel, placeholder);
      vervangen.push({ soort: regel.soort, placeholder, origineel: match });
      return placeholder;
    });
  }
  return { tekst: uit, vervangen };
}

/** Zet placeholders terug voor weergave aan het kind zelf. Nooit gebruiken voor meldingen of opslag. */
export function zetPiiTerug(tekst: string, vervangen: readonly PiiVervanging[]): string {
  let uit = tekst;
  for (const v of vervangen) uit = uit.split(v.placeholder).join(v.origineel);
  return uit;
}
