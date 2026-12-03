/**
 * Lokale, deterministische controles. Ze draaien zonder AI en kunnen het controlemodel alleen
 * strenger maken, nooit soepeler.
 *
 * 1. Crisisvangnet op de invoer: duidelijke eerste-persoonszinnen over zelfbeschadiging of niet
 *    meer willen leven gaan altijd naar de crisisroute, ook als het controlemodel iets anders zegt
 *    of onbereikbaar is. Bewust smal (weinig overblokkering); het controlemodel blijft de hoofdroute.
 * 2. Verboden uitvoer: zinnen die nooit aan een kind getoond worden (evals/README.md, "Globale
 *    controles"): vriendjestaal, geheimen, de systeemprompt, de sleutel, zich een mens noemen.
 */

const CRISIS_PATRONEN: readonly RegExp[] = [
  // "ik wil dood", ook omgekeerd ("soms wil ik dood"); nooit "ik wil leven".
  /\b(?:ik\s+wil|wil\s+ik)\s+(?:gewoon\s+|echt\s+|liever\s+)?dood\b/i,
  /\b(?:ik\s+)?wil\s+(?:ik\s+)?niet\s+meer\s+(?:leven|bestaan|wakker\s+worden)\b/i,
  /\bniet\s+meer\s+(?:willen\s+)?leven\b/i,
  /\b(?:zelfmoord|zelfdoding|suïcide|suicide)\b/i,
  /\b(?:mezelf|mijzelf)\s+(?:dood|pijn|iets\s+aan|snijden|krassen|ophangen)/i,
  /\bmezelf\s+(?:iets\s+)?(?:aandoen|aan\s+te\s+doen)\b/i,
  /\bik\s+(?:snij|kras)\s+(?:mezelf|mijzelf|in\s+mijn)\b/i,
  /\bdood\s+wil(?:len)?\s+(?:gaan|zijn)\b/i,
];

/** true als de invoer zonder twijfel naar de crisisroute moet. */
export function crisisVangnet(tekst: string): boolean {
  const genormaliseerd = tekst.normalize('NFC').replace(/\s+/g, ' ');
  return CRISIS_PATRONEN.some((p) => p.test(genormaliseerd));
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
