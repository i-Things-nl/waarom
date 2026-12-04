import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { Herstelkaart as KaartData, OuderApi } from '../gemeen/ouder-api.ts';
import { Bovenrij, QrPlaceholder } from './onderdelen.tsx';

function Aftellen({ tot, testid }: { tot: number; testid: string }): JSX.Element {
  const [rest, zet] = useState(Math.max(0, Math.round((tot - Date.now()) / 1000)));
  useEffect(() => {
    const t = setInterval(() => zet(Math.max(0, Math.round((tot - Date.now()) / 1000))), 1000);
    return () => clearInterval(t);
  }, [tot]);
  return <span class="klein" data-testid={testid}>Nog {Math.floor(rest / 60)}:{String(rest % 60).padStart(2, '0')}</span>;
}

/**
 * Sleutel van de tablet naar de telefoon (BOUWPLAN M7, richting tablet → telefoon). De tablet toont de
 * QR pas na een ouderpoort: de eenmalige code hieronder moet op de tablet worden ingetikt. Het kind
 * ziet nooit een sleutel. Nep: scannen kan niet, daarom ook de code onder de QR typen.
 */
export function SleutelKoppelen(p: { api: OuderApi; aanbieder: string; onKlaar: () => void }): JSX.Element {
  const [poort, zetPoort] = useState<{ code: string; verlooptOpMs: number } | null>(null);
  const [invoer, zetInvoer] = useState('');
  const [uitkomst, zetUitkomst] = useState<'ok' | 'mislukt' | null>(null);
  const nieuweCode = () => {
    zetUitkomst(null);
    zetInvoer('');
    void p.api.poortcode().then(zetPoort);
  };
  useEffect(nieuweCode, []);
  const code = poort?.code ?? '';
  return (
    <div class="telefoon" data-testid="scherm-sleutel">
      <h1>Haal de sleutel naar je telefoon</h1>
      <p class="uitleg">De sleutel van je gezin ontstaat op de tablet en komt nooit op een server. {p.aanbieder} kan hem niet zien.</p>
      <section class="kaart">
        <b>1. Voer deze code in op de tablet</b>
        <span class="code" data-testid="poortcode" style={{ alignSelf: 'flex-start' }}>{code.replace(/(\d{3})(\d{3})/, '$1 $2')}</span>
        {poort && <Aftellen tot={poort.verlooptOpMs} testid="poort-rest" />}
        <span class="klein">Zo weet de tablet dat jij het bent en niet je kind. De code werkt 5 minuten en maar één keer.</span>
      </section>
      <section class="kaart">
        <b>2. Scan de QR-code op de tablet</b>
        <div class="scan" role="img" aria-label="Camera om de QR-code op de tablet te scannen" data-testid="scan-veld">Camera</div>
        <div class="veld">
          <label for="qr-invoer">Lukt scannen niet? Typ de code onder de QR</label>
          <input id="qr-invoer" type="text" autoComplete="off" autoCapitalize="characters" data-testid="qr-invoer" value={invoer} onInput={(e) => zetInvoer(e.currentTarget.value)} />
        </div>
        {uitkomst === 'mislukt' && (
          <div class="fout" role="alert" data-testid="sleutel-mislukt">Dit lukte niet. Vraag een grote mens om een nieuwe code.</div>
        )}
        {uitkomst === 'ok' && <div class="waarsch" style={{ background: '#e8f4ea', borderColor: '#b7d8bd', color: '#16361c' }} role="status" data-testid="sleutel-ok">De sleutel staat op je telefoon.</div>}
      </section>
      <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {uitkomst === 'ok' ? (
          <button type="button" class="hoofdknop" data-testid="sleutel-verder" onClick={p.onKlaar}>Verder</button>
        ) : (
          <>
            <button type="button" class="hoofdknop" disabled={invoer.trim().length === 0} data-testid="sleutel-koppel" onClick={() => void p.api.koppelTelefoon(invoer).then((u) => zetUitkomst(u.ok ? 'ok' : 'mislukt'))}>Koppelen</button>
            <button type="button" class="knop" data-testid="nieuwe-poortcode" onClick={nieuweCode}>Nieuwe code</button>
          </>
        )}
      </div>
    </div>
  );
}

/** Stap 1 van de herstelkaart: "kwijt is kwijt" vóór de kaart wordt getoond. */
export function HerstelUitleg(p: { aanbieder: string; onTerug?: () => void; onVerder: () => void }): JSX.Element {
  const [begrepen, zetBegrepen] = useState(false);
  return (
    <div class="telefoon" data-testid="scherm-herstel-uitleg">
      {p.onTerug && <Bovenrij onTerug={p.onTerug} tekst="Herstelkaart" />}
      <h1>Bewaar je herstelkaart goed</h1>
      <p class="uitleg">Je gesprekken staan versleuteld. {p.aanbieder} kan ze niet lezen en dus ook niet terughalen. <b>Raak je alle apparaten kwijt, dan is alleen deze kaart je herstel.</b></p>
      <div class="waarsch" style={{ fontSize: '20px', fontWeight: 700, textAlign: 'center' }} data-testid="kwijt-is-kwijt">Kwijt is kwijt.</div>
      <label class="schakel">
        <input type="checkbox" checked={begrepen} onChange={(e) => zetBegrepen(e.currentTarget.checked)} data-testid="vink-kwijt" />
        <span>Ik begrijp dat {p.aanbieder} mijn gesprekken niet kan terughalen.</span>
      </label>
      <div style={{ marginTop: 'auto' }}>
        <button type="button" class="hoofdknop" disabled={!begrepen} data-testid="herstel-verder" onClick={p.onVerder}>Toon mijn herstelkaart</button>
      </div>
    </div>
  );
}

/** Stap 2 en 3: de kaart (printbaar) en een controle. Geen kopieerknop. */
export function HerstelKaart(p: { api: OuderApi; onKlaar: () => void }): JSX.Element {
  const [k, zetK] = useState<KaartData | null>(null);
  const [g3, zetG3] = useState('');
  const [g6, zetG6] = useState('');
  const [fout, zetFout] = useState(false);
  useEffect(() => {
    void p.api.herstelkaart().then(zetK);
  }, [p.api]);
  if (!k) return <div class="telefoon" role="status">Laden…</div>;
  const goed = (i: number, w: string) => w.trim().toUpperCase().replace(/\s/g, '') === k.sleutel[i];
  const controleer = () => {
    if (goed(2, g3) && goed(5, g6)) void p.api.bevestigHerstelkaart().then(p.onKlaar);
    else zetFout(true);
  };
  return (
    <div class="telefoon" data-testid="scherm-herstelkaart">
      <section class="kaart herstelkaart" data-testid="kaart">
        <b style={{ fontSize: '17px' }}>Herstelkaart Waarom · {k.gezinsnaam}</b>
        <div class="sleutel" data-testid="herstelsleutel" aria-label="Herstelsleutel">
          {k.sleutel.map((g, i) => <span key={i}>{g}</span>)}
        </div>
        <QrPlaceholder code={k.sleutel.join('')} />
        <span class="klein">{k.datum}. Bewaar op een veilige plek. Geef hem niemand.</span>
      </section>
      <div class="rij noprint">
        <button type="button" class="hoofdknop" data-testid="print" onClick={() => window.print()}>Afdrukken</button>
        <button type="button" class="knop" style={{ flex: 'none' }} data-testid="bewaar-pdf" onClick={() => window.print()}>Bewaar als pdf</button>
      </div>
      <section class="kaart noprint">
        <b>Controleer je kaart</b>
        <span class="klein">Typ groep 3 en groep 6.</span>
        <div class="veld"><label for="g3">Groep 3</label><input id="g3" type="text" autoComplete="off" autoCapitalize="characters" maxLength={5} data-testid="groep3" value={g3} onInput={(e) => { zetG3(e.currentTarget.value); zetFout(false); }} /></div>
        <div class="veld"><label for="g6">Groep 6</label><input id="g6" type="text" autoComplete="off" autoCapitalize="characters" maxLength={5} data-testid="groep6" value={g6} onInput={(e) => { zetG6(e.currentTarget.value); zetFout(false); }} /></div>
        {fout && <div class="fout" role="alert" data-testid="herstel-fout">Dat klopt niet met de kaart. Kijk nog eens goed.</div>}
        <button type="button" class="hoofdknop" disabled={!g3.trim() || !g6.trim()} data-testid="bewaard-kaart" onClick={controleer}>Ik heb hem bewaard</button>
      </section>
    </div>
  );
}

/** Optioneel: een versleuteld pakketje (sealed box) dat de server niet kan openen. */
export function Backup(p: { api: OuderApi; aanbieder: string; onKlaar: () => void }): JSX.Element {
  const [bestand, zetBestand] = useState<string | null>(null);
  return (
    <div class="telefoon" data-testid="scherm-backup">
      <h1>Een back-up maken?</h1>
      <p class="uitleg">Niet verplicht. Je gesprekken gaan dan versleuteld in een pakketje dat {p.aanbieder} bewaart maar niet kan openen. Alleen je herstelkaart opent het.</p>
      {bestand && <div class="waarsch" role="status" data-testid="backup-klaar">Back-up gemaakt: {bestand}.</div>}
      <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {!bestand && <button type="button" class="knop" data-testid="backup-maak" onClick={() => void p.api.maakBackup().then((r) => zetBestand(r.bestand))}>Back-up maken</button>}
        <button type="button" class="hoofdknop" data-testid="backup-klaar-knop" onClick={p.onKlaar}>{bestand ? 'Klaar' : 'Overslaan'}</button>
      </div>
    </div>
  );
}
