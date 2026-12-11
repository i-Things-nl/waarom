import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { OuderApi } from '../gemeen/ouder-api.ts';
import { Entree } from './entree.tsx';

// Toegang tot de ouder-app: installeren (eerste ouder), inloggen met passkey, herstellen met de herstelcode en een
// uitnodiging accepteren. Daarna altijd eerst de herstelkaart, want een verloren sleutel is niet terug te halen.
// Alle foutteksten komen als Nederlandse `Error.message` uit de api en worden direct getoond.

type Stap =
  | { s: 'laden' }
  | { s: 'installatie' }
  | { s: 'login' }
  | { s: 'herstel' }
  | { s: 'uitnodiging'; token: string }
  | { s: 'kaart'; code: string; gezinsnaam: string }
  | { s: 'binnen' };

/** Leest `#uitnodiging=<token>` één keer en haalt het uit de adresbalk (het token is eenmalig en geheim). */
function neemUitnodigingToken(): string | null {
  const m = /(?:^|[#&])uitnodiging=([^&]+)/.exec(location.hash);
  if (!m?.[1]) return null;
  history.replaceState(null, '', location.pathname + location.search);
  return decodeURIComponent(m[1]);
}

const melding = (e: unknown) => (e instanceof Error && e.message ? e.message : 'Er ging iets mis. Probeer het nog eens.');

export function Toegang(p: { api: OuderApi; children: ComponentChildren }): JSX.Element {
  const [stap, zetStap] = useState<Stap>({ s: 'laden' });
  const [fout, zetFout] = useState<string | null>(null);
  const [bezig, zetBezig] = useState(false);

  useEffect(() => {
    const token = neemUitnodigingToken();
    void p.api.sessie().then(
      (s) => zetStap(s === 'ingelogd' ? { s: 'binnen' } : token ? { s: 'uitnodiging', token } : s === 'installatie' ? { s: 'installatie' } : { s: 'login' }),
      (e) => { zetFout(melding(e)); zetStap({ s: 'login' }); },
    );
  }, []);

  const uitvoeren = (werk: () => Promise<void>) => {
    zetBezig(true);
    zetFout(null);
    werk().then(() => zetBezig(false), (e: unknown) => { zetBezig(false); zetFout(melding(e)); });
  };
  const naar = (s: Stap) => { zetFout(null); zetStap(s); };

  switch (stap.s) {
    case 'laden':
      return <div class="telefoon" role="status">Laden…</div>;
    case 'binnen':
      return <>{p.children}</>;
    case 'kaart':
      return <Herstelkaart code={stap.code} gezinsnaam={stap.gezinsnaam} onKlaar={() => naar({ s: 'binnen' })} />;
    case 'installatie':
      return <Installatie fout={fout} bezig={bezig} onGa={(v) => uitvoeren(async () => { const r = await p.api.installeer(v); naar({ s: 'kaart', code: r.herstelcode, gezinsnaam: v.gezinsnaam }); })} />;
    case 'uitnodiging':
      return <Uitnodiging fout={fout} bezig={bezig} onGa={(naam) => uitvoeren(async () => { const r = await p.api.accepteerUitnodiging(stap.token, naam); naar({ s: 'kaart', code: r.herstelcode, gezinsnaam: r.gezinsnaam }); })} />;
    case 'herstel':
      return <Herstel fout={fout} bezig={bezig} onTerug={() => naar({ s: 'login' })} onGa={(code) => uitvoeren(async () => { const r = await p.api.herstel(code); naar({ s: 'kaart', code: r.herstelcode, gezinsnaam: r.gezinsnaam }); })} />;
    case 'login':
      return <Inloggen fout={fout} bezig={bezig} onGa={() => uitvoeren(async () => { await p.api.login(); naar({ s: 'binnen' }); })} onHerstel={() => naar({ s: 'herstel' })} />;
  }
}

function Fout(p: { tekst: string | null }): JSX.Element | null {
  return p.tekst ? <div class="waarsch" role="alert" data-testid="toegang-fout">{p.tekst}</div> : null;
}

function Inloggen(p: { fout: string | null; bezig: boolean; onGa: () => void; onHerstel: () => void }): JSX.Element {
  return (
    <Entree testid="scherm-login">
      <h1>Inloggen bij Waarom</h1>
      <p class="uitleg">Log in met de vingerafdruk, het gezicht of de pincode van dit apparaat.</p>
      <Fout tekst={p.fout} />
      <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <button type="button" class="hoofdknop" data-testid="login" disabled={p.bezig} onClick={p.onGa}>Inloggen met passkey</button>
        <button type="button" class="knop" data-testid="naar-herstel" onClick={p.onHerstel}>Ik kom er niet in</button>
      </div>
    </Entree>
  );
}

function Installatie(p: { fout: string | null; bezig: boolean; onGa: (v: { installatiecode: string; gezinsnaam: string; naam: string }) => void }): JSX.Element {
  const [installatiecode, zetCode] = useState('');
  const [gezinsnaam, zetGezin] = useState('');
  const [naam, zetNaam] = useState('');
  const klaar = installatiecode.trim() !== '' && gezinsnaam.trim() !== '' && naam.trim() !== '';
  return (
    <Entree testid="scherm-installatie">
      <h1>Welkom bij Waarom</h1>
      <p class="uitleg">Je bent de eerste ouder. Je maakt nu het gezin aan en een passkey om mee in te loggen.</p>
      <div class="veld">
        <label for="inst-code">Installatiecode</label>
        <input id="inst-code" type="text" autoComplete="off" autoCapitalize="characters" value={installatiecode} data-testid="installatiecode" onInput={(e) => zetCode(e.currentTarget.value)} />
        <span class="klein">Die staat in de terminal of het logboek van de server.</span>
      </div>
      <div class="veld">
        <label for="inst-gezin">Naam van het gezin</label>
        <input id="inst-gezin" type="text" maxLength={40} autoComplete="off" value={gezinsnaam} data-testid="gezinsnaam" onInput={(e) => zetGezin(e.currentTarget.value)} />
      </div>
      <div class="veld">
        <label for="inst-naam">Jouw naam</label>
        <input id="inst-naam" type="text" maxLength={30} autoComplete="given-name" value={naam} data-testid="ouder-naam" onInput={(e) => zetNaam(e.currentTarget.value)} />
      </div>
      <Fout tekst={p.fout} />
      <div style={{ marginTop: 'auto' }}>
        <button type="button" class="hoofdknop" data-testid="installeer" disabled={!klaar || p.bezig} onClick={() => p.onGa({ installatiecode: installatiecode.trim(), gezinsnaam: gezinsnaam.trim(), naam: naam.trim() })}>Gezin maken en passkey instellen</button>
      </div>
    </Entree>
  );
}

function Uitnodiging(p: { fout: string | null; bezig: boolean; onGa: (naam: string) => void }): JSX.Element {
  const [naam, zetNaam] = useState('');
  return (
    <Entree testid="scherm-uitnodiging">
      <h1>Je bent uitgenodigd</h1>
      <p class="uitleg">Je hoort straks bij het gezin in Waarom. Je maakt een passkey aan om mee in te loggen.</p>
      <div class="veld">
        <label for="uitn-naam">Jouw naam</label>
        <input id="uitn-naam" type="text" maxLength={30} autoComplete="given-name" value={naam} data-testid="uitnodiging-naam" onInput={(e) => zetNaam(e.currentTarget.value)} />
      </div>
      <Fout tekst={p.fout} />
      <div style={{ marginTop: 'auto' }}>
        <button type="button" class="hoofdknop" data-testid="uitnodiging-accepteer" disabled={naam.trim() === '' || p.bezig} onClick={() => p.onGa(naam.trim())}>Uitnodiging accepteren</button>
      </div>
    </Entree>
  );
}

function Herstel(p: { fout: string | null; bezig: boolean; onTerug: () => void; onGa: (code: string) => void }): JSX.Element {
  const [code, zetCode] = useState('');
  return (
    <Entree testid="scherm-herstel">
      <button type="button" class="terug" aria-label="Terug" data-testid="terug" onClick={p.onTerug}>←</button>
      <h1>Inloggen met je herstelcode</h1>
      <p class="uitleg">Geen passkey meer? Typ de herstelcode van je herstelkaart. Je maakt dan een nieuwe passkey en krijgt een nieuwe kaart.</p>
      <div class="veld">
        <label for="herstelcode">Herstelcode</label>
        <input id="herstelcode" type="text" autoComplete="off" autoCapitalize="characters" spellcheck={false} value={code} data-testid="herstelcode" onInput={(e) => zetCode(e.currentTarget.value)} />
      </div>
      <Fout tekst={p.fout} />
      <div style={{ marginTop: 'auto' }}>
        <button type="button" class="hoofdknop" data-testid="herstel" disabled={code.trim() === '' || p.bezig} onClick={() => p.onGa(code.trim())}>Herstellen</button>
      </div>
    </Entree>
  );
}

/** 8 groepen van 4 tekens. */
export function groepen(code: string): string[] {
  const schoon = code.replace(/[\s-]/g, '');
  return schoon.match(/.{1,4}/g) ?? [];
}

/** Herstelkaart (ontwerp §8.5): eerst uitleg met vinkje, dan de kaart (afdrukbaar), dan een controle van groep 3 en 6. */
export function Herstelkaart(p: { code: string; gezinsnaam: string; onKlaar: () => void }): JSX.Element {
  const [deel, zetDeel] = useState<1 | 2 | 3>(1);
  const [begrepen, zetBegrepen] = useState(false);
  const [g3, zetG3] = useState('');
  const [g6, zetG6] = useState('');
  const [mis, zetMis] = useState(false);
  const gr = groepen(p.code);
  const controleer = () => {
    const goed = g3.replace(/\s/g, '').toUpperCase() === (gr[2] ?? '') && g6.replace(/\s/g, '').toUpperCase() === (gr[5] ?? '');
    if (goed) p.onKlaar();
    else zetMis(true);
  };
  if (deel === 1) {
    return (
      <div class="telefoon" data-testid="herstelkaart-uitleg">
        <h1>Bewaar je herstelkaart goed</h1>
        <p class="uitleg">Je gesprekken staan versleuteld. Waarom kan ze niet lezen en dus ook niet terughalen. <b>Raak je alle apparaten kwijt, dan is alleen deze kaart je herstel.</b></p>
        <p class="uitleg"><b>Kwijt is kwijt.</b></p>
        <label class="schakel">
          <input type="checkbox" checked={begrepen} onChange={(e) => zetBegrepen(e.currentTarget.checked)} data-testid="vink-herstel-begrepen" />
          <span>Ik begrijp dat Waarom mijn gesprekken niet kan terughalen.</span>
        </label>
        <div style={{ marginTop: 'auto' }}>
          <button type="button" class="hoofdknop" data-testid="toon-kaart" disabled={!begrepen} onClick={() => zetDeel(2)}>Toon mijn herstelkaart</button>
        </div>
      </div>
    );
  }
  if (deel === 2) {
    return (
      <div class="telefoon" data-testid="herstelkaart">
        <div class="herstelkaart" data-testid="herstelkaart-kaart">
          <h2>Herstelkaart Waarom · {p.gezinsnaam}</h2>
          <div class="sleutel" data-testid="herstelcode-tekst" aria-label="Herstelcode">
            {gr.map((g, i) => <span key={i}>{g}</span>)}
          </div>
          <p class="klein">Bewaar op een veilige plek. Geef hem niemand.</p>
        </div>
        <div class="rij geen-print" style={{ marginTop: 'auto' }}>
          <button type="button" class="hoofdknop" data-testid="print-kaart" onClick={() => window.print()}>Afdrukken of bewaar als pdf</button>
          <button type="button" class="knop" data-testid="kaart-bewaard" onClick={() => zetDeel(3)}>Ik heb hem bewaard</button>
        </div>
      </div>
    );
  }
  return (
    <div class="telefoon" data-testid="herstelkaart-controle">
      <h1>Controleer je kaart</h1>
      <p class="uitleg">Typ de 4 tekens van groep 3 en groep 6 van je kaart over. Het kleine nummer op de kaart staat voor de groep. Zo weten we dat je hem goed hebt bewaard.</p>
      <div class="veld">
        <label for="groep3">Groep 3</label>
        <input id="groep3" type="text" maxLength={4} autoComplete="off" autoCapitalize="characters" value={g3} data-testid="groep-3" onInput={(e) => { zetG3(e.currentTarget.value); zetMis(false); }} />
      </div>
      <div class="veld">
        <label for="groep6">Groep 6</label>
        <input id="groep6" type="text" maxLength={4} autoComplete="off" autoCapitalize="characters" value={g6} data-testid="groep-6" onInput={(e) => { zetG6(e.currentTarget.value); zetMis(false); }} />
      </div>
      {mis && <div class="waarsch" role="alert" data-testid="groep-fout">Dat klopt niet. Kijk nog eens op je kaart.</div>}
      <div class="rij" style={{ marginTop: 'auto' }}>
        <button type="button" class="hoofdknop" data-testid="controleer-kaart" disabled={g3.trim() === '' || g6.trim() === ''} onClick={controleer}>Controleren</button>
        <button type="button" class="knop" data-testid="kaart-opnieuw" onClick={() => zetDeel(2)}>Kaart nog eens bekijken</button>
      </div>
    </div>
  );
}
