import type { ComponentChildren, JSX } from 'preact';
import kindTekst from '../../../docs/privacy-kind.md?raw';
import ouderTekst from '../../../docs/privacyverklaring-thuis.md?raw';
import { Bovenrij } from './onderdelen.tsx';

// De privacyteksten staan in docs/ en worden hier letterlijk getoond (?raw): app en documentatie lopen nooit uit elkaar.
// De versie komt uit de regel "Versie: jjjj-mm-dd" bovenin het bestand. Verandert de tekst, dan verandert de versie
// en vraagt Waarom opnieuw om toestemming. De server kent de toegestane versies (TOESTEMMING_VERSIES).

export function versieUit(tekst: string): string {
  return /^Versie:\s*(\d{4}-\d{2}-\d{2})\s*$/m.exec(tekst)?.[1] ?? '';
}

export const PRIVACY_VERSIE = versieUit(ouderTekst);
export const PRIVACY_VERSIE_KIND = versieUit(kindTekst);

export type PrivacyKeuze = 'ouders' | 'kind';

/** Wat de ouder te zien krijgt: tot "Voor de jurist" (die sectie is voor de reviewer, niet voor de ouder). */
export function zichtbareTekst(tekst: string): string {
  const i = tekst.search(/^# Voor de jurist/m);
  return i < 0 ? tekst : tekst.slice(0, i);
}

// Klein markdown: kopjes, alinea's, lijsten, tabellen, **vet**, *cursief*, `code`. Geen HTML: alles wordt een element.
function inline(t: string): ComponentChildren[] {
  const uit: ComponentChildren[] = [];
  const re = /\*\*(.+?)\*\*|\*(.+?)\*|`(.+?)`/g;
  let laatste = 0;
  for (let m = re.exec(t); m; m = re.exec(t)) {
    if (m.index > laatste) uit.push(t.slice(laatste, m.index));
    if (m[1] !== undefined) uit.push(<strong key={m.index}>{inline(m[1])}</strong>);
    else if (m[2] !== undefined) uit.push(<em key={m.index}>{inline(m[2])}</em>);
    else uit.push(<code key={m.index}>{m[3]}</code>);
    laatste = m.index + m[0].length;
  }
  if (laatste < t.length) uit.push(t.slice(laatste));
  return uit;
}

export function Markdown(p: { tekst: string }): JSX.Element {
  const regels = p.tekst.split('\n');
  const uit: JSX.Element[] = [];
  let i = 0;
  while (i < regels.length) {
    const r = regels[i] ?? '';
    if (r.trim() === '' || /^---+$/.test(r.trim())) { i++; continue; }
    const kop = /^(#{1,3})\s+(.*)$/.exec(r);
    if (kop) {
      const n = kop[1]?.length ?? 1;
      const inh = inline(kop[2] ?? '');
      uit.push(n === 1 ? <h1 key={i}>{inh}</h1> : n === 2 ? <h2 key={i}>{inh}</h2> : <h3 key={i}>{inh}</h3>);
      i++;
      continue;
    }
    if (r.startsWith('|')) {
      const rijen: string[][] = [];
      while (i < regels.length && (regels[i] ?? '').startsWith('|')) {
        const cellen = (regels[i] ?? '').replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
        if (!cellen.every((c) => /^-+$/.test(c))) rijen.push(cellen);
        i++;
      }
      const [kopRij, ...rest] = rijen;
      uit.push(
        <div class="md-tabel" key={i}>
          <table>
            <thead><tr>{(kopRij ?? []).map((c, k) => <th key={k}>{inline(c)}</th>)}</tr></thead>
            <tbody>{rest.map((rij, k) => <tr key={k}>{rij.map((c, j) => <td key={j}>{inline(c)}</td>)}</tr>)}</tbody>
          </table>
        </div>,
      );
      continue;
    }
    if (/^\s*[-*]\s+/.test(r)) {
      const items: string[] = [];
      while (i < regels.length && /^\s*[-*]\s+/.test(regels[i] ?? '')) { items.push((regels[i] ?? '').replace(/^\s*[-*]\s+/, '')); i++; }
      uit.push(<ul key={i}>{items.map((t, k) => <li key={k}>{inline(t)}</li>)}</ul>);
      continue;
    }
    const alinea: string[] = [];
    while (i < regels.length && (regels[i] ?? '').trim() !== '' && !/^(#{1,3}\s|\||---+$)/.test((regels[i] ?? '').trim())) { alinea.push(regels[i] ?? ''); i++; }
    uit.push(<p key={i}>{inline(alinea.join(' '))}</p>);
  }
  return <>{uit}</>;
}

/** Eén scherm met de tekst. `onTerug` brengt de ouder terug waar hij was, zonder voortgang te verliezen. */
export function PrivacyPagina(p: { welke: PrivacyKeuze; onTerug: () => void }): JSX.Element {
  const ouders = p.welke === 'ouders';
  const tekst = zichtbareTekst(ouders ? ouderTekst : kindTekst);
  return (
    <div class="telefoon privacy" data-testid={`privacy-${p.welke}`}>
      <Bovenrij onTerug={p.onTerug} tekst={ouders ? 'Privacyverklaring' : 'Voor je kind'} />
      <div class="waarsch" role="note" data-testid="privacy-concept">Concept, nog niet juridisch gecontroleerd.</div>
      <div class="md">
        <Markdown tekst={tekst.replace(/^Versie:.*$/m, '')} />
      </div>
      <span class="klein" data-testid="privacy-versie-pagina">versie {versieUit(tekst)}</span>
    </div>
  );
}
