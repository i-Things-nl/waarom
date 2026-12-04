import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { PrivacyGegevens, BeheerApi, BeheerGezin, BeheerKoppelingen, BeheerOverzicht, Bewaartermijnen, Huisstijl, IncidentVoorbeeld, PartnerAuthApi, PartnerInfo, SmtpInstelling, AuditRegel } from '../gemeen/partner-api.ts';

/**
 * Beheerscherm van de partner (M7 criterium 6). HARDE EIS: de beheerder ziet nooit gesprekken, kinderen,
 * onderwerpen, zorgmeldingen of AI-sleutels. Dit bestand heeft daarom bewust geen enkele route, tab of veld
 * daarvoor, en een onbekende route valt terug op het overzicht. Een test bewaakt dat.
 */
export const ROUTES = [
  { id: 'overzicht', naam: 'Overzicht' },
  { id: 'gezinnen', naam: 'Gezinnen' },
  { id: 'koppelingen', naam: 'Koppelingen en modellen' },
  { id: 'huisstijl', naam: 'Huisstijl' },
  { id: 'email', naam: 'E-mail' },
  { id: 'bewaartermijnen', naam: 'Bewaartermijnen' },
  { id: 'incident', naam: 'Incident' },
  { id: 'partnerpakket', naam: 'Partnerpakket' },
] as const;
type RouteId = (typeof ROUTES)[number]['id'];

const routeVanHash = (): RouteId => {
  const h = location.hash.replace(/^#\/?/, '');
  return ROUTES.find((r) => r.id === h)?.id ?? 'overzicht';
};

export function BeheerApp({ api, auth, info, wachtS }: { api: BeheerApi; auth: PartnerAuthApi; info: PartnerInfo; wachtS: number }): JSX.Element {
  const [ingelogd, zetIngelogd] = useState<boolean | null>(null);
  const [route, zetRoute] = useState<RouteId>(routeVanHash());
  const [linkFout, zetLinkFout] = useState<string | null>(null);

  useEffect(() => {
    void auth.sessie().then((s) => zetIngelogd(s.ingelogd));
  }, [auth]);

  useEffect(() => {
    const verwerk = () => {
      const h = new URLSearchParams(location.hash.replace(/^#\/?/, ''));
      const token = h.get('inlog');
      if (token !== null) {
        history.replaceState(null, '', location.pathname + location.search);
        void auth.verifieerLink(token).then((u) => {
          if (u.ok) zetIngelogd(true);
          else zetLinkFout(u.fout === 'gebruikt' ? 'Deze link is al gebruikt. Vraag een nieuwe aan.' : u.fout === 'geblokkeerd' ? 'Dit adres mag niet inloggen.' : 'Deze link werkt niet meer. Vraag een nieuwe aan.');
        });
        return;
      }
      zetRoute(routeVanHash());
    };
    window.addEventListener('hashchange', verwerk);
    verwerk();
    return () => window.removeEventListener('hashchange', verwerk);
  }, [auth]);

  const [privacyLeeg, zetPrivacyLeeg] = useState(false);
  useEffect(() => {
    if (ingelogd) void api.privacygegevens().then((g) => zetPrivacyLeeg(Object.values(g).some((w) => !w.trim())), () => undefined);
  }, [api, ingelogd, route]);

  if (ingelogd === null) return <div class="telefoon" role="status">Laden…</div>;
  if (!ingelogd) return <BeheerLogin auth={auth} info={info} wachtS={wachtS} fout={linkFout} />;

  return (
    <>
      <header class="kop" data-testid="beheer-kop">
        <div>
          <span class="merk">{info.logo ? <img src={info.logo} alt="" height="28" /> : null}Waarom{info.naam !== 'Waarom' ? ` · ${info.naam}` : ''} <span class="klein" style={{ fontWeight: 400 }}>voor beheerders</span></span>
        </div>
      </header>
      <div class="pagina beheer">
        <nav class="beheer-nav" aria-label="Beheer" data-testid="beheer-nav">
          {ROUTES.map((r) => (
            <a key={r.id} class="tab" href={`#${r.id}`} aria-current={route === r.id ? 'page' : undefined} data-testid={`nav-${r.id}`}>{r.naam}</a>
          ))}
        </nav>
        <main class="beheer-inhoud" data-testid={`beheer-${route}`}>
          {privacyLeeg && (
            <div class="fout" role="alert" data-testid="privacy-leeg">
              Vul de gegevens voor de privacyverklaring in. <a href="#huisstijl">Naar Huisstijl</a>. Zolang die leeg zijn, tonen ouders de tekst met lege plekken, en geven ze daar toestemming voor.
            </div>
          )}
          {route === 'overzicht' && <Overzicht api={api} />}
          {route === 'gezinnen' && <Gezinnen api={api} />}
          {route === 'koppelingen' && <Koppelingen api={api} />}
          {route === 'huisstijl' && <HuisstijlScherm api={api} />}
          {route === 'email' && <Smtp api={api} />}
          {route === 'bewaartermijnen' && <Termijnen api={api} />}
          {route === 'incident' && <Incident api={api} />}
          {route === 'partnerpakket' && <Pakket />}
        </main>
      </div>
      <footer class="pagina" style={{ paddingTop: 0 }}>
        <span class="klein" data-testid="beheer-voet">Als beheerder zie je nooit gesprekken, kinderen of AI-sleutels.</span>
      </footer>
    </>
  );
}

function BeheerLogin(p: { auth: PartnerAuthApi; info: PartnerInfo; wachtS: number; fout: string | null }): JSX.Element {
  const [email, zetEmail] = useState('');
  const [verstuurd, zetVerstuurd] = useState(false);
  const [te, zetTe] = useState(false);
  const [passkeyFout, zetPasskeyFout] = useState(false);
  return (
    <div class="telefoon" data-testid="beheer-login">
      <span class="klein" style={{ fontWeight: 600, color: 'var(--o-tekst)' }}>{p.info.naam}</span>
      <h1>Inloggen voor beheerders</h1>
      {p.fout && <div class="fout" role="alert" data-testid="beheer-link-fout">{p.fout}</div>}
      <button type="button" class="hoofdknop" data-testid="beheer-passkey" onClick={() => void p.auth.loginMetPasskey().then((u) => { if (u.ok) location.reload(); else zetPasskeyFout(true); })}>Inloggen met passkey</button>
      {passkeyFout && <div class="waarsch" role="alert" data-testid="beheer-passkey-mislukt">Dit lukte niet met een passkey. Gebruik een inloglink.</div>}
      {verstuurd ? (
        <div class="kaart" data-testid="beheer-check-mail">Als dit adres bekend is, ontvang je binnen een paar minuten een link. Hij werkt 15 minuten en maar één keer.</div>
      ) : (
        <>
          <div class="veld">
            <label for="b-email">E-mailadres</label>
            <input id="b-email" type="email" data-testid="beheer-email" value={email} onInput={(e) => zetEmail(e.currentTarget.value)} />
          </div>
          {te && <div class="fout" role="alert">Even wachten. Je kunt over 1 minuut opnieuw een link vragen.</div>}
          <button type="button" class="knop" disabled={!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)} data-testid="beheer-stuur-link" onClick={() => void p.auth.vraagLink(email.trim()).then((u) => { if (u.ok) zetVerstuurd(true); else zetTe(true); })}>Stuur me een inloglink</button>
        </>
      )}
    </div>
  );
}

function Tegel(p: { label: string; waarde: string; testid: string }): JSX.Element {
  return <div class="kaart" data-testid={p.testid}><span class="klein">{p.label}</span><span style={{ fontSize: '28px', fontWeight: 700 }}>{p.waarde}</span></div>;
}

function Overzicht({ api }: { api: BeheerApi }): JSX.Element {
  const [o, zet] = useState<BeheerOverzicht | null>(null);
  useEffect(() => void api.overzicht().then(zet), [api]);
  if (!o) return <span role="status">Laden…</span>;
  return (
    <>
      <h1>Overzicht</h1>
      <div class="tegels">
        <Tegel testid="tegel-gezinnen" label="Gezinnen" waarde={`${o.gezinnenActief} actief · ${o.gezinnenGeblokkeerd} geblokkeerd`} />
        <Tegel testid="tegel-apparaten" label="Apparaten" waarde={String(o.apparaten)} />
        <Tegel testid="tegel-verbruik" label="Vragen deze maand (totaal)" waarde={String(o.vragenDezeMaand)} />
        <Tegel testid="tegel-schijf" label="Schijf en back-up" waarde={`${o.schijf === 'ok' ? 'Schijf ok' : 'Schijf bijna vol'} · back-up ${o.backup === 'ok' ? 'ok' : o.backup === 'mislukt' ? 'mislukt' : 'stand onbekend (de hoster maakt de back-up)'}`} />
        <Tegel testid="tegel-versie" label="Versie" waarde={o.versie} />
      </div>
    </>
  );
}

function Gezinnen({ api }: { api: BeheerApi }): JSX.Element {
  const [zoek, zetZoek] = useState('');
  const [lijst, zetLijst] = useState<BeheerGezin[]>([]);
  const [open, zetOpen] = useState<string | null>(null);
  const [email, zetEmail] = useState<string | null>(null);
  const [audit, zetAudit] = useState<AuditRegel[]>([]);
  const [verwijder, zetVerwijder] = useState(false);
  const [bevestig, zetBevestig] = useState('');
  const [fout, zetFout] = useState(false);
  const laad = () => void api.gezinnen(zoek).then(zetLijst);
  useEffect(laad, [api, zoek]);
  useEffect(() => void api.auditlog().then(zetAudit), [api, email]);
  const g = lijst.find((x) => x.id === open) ?? null;

  if (g) {
    return (
      <>
        <button type="button" class="knop" style={{ alignSelf: 'flex-start' }} data-testid="gezin-terug" onClick={() => { zetOpen(null); zetEmail(null); zetVerwijder(false); zetBevestig(''); }}>← Alle gezinnen</button>
        <h1>Gezin {g.id}</h1>
        <section class="kaart" data-testid="gezin-detail">
          <span>Aangemaakt: {g.aangemaakt} · laatst actief: {g.laatstActief}</span>
          <span data-testid="gezin-status">Status: {g.status === 'actief' ? 'actief' : 'geblokkeerd'}</span>
          <span>{g.aantalKinderen} kinderen · {g.aantalApparaten} apparaten</span>
          <span data-testid="gezin-email">E-mail: {email ?? g.emailGemaskeerd}</span>
          {email === null && <button type="button" class="knop" style={{ alignSelf: 'flex-start' }} data-testid="toon-email" onClick={() => void api.toonEmail(g.id).then((r) => zetEmail(r.email))}>E-mailadres tonen</button>}
          <span class="klein">Het tonen van een adres wordt vastgelegd in het auditlog hieronder.</span>
          <div class="rij">
            <button type="button" class="knop" data-testid="blokkeer" onClick={() => void api.blokkeer(g.id, g.status === 'actief').then(laad)}>{g.status === 'actief' ? 'Blokkeren' : 'Deblokkeren'}</button>
            <button type="button" class="knop gevaar" data-testid="verwijder-gezin" onClick={() => zetVerwijder(true)}>Verwijderen…</button>
          </div>
          {verwijder && (
            <div class="waarsch" role="alertdialog" aria-label="Gezin verwijderen" data-testid="gezin-verwijder-modaal">
              Alles van dit gezin wordt gewist: login, versleutelde AI-sleutel, budgetten, tijden, instellingen en pushabonnementen. De gesprekken staan op de tablet van het gezin en blijven daar staan. Typ het gezins-id (<b>{g.id}</b>) om te bevestigen.
              <div class="veld" style={{ marginTop: '8px' }}><input type="text" aria-label="Gezins-id" data-testid="verwijder-id" value={bevestig} onInput={(e) => { zetBevestig(e.currentTarget.value); zetFout(false); }} /></div>
              {fout && <div class="fout" role="alert" data-testid="verwijder-id-fout">Dat is niet het gezins-id. Er is niets verwijderd.</div>}
              <div class="rij" style={{ marginTop: '10px' }}>
                <button type="button" class="knop gevaar" disabled={!bevestig} data-testid="verwijder-gezin-ja" onClick={() => void api.verwijder(g.id, bevestig).then((r) => { if (r.ok) { zetOpen(null); zetVerwijder(false); zetBevestig(''); laad(); } else zetFout(true); })}>Definitief verwijderen</button>
                <button type="button" class="knop" onClick={() => { zetVerwijder(false); zetBevestig(''); }}>Annuleren</button>
              </div>
            </div>
          )}
        </section>
        <section class="kaart" data-testid="auditlog">
          <h2>Auditlog</h2>
          {audit.length === 0 ? <span class="klein">Nog geen regels.</span> : audit.map((a) => <span key={a.tijd + a.wat} class="klein" data-testid="audit-regel">{a.tijd} · {a.wat}</span>)}
        </section>
      </>
    );
  }
  return (
    <>
      <h1>Gezinnen</h1>
      <div class="veld"><label for="zoek">Zoeken op gezins-id of e-mail</label><input id="zoek" type="text" data-testid="zoek" value={zoek} onInput={(e) => zetZoek(e.currentTarget.value)} /></div>
      <div class="tabel-wrap">
        <table class="tabel" data-testid="gezinnen-tabel">
          <thead><tr><th>Gezins-id</th><th>Aangemaakt</th><th>Laatst actief</th><th>Status</th><th>Kinderen</th><th>Apparaten</th><th>E-mail</th></tr></thead>
          <tbody>
            {lijst.map((r) => (
              <tr key={r.id} data-testid={`gezin-${r.id}`}>
                <td><button type="button" class="knop" data-testid={`open-${r.id}`} onClick={() => zetOpen(r.id)}>{r.id}</button></td>
                <td>{r.aangemaakt}</td><td>{r.laatstActief}</td><td>{r.status}</td><td>{r.aantalKinderen}</td><td>{r.aantalApparaten}</td><td>{r.emailGemaskeerd}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Koppelingen({ api }: { api: BeheerApi }): JSX.Element {
  const [k, zet] = useState<BeheerKoppelingen | null>(null);
  const [bewaard, zetBewaard] = useState(false);
  useEffect(() => void api.koppelingen().then(zet), [api]);
  if (!k) return <span role="status">Laden…</span>;
  const wijzig = (n: Partial<BeheerKoppelingen>) => { zet({ ...k, ...n }); zetBewaard(false); };
  return (
    <>
      <h1>Koppelingen en modellen</h1>
      <section class="kaart">
        <h2>Toegestane koppelingen</h2>
        <label class="schakel"><input type="checkbox" checked={k.openrouter} data-testid="koppeling-openrouter" onChange={(e) => wijzig({ openrouter: e.currentTarget.checked })} /><span>OpenRouter</span></label>
        <label class="schakel"><input type="checkbox" checked={k.eigenAanbieder} data-testid="koppeling-eigen" onChange={(e) => wijzig({ eigenAanbieder: e.currentTarget.checked })} /><span>Eigen API-sleutel van de ouder (Anthropic, OpenAI, Mistral)</span></label>
        <label class="schakel"><input type="checkbox" checked={k.lokaalModel} data-testid="koppeling-lokaal" onChange={(e) => wijzig({ lokaalModel: e.currentTarget.checked })} /><span>Lokaal model</span></label>
      </section>
      <section class="kaart">
        <h2>Toegestane modellen</h2>
        {k.modellen.map((m) => (
          <label class="schakel" key={m.id}><input type="checkbox" checked={m.toegestaan} data-testid={`model-${m.id}`} onChange={(e) => wijzig({ modellen: k.modellen.map((x) => (x.id === m.id ? { ...x, toegestaan: e.currentTarget.checked } : x)) })} /><span>{m.naam}{m.aanbevolen ? ' (aanbevolen)' : ''}</span></label>
        ))}
        <span class="slot" data-testid="zdr-regel">`zdr: true` en `data_collection: "deny"` worden altijd meegestuurd; geen terugval naar andere aanbieders. Dit is niet aan te passen.</span>
      </section>
      <button type="button" class="knop blauw" style={{ alignSelf: 'flex-start' }} data-testid="bewaar-koppelingen" onClick={() => void api.bewaarKoppelingen(k).then(() => zetBewaard(true))}>Bewaren</button>
      {bewaard && <span class="klein goed" role="status" data-testid="koppelingen-bewaard">Bewaard.</span>}
    </>
  );
}

function HuisstijlScherm({ api }: { api: BeheerApi }): JSX.Element {
  const [h, zet] = useState<Huisstijl | null>(null);
  const [fout, zetFout] = useState<string | null>(null);
  const [bewaard, zetBewaard] = useState(false);
  useEffect(() => void api.huisstijl().then(zet), [api]);
  if (!h) return <span role="status">Laden…</span>;
  const kies = (f: File | undefined) => {
    if (!f) return;
    if (f.size > 200_000) return zetFout('Het logo is te groot: maximaal 200 kB.');
    if (!/^image\/(png|jpeg|webp)$/.test(f.type)) return zetFout('Het logo moet een PNG, JPEG of WebP zijn.');
    const r = new FileReader();
    r.onload = () => { zet({ ...h, logo: String(r.result) }); zetFout(null); zetBewaard(false); };
    r.readAsDataURL(f);
  };
  return (
    <>
      <h1>Huisstijl</h1>
      <section class="kaart">
        <div class="veld"><label for="h-naam">Partnernaam</label><input id="h-naam" type="text" data-testid="huisstijl-naam" value={h.naam} onInput={(e) => { zet({ ...h, naam: e.currentTarget.value }); zetBewaard(false); }} /></div>
        <div class="veld"><label for="h-logo">Logo (PNG, JPEG of WebP, max. 200 kB)</label><input id="h-logo" type="file" accept="image/png,image/jpeg,image/webp" data-testid="huisstijl-logo" onChange={(e) => kies(e.currentTarget.files?.[0])} />{h.logo && <img src={h.logo} alt="Voorbeeld van het logo" height="40" style={{ alignSelf: 'flex-start' }} data-testid="logo-voorbeeld" />}</div>
        <div class="veld"><span style={{ fontWeight: 600 }}>Domein</span><span data-testid="huisstijl-domein">{h.domein}</span><span class="klein">Wordt ingesteld in de reverse proxy.</span></div>
        <span class="klein">Naam en logo staan alleen op de ouder- en beheerschermen en in de e-mails. Nooit op de kindschermen: daar blijft het “Waarom” en “computer”.</span>
        {fout && <div class="fout" role="alert" data-testid="huisstijl-fout">{fout}</div>}
      </section>
      <PrivacyGegevensKaart api={api} />
      <button type="button" class="knop blauw" style={{ alignSelf: 'flex-start' }} data-testid="bewaar-huisstijl" onClick={() => void api.bewaarHuisstijl(h).then((u) => { if (u.ok) { zetBewaard(true); zetFout(null); } else zetFout(u.uitleg); })}>Bewaren</button>
      {bewaard && <span class="klein goed" role="status" data-testid="huisstijl-bewaard">Bewaard.</span>}
    </>
  );
}

function Smtp({ api }: { api: BeheerApi }): JSX.Element {
  const [s, zet] = useState<SmtpInstelling | null>(null);
  const [ww, zetWw] = useState('');
  const [test, zetTest] = useState<{ ok: boolean; melding: string } | null>(null);
  useEffect(() => void api.smtp().then(zet), [api]);
  if (!s) return <span role="status">Laden…</span>;
  const veld = (id: string, label: string, waarde: string, op: (w: string) => void, soort: 'tekst' | 'getal' | 'email' = 'tekst') => (
    <div class="veld"><label for={id}>{label}</label>{soort === 'getal' ? <input id={id} type="number" data-testid={id} value={waarde} onInput={(e) => op(e.currentTarget.value)} /> : soort === 'email' ? <input id={id} type="email" data-testid={id} value={waarde} onInput={(e) => op(e.currentTarget.value)} /> : <input id={id} type="text" data-testid={id} value={waarde} onInput={(e) => op(e.currentTarget.value)} />}</div>
  );
  return (
    <>
      <h1>E-mail (SMTP)</h1>
      <section class="kaart">
        {veld('smtp-host', 'Host', s.host, (w) => zet({ ...s, host: w }))}
        {veld('smtp-poort', 'Poort', String(s.poort), (w) => zet({ ...s, poort: Number(w) || 0 }), 'getal')}
        {veld('smtp-gebruiker', 'Gebruiker', s.gebruiker, (w) => zet({ ...s, gebruiker: w }))}
        <div class="veld">
          <label for="smtp-ww">Wachtwoord</label>
          {/* Nooit terugleesbaar: het veld blijft leeg, ook als er een wachtwoord is ingesteld. */}
          <input id="smtp-ww" type="password" autoComplete="new-password" placeholder={s.wachtwoordIngesteld ? 'Ingesteld (niet te zien)' : ''} data-testid="smtp-ww" value={ww} onInput={(e) => zetWw(e.currentTarget.value)} />
        </div>
        {veld('smtp-afzender-naam', 'Afzendernaam', s.afzenderNaam, (w) => zet({ ...s, afzenderNaam: w }))}
        {veld('smtp-afzender-adres', 'Afzenderadres', s.afzenderAdres, (w) => zet({ ...s, afzenderAdres: w }), 'email')}
      </section>
      <div class="rij">
        <button type="button" class="knop blauw" data-testid="bewaar-smtp" onClick={() => void api.bewaarSmtp(s, ww || null).then(() => zetWw(''))}>Bewaren</button>
        <button type="button" class="knop" data-testid="testmail" onClick={() => void api.bewaarSmtp(s, ww || null).then(() => api.testmail()).then(zetTest)}>Testmail versturen</button>
      </div>
      {test && <div class={test.ok ? 'waarsch' : 'fout'} role="status" data-testid="testmail-uitkomst">{test.melding}</div>}
    </>
  );
}

function Termijnen({ api }: { api: BeheerApi }): JSX.Element {
  const [t, zet] = useState<Bewaartermijnen | null>(null);
  const [fout, zetFout] = useState<string | null>(null);
  const [bewaard, zetBewaard] = useState(false);
  useEffect(() => void api.bewaartermijnen().then(zet), [api]);
  if (!t) return <span role="status">Laden…</span>;
  const num = (id: string, label: string, w: number, op: (n: number) => void) => (
    <div class="veld"><label for={id}>{label}</label><input id={id} type="number" min={1} data-testid={id} value={w} onInput={(e) => { op(Number(e.currentTarget.value)); zetBewaard(false); zetFout(null); }} /></div>
  );
  return (
    <>
      <h1>Bewaartermijnen</h1>
      <section class="kaart">
        <span class="klein">Gesprekken staan op de tablet van het gezin en zijn hier niet in te stellen.</span>
        {num('termijn-meldingen', 'Meldingen (dagen)', t.meldingenDagen, (n) => zet({ ...t, meldingenDagen: n }))}
        {num('termijn-verbruik', 'Verbruik (maanden)', t.verbruikMaanden, (n) => zet({ ...t, verbruikMaanden: n }))}
        {num('termijn-link', 'Inloglink (minuten)', t.magicLinkMinuten, (n) => zet({ ...t, magicLinkMinuten: n }))}
        <span class="klein">Korter mag, langer niet zonder dit in je privacyverklaring te zetten.</span>
        {fout && <div class="fout" role="alert" data-testid="termijn-fout">{fout}</div>}
      </section>
      <button type="button" class="knop blauw" style={{ alignSelf: 'flex-start' }} data-testid="bewaar-termijnen" onClick={() => void api.bewaarBewaartermijnen(t).then((u) => { if (u.ok) zetBewaard(true); else zetFout(u.uitleg); })}>Bewaren</button>
      {bewaard && <span class="klein goed" role="status" data-testid="termijnen-bewaard">Bewaard.</span>}
    </>
  );
}

function Incident({ api }: { api: BeheerApi }): JSX.Element {
  const [i, zet] = useState<IncidentVoorbeeld | null>(null);
  const [wat, zetWat] = useState('');
  const [bev, zetBev] = useState('');
  const [bezig, zetBezig] = useState(false);
  useEffect(() => void api.incident().then(zet), [api]);
  if (!i) return <span role="status">Laden…</span>;
  return (
    <>
      <h1 style={{ color: 'var(--o-gevaar)' }}>Incident</h1>
      <p class="uitleg">Gebruik dit als er mogelijk sleutels of gegevens zijn gelekt.</p>
      <section class="kaart" data-testid="incident-kaart">
        <h2>Alle ouders waarschuwen om hun sleutel in te trekken</h2>
        <div class="veld"><label for="incident-wat">Wat is er gebeurd? (verplicht, komt in de e-mail)</label><textarea id="incident-wat" data-testid="incident-wat" value={wat} onInput={(e) => zetWat(e.currentTarget.value)} /></div>
        <div class="kaart" data-testid="incident-voorbeeld" style={{ background: '#f6f5f1' }}>
          <span class="klein">Voorbeeld van de e-mail</span>
          <span class="klein">Van: {i.afzender}</span>
          <b>{i.mailtitel}</b>
          <span class="uitleg">{wat.trim() || '(vul hierboven in wat er is gebeurd)'}</span>
          <ol class="uitleg" style={{ margin: 0, paddingLeft: '20px' }}><li>Open Waarom.</li><li>Tik op “Sleutel intrekken”.</li><li>Koppel daarna opnieuw als je dat wilt.</li></ol>
        </div>
        <span data-testid="incident-aantal">Aantal ontvangers: <b>{i.aantalOntvangers}</b> gezinnen</span>
        <div class="veld"><label for="incident-bev">Typ WAARSCHUW om te bevestigen</label><input id="incident-bev" type="text" autoComplete="off" data-testid="incident-bev" value={bev} onInput={(e) => zetBev(e.currentTarget.value)} /></div>
        <button type="button" class="knop gevaar" disabled={bev !== 'WAARSCHUW' || !wat.trim() || bezig} data-testid="incident-verstuur" onClick={() => { zetBezig(true); void api.verstuurIncident(wat, bev).then((u) => { zetBezig(false); if (u.ok) { zet({ ...i, verstuurd: { aantal: u.aantal, op: u.op } }); zetBev(''); } }); }}>Verstuur aan {i.aantalOntvangers} gezinnen</button>
        {i.verstuurd && <span class="klein" role="status" data-testid="incident-status">Verstuurd aan {i.verstuurd.aantal} gezinnen op {i.verstuurd.op}.</span>}
      </section>
    </>
  );
}

function Pakket(): JSX.Element {
  const docs: { naam: string; href: string }[] = [
    { naam: 'DPIA-model', href: '/docs/partner/dpia-model.md' },
    { naam: 'Privacyverklaring ouder en kind', href: '/docs/partner/privacyverklaring.md' },
    { naam: 'Protocol zorgsignalen (concept)', href: '/docs/partner/protocol-zorgsignalen.md' },
    { naam: 'Beheerhandleiding', href: '/docs/partner/beheerhandleiding.md' },
  ];
  return (
    <>
      <h1>Partnerpakket</h1>
      <section class="kaart">
        <ul style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {docs.map((d) => <li key={d.href}><a href={d.href}>{d.naam}</a></li>)}
        </ul>
      </section>
    </>
  );
}

const PRIVACY_VELDEN: { sleutel: keyof PrivacyGegevens; label: string; hulp: string }[] = [
  { sleutel: 'adres', label: 'Adres van de organisatie', hulp: 'Verantwoordelijke voor de gegevens in de privacyverklaring.' },
  { sleutel: 'contact', label: 'Contact voor privacyvragen', hulp: 'E-mailadres of telefoonnummer. Ouders zien dit in de verklaring.' },
  { sleutel: 'links', label: 'Links', hulp: 'Bijvoorbeeld uw eigen privacypagina.' },
  { sleutel: 'contactBibliotheek', label: 'Contact bibliotheek of gemeente', hulp: 'Voor ouders die hulp nodig hebben bij het inloggen.' },
];

/** De velden die de server in de privacyverklaring invult. Leeg blijft zichtbaar leeg voor de ouder (en rood voor u). */
function PrivacyGegevensKaart({ api }: { api: BeheerApi }): JSX.Element {
  const [g, zet] = useState<PrivacyGegevens | null>(null);
  const [fout, zetFout] = useState<string | null>(null);
  const [bewaard, zetBewaard] = useState(false);
  useEffect(() => void api.privacygegevens().then(zet), [api]);
  if (!g) return <span role="status">Laden…</span>;
  return (
    <section class="kaart" data-testid="privacy-gegevens">
      <h2>Gegevens voor de privacyverklaring</h2>
      {PRIVACY_VELDEN.map((v) => (
        <div class="veld" key={v.sleutel}>
          <label for={`pg-${v.sleutel}`}>{v.label}</label>
          <input id={`pg-${v.sleutel}`} type="text" data-testid={`privacy-${v.sleutel}`} value={g[v.sleutel]} onInput={(e) => { zet({ ...g, [v.sleutel]: e.currentTarget.value }); zetBewaard(false); }} />
          <span class="klein">{v.hulp}</span>
        </div>
      ))}
      {fout && <div class="fout" role="alert" data-testid="privacy-fout">{fout}</div>}
      <button type="button" class="knop blauw" style={{ alignSelf: 'flex-start' }} data-testid="bewaar-privacy" onClick={() => void api.bewaarPrivacygegevens(g).then((u) => { if (u.ok) { zetBewaard(true); zetFout(null); } else zetFout(u.uitleg); })}>Bewaren</button>
      {bewaard && <span class="klein goed" role="status" data-testid="privacy-bewaard">Bewaard.</span>}
    </section>
  );
}
