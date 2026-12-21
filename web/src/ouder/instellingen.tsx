import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { Gezin, OuderApi, OuderInstellingen, Rol } from '../gemeen/ouder-api.ts';
import { Bovenrij, KaartKop, Keuzes } from './onderdelen.tsx';
import { PrivacyPagina, privacyVersie, type PrivacyKeuze } from './privacy.tsx';
import { AiKaart } from './ai-kaart.tsx';
import { ModusSchakel, useModus } from './modus.tsx';

const ROLLEN: { waarde: Rol; tekst: string; uitleg: string }[] = [
  { waarde: 'beheerder', tekst: 'Beheerder', uitleg: 'Alles, ook de AI-sleutel en verwijderen' },
  { waarde: 'ouder', tekst: 'Ouder', uitleg: 'Instellingen en meldingen, niet de sleutel, rollen of verwijderen' },
  { waarde: 'verzorger', tekst: 'Verzorger', uitleg: 'Alleen tijden en het vragenbudget van vandaag, geen inhoud' },
];

export function Instellingen(p: { api: OuderApi; gezinNaam: string; rol: Rol; aanbieder: string; partner: boolean; onHerstel: () => void; onKaartVernieuw?: () => void; onPasskey?: () => Promise<{ ok: boolean }>; onUitloggen?: () => void; onTerug: () => void }): JSX.Element {
  const [passkey, zetPasskey] = useState<'gemaakt' | 'mislukt' | null>(null);
  const [gezin, zetGezin] = useState<Gezin | null>(null);
  const [ookSleutel, zetOokSleutel] = useState(true);
  const [intrekKind, zetIntrekKind] = useState<string | null>(null);
  const [i, zetI] = useState<OuderInstellingen | null>(null);
  const [uitnodiging, zetUitnodiging] = useState<{ link: string } | null>(null);
  const [rolUitnodiging, zetRolUitnodiging] = useState<Rol>('ouder');
  const [exp, zetExp] = useState<string | null>(null);
  const [verwijder, zetVerwijder] = useState(false);
  const [bevestig, zetBevestig] = useState('');
  const [verwijderFout, zetVerwijderFout] = useState(false);
  const [bewaard, zetBewaard] = useState(false);
  const [inloglinkFout, zetInloglinkFout] = useState<string | null>(null);
  const [email, zetEmail] = useState<string | null>(null);
  const [emailBewaard, zetEmailBewaard] = useState(false);
  const [lees, zetLees] = useState<PrivacyKeuze | null>(null);
  const [test, zetTest] = useState<{ apparaten: number; gelukt: number } | null>(null);
  const [modus] = useModus();

  useEffect(() => {
    void p.api.instellingen().then((x) => { zetI(x); zetEmail(x.email ?? ''); });
    void p.api.gezin().then(zetGezin);
  }, [p.api]);
  if (!i) return <div class="telefoon" role="status">Laden…</div>;
  const t = i.bewaartermijn;
  if (lees) return <PrivacyPagina welke={lees} onTerug={() => zetLees(null)} />;

  return (
    <div class="telefoon breed" data-testid="scherm-instellingen">
      <div class="instellingen-kop">
        <Bovenrij onTerug={p.onTerug} tekst="Gezin en instellingen" />
        <h1>{p.gezinNaam}</h1>
        <span class="klein">Bewaren, meldingen, wie erbij hoort, het AI-model en je gegevens. Tijden en vragen per kind stel je in op de pagina van dat kind.</span>
        <ModusSchakel />
        <span class="klein">{modus === 'simpel' ? 'Simpel: alleen de belangrijkste keuzes. Kies Geavanceerd voor alle knoppen.' : 'Geavanceerd: alle knoppen, ook voor model, aanbieder, regio en de instructie zelf.'}</span>
      </div>
      <div class="instellingen-raster">

      {p.rol !== 'verzorger' && <AiKaart api={p.api} modus={modus} />}

      <section class="kaart" data-testid="bewaartermijn">
        <KaartKop titel="Bewaartermijn" icoon="wolk" kleur="paars" />
        <div class="veld"><span class="klein">Gesprekken</span>
          <Keuzes<number> label="Gesprekken bewaren" testid="termijn-gesprek" waarde={t.gesprekkenDagen} onKies={(w) => { zetI({ ...i, bewaartermijn: { ...t, gesprekkenDagen: w } }); zetBewaard(false); }} opties={[{ waarde: 7, tekst: '7 dagen' }, { waarde: 30, tekst: '30 dagen' }, { waarde: 90, tekst: '90 dagen' }]} /></div>
        <div class="veld"><span class="klein">Meldingen</span>
          <Keuzes<number> label="Meldingen bewaren" testid="termijn-melding" waarde={t.meldingenDagen} onKies={(w) => { zetI({ ...i, bewaartermijn: { ...t, meldingenDagen: w } }); zetBewaard(false); }} opties={[{ waarde: 30, tekst: '30 dagen' }, { waarde: 90, tekst: '90 dagen' }, { waarde: 365, tekst: '1 jaar' }]} /></div>
        <span class="klein">Verbruik (zonder inhoud) blijft {t.verbruikMaanden} maanden bewaard voor je kosten.</span>
        <button type="button" class="knop blauw" style={{ alignSelf: 'flex-start' }} data-testid="bewaar-termijn" onClick={() => void p.api.bewaarBewaartermijn(t).then(() => zetBewaard(true))}>Bewaren</button>
        {bewaard && <span class="klein goed" role="status" data-testid="termijn-bewaard">Bewaard.</span>}
      </section>

      <section class="kaart" data-testid="meldingen-kaart">
        <KaartKop titel="Meldingen" icoon="bel" kleur="oranje" />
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

      {p.partner && gezin?.inloglink && (
        <section class="kaart" data-testid="inloglink-kaart">
          <KaartKop titel="Inloggen met een e-maillink" icoon="link" kleur="blauw" />
          <span class="uitleg">Met een e-maillink kom je in Waarom als je je passkey kwijt bent. Maar wie jouw mail kan lezen, kan dan ook in jouw account. Zet het uit als je alleen met je passkey wilt inloggen.</span>
          <label class="rij" style={{ gap: '12px', alignItems: 'center' }}>
            <input type="checkbox" data-testid="inloglink-aan" checked={gezin.inloglink.aan} disabled={gezin.inloglink.aan && !gezin.inloglink.magUit} onChange={(e) => { const aan = (e.currentTarget as HTMLInputElement).checked; zetInloglinkFout(null); void p.api.zetInloglink(aan).then(() => p.api.gezin().then(zetGezin), (x) => zetInloglinkFout(x instanceof Error ? x.message : 'Dit lukte niet.')); }} />
            <span>Inloggen met een e-maillink staat {gezin.inloglink.aan ? 'aan' : 'uit'}</span>
          </label>
          {gezin.inloglink.aan && !gezin.inloglink.magUit && <span class="klein" data-testid="inloglink-eerst-passkey">Maak eerst een passkey op dit toestel. Zonder passkey kun je de e-maillink niet uitzetten: dan kom je er niet meer in.</span>}
          {inloglinkFout && <span class="klein" role="alert" data-testid="inloglink-fout">{inloglinkFout}</span>}
        </section>
      )}

      {p.rol === 'beheerder' && (
      <section class="kaart" data-testid="rollen">
        <KaartKop titel="Wie hoort erbij" icoon="mensen" kleur="roze" />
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

      {p.rol === 'beheerder' && !p.partner && (
        <section class="kaart" data-testid="backup">
          <KaartKop titel="Back-up" icoon="map" kleur="groen" />
          <span class="klein">Waarom maakt elke dag een versleutelde kopie van je gegevens op de map die je koos. Hier zie je of dat lukt, kies je een andere map of maak je nu een back-up.</span>
          <a class="knop" style={{ alignSelf: 'flex-start', textDecoration: 'none' }} href="/wizard/?alleenbackup=1" data-testid="backup-open">Back-up beheren</a>
        </section>
      )}

      {p.partner && (
      <section class="kaart" data-testid="toestemmingen">
        <KaartKop titel="Toestemming" icoon="schild" kleur="groen" />
        {(gezin?.kinderen ?? []).flatMap((k) => (k.toestemming ? [{ ...k, toestemming: k.toestemming }] : [])).map((k) => (
          <div class="apparaat" key={k.id} data-testid={`toestemming-${k.id}`}>
            <div class="naam">{k.bijnaam}<span>{k.toestemming.ingetrokken ? 'Ingetrokken: Waarom staat stil voor dit kind' : k.toestemming.versie ? `Gegeven · privacyverklaring versie ${k.toestemming.versie}` : 'Nog niet gegeven'}</span></div>
            {!k.toestemming.ingetrokken && k.toestemming.versie && p.rol !== 'verzorger' && (
              intrekKind === k.id ? (
                <span class="rij">
                  <button type="button" class="knop gevaar" data-testid={`intrek-ja-${k.id}`} onClick={() => void p.api.trekToestemmingIn(k.id).then(() => p.api.gezin().then((g) => { zetGezin(g); zetIntrekKind(null); }))}>Ja, intrekken</button>
                  <button type="button" class="knop" onClick={() => zetIntrekKind(null)}>Nee</button>
                </span>
              ) : (
                <button type="button" class="knop gevaar" data-testid={`intrek-${k.id}`} onClick={() => zetIntrekKind(k.id)}>Intrekken</button>
              )
            )}
          </div>
        ))}
        <span class="klein">Na intrekken stopt Waarom voor dat kind. Je kunt later opnieuw toestemming geven.</span>
      </section>
      )}

      <section class="kaart" data-testid="herstel">
        <KaartKop titel="Herstelkaart" icoon="kaart" kleur="geel" />
        <span class="klein">Je gesprekken zijn versleuteld. {p.aanbieder} kan ze niet terughalen: kwijt is kwijt.</span>
        <button type="button" class="knop" style={{ alignSelf: 'flex-start' }} data-testid="naar-herstel" onClick={p.onHerstel}>Herstelkaart bekijken</button>
        {p.onKaartVernieuw && <button type="button" class="knop" style={{ alignSelf: 'flex-start' }} data-testid="naar-kaart-vernieuw" onClick={p.onKaartVernieuw}>Kaart kwijt? Nieuwe maken…</button>}
      </section>

      {(p.onPasskey || p.onUitloggen) && (
        <section class="kaart" data-testid="inloggen-kaart">
          <KaartKop titel="Inloggen" icoon="sleutel" kleur="blauw" />
          {p.onPasskey && (
            <>
              <span class="klein">Nieuwe telefoon of passkey kwijt? Maak hier een passkey voor dit toestel. Je oude passkeys blijven werken.</span>
              <button type="button" class="knop" style={{ alignSelf: 'flex-start' }} data-testid="passkey-maken" onClick={() => void p.onPasskey?.().then((u) => { zetPasskey(u.ok ? 'gemaakt' : 'mislukt'); if (u.ok) void p.api.gezin().then(zetGezin); })}>Passkey maken op dit toestel</button>
              {passkey === 'gemaakt' && <span class="klein goed" role="status" data-testid="passkey-gemaakt">Gelukt: je kunt nu met deze passkey inloggen.</span>}
              {passkey === 'mislukt' && <span class="klein" role="alert" data-testid="passkey-mislukt">Dat lukte niet op dit toestel. Je kunt altijd een inloglink gebruiken (als die aan staat).</span>}
            </>
          )}
          {p.onUitloggen && <button type="button" class="knop" style={{ alignSelf: 'flex-start' }} data-testid="uitloggen" onClick={p.onUitloggen}>Uitloggen</button>}
        </section>
      )}

      <section class="kaart" data-testid="gegevens">
        <KaartKop titel="Jouw gegevens" icoon="slot" kleur="paars" />
        <span class="klein">Privacyverklaring (versie {privacyVersie(p.partner)}):</span>
        <div class="rij">
          <button type="button" class="knop" data-testid="privacy-ouders-open" onClick={() => zetLees('ouders')}>Voor ouders</button>
          <button type="button" class="knop" data-testid="privacy-kind-open" onClick={() => zetLees('kind')}>Voor je kind</button>
        </div>
        <button type="button" class="knop" style={{ alignSelf: 'flex-start' }} data-testid="exporteer" onClick={() => void p.api.exporteer().then((r) => zetExp(r.bestand))}>Exporteren</button>
        {exp && <span class="klein goed" role="status" data-testid="export-klaar">Klaar: {exp}</span>}
        {p.rol === 'beheerder' && <button type="button" class="knop gevaar" style={{ alignSelf: 'flex-start' }} data-testid="verwijder-start" onClick={() => zetVerwijder(true)}>Alles verwijderen…</button>}
        {verwijder && (
          <div class="waarsch" role="alertdialog" aria-label="Alles verwijderen" data-testid="verwijder-modaal">
            {p.partner ? `Dit wist je login, je versleutelde AI-sleutel en je instellingen op de server van ${p.aanbieder}. Gesprekken die op de tablet staan, blijven daar. Trek je sleutel ook in bij OpenRouter.` : 'Dit wist het hele gezin: kinderen, gesprekken, meldingen en de AI-sleutel. Dit kan niet ongedaan worden gemaakt.'} Typ de naam van het gezin (<b>{p.gezinNaam}</b>) om te bevestigen.
            {p.partner && <label class="schakel"><input type="checkbox" checked={ookSleutel} onChange={(e) => zetOokSleutel(e.currentTarget.checked)} data-testid="ook-sleutel" /><span>Ook de sleutel intrekken</span></label>}
            <div class="veld" style={{ marginTop: '8px' }}>
              <input type="text" aria-label="Naam van het gezin" data-testid="verwijder-naam" value={bevestig} onInput={(e) => { zetBevestig(e.currentTarget.value); zetVerwijderFout(false); }} />
            </div>
            {verwijderFout && <div class="fout" role="alert" data-testid="verwijder-fout">Dat is niet de naam van het gezin. Er is niets verwijderd.</div>}
            <div class="rij" style={{ marginTop: '10px' }}>
              <button type="button" class="knop gevaar" data-testid="verwijder-ja" disabled={bevestig.length === 0} onClick={() => void (ookSleutel && p.partner && bevestig === p.gezinNaam ? p.api.trekAiSleutelIn() : Promise.resolve()).then(() => p.api.verwijderGezin(bevestig)).then((r) => { if (r.ok) location.reload(); else zetVerwijderFout(true); })}>Definitief verwijderen</button>
              <button type="button" class="knop" onClick={() => { zetVerwijder(false); zetBevestig(''); }}>Annuleren</button>
            </div>
          </div>
        )}
      </section>
      </div>
    </div>
  );
}
