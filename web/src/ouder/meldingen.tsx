import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { MeldingenStatus, OuderApi } from '../gemeen/ouder-api.ts';

// Pushmeldingen: eerst de uitleg, daarna pas het browserverzoek (BOUWPLAN §7). Zegt de ouder "niet toestaan", dan
// vraagt de browser (iOS) het niet opnieuw: dan blijft er een oranje regel met wat te doen.

/** Een hoge melding die nergens aankwam: de ouder moet weten dat er iets ligt en wat te doen. */
export const NIET_VERSTUURD = 'Deze melding kon niet worden verstuurd: zet meldingen of e-mail aan.';

export function uitlegBij(status: Exclude<MeldingenStatus, 'aan'>): string {
  switch (status) {
    case 'geweigerd':
      return 'Meldingen staan uit op dit apparaat. Je krijgt dan alleen een e-mail. Zet ze aan bij de instellingen van je browser of telefoon, voor deze site.';
    case 'niet-mogelijk':
      return 'Meldingen werken pas als Waarom op je beginscherm staat. Tik op Deel en kies "Zet op beginscherm" (iPhone) of "Toevoegen aan startscherm", en open Waarom daarvandaan.';
    case 'uit':
      return 'Meldingen staan uit op dit apparaat.';
  }
}

export function PushUitleg(p: { api: OuderApi; apparaatNaam: string; onKlaar: () => void }): JSX.Element {
  const [bezig, zetBezig] = useState(false);
  const [uitkomst, zetUitkomst] = useState<MeldingenStatus | null>(null);
  const aanzetten = () => {
    zetBezig(true);
    p.api.zetMeldingenAan(p.apparaatNaam).then(
      (s) => { zetBezig(false); if (s === 'aan') p.onKlaar(); else zetUitkomst(s); },
      () => { zetBezig(false); zetUitkomst('geweigerd'); },
    );
  };
  return (
    <div class="telefoon" data-testid="scherm-push-uitleg">
      <h1>Zo hoor je het als er iets ernstigs is</h1>
      <p class="uitleg">Als Waarom iets ziet waar je naar moet kijken, krijg je een melding op je telefoon. Daar staat alleen in: <b>"Er is iets om naar te kijken bij [naam van je kind]."</b></p>
      <ul class="uitleg" style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <li>Nooit wat je kind zei, en nooit een onderwerp.</li>
        <li>De melding gaat naar alle ouders.</li>
        <li>Op de volgende vraag vraagt je telefoon om toestemming. Kies dan "Toestaan".</li>
      </ul>
      {uitkomst && uitkomst !== 'aan' && <div class="waarsch" role="alert" data-testid="push-oranje">{uitlegBij(uitkomst)}</div>}
      <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {uitkomst === null ? (
          <button type="button" class="hoofdknop" data-testid="push-aan" disabled={bezig} onClick={aanzetten}>Meldingen aanzetten</button>
        ) : (
          <button type="button" class="hoofdknop" data-testid="push-verder" onClick={p.onKlaar}>Verder</button>
        )}
        {uitkomst === null && <button type="button" class="knop" data-testid="push-later" onClick={p.onKlaar}>Later</button>}
      </div>
    </div>
  );
}

/** Oranje regel boven het dashboard als de meldingen op dit apparaat niet werken. */
export function MeldingenRegel(p: { api: OuderApi; ververs: number; rol: string; onAanzetten: () => void }): JSX.Element | null {
  const [status, zetStatus] = useState<MeldingenStatus>('aan');
  useEffect(() => {
    void p.api.meldingenStatus().then(zetStatus, () => undefined);
  }, [p.api, p.ververs]);
  // een verzorger krijgt nooit meldingen of e-mail: de regel en de uitleg zijn dan onzin
  if (status === 'aan' || p.rol === 'verzorger') return null;
  return (
    <div class="waarsch" role="status" data-testid="meldingen-regel" data-status={status} style={{ margin: '8px 16px' }}>
      {uitlegBij(status)}
      {status === 'uit' && (
        <div style={{ marginTop: '8px' }}><button type="button" class="knop" data-testid="meldingen-oplossen" onClick={p.onAanzetten}>Aanzetten</button></div>
      )}
    </div>
  );
}
