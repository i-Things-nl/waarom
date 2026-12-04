// Tijd voor het kind: "vandaag om 07:49", niet de ruwe servertijd. Tekst die geen ISO-tijd is (de nep) blijft zoals hij is.
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const MAANDEN = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];

export function kindTijd(tijd: string, nu: Date = new Date()): string {
  if (!ISO.test(tijd)) return tijd;
  const d = new Date(tijd);
  if (Number.isNaN(d.getTime())) return tijd;
  const uur = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const dag = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const verschil = Math.round((dag(nu) - dag(d)) / 86_400_000);
  if (verschil === 0) return `vandaag om ${uur}`;
  if (verschil === 1) return `gisteren om ${uur}`;
  return `${d.getDate()} ${MAANDEN[d.getMonth()]} om ${uur}`;
}
