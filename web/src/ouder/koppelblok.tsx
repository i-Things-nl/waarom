import type { JSX } from 'preact';
import { useContext, useEffect, useState } from 'preact/hooks';
import type { OuderApi } from '../gemeen/ouder-api.ts';
import { Qr } from './onderdelen.tsx';
import { PartnerSleutel } from './privacy.tsx';

/**
 * Een tablet koppelen: koppelcode (QR + tekst), resterende tijd, en wacht tot de tablet de code gebruikt.
 * Gebruikt in de eerste installatie (stap 5) en later vanaf het dashboard. Verloopt de code, dan kan er een nieuwe komen.
 */
export function KoppelBlok(p: { api: OuderApi; kindId: string; naam: string; onGekoppeld?: (apparaat: string) => void }): JSX.Element {
  // Partner: de QR bevat ook een relaiscode R. Zodra de tablet gekoppeld is, zet deze telefoon de sleutels van de
  // tablet (uit S) versleuteld in het relais; de tablet haalt ze op. Zonder dit kan de tablet niets lokaal bewaren.
  const sleutel = useContext(PartnerSleutel);
  const [relaisFout, zetRelaisFout] = useState<'verlopen' | 'geen-sleutel' | 'storing' | null>(null);
  const [relaisKlaar, zetRelaisKlaar] = useState(false);
  const [code, zetCode] = useState<{ code: string; verlooptOpMs: number } | null>(null);
  const [apparaat, zetApparaat] = useState<string | null>(null);
  const [verlopen, zetVerlopen] = useState(false);
  const [rest, zetRest] = useState(300);
  const [ronde, zetRonde] = useState(0);

  useEffect(() => {
    let leeft = true;
    zetCode(null);
    zetVerlopen(false);
    zetRelaisFout(null);
    zetRelaisKlaar(false);
    void (async () => {
      try {
        const c = await p.api.koppelCode(p.kindId);
        if (!leeft) return;
        const r = sleutel?.nieuweRelaiscode();
        zetCode(r ? { ...c, code: `${c.code}${c.code.includes('#') ? '&' : '#'}relais=${r}` } : c);
        const a = await p.api.wachtOpTablet(p.kindId);
        if (!leeft) return;
        zetApparaat(a.apparaat);
        if (sleutel && r) {
          try {
            const gezinId = (await p.api.gezin()).gezinId;
            const u = a.apparaatId ? await sleutel.zetTabletRelais({ gezinId, kindId: p.kindId, apparaatId: a.apparaatId, relaiscode: r }) : 'geen-sleutel';
            if (!leeft) return;
            if (u === 'ok') zetRelaisKlaar(true);
            else zetRelaisFout(u);
          } catch {
            if (leeft) zetRelaisFout('storing');
          }
        }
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
      <p class="uitleg">Scan deze code met de camera van de tablet of telefoon van je kind. Of stuur de link naar dat toestel. De code werkt 5 minuten en maar één keer.</p>
      {code && !apparaat && !verlopen && (
        <>
          <Qr code={code.code} />
          <span class="code" data-testid="koppelcode">{code.code}</span>
          {code.code.startsWith('http') && <DeelLink link={code.code} />}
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
          {relaisKlaar && <span class="klein" data-testid="relais-klaar">De sleutels voor deze tablet staan klaar; de tablet haalt ze zelf op. Houd Waarom op de tablet nog even open.</span>}
          {relaisFout && (
            <div class="waarsch" role="alert" data-testid="relais-fout">
              {relaisFout === 'verlopen'
                ? 'De sleutels voor de tablet konden niet worden klaargezet: het pakket is verlopen of er staat er al een open. Maak over een paar minuten een nieuwe code en koppel de tablet opnieuw.'
                : relaisFout === 'geen-sleutel'
                  ? 'Deze telefoon heeft de herstelkaart niet, dus de tablet krijgt geen sleutels. Typ eerst de herstelkaart in op deze telefoon.'
                  : 'De sleutels voor de tablet konden niet worden klaargezet. Probeer het nog eens met een nieuwe code.'}
              <span class="klein"> Zonder sleutels werkt de tablet wel, maar bewaart hij niets en maakt hij geen back-up.</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * De koppellink sturen in plaats van scannen (handig als het toestel van het kind een telefoon is). Deelmenu
 * van het toestel als dat er is, anders kopiëren. De link is eenmalig en verloopt na 5 minuten.
 */
function DeelLink({ link }: { link: string }): JSX.Element {
  const [klaar, zetKlaar] = useState<string | null>(null);
  const kanDelen = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const deel = async () => {
    try {
      if (kanDelen) {
        await navigator.share({ title: 'Waarom koppelen', url: link });
        zetKlaar(null);
      } else {
        await navigator.clipboard.writeText(link);
        zetKlaar('Gekopieerd. Open de link op het toestel van je kind.');
      }
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return;
      zetKlaar('Dat lukte niet. Scan de code of typ de link over.');
    }
  };
  return (
    <>
      <button type="button" class="knop" style={{ alignSelf: 'center' }} data-testid="koppel-deel" onClick={() => void deel()}>
        {kanDelen ? 'Link sturen' : 'Link kopiëren'}
      </button>
      {klaar && <span class="klein" role="status" style={{ textAlign: 'center' }} data-testid="koppel-deel-klaar">{klaar}</span>}
    </>
  );
}
