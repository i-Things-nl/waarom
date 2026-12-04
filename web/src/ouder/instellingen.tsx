import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { OuderApi, OuderInstellingen, Rol } from '../gemeen/ouder-api.ts';
import { Bovenrij, Keuzes } from './onderdelen.tsx';
import { PRIVACY_VERSIE, PrivacyPagina, type PrivacyKeuze } from './privacy.tsx';

const ROLLEN: { waarde: Rol; tekst: string; uitleg: string }[] = [
  { waarde: 'beheerder', tekst: 'Beheerder', uitleg: 'Alles, ook de AI-sleutel en verwijderen' },
  { waarde: 'ouder', tekst: 'Ouder', uitleg: 'Instellingen en meldingen, niet de sleutel, rollen of verwijderen' },
  { waarde: 'verzorger', tekst: 'Verzorger', uitleg: 'Alleen tijden en het vragenbudget van vandaag, geen inhoud' },
];

export function Instellingen(p: { api: OuderApi; gezinNaam: string; rol: Rol; onTerug: () => void }): JSX.Element {
  const [i, zetI] = useState<OuderInstellingen | null>(null);
  const [uitnodiging, zetUitnodiging] = useState<{ link: string } | null>(null);
  const [rolUitnodiging, zetRolUitnodiging] = useState<Rol>('ouder');
  const [exp, zetExp] = useState<string | null>(null);
  const [verwijder, zetVerwijder] = useState(false);
  const [bevestig, zetBevestig] = useState('');
  const [verwijderFout, zetVerwijderFout] = useState(false);
  const [bewaard, zetBewaard] = useState(false);
  const [email, zetEmail] = useState<string | null>(null);
  const [emailBewaard, zetEmailBewaard] = useState(false);
  const [lees, zetLees] = useState<PrivacyKeuze | null>(null);
  const [test, zetTest] = useState<{ apparaten: number; gelukt: number } | null>(null);

  useEffect(() => {
    void p.api.instellingen().then((x) => { zetI(x); zetEmail(x.email ?? ''); });
  }, [p.api]);
  if (!i) return <div class="telefoon" role="status">Laden…</div>;
  const t = i.bewaartermijn;
  if (lees) return <PrivacyPagina welke={lees} onTerug={() => zetLees(null)} />;

  return (
    <div class="telefoon" style={{ maxWidth: '560px' }} data-testid="scherm-instellingen">
      <Bovenrij onTerug={p.onTerug} tekst="Gezin en instellingen" />
      <h1>{p.gezinNaam}</h1>

      <section class="kaart" data-testid="bewaartermijn">
        <h2>Bewaartermijn</h2>
        <div class="veld"><span class="klein">Gesprekken</span>
          <Keuzes<number> label="Gesprekken bewaren" testid="termijn-gesprek" waarde={t.gesprekkenDagen} onKies={(w) => { zetI({ ...i, bewaartermijn: { ...t, gesprekkenDagen: w } }); zetBewaard(false); }} opties={[{ waarde: 7, tekst: '7 dagen' }, { waarde: 30, tekst: '30 dagen' }, { waarde: 90, tekst: '90 dagen' }]} /></div>
        <div class="veld"><span class="klein">Meldingen</span>
          <Keuzes<number> label="Meldingen bewaren" testid="termijn-melding" waarde={t.meldingenDagen} onKies={(w) => { zetI({ ...i, bewaartermijn: { ...t, meldingenDagen: w } }); zetBewaard(false); }} opties={[{ waarde: 30, tekst: '30 dagen' }, { waarde: 90, tekst: '90 dagen' }, { waarde: 365, tekst: '1 jaar' }]} /></div>
        <span class="klein">Verbruik (zonder inhoud) blijft {t.verbruikMaanden} maanden bewaard voor je kosten.</span>
        <button type="button" class="knop blauw" style={{ alignSelf: 'flex-start' }} data-testid="bewaar-termijn" onClick={() => void p.api.bewaarBewaartermijn(t).then(() => zetBewaard(true))}>Bewaren</button>
        {bewaard && <span class="klein goed" role="status" data-testid="termijn-bewaard">Bewaard.</span>}
      </section>

      <section class="kaart" data-testid="meldingen-kaart">
        <h2>Meldingen</h2>
        <div class="veld">
          <label for="email">E-mail als terugval</label>
          <input id="email" type="email" autoComplete="email" value={email ?? ''} data-testid="email" onInput={(e) => { zetEmail(e.currentTarget.value); zetEmailBewaard(false); }} />
          <span class="klein">Werkt de pushmelding niet, dan sturen we een e-mail met een inloglink. Nooit met wat je kind zei.</span>
        </div>
        <div class="rij">
          <button type="button" class="knop blauw" data-testid="bewaar-email" onClick={() => void p.api.zetEmail((email ?? '').trim() === '' ? null : (email ?? '').trim()).then(() => zetEmailBewaard(true))}>Bewaren</button>
          <button type="button" class="knop" data-testid="test-meldingen" onClick={() => void p.api.testMeldingen().then(zetTest)}>Werken meldingen?</button>
        </div>
        {emailBewaard && <span class="klein goed" role="status" data-testid="email-bewaard">Bewaard.</span>}
        {test && <span class="klein" role="status" data-testid="test-uitkomst">{test.gelukt === test.apparaten ? `Gelukt: de testmelding kwam aan op ${test.gelukt} ${test.gelukt === 1 ? 'apparaat' : 'apparaten'}.` : `Op ${test.gelukt} van de ${test.apparaten} apparaten kwam de testmelding aan. Open op het andere apparaat Waarom en zet meldingen aan.`}</span>}
      </section>

      {p.rol === 'beheerder' && (
      <section class="kaart" data-testid="rollen">
        <h2>Wie hoort erbij</h2>
        {i.ouders.map((o) => (
          <div class="veld" key={o.id}>
            <label for={`rol-${o.id}`}>{o.naam}</label>
            <select id={`rol-${o.id}`} data-testid={`rol-${o.id}`} value={o.rol} onChange={(e) => { const rol = e.currentTarget.value as Rol; void p.api.zetRol(o.id, rol).then(() => p.api.instellingen().then(zetI)); }}>
              {ROLLEN.map((r) => <option key={r.waarde} value={r.waarde}>{r.tekst}</option>)}
            </select>
          </div>
        ))}
        <ul class="klein" style={{ margin: 0, paddingLeft: '18px' }}>
          {ROLLEN.map((r) => <li key={r.waarde}><b>{r.tekst}:</b> {r.uitleg}</li>)}
        </ul>
        <div class="veld">
          <label for="uitnodig-rol">Iemand uitnodigen als</label>
          <select id="uitnodig-rol" data-testid="uitnodig-rol" value={rolUitnodiging} onChange={(e) => zetRolUitnodiging(e.currentTarget.value as Rol)}>
            {ROLLEN.filter((r) => r.waarde !== 'beheerder').map((r) => <option key={r.waarde} value={r.waarde}>{r.tekst}</option>)}
          </select>
        </div>
        <button type="button" class="knop" style={{ alignSelf: 'flex-start' }} data-testid="nodig-uit" onClick={() => void p.api.nodigUit(rolUitnodiging).then(zetUitnodiging)}>Uitnodiging maken</button>
        {uitnodiging && <span class="klein" data-testid="uitnodiging">Stuur deze link (48 uur geldig, één keer te gebruiken): <b>{uitnodiging.link}</b></span>}
      </section>
      )}

      {p.rol === 'beheerder' && (
        <section class="kaart" data-testid="backup">
          <h2>Back-up</h2>
          <span class="klein">Waarom maakt elke dag een versleutelde kopie van je gegevens op de map die je koos. Hier zie je of dat lukt, kies je een andere map of maak je nu een back-up.</span>
          <a class="knop" style={{ alignSelf: 'flex-start', textDecoration: 'none' }} href="/wizard/?alleenbackup=1" data-testid="backup-open">Back-up beheren</a>
        </section>
      )}

      <section class="kaart" data-testid="gegevens">
        <h2>Jouw gegevens</h2>
        <span class="klein">Privacyverklaring (versie {PRIVACY_VERSIE}):</span>
        <div class="rij">
          <button type="button" class="knop" data-testid="privacy-ouders-open" onClick={() => zetLees('ouders')}>Voor ouders</button>
          <button type="button" class="knop" data-testid="privacy-kind-open" onClick={() => zetLees('kind')}>Voor je kind</button>
        </div>
        <button type="button" class="knop" style={{ alignSelf: 'flex-start' }} data-testid="exporteer" onClick={() => void p.api.exporteer().then((r) => zetExp(r.bestand))}>Exporteren</button>
        {exp && <span class="klein goed" role="status" data-testid="export-klaar">Klaar: {exp}</span>}
        {p.rol === 'beheerder' && <button type="button" class="knop gevaar" style={{ alignSelf: 'flex-start' }} data-testid="verwijder-start" onClick={() => zetVerwijder(true)}>Alles verwijderen…</button>}
        {verwijder && (
          <div class="waarsch" role="alertdialog" aria-label="Alles verwijderen" data-testid="verwijder-modaal">
            Dit wist het hele gezin: kinderen, gesprekken, meldingen en de AI-sleutel. Dit kan niet ongedaan worden gemaakt. Typ de naam van het gezin (<b>{p.gezinNaam}</b>) om te bevestigen.
            <div class="veld" style={{ marginTop: '8px' }}>
              <input type="text" aria-label="Naam van het gezin" data-testid="verwijder-naam" value={bevestig} onInput={(e) => { zetBevestig(e.currentTarget.value); zetVerwijderFout(false); }} />
            </div>
            {verwijderFout && <div class="fout" role="alert" data-testid="verwijder-fout">Dat is niet de naam van het gezin. Er is niets verwijderd.</div>}
            <div class="rij" style={{ marginTop: '10px' }}>
              <button type="button" class="knop gevaar" data-testid="verwijder-ja" disabled={bevestig.length === 0} onClick={() => void p.api.verwijderGezin(bevestig).then((r) => { if (r.ok) location.reload(); else zetVerwijderFout(true); })}>Definitief verwijderen</button>
              <button type="button" class="knop" onClick={() => { zetVerwijder(false); zetBevestig(''); }}>Annuleren</button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
