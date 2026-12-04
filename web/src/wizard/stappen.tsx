import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { BackupInstellingen, BackupRun, BeheerderGegevens, HttpsStand, PadUitkomst, TerugzetTest, WizardApi } from '../gemeen/wizard-api.ts';
import { BACKUP_FOUT, FUNNEL_HERSTEL, PAD_FOUT, TERUGZET_FOUT, backupMoment, geldigUur } from '../gemeen/wizard-regels.ts';
import { Keuzes, Radios } from '../ouder/onderdelen.tsx';

export const STAPPEN = ['Veilig adres', 'Inloggen', 'Herstelkaart', 'AI koppelen', 'Eerste kind', 'Back-up'] as const;

/** Balk bovenaan elk scherm van de wizard: waar ben je, en hoeveel moet er nog. */
export function Balk({ stap }: { stap: number }): JSX.Element {
  return (
    <nav class="wz-balk" aria-label="Installatie" data-testid="wz-balk" data-stap={stap}>
      <span data-testid="wz-stap"><b>Installatie</b> · stap {stap} van {STAPPEN.length}: {STAPPEN[stap - 1]}</span>
      <div class="wz-streep" role="img" aria-label={`Stap ${stap} van ${STAPPEN.length}`}>
        {STAPPEN.map((_, i) => <span key={i} class={i < stap ? 'vol' : ''} />)}
      </div>
    </nav>
  );
}

// ---------- 1. Veilig bereikbaar maken ----------

export function HttpsStap(p: { api: WizardApi; stand: HttpsStand; opVeiligAdres: boolean; installatiecode?: string | undefined; ga: (adres: string) => void; onKlaar: () => void }): JSX.Element {
  const [h, zetH] = useState<HttpsStand>(p.stand);
  const [bezig, zetBezig] = useState(false);
  const [geprobeerd, zetGeprobeerd] = useState(false);
  const doe = (f: () => Promise<HttpsStand>) => {
    zetBezig(true);
    void f().then((u) => { zetH(u); zetBezig(false); });
  };

  if (bezig) {
    return (
      <div class="telefoon" data-testid="https-bezig">
        <h1>Even geduld</h1>
        <p class="uitleg" role="status">Waarom maakt het veilige adres. Dat duurt meestal minder dan een minuut.</p>
      </div>
    );
  }

  if (h.status === 'werkt') {
    return (
      <div class="telefoon" data-testid="https-werkt">
        <h1>Je veilige adres staat klaar</h1>
        <p class="uitleg">Zo bereikt je gezin Waarom, ook buiten je eigen wifi:</p>
        <div class="adres" data-testid="adres">{h.adres}</div>
        <section class="kaart">
          <b>Probeer het zelf, op je telefoon</b>
          <ol class="uitleg" style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <li>Zet het wifi van je telefoon uit.</li>
            <li>Open het adres hierboven in de browser.</li>
            <li>Zie je Waarom, met een slotje bij het adres? Dan werkt het.</li>
          </ol>
          <span class="klein">Alleen zo weet je zeker dat het ook van buiten je huis werkt. Wij kunnen dat hier niet voor je zien.</span>
          <label class="schakel">
            <input type="checkbox" checked={geprobeerd} onChange={(e) => zetGeprobeerd(e.currentTarget.checked)} data-testid="vink-geprobeerd" />
            <span>Het opent op mijn telefoon, met een slotje.</span>
          </label>
        </section>
        {p.installatiecode && (
          <section class="kaart" data-testid="installatiecode-blok">
            <b>Onthoud deze code</b>
            <div class="adres" data-testid="installatiecode" style={{ fontSize: '22px', letterSpacing: '2px', textAlign: 'center' }}>{p.installatiecode}</div>
            <span class="klein">Het veilige adres vraagt hem zo, bij het aanmaken van je inlog. Schrijf hem op. Hij is er om te zorgen dat alleen jij de beheerder wordt, want het adres is openbaar. Je ziet hem alleen hier, op je eigen wifi.</span>
          </section>
        )}
        <div class="slot"><span>Geef de computer of dit adres nooit de naam van je kind. De naam van het adres komt in een openbaar register van beveiligingscertificaten.</span></div>
        <div style={{ marginTop: 'auto' }}>
          {p.opVeiligAdres ? (
            <button type="button" class="hoofdknop" disabled={!geprobeerd} data-testid="https-verder" onClick={p.onKlaar}>Verder: inloggen</button>
          ) : (
            <>
              <button type="button" class="hoofdknop" disabled={!geprobeerd} data-testid="https-ga" onClick={() => p.ga(h.adres)}>Ga verder op dit adres</button>
              <p class="klein" style={{ textAlign: 'center' }}>Inloggen met een passkey werkt alleen op dit veilige adres.</p>
            </>
          )}
        </div>
      </div>
    );
  }

  if (h.status === 'fout') {
    const r = FUNNEL_HERSTEL[h.fout];
    return (
      <div class="telefoon" data-testid="https-fout" data-fout={h.fout}>
        <h1>{r.titel}</h1>
        <div class="waarsch" role="alert" data-testid="https-fout-wat">{r.wat}</div>
        <section class="kaart">
          <b>Wat kun je doen</b>
          <ol class="uitleg" style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '6px' }} data-testid="https-fout-doen">
            {r.doen.map((d) => <li key={d}>{d}</li>)}
          </ol>
        </section>
        {h.fout === 'tailscale-niet-ingelogd' && h.inlogUrl && (
          <a class="knop blauw" style={{ textAlign: 'center', textDecoration: 'none' }} href={h.inlogUrl} target="_blank" rel="noopener noreferrer" data-testid="tailscale-inlog">Inloggen bij Tailscale</a>
        )}
        <div style={{ marginTop: 'auto' }}>
          <button type="button" class="hoofdknop" data-testid="https-opnieuw" onClick={() => doe(() => p.api.controleerHttps())}>{r.opnieuw}</button>
        </div>
      </div>
    );
  }

  return (
    <div class="telefoon" data-testid="https-uitleg">
      <h1>Maak Waarom veilig bereikbaar</h1>
      <p class="uitleg">Een app op het beginscherm, meldingen en inloggen met je vingerafdruk werken alleen met een <b>veilig adres</b> (https). Daarvoor gebruikt Waarom <b>Tailscale Funnel</b>. Dat is gratis voor gezinnen.</p>
      <section class="kaart">
        <b>Wat dit betekent</b>
        <ul class="uitleg" style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <li>De versleuteling eindigt <b>op jouw computer</b>. Tailscale kan niet lezen wat je kind vraagt.</li>
          <li>Je computer is daarna <b>via internet bereikbaar</b>. Daarom koppel je elk apparaat met een QR-code, is er geen open aanmelding, en stopt Waarom na te veel pogingen om in te breken.</li>
          <li>Je hebt een gratis account bij Tailscale nodig. De wizard helpt je met inloggen.</li>
        </ul>
        <span class="klein">Funnel is nog een bètafunctie van Tailscale en kan veranderen.</span>
      </section>
      <div style={{ marginTop: 'auto' }}>
        <button type="button" class="hoofdknop" data-testid="https-start" onClick={() => doe(() => p.api.startHttps())}>Maak het veilige adres</button>
      </div>
    </div>
  );
}

// ---------- 2. Inloggen als beheerder ----------

export function PasskeyStap(p: { api: WizardApi; onKlaar: () => void }): JSX.Element {
  const [fout, zetFout] = useState<'geannuleerd' | 'niet-ondersteund' | 'code-onjuist' | null>(null);
  const [bezig, zetBezig] = useState(false);
  const [kiesCode, zetKiesCode] = useState(false);
  const [g, zetG] = useState<BeheerderGegevens>({ installatiecode: '', naam: '', gezinsnaam: '' });
  const compleet = g.installatiecode.replace(/[\s-]/g, '').length >= 8 && g.naam.trim() !== '' && g.gezinsnaam.trim() !== '';
  const gegevens = (): BeheerderGegevens => ({ installatiecode: g.installatiecode.trim(), naam: g.naam.trim(), gezinsnaam: g.gezinsnaam.trim() });
  const maak = () => {
    zetBezig(true);
    zetFout(null);
    void p.api.maakBeheerderPasskey(gegevens()).then((u) => {
      zetBezig(false);
      if (u.ok) p.onKlaar();
      else zetFout(u.fout);
    });
  };
  const metCode = () => {
    zetBezig(true);
    zetFout(null);
    void p.api.kiesHerstelcodeAlsInlog(gegevens()).then((u) => {
      zetBezig(false);
      if (u.ok) p.onKlaar();
      else { zetKiesCode(false); zetFout(u.fout); }
    });
  };
  return (
    <div class="telefoon" data-testid="stap-passkey">
      <h1>Maak je passkey</h1>
      <p class="uitleg">Met een passkey log je in met je vingerafdruk, je gezicht of de code van je telefoon. Er is <b>geen wachtwoord</b> om te onthouden of te verliezen. Jij bent de beheerder van dit gezin.</p>
      <div class="veld">
        <label for="installatiecode">Installatiecode</label>
        <input id="installatiecode" type="text" autoComplete="off" autoCapitalize="characters" spellcheck={false} placeholder="ABCD-EFGH" maxLength={12} value={g.installatiecode} data-testid="installatiecode-veld" onInput={(e) => zetG({ ...g, installatiecode: e.currentTarget.value })} />
        <span class="klein">Die zag je op het vorige scherm, op je eigen wifi. Zo weten we dat jij het bent en niemand anders.</span>
      </div>
      <div class="veld">
        <label for="beheerder-naam">Jouw naam</label>
        <input id="beheerder-naam" type="text" maxLength={40} autoComplete="given-name" value={g.naam} data-testid="beheerder-naam" onInput={(e) => zetG({ ...g, naam: e.currentTarget.value })} />
      </div>
      <div class="veld">
        <label for="gezinsnaam">Naam van je gezin</label>
        <input id="gezinsnaam" type="text" maxLength={40} autoComplete="off" placeholder="bijvoorbeeld: Familie De Vries" value={g.gezinsnaam} data-testid="gezinsnaam" onInput={(e) => zetG({ ...g, gezinsnaam: e.currentTarget.value })} />
        <span class="klein">Staat straks op je herstelkaart. Gebruik niet de naam van je kind.</span>
      </div>
      {fout === 'code-onjuist' && <div class="waarsch" role="alert" data-testid="code-onjuist">Die code klopt niet, of er zijn te veel pogingen gedaan. Je ziet de code opnieuw als je, op je eigen wifi, de wizard opent op het adres van de computer (http://…:8080). Zijn het te veel pogingen, wacht dan een kwartier.</div>}
      {fout === 'geannuleerd' && <div class="waarsch" role="alert" data-testid="passkey-geannuleerd">Je hebt het gestopt. Probeer het nog eens, als je er klaar voor bent.</div>}
      {fout === 'niet-ondersteund' && <div class="waarsch" role="alert" data-testid="passkey-niet-ondersteund">Dit apparaat of deze browser kan geen passkey maken. Probeer het op je telefoon, of kies hieronder voor de herstelcode.</div>}
      {fout && fout !== 'code-onjuist' && !kiesCode && (
        <button type="button" class="knop" data-testid="kies-herstelcode" onClick={() => zetKiesCode(true)}>Verder met alleen de herstelcode</button>
      )}
      {kiesCode && (
        <div class="waarsch" role="alert" data-testid="herstelcode-waarschuwing">
          Dan is je herstelkaart je <b>enige manier om in te loggen</b>. Verlies je de kaart, dan kom je niet meer binnen. Let op: de volgende keer dat je inlogt met de kaart, moet je een passkey maken, op een apparaat dat dat kan. Kan geen enkel apparaat in je gezin dat, dan kom je daarna niet meer binnen. Op het volgende scherm print je de kaart.
          <div class="rij" style={{ marginTop: '10px' }}>
            <button type="button" class="knop blauw" disabled={bezig || !compleet} data-testid="herstelcode-ja" onClick={metCode}>Ja, doorgaan</button>
            <button type="button" class="knop" onClick={() => zetKiesCode(false)}>Toch een passkey</button>
          </div>
        </div>
      )}
      <div style={{ marginTop: 'auto' }}>
        <button type="button" class="hoofdknop" disabled={bezig || !compleet} data-testid="passkey-maak" onClick={maak}>{fout && fout !== 'code-onjuist' ? 'Opnieuw proberen' : 'Passkey maken'}</button>
      </div>
    </div>
  );
}

// ---------- 6. Back-up (ook zelfstandig als instellingenpagina) ----------

const tijd = (iso: string) => new Date(iso).toLocaleString('nl-NL', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

function Laatste({ r }: { r: BackupRun }): JSX.Element {
  return r.ok ? (
    <div class="goedblok" role="status" data-testid="laatste-ok">Laatste back-up: <b>{tijd(r.tijdstip)}</b>, gelukt{r.grootteMb !== null ? ` (${String(r.grootteMb).replace('.', ',')} MB)` : ''}.</div>
  ) : (
    <div class="fout" role="alert" data-testid="laatste-fout">De laatste back-up ({tijd(r.tijdstip)}) is mislukt. {r.fout ? BACKUP_FOUT[r.fout] : ''}</div>
  );
}

export function BackupPagina(p: { api: WizardApi; wizard: boolean; onKlaar: () => void }): JSX.Element {
  const [i, zetI] = useState<BackupInstellingen | null>(null);
  const [pad, zetPad] = useState<string | null>(null);
  const [uur, zetUur] = useState('03:00');
  const [bewaar, zetBewaar] = useState(14);
  const [padUitkomst, zetPadUitkomst] = useState<PadUitkomst | null>(null);
  const [toch, zetToch] = useState(false);
  const [bewaard, zetBewaard] = useState(false);
  const [bezig, zetBezig] = useState(false);
  const [laatste, zetLaatste] = useState<BackupRun | null>(null);
  const [terug, zetTerug] = useState<TerugzetTest | null>(null);
  const [overslaan, zetOverslaan] = useState(false);

  useEffect(() => {
    void p.api.backupInstellingen().then((b) => {
      zetI(b);
      zetPad(b.pad);
      zetUur(b.uur);
      zetBewaar(b.bewaar);
      zetLaatste(b.laatste);
      zetBewaard(b.pad !== null);
    });
  }, [p.api]);
  if (!i) return <div class="telefoon" role="status">Laden…</div>;

  const kiesPad = (w: string) => {
    zetPad(w);
    zetToch(false);
    zetBewaard(false);
    zetPadUitkomst(null);
    void p.api.controleerPad(w).then(zetPadUitkomst);
  };
  const padOk = padUitkomst?.ok === true || (padUitkomst?.ok === false && padUitkomst.fout === 'zelfde-schijf' && toch);
  const kanBewaren = pad !== null && padOk && geldigUur(uur);

  return (
    <div class="telefoon" data-testid="stap-backup">
      <h1>Dagelijkse back-up</h1>
      <p class="uitleg">Waarom maakt {backupMoment(uur)} een <b>versleutelde</b> kopie van je gegevens op een USB-stick of NAS-map. Zonder back-up zijn je gegevens weg als de schijf van de computer kapot gaat. Alleen je herstelkaart opent de back-up.</p>

      <section class="kaart" data-testid="backup-pad">
        <b>Waar komt de back-up?</b>
        <Radios<string> label="Map voor de back-up" testid="pad" waarde={pad ?? ''} onKies={kiesPad} opties={i.kiesbarePaden.map((w) => ({ waarde: w, titel: w }))} />
        <span class="klein">Alleen mappen die bij de installatie aan Waarom zijn gekoppeld. Een andere map kies je in het compose-bestand, zie de installatiehandleiding (docs/installatie-thuis.md), onderdeel “Back-up”.</span>
        {padUitkomst?.ok === true && <div class="goedblok" role="status" data-testid="pad-ok">Deze map werkt. Er is {String(padUitkomst.vrijGb).replace('.', ',')} GB vrij.</div>}
        {padUitkomst?.ok === false && (
          <div class={padUitkomst.fout === 'zelfde-schijf' ? 'waarsch' : 'fout'} role="alert" data-testid="pad-fout" data-fout={padUitkomst.fout}>
            {PAD_FOUT[padUitkomst.fout]}
            {padUitkomst.fout === 'zelfde-schijf' && !toch && (
              <div style={{ marginTop: '10px' }}><button type="button" class="knop" data-testid="pad-toch" onClick={() => zetToch(true)}>Toch hier bewaren</button></div>
            )}
          </div>
        )}
      </section>

      <section class="kaart">
        <div class="veld">
          <label for="uur">Hoe laat?</label>
          <input id="uur" type="time" data-testid="uur" value={uur} onInput={(e) => { zetUur(e.currentTarget.value); zetBewaard(false); }} />
          {!geldigUur(uur) && <span class="klein" role="alert" data-testid="uur-fout">Kies een tijd, bijvoorbeeld 03:00.</span>}
          <span class="klein">’s Nachts, als niemand Waarom gebruikt.</span>
        </div>
        <b>Hoeveel back-ups bewaren?</b>
        <Keuzes<number> label="Aantal back-ups" testid="bewaar" waarde={bewaar} onKies={(w) => { zetBewaar(w); zetBewaard(false); }} opties={[{ waarde: 7, tekst: '7 dagen' }, { waarde: 14, tekst: '14 dagen' }, { waarde: 30, tekst: '30 dagen' }]} />
        <button type="button" class="hoofdknop" disabled={!kanBewaren} data-testid="backup-bewaar" onClick={() => { if (pad) void p.api.bewaarBackup({ pad, uur, bewaar }).then((u) => zetBewaard(u.ok)); }}>Bewaren</button>
        {bewaard && <div class="goedblok" role="status" data-testid="backup-bewaard">Opgeslagen: {backupMoment(uur)}, {bewaar} back-ups bewaard.</div>}
      </section>

      <section class="kaart" data-testid="backup-nu-kaart">
        <b>Probeer het meteen</b>
        {laatste && <Laatste r={laatste} />}
        <button type="button" class="knop blauw" disabled={!bewaard || bezig} data-testid="backup-nu" onClick={() => { zetBezig(true); void p.api.backupNu().then((u) => { zetBezig(false); zetLaatste(u.ok ? u.run : { tijdstip: new Date().toISOString(), ok: false, grootteMb: null, fout: u.fout }); zetTerug(null); }); }}>Maak nu een back-up</button>
        {!bewaard && <span class="klein">Bewaar eerst de instellingen.</span>}
      </section>

      <section class="kaart" data-testid="terugzet">
        <b>Test of je kunt terugzetten</b>
        <p class="uitleg" style={{ margin: 0 }}>Een back-up die je nooit hebt geprobeerd, is een gok. Daarom opent Waarom de laatste back-up in een tijdelijke map en leest hem na. <b>Er verandert niets aan je gegevens.</b></p>
        <button type="button" class="knop" disabled={!laatste?.ok} data-testid="terugzet-test" onClick={() => void p.api.testTerugzetten().then(zetTerug)}>Controleer de laatste back-up</button>
        {terug?.ok === true && <div class="goedblok" role="status" data-testid="terugzet-ok">De back-up van {tijd(terug.gemaakt)} is in orde: {terug.kinderen} kinderen en {terug.gesprekken} gesprekken gevonden.</div>}
        {terug?.ok === false && <div class="fout" role="alert" data-testid="terugzet-fout">{TERUGZET_FOUT[terug.fout]}</div>}
        <details class="klein" data-testid="terugzet-uitleg">
          <summary style={{ minHeight: '44px', display: 'flex', alignItems: 'center' }}>Echt terugzetten, stap voor stap</summary>
          <ol style={{ paddingLeft: '20px' }}>
            <li>Zet Waarom uit en bewaar de kapotte gegevens nog even.</li>
            <li>Installeer Waarom opnieuw op de nieuwe computer of schijf, met dezelfde back-upmap gekoppeld.</li>
            <li>Kies in de wizard “Terugzetten uit een back-up” en kies de datum. Je hebt je herstelkaart nodig.</li>
            <li>Controleer daarna dat je kinderen en gesprekken er weer zijn.</li>
          </ol>
          <span>Doe dit minstens één keer per jaar als oefening. Zonder herstelkaart kan niemand de back-up openen.</span>
        </details>
      </section>

      <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {p.wizard && bewaard && <button type="button" class="hoofdknop" data-testid="backup-verder" onClick={p.onKlaar}>Klaar</button>}
        {p.wizard && !bewaard && !overslaan && <button type="button" class="knop" data-testid="backup-overslaan" onClick={() => zetOverslaan(true)}>Later instellen</button>}
        {p.wizard && overslaan && (
          <div class="waarsch" role="alert" data-testid="backup-overslaan-waarschuwing">
            Zonder back-up zijn je gesprekken en instellingen weg als de schijf kapot gaat. Je kunt dit later doen onder Instellingen.
            <div class="rij" style={{ marginTop: '10px' }}>
              <button type="button" class="knop blauw" data-testid="backup-overslaan-ja" onClick={() => void p.api.slaBackupOver().then(p.onKlaar)}>Toch overslaan</button>
              <button type="button" class="knop" onClick={() => zetOverslaan(false)}>Ik stel het in</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------- Klaar ----------

export function Klaar(p: { adres: string | null; heeftBackup: boolean; onOpenOuder: () => void }): JSX.Element {
  return (
    <div class="telefoon" data-testid="stap-klaar">
      <h1>Waarom is klaar</h1>
      <p class="uitleg">Je gezin kan nu vragen stellen. Wat nu?</p>
      <section class="kaart">
        <ul class="uitleg" style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {p.adres && <li>Je veilige adres: <b data-testid="klaar-adres">{p.adres}</b></li>}
          <li>Zet Waarom op het beginscherm van de tablet, en op je telefoon.</li>
          <li>Bewaar je herstelkaart op een veilige plek. Kwijt is kwijt.</li>
          <li>{p.heeftBackup ? 'De dagelijkse back-up staat aan.' : 'Er is nog geen back-up. Stel die snel in, onder Instellingen.'}</li>
        </ul>
      </section>
      <div class="waarsch">Waarom is nog niet getest op een echte iPad, iPhone of Raspberry Pi. Praat met je kind over wat het doet; geen filter is perfect.</div>
      <div style={{ marginTop: 'auto' }}>
        <button type="button" class="hoofdknop" data-testid="klaar-ouder" onClick={p.onOpenOuder}>Naar mijn dashboard</button>
      </div>
    </div>
  );
}
