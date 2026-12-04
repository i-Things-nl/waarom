import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { OuderApi } from '../gemeen/ouder-api.ts';
import { QrPlaceholder } from './onderdelen.tsx';

/**
 * Een tablet koppelen: koppelcode (QR + tekst), resterende tijd, en wacht tot de tablet de code gebruikt.
 * Gebruikt in de eerste installatie (stap 5) en later vanaf het dashboard. Verloopt de code, dan kan er een nieuwe komen.
 */
export function KoppelBlok(p: { api: OuderApi; kindId: string; naam: string; onGekoppeld?: (apparaat: string) => void }): JSX.Element {
  const [code, zetCode] = useState<{ code: string; verlooptOpMs: number } | null>(null);
  const [apparaat, zetApparaat] = useState<string | null>(null);
  const [verlopen, zetVerlopen] = useState(false);
  const [rest, zetRest] = useState(300);
  const [ronde, zetRonde] = useState(0);

  useEffect(() => {
    let leeft = true;
    zetCode(null);
    zetVerlopen(false);
    void (async () => {
      try {
        const c = await p.api.koppelCode(p.kindId);
        if (!leeft) return;
        zetCode(c);
        const a = await p.api.wachtOpTablet(p.kindId);
        if (!leeft) return;
        zetApparaat(a.apparaat);
        p.onGekoppeld?.(a.apparaat);
      } catch {
        if (leeft) zetVerlopen(true);
      }
    })();
    return () => {
      leeft = false;
    };
    // een nieuwe ronde = een nieuwe code
  }, [p.kindId, ronde]);

  useEffect(() => {
    if (!code) return;
    const tik = () => zetRest(Math.max(0, Math.round((code.verlooptOpMs - Date.now()) / 1000)));
    tik();
    const t = setInterval(tik, 1000);
    return () => clearInterval(t);
  }, [code]);

  const mm = `${Math.floor(rest / 60)}:${String(rest % 60).padStart(2, '0')}`;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }} data-testid="koppelblok">
      <p class="uitleg">Open Waarom op de tablet en scan deze code. Hij werkt 5 minuten en maar één keer.</p>
      {code && !apparaat && !verlopen && (
        <>
          <QrPlaceholder code={code.code} />
          <span class="code" data-testid="koppelcode">{code.code}</span>
          {/* Resterende tijd staat alleen op het ouderscherm; het kind ziet nooit een afteller. */}
          <span class="klein" style={{ textAlign: 'center' }} data-testid="resttijd">Nog {mm}</span>
        </>
      )}
      {verlopen && !apparaat && (
        <div class="waarsch" role="alert" data-testid="koppel-verlopen">
          De code is verlopen. Maak een nieuwe code.
          <div style={{ marginTop: '10px' }}>
            <button type="button" class="knop blauw" data-testid="koppel-nieuw" onClick={() => zetRonde(ronde + 1)}>Nieuwe code</button>
          </div>
        </div>
      )}
      {apparaat && (
        <div class="kaart" role="status" data-testid="gekoppeld">
          <b>Gekoppeld: {apparaat}.</b>
          <span class="uitleg">Dit is de koppeling van {p.naam}. Je kunt apparaten later intrekken op het dashboard.</span>
        </div>
      )}
    </div>
  );
}
