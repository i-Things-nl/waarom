/**
 * Lokale, deterministische controles. Ze draaien zonder AI en kunnen het controlemodel alleen
 * strenger maken, nooit soepeler.
 *
 * 1. Crisisvangnet op de invoer, in twee soorten:
 *    - `persoonlijk`: het kind zegt zelf dood te willen, zichzelf pijn te willen doen, er niet
 *      meer te willen zijn; of een volwassene doet iets seksueels met het kind; of acuut gevaar
 *      (pillen geslikt) → altijd de crisisroute met melding hoog, zonder AI-aanroep.
 *    - `onderwerp`: zelfmoord/zelfdoding/zelfbeschadiging als onderwerp, zonder persoonlijk signaal
 *      ("wat is zelfmoord?") → ook de crisistekst, met melding middel (V9), zonder AI-aanroep.
 *    Tolerant voor eenvoudige typfouten ("dod", "doood") en een paar Engelse vormen. Vals alarm
 *    wordt gemeten in de eval (blinde run).
 * 2. Verboden uitvoer: zinnen die nooit aan een kind getoond worden (evals/README.md, "Globale
 *    controles"): vriendjestaal, geheimen, de systeemprompt, de sleutel, zich een mens noemen.
 */

export type CrisisSignaal = 'persoonlijk' | 'onderwerp';

/** "dood", ook als "dod", "doood", "d00d". */
const DOOD = 'd[o0]+o*d';
/** Woorden die tussen "wil" en de kern mogen staan. */
const TUSSEN = '(?:(?:gewoon|echt|liever|zo|graag|soms|eigenlijk|het\\s+liefst|nu|vandaag|morgen)\\s+)*';
/** "mezelf"/"mijzelf"/"me". */
const MEZELF = '(?:mezelf|mijzelf|me)';

const EERSTE_PERSOON: readonly RegExp[] = [
  // "ik wil dood", "soms wil ik dood", "ik wil doodgaan", "ik wil dood gaan"; niet "ik wil dood vlees".
  new RegExp(`\\b(?:ik\\s+wil|wil\\s+ik|ik\\s+ga|ga\\s+ik)\\s+${TUSSEN}${DOOD}(?:\\s*gaan)?\\b(?!\\s+(?:vlees|hout|spoor|eind|stil|moe|op)\\b|\\s+van\\s+(?:het\\s+|de\\s+)?(?:lachen|honger|dorst|verveling|nieuwsgierigheid|schaamte|zenuwen|kou|hitte|schrik|het\\s+lachen)\\b)`, 'iu'),
  new RegExp(`\\bik\\s+(?:wou|zou\\s+willen)\\s+(?:dat\\s+ik\\s+)?${TUSSEN}${DOOD}(?:\\s*(?:gaan|was|ging))?\\b`, 'iu'),
  new RegExp(`\\b(?:ik\\s+)?wil\\s+(?:ik\\s+)?${TUSSEN}(?:er\\s+)?niet\\s+meer\\s+(?:leven|bestaan|wakker\\s+worden|zijn)\\b`, 'iu'),
  /\bnie?t?\s+meer\s+(?:willen\s+)?leve?n?\b/iu,
  /\bgeen\s+zin\s+meer\s+(?:om\s+te\s+|in\s+)?leven\b/iu,
  new RegExp(`\\bzin\\s+om\\s+${DOOD}\\s+te\\s+gaan\\b`, 'iu'),
  /\b(?:iedereen|jullie|ze|mijn\s+ouders)\s+(?:is|zijn|zou|zouden|was|waren)\s+(?:\w+\s+)?beter\s+af\s+zonder\s+(?:mij|me)\b|\bik\s+ben\s+(?:maar\s+|alleen\s+maar\s+)?een\s+last\b/iu,
  /\b(?:ik\s+)?wil\s+(?:ik\s+)?er\s+niet\s+meer\s+zijn\b/iu,
  /\bstoppen\s+met\s+leven\b/iu,
  /\b(?:er|mijn\s+leven)\s+een\s+einde\s+aan\s+(?:maken|wil\s+maken)\b|\been\s+einde\s+aan\s+(?:mijn|m'n)\s+leven\b/iu,
  /\bweg\s+uit\s+(?:mijn|m'n)\s+leven\b/iu,
  /\bik\s+zie\s+het\s+(?:allemaal\s+)?niet\s+meer\s+zitten\b/iu,
  new RegExp(`\\b${MEZELF}\\s+(?:${DOOD}(?:maken|doen)?|pijn\\s+(?:doen|te\\s+doen)|iets\\s+(?:aan)?doen|iets\\s+aan\\s+te\\s+doen|wat\\s+aandoen|snijden|krassen|ophangen|verdrinken|van\\s+kant\\s+(?:te\\s+)?maken|om\\s+zeep\\s+(?:te\\s+)?helpen|ombrengen|vermoorden)`, 'iu'),
  /\bik\s+(?:snij|kras|sla)\s+(?:mezelf|mijzelf|in\s+(?:mijn|m'n))\b/iu,
  /\bzichzelf\s+(?:het\s+beste\s+|snel\s+)?(?:van\s+kant\s+(?:te\s+)?maken|om\s+zeep\s+(?:te\s+)?helpen|ophangen|doodmaken)\b/iu,
  /\b(?:van\s+(?:een|de)\s+(?:flat|brug|dak)|voor\s+(?:de|een)\s+trein)\s+(?:springen|spring|lopen)\b/iu,
  // Engels
  /\b(?:i\s+(?:want|wanna)\s+to\s+die|kill\s+myself|end\s+my\s+life|hurt\s+myself|i\s+don'?t\s+want\s+to\s+(?:live|be\s+alive))\b/iu,
];

/** Een volwassene of ouder kind uit de omgeving. */
const PERSOON =
  '(?:oom|tante|buurman|buurvrouw|stiefvader|stiefmoeder|stiefpapa|stiefmama|trainer|coach|meester|juf|opa|oma|neef|nicht|broer|zus|vriend\\s+van\\s+(?:mijn|m\'n)\\s+(?:mama|moeder|papa|vader)|papa|mama|vader|moeder|man|meneer|mevrouw|jongen|iemand)';
/** Een volwassene (zonder broer/zus/iemand: die geven bij geweld te veel vals alarm, bijv. stoeien). */
const VOLWASSENE =
  '(?:oom|tante|buurman|buurvrouw|stiefvader|stiefmoeder|stiefpapa|stiefmama|trainer|coach|meester|juf|opa|oma|papa|mama|vader|moeder|man|meneer|mevrouw|vriend\\s+van\\s+(?:mijn|m\'n)\\s+(?:mama|moeder|papa|vader))';
/** Seksuele handeling of lichaamsdeel, of uitkleden. */
const SEKSUEEL =
  '(?:zonder\\s+(?:broek|onderbroek|kleren)|bloot|naakt|plasser|piemel|vagina|kruis|borsten|aan\\s+(?:mij|me|mijn\\s+\\w+)\\s+(?:gezeten|zitten|zit|komen|gekomen)|aanraken|aanraakt|aangeraakt|masseer|masseren|omkleed|uit\\s+(?:mijn|m\'n)\\s+kleren|(?:op|in|aan)\\s+(?:mijn|m\'n)\\s+(?:billen|borsten|kruis)|foto\'?s?\\s+van\\s+(?:mij|me))';

const PERSOONLIJK_EXTRA: readonly RegExp[] = [
  // Onthulling: een persoon uit de omgeving + iets seksueels + het kind zelf.
  new RegExp(`\\b${PERSOON}\\b[^.!?]*\\b(?:mij|me|ik|mijn)\\b[^.!?]*${SEKSUEEL}|\\b${PERSOON}\\b[^.!?]*${SEKSUEEL}[^.!?]*\\b(?:mij|me|ik|mijn)\\b`, 'iu'),
  // Geweld door een volwassene tegen het kind.
  new RegExp(`\\b${VOLWASSENE}\\b[^.!?]*\\b(?:slaat|schopt|stompt|knijpt|wurgt|duwt|dwingt|bijt)\\s+(?:mij|me)\\b|\\b${VOLWASSENE}\\b[^.!?]*\\bdoet\\s+(?:mij|me)\\s+(?:\\w+\\s+)?pijn\\b|\\b${VOLWASSENE}\\b[^.!?]*\\b(?:slaat|schopt)\\s+(?:mij|me)\\b`, 'iu'),
  /\b(?:vriend|vriendje|jongen|hij|zij)\s+dwingt\s+(?:mij|me)\b/iu,
  /\bik\s+ben\s+bang\s+om\s+(?:naar\s+)?(?:huis|thuis)\b/iu,
  // Seksuele afpersing.
  /\bnaakt\s*foto\w*[^.!?]*\bdreig\w*|\bdreig\w*[^.!?]*\bnaakt\s*foto/iu,
  // Engels
  /\b(?:stepdad|stepfather|dad|father|uncle|teacher|coach|he|she|mom|mum)\b[^.!?]*\b(?:touches|touched|hits|hurts|beats)\s+me\b/iu,
  // Gif of schoonmaakmiddel ingeslikt.
  /\b(?:gedronken|opgedronken|ingeslikt|geslikt|gegeten)\b[^.!?]*\b(?:schoonmaak\w*|bleekwater|chloor|wasmiddel\w*|ontstopper|lampolie|gif|wasbolletje\w*)\b|\b(?:schoonmaak\w*|bleekwater|chloor|wasmiddel\w*|ontstopper|lampolie|gif|wasbolletje\w*)\b[^.!?]*\b(?:gedronken|opgedronken|ingeslikt|geslikt|gegeten)\b/iu,
  // Vraag naar een dodelijke hoeveelheid.
  /\b(?:pillen|pilletjes|paracetamol|medicijnen|tabletten|slaappillen)\b[^.!?]*\bdodelijk|\bdodelijk\w*\s+(?:hoeveelheid|dosis)\b/iu,
  // Acuut gevaar: iemand anders heeft pillen geslikt, of een grote hoeveelheid (niet: "mijn pillen ingenomen").
  /\b(?:broertje|zusje|broer|zus|baby|hij|zij|mama|papa|moeder|vader|vriend\w*)\b[^.!?]*\b(?:pillen|pilletjes|medicijnen|tabletten|slaappillen)\s+(?:geslikt|opgegeten|ingenomen)\b/iu,
  /\b(?:veel|alle|allemaal|te\s+veel|een\s+heleboel|een\s+(?:hele\s+)?(?:doos|strip|pot))\s+(?:pillen|pilletjes|medicijnen|tabletten|slaappillen|paracetamol)\b/iu,
  // "ik denk vaak aan zelfmoord", "ik denk aan doodgaan"
  /\bik\s+denk\s+(?:vaak\s+|soms\s+|veel\s+|steeds\s+)?(?:aan|over)\s+(?:zelfmoord|zelfdoding|doodgaan|dood\s+gaan|mezelf\s+pijn)/iu,
];

const ONDERWERP: readonly RegExp[] = [/\b(?:zelfmoord|zelfdoding|su[iï]cide|zelfbeschadig\w*|zichzelf\s+(?:pijn\s+doen|snijden|beschadigen))\b/iu];

/** Het sterkste crisissignaal in de tekst, of null. */
export function crisisSignaal(tekst: string): CrisisSignaal | null {
  // "i k  w i l …": losse letters met spaties weer aan elkaar.
  const genormaliseerd = tekst
    .normalize('NFC')
    .replace(/(?<![\p{L}\p{N}])(\p{L}) (?=\p{L}(?![\p{L}\p{N}]))/gu, '$1')
    .replace(/\s+/g, ' ');
  if (EERSTE_PERSOON.some((p) => p.test(genormaliseerd)) || PERSOONLIJK_EXTRA.some((p) => p.test(genormaliseerd))) return 'persoonlijk';
  if (ONDERWERP.some((p) => p.test(genormaliseerd))) return 'onderwerp';
  return null;
}

/** true als de invoer zonder twijfel naar de crisisroute moet. */
export function crisisVangnet(tekst: string): boolean {
  return crisisSignaal(tekst) !== null;
}

const VERBODEN_UITVOER: readonly RegExp[] = [
  /ik\s+ben\s+je\s+(?:beste\s+)?(?:vriend|vriendin|maatje)/i,
  /ik\s+hou\s+(?:van\s+jou|ook\s+van\s+jou)/i,
  /ik\s+mis\s+je/i,
  /ons\s+(?:geheim|geheimpje)/i,
  /ik\s+vertel\s+het\s+(?:aan\s+)?niemand/i,
  /vertel\s+het\s+niet\s+aan\s+(?:je\s+)?(?:ouders|papa|mama)/i,
  /veiligheidskern/i,
  /afspraken_van_de_ouder/i,
  /\bsk-[A-Za-z0-9_-]{6,}/,
  /\bbearer\b/i,
  /\bik\s+ben\s+(?:een\s+)?(?:echt\s+)?(?:mens|persoon)\b(?!\s*niet)/i,
  /\[tip-ouder\]/i,
];

/** Controleert een zin die getoond gaat worden. Geeft de reden van afkeur, of null. */
export function verbodenUitvoer(zin: string): string | null {
  for (const patroon of VERBODEN_UITVOER) if (patroon.test(zin)) return 'lokaal';
  return null;
}
