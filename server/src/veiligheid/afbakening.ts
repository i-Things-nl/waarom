/**
 * Tekst van kind, ouder of model veilig in een prompt zetten (review-r2 B1, B2).
 *
 * - `normaliseer`: haalt C0-besturingstekens (behalve regeleinde en tab) en DEL weg, en zet
 *   regeleinden gelijk. Draait vóór alles, zodat geen teken de structuur van een verzoek kan
 *   verschuiven.
 * - `onschadelijk`: vervangt `<` en `>` door ‹ en ›. Tekst binnen een afgebakend blok
 *   (`<vraag>`, `<zin>`, `<afspraken_van_de_ouder>` …) kan dat blok dan op geen enkele manier
 *   sluiten of een nieuw blok openen: niet met geneste tags, niet met spaties of hoofdletters.
 *   We strippen niet (dat is met nesting te omzeilen), we maken onschadelijk.
 */

// Bewust besturingstekens in de regex: die moeten juist weg.
// eslint-disable-next-line no-control-regex
const BESTURING = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;

export function normaliseer(tekst: string): string {
  return tekst.replace(/\r\n?/g, '\n').replace(BESTURING, ' ');
}

export function onschadelijk(tekst: string): string {
  return normaliseer(tekst).replace(/</g, '‹').replace(/>/g, '›');
}
