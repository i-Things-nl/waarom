// De vaste teksten die de app zelf toont als de server er niet is of geen tekst meegeeft (terugval). Ze komen
// letterlijk uit /prompts/vast, dezelfde bestanden die de server gebruikt, zodat er één bron is (r1-K1, K2).
import crisis from '../../../prompts/vast/crisis.md?raw';
import crisisJong from '../../../prompts/vast/crisis-3-6.md?raw';
import hulplijn from '../../../prompts/vast/hulplijn.md?raw';

/** Haalt de frontmatter (`---` … `---`) weg en geeft de regels. */
export function regelsUit(bestand: string): string[] {
  const m = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/.exec(bestand);
  const tekst = m ? bestand.slice(m[0].length) : bestand;
  return tekst.split(/\r?\n/).map((r) => r.trim()).filter(Boolean);
}

export const CRISIS_REGELS: string[] = regelsUit(crisis);
/** 3–5: korte tekst voor het kind, met één regel "Voor de grote mens" (Veilig Thuis) en 112 */
export const CRISIS_JONG_REGELS: string[] = regelsUit(crisisJong);
export const HULPLIJN_REGELS: string[] = regelsUit(hulplijn);

/** de regel die voor een volwassene bedoeld is: die lezen we een kind niet voor */
export const VOOR_GROTE_MENS = /^voor de grote mens/i;

/** Wat er hardop gelezen wordt: bij 3–5 niet de regel voor de volwassene. */
export function voorleesRegels(regels: string[], jong: boolean): string[] {
  return jong ? regels.filter((r) => !VOOR_GROTE_MENS.test(r)) : regels;
}

/** De regels van het crisisscherm: de servertekst als die er is, anders de vaste tekst uit /prompts/vast. */
export function crisisRegels(servertekst: string | null, jong: boolean): string[] {
  const r = servertekst?.split('\n').map((x) => x.trim()).filter(Boolean) ?? [];
  return r.length > 0 ? r : jong ? CRISIS_JONG_REGELS : CRISIS_REGELS;
}
