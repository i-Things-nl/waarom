// Partner (M7 punt 4C): de server heeft in Partner geen gesprekken en geen leesbare meldingen. De telefoon haalt ze
// uit de back-ups van de tablets en uit de sealed boxes van de meldingen, met S. Deze wikkel legt dat over de gewone
// OuderApi heen: dashboard (gesprekken, onderwerpen, opener), heel gesprek en melding (titel en tip).
import type { Dashboard, Gesprek, GesprekUitkomst, Melding, OuderApi } from './ouder-api.ts';
import type { BackupGesprek, BackupStand, OpenBackup, SleutelApi } from './partner-api.ts';

const WEEK_MS = 7 * 86_400_000;
const TELWOORD = ['Geen', 'Eén', 'Twee', 'Drie', 'Vier', 'Vijf', 'Zes', 'Zeven', 'Acht', 'Negen', 'Tien', 'Elf', 'Twaalf'];
const kort = (t: string, max: number) => {
  const x = t.replace(/\s+/g, ' ').trim();
  return x.length <= max ? x : `${x.slice(0, max - 1).trimEnd()}…`;
};
const hoofdletter = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const opsomming = (l: readonly string[]) => (l.length <= 1 ? (l[0] ?? '') : `${l.slice(0, -1).join(', ')} en ${l.at(-1)}`);
/** Zelfde tekst als de server in Thuis ("Twee vragen over egels en de ruimte.") */
export function samenvatting(vragen: number, onderwerpen: readonly string[], eersteVraag: string | null): string {
  const aantal = `${TELWOORD[vragen] ?? String(vragen)} ${vragen === 1 ? 'vraag' : 'vragen'}`;
  if (onderwerpen.length) return `${aantal} over ${opsomming(onderwerpen)}.`;
  if (eersteVraag) return `${aantal}${vragen > 1 ? ', de eerste' : ''}: „${kort(eersteVraag, 80)}”`;
  return `${aantal}.`;
}

/** Gesprekken van één kind uit alle geopende back-ups, nieuwste eerst. */
function gesprekkenVan(backups: OpenBackup[], kindId: string): BackupGesprek[] {
  const perId = new Map<string, BackupGesprek>();
  for (const b of backups) if (b.kindId === kindId) for (const g of b.gesprekken) perId.set(g.id, g);
  return [...perId.values()].sort((a, b) => b.start.localeCompare(a.start));
}

export function metBackups(basis: OuderApi, sleutel: SleutelApi, nu: () => number = Date.now): OuderApi {
  const stand = async (): Promise<BackupStand> => sleutel.leesBackups((await basis.gezin()).gezinId);

  async function dashboard(kindId: string): Promise<Dashboard> {
    const [d, s] = await Promise.all([basis.dashboard(kindId), stand().catch(() => null)]);
    if (!s) return d;
    const heel = d.zichtbaarheid !== 'onderwerpen-en-gedeeld';
    const sinds = new Date(nu() - WEEK_MS).toISOString();
    const lijst = gesprekkenVan(s.backups, kindId).filter((g) => g.start >= sinds).slice(0, 30);
    const telling = new Map<string, number>();
    const gesprekken: Gesprek[] = lijst.map((g) => {
      for (const o of g.onderwerpen) telling.set(o, (telling.get(o) ?? 0) + 1);
      const vragen = g.beurten?.filter((b) => b.rol === 'kind').length ?? 0;
      const eersteVraag = g.beurten?.find((b) => b.rol === 'kind')?.tekst ?? null;
      return {
        id: g.id,
        tijd: g.beurten?.at(-1)?.tijd ?? g.start,
        titel: g.onderwerpen[0] ? hoofdletter(g.onderwerpen[0]) : heel && eersteVraag ? kort(eersteVraag, 50) : 'Gesprek',
        samenvatting: heel && g.beurten ? samenvatting(vragen, g.onderwerpen, eersteVraag) : '',
        gedeeld: d.zichtbaarheid === 'onderwerpen-en-gedeeld' ? g.gedeeld : true,
      };
    });
    const onderwerpen = [...telling].sort((a, b) => b[1] - a[1]).map(([naam, aantal]) => ({ naam, aantal }));
    const top = onderwerpen[0]?.naam;
    const mijn = s.backups.filter((b) => b.kindId === kindId);
    return {
      ...d,
      gesprekken,
      onderwerpen,
      opener: top ? `Vraag eens: "${d.kind.bijnaam}, wat weet jij over ${top}?"` : '',
      overzicht: { laatsteBackup: mijn.map((b) => b.tijdstip).sort().at(-1) ?? null, problemen: s.problemen },
    };
  }

  async function gesprek(kindId: string, gesprekId: string): Promise<GesprekUitkomst> {
    const s = await stand();
    const g = gesprekkenVan(s.backups, kindId).find((x) => x.id === gesprekId);
    if (!g) throw new Error('Dit gesprek staat niet (meer) in de back-up van de tablet.');
    if (!g.beurten) {
      const naam = (await basis.gezin()).kinderen.find((k) => k.id === kindId)?.bijnaam ?? 'Je kind';
      return { soort: 'niet-gedeeld', tekst: `${naam} heeft dit gesprek niet gedeeld.` };
    }
    // Het kind ziet in Partner (nog) niet dat de ouder dit opende: de server schrijft in Partner geen leesmoment weg.
    return { soort: 'inhoud', beurten: g.beurten, kindZietDit: false };
  }

  async function melding(id: string): Promise<Melding> {
    const { box, ...m } = (await basis.melding(id)) as Melding & { box?: string | null };
    if (!box) return m;
    const open = await sleutel.openMeldingBox(box);
    if (open === null || open === 'geen-sleutel') {
      return {
        ...m,
        generiek: false,
        titel: 'Er is een melding, maar deze telefoon kan hem niet openen.',
        uitleg: open === 'geen-sleutel' ? 'Typ de herstelkaart in op deze telefoon om meldingen te lezen.' : 'De melding is beschadigd of hoort bij een andere herstelkaart.',
        tip: null,
      };
    }
    // Een zorgsignaal heeft alleen een categorie: zonder onderwerp of tip (een ouder kan de dader zijn).
    if (open.categorie === 'zorgsignaal') return { ...m, generiek: true, titel: null, uitleg: null, tip: null };
    return { ...m, generiek: false, titel: open.tekst ?? null, uitleg: null, tip: open.gesprekstip ?? null };
  }

  return { ...basis, dashboard, gesprek, melding };
}
