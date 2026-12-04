import type { ComponentChildren, JSX } from 'preact';
import type { PartnerInfo } from '../gemeen/partner-api.ts';

// Het welkomstscherm van Partner, vóór het inloggen: de demomelding (als de server een demo is) en in het kort waar
// welke gegevens staan. De feiten komen uit docs/partner/privacyverklaring.md (§3, §5, §6) en
// docs/partner/verwerkersketen.md; verandert daar iets, pas dit overzicht dan mee aan. De hele verklaring staat
// achter de knop eronder.

const icoon = (pad: ComponentChildren): JSX.Element => (
  <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{pad}</svg>
);
const Tablet = () => icoon(<><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="M17.5 12h.01" /></>);
const Telefoon = () => icoon(<><rect x="7" y="2.5" width="10" height="19" rx="2.5" /><path d="M11 18h2" /></>);
const Server = () => icoon(<><rect x="3" y="4" width="18" height="7" rx="2" /><rect x="3" y="13" width="18" height="7" rx="2" /><path d="M7 7.5h.01M7 16.5h.01" /></>);
const Wolk = () => icoon(<path d="M7 18a4 4 0 0 1-.6-7.96A5.5 5.5 0 0 1 17.2 9.2 4.4 4.4 0 0 1 17 18z" />);

function Plek(p: { kleur: string; icoon: JSX.Element; waar: string; children: ComponentChildren }): JSX.Element {
  return (
    <div class="plek">
      <dt><span class="plek-icoon" style={{ background: p.kleur }}>{p.icoon}</span>{p.waar}</dt>
      <dd>{p.children}</dd>
    </div>
  );
}

const BronLink = (p: { bron: string; children: ComponentChildren }): JSX.Element => (
  <a class="l" href={p.bron} target="_blank" rel="noopener noreferrer" data-testid="bron-link">{p.children}</a>
);

/** Alleen op een demoserver (WAAROM_DEMO=1): wat dit is, dat gebruik op eigen risico is, en waar de software staat. */
export function DemoMelding(p: { partner: PartnerInfo }): JSX.Element | null {
  if (!p.partner.demo) return null;
  return (
    <div class="demo" role="note" data-testid="demo-melding">
      <strong>Dit is een demo</strong>
      <p>Je kijkt naar de partneromgeving van Waarom: zo biedt een bibliotheek, gemeente of school Waarom aan gezinnen aan.</p>
      <p>Gebruiken mag, op eigen risico: de demo kan zonder waarschuwing veranderen of stoppen, en je kunt er geen rechten aan ontlenen.</p>
      <p>Waarom is open source en bedoeld om zelf te installeren, thuis of als partner.</p>
      {p.partner.bron && <BronLink bron={p.partner.bron}>Naar de code en de installatie-uitleg</BronLink>}
    </div>
  );
}

export function WaarStaatWat(p: { partner: PartnerInfo; onPrivacy: () => void }): JSX.Element {
  return (
    <section class="waar" data-testid="waar-staat-wat">
      <h2>Waar staan je gegevens?</h2>
      <p class="uitleg">Gesprekken staan alleen op jullie eigen apparaten. De server kan ze niet lezen.</p>
      <dl>
        <Plek kleur="#93c5fd" icoon={<Tablet />} waar="Op de tablet van je kind">
          De gesprekken, versleuteld. Jij bepaalt hoe lang ze blijven staan.
        </Plek>
        <Plek kleur="#fde68a" icoon={<Telefoon />} waar="Op je eigen telefoon">
          De sleutel van je gezin. Alleen daarmee zijn de gesprekken te lezen. Je krijgt een herstelkaart om hem te bewaren: kwijt is kwijt.
        </Plek>
        <Plek kleur="#f9a8d4" icoon={<Server />} waar="Op deze server">
          Je e-mailadres, de bijnaam en leeftijdsgroep van je kind, je instellingen, je AI-sleutel (versleuteld) en hoeveel vragen er zijn gesteld. Ook een versleutelde back-up van de tablet, die de server niet kan lezen. Een vraag gaat via de server naar de AI; daarna vergeet de server de vraag en het antwoord.
        </Plek>
        <Plek kleur="#86efac" icoon={<Wolk />} waar="Bij de AI-dienst, via je eigen account">
          De opname van de stem, om er tekst van te maken, en daarna de vraag. Namen uit je gezin, adressen en telefoonnummers haalt de server eerst uit die tekst. We vragen de AI-dienst niets te bewaren en er niet mee te trainen, maar kunnen dat niet zelf controleren.
        </Plek>
      </dl>
      <p class="uitleg">Geen reclame en geen volgsystemen.</p>
      <button type="button" class="knop" data-testid="naar-privacy" onClick={p.onPrivacy}>Lees de hele privacyverklaring</button>
      <div>
        <p class="uitleg">Liever alles in eigen huis? Installeer Waarom zelf, dan staat ook de server bij jou.</p>
        {p.partner.bron && <BronLink bron={p.partner.bron}>Zo installeer je Waarom</BronLink>}
      </div>
    </section>
  );
}
