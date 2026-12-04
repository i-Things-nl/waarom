import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { GesprekUitkomst, KindKort, OuderApi } from '../gemeen/ouder-api.ts';
import { tijdTekst } from '../gemeen/ouder-regels.ts';
import { Bovenrij, Slot } from './onderdelen.tsx';

/**
 * Een heel gesprek lezen (overdracht §6.1). Bij 6–8 ziet het kind dat de ouder dit opende; dat staat er ook
 * bij, zodat de ouder het weet voor het lezen begint. Bij 9–11/12+ alleen als het kind het gedeeld heeft:
 * anders weigert de server en staat hier alleen de melding, nooit een stukje inhoud.
 */
export function Gesprek(p: { api: OuderApi; kind: KindKort; id: string; onTerug: () => void }): JSX.Element {
  const [u, zetU] = useState<GesprekUitkomst | 'laden' | 'fout'>('laden');
  useEffect(() => {
    zetU('laden');
    p.api.gesprek(p.kind.id, p.id).then(zetU, () => zetU('fout'));
  }, [p.api, p.kind.id, p.id]);

  return (
    <div class="telefoon" data-testid="scherm-gesprek">
      <Bovenrij onTerug={p.onTerug} tekst={`Gesprek · ${p.kind.bijnaam}`} />
      {u === 'laden' && <div role="status">Laden…</div>}
      {u === 'fout' && <section class="kaart" data-testid="gesprek-fout"><span>Het gesprek kon niet worden geladen. Probeer het straks nog eens.</span></section>}
      {typeof u === 'object' && u.soort === 'niet-gedeeld' && (
        <section class="kaart" data-testid="gesprek-niet-gedeeld"><span>{u.tekst}</span></section>
      )}
      {typeof u === 'object' && u.soort === 'inhoud' && (
        <>
          {u.kindZietDit && (
            <div class="slot" data-testid="gesprek-kind-ziet">
              <Slot />
              <span>{p.kind.bijnaam} ziet in de app dat je dit gesprek hebt gelezen. Zo blijft het eerlijk.</span>
            </div>
          )}
          {!u.kindZietDit && <div class="slot" data-testid="gesprek-kind-ziet-niet"><Slot /><span>{p.kind.bijnaam} ziet niet dat je dit leest.</span></div>}
          <section class="kaart" data-testid="gesprek-beurten" style={{ gap: '14px' }}>
            {u.beurten.map((b, i) => (
              <div key={i} data-rol={b.rol} data-testid={`beurt-${i}`} style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <span class="klein">{b.rol === 'kind' ? p.kind.bijnaam : 'Waarom'} · {tijdTekst(b.tijd)}</span>
                <span style={{ fontSize: '16px', lineHeight: 1.5 }}>{b.tekst}</span>
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
