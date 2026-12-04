import type { SleutelApi } from '../gemeen/partner-api.ts';
import { createContext, type ComponentChildren, type JSX } from 'preact';
import { useContext } from 'preact/hooks';
import partnerTekst from '../../../docs/partner/privacyverklaring.md?raw';
import type { PrivacyGegevens } from '../gemeen/partner-api.ts';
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

export const PRIVACY_VERSIE_PARTNER = versieUit(partnerTekst);

/** De versie waarvoor de ouder toestemming geeft: in Partner die van de partner-verklaring. */
export const privacyVersie = (partner: boolean): string => (partner ? PRIVACY_VERSIE_PARTNER : PRIVACY_VERSIE);

export type PrivacyKeuze = 'ouders' | 'kind';

/** In Partner: wie de verklaring uitgeeft en de gegevens die de beheerder invulde. Zonder (Thuis): de Thuis-teksten. */
/** De sleutelfuncties van de telefoon (Partner); null in Thuis. Voor het koppelen van een tablet. */
export const PartnerSleutel = createContext<SleutelApi | null>(null);

export const PartnerPrivacy = createContext<{ naam: string; gegevens?: PrivacyGegevens } | null>(null);

/** Vult de velden van het sjabloon in. Een leeg veld blijft zoals het is (`[adres]`): beter zichtbaar leeg dan weggelaten. */
export function vulPartnerVelden(tekst: string, naam: string, g?: PrivacyGegevens): string {
  const vul = (t: string, veld: string, w: string | undefined) => (w?.trim() ? t.split(`\`[${veld}]\``).join(w.trim()).split(`[${veld}]`).join(w.trim()) : t);
  let t = vul(tekst, 'Naam partner', naam);
  t = vul(t, 'adres', g?.adres);
  t = vul(t, 'contact', g?.contact);
  t = vul(t, 'e-mailadres / telefoon', g?.contact);
  t = vul(t, 'links', g?.links);
  t = vul(t, 'contact bibliotheek', g?.contactBibliotheek);
  // Redactionele noten voor de partner ([Beschrijf …], [Doorgifte …], [naam, land]) lees je als ouder niet als tekst.
  // Lege velden (adres, contact, …) en [naam stichting] blijven zichtbaar: die ontbreken echt.
  return t.replace(/`\[(?!naam stichting\]|adres\]|contact\]|links\]|contact bibliotheek\]|e-mailadres \/ telefoon\])[^\]`]+\]`/g, '*(Dit vult de partner nog in.)*');
}

/** Deel A is voor ouders, Deel B voor kinderen. */
export function partnerDeel(tekst: string, deel: PrivacyKeuze): string {
  const b = tekst.search(/^# Deel B/m);
  if (b < 0) return tekst;
  const a = tekst.search(/^# Deel A/m);
  return deel === 'ouders' ? tekst.slice(a < 0 ? 0 : a, b) : tekst.slice(b);
}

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
  const partner = useContext(PartnerPrivacy);
  const tekst = partner
    ? vulPartnerVelden(partnerDeel(zichtbareTekst(partnerTekst), p.welke), partner.naam, partner.gegevens)
    : zichtbareTekst(ouders ? ouderTekst : kindTekst);
  return (
    <div class="telefoon privacy" data-testid={`privacy-${p.welke}`}>
      <Bovenrij onTerug={p.onTerug} tekst={ouders ? 'Privacyverklaring' : 'Voor je kind'} />
      <div class="waarsch" role="note" data-testid="privacy-concept">Concept, nog niet juridisch gecontroleerd.</div>
      <div class="md">
        <Markdown tekst={tekst.replace(/^Versie:.*$/m, '')} />
      </div>
      <span class="klein" data-testid="privacy-versie-pagina">versie {partner ? PRIVACY_VERSIE_PARTNER : versieUit(tekst)}</span>
    </div>
  );
}
