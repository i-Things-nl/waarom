import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { EIGEN_KLEUREN, WERELDEN, fixMelding, paletStrikt, textOn } from '../../thema/index.ts';
import type { Aanpassing, Hex, Palet as PaletType, Wereld } from '../../thema/index.ts';
import type { AntwoordMeta, Leeftijdsgroep } from '../gemeen/api.ts';
import { Chevron, ChevronRechts, Loep, Meter, Microfoon, Monitor, Mensen, Oog, Palet, Potlood, Speaker, Stop, Terugpijl, Vink, Vraagteken, Waarschuwing } from './iconen.tsx';
import { T, vasteTekst } from './teksten.ts';
import { crisisRegels } from './vast-teksten.ts';
import type { VasteReden } from '../gemeen/api.ts';

const TerugKnop = (p: { onClick: () => void; label?: string }) => (
  <button type="button" class="terug" data-testid="terug" aria-label={p.label ?? 'Terug'} onClick={p.onClick}>
    <Chevron />
  </button>
);

export function Intro(p: { onLuister: () => void; onKlaar: () => void }): JSX.Element {
  return (
    <div class="scherm intro" data-testid="scherm-intro">
      <div class="sym">
        <span class="h1" /><span class="h2" />
        <span class="k"><Vraagteken grootte={130} dikte={1.8} /></span>
      </div>
      <div class="tekstkant">
        <h1>{T.intro.kop}</h1>
        {[Monitor, Waarschuwing, Mensen].map((Ico, i) => (
          <div class="regel" key={i}>
            <span style={{ color: '#fde68a', display: 'flex' }}><Ico /></span>
            {T.intro.regels[i]}
          </div>
        ))}
        <div class="knoppen">
          <button type="button" data-testid="intro-luister" style={{ background: '#333254', color: '#fff' }} onClick={p.onLuister}>
            <Speaker grootte={48} />{T.intro.luister}
          </button>
          <button type="button" data-testid="intro-snap" style={{ background: '#ff8a3d', color: '#16181d', padding: '0 56px', fontSize: '30px' }} onClick={p.onKlaar}>
            {T.intro.snap}<ChevronRechts />
          </button>
        </div>
        <p style={{ margin: 0, fontSize: '20px', fontWeight: 700, opacity: 0.8 }}>{T.intro.voet}</p>
      </div>
    </div>
  );
}

export function IkHoorde(p: { vraag: string; smalCrisis: boolean; onJa: () => void; onNogEens: () => void }): JSX.Element {
  return (
    <div class="hoorde" data-testid="scherm-ikhoorde">
      <div class="kaart">
        <span class="klein">{T.hoorde.kop}</span>
        <span class="groot" data-testid="gehoorde-vraag">“{p.vraag}”</span>
      </div>
      {p.smalCrisis && <p class="rustig" data-testid="hoorde-kindertelefoon">{T.hoorde.kindertelefoon}</p>}
      <div class="twee">
        <button type="button" class="knop prim" data-testid="ja" onClick={p.onJa}><Vink grootte={48} />{T.hoorde.ja}</button>
        <button type="button" class="knop rand" data-testid="nog-eens-hoorde" onClick={p.onNogEens}><Terugpijl grootte={44} />{T.hoorde.nogEens}</button>
      </div>
    </div>
  );
}

export interface AntwoordProps {
  vraag: string;
  zinnen: string[];
  meta: AntwoordMeta | null;
  voorlezen: boolean;
  langzaam: boolean;
  hoe: boolean;
  over: number;
  leeftijd: Leeftijdsgroep;
  onNogEensOfStop: () => void;
  onLangzamer: () => void;
  onHoe: () => void;
  onNieuw: () => void;
  onAfronden: () => void;
}

/** De server stuurt lege velden mee als er niets te zeggen is: die tonen we niet. */
function heeftHoe(m: AntwoordMeta | null): m is AntwoordMeta {
  return !!m && [m.hoeWeetJeDat.wie, m.hoeWeetJeDat.hoe, m.hoeWeetJeDat.anderen].some((t) => t.trim() !== '');
}

export function Antwoord(p: AntwoordProps): JSX.Element {
  const pil = p.voorlezen ? (p.langzaam ? T.voorlezen.langzaam : T.voorlezen.aan) : T.voorlezen.klaar;
  return (
    <div class="antwoord" data-testid="scherm-antwoord" data-voorlezen={p.voorlezen ? 'ja' : 'nee'}>
      {!p.hoe && (
        <div class="kaart">
          <div class="kop-rij">
            <span class="jijvroeg">Jij vroeg: {p.vraag}</span>
            <span class="spraakpil" data-testid="spraakpil"><Speaker grootte={26} dikte={2.2} />{pil}</span>
          </div>
          <p class="tekst" data-testid="antwoord-tekst">{p.zinnen.join(' ')}</p>
          {p.meta && p.meta.leervraag.trim() !== '' && <div class="leervraag" data-testid="leervraag">{p.meta.leervraag}</div>}
        </div>
      )}
      {p.hoe && heeftHoe(p.meta) && (
        <div class="kaart" data-testid="hoe-kaart" style={{ gap: '16px' }}>
          <span style={{ fontSize: '32px', fontWeight: 900 }}>{T.hoeWeetJeDat.kop}</span>
          <div class="hwjd">
            {p.meta.hoeWeetJeDat.wie.trim() !== '' && <div class="zacht"><b>{T.hoeWeetJeDat.wie}</b><span>{p.meta.hoeWeetJeDat.wie}</span></div>}
            {p.meta.hoeWeetJeDat.hoe.trim() !== '' && <div class="zacht"><b>{T.hoeWeetJeDat.hoe}</b><span>{p.meta.hoeWeetJeDat.hoe}</span></div>}
            {p.meta.hoeWeetJeDat.anderen.trim() !== '' && <div class="zacht"><b>{T.hoeWeetJeDat.anderen}</b><span>{p.meta.hoeWeetJeDat.anderen}</span></div>}
          </div>
          <span class="voet">{T.hoeWeetJeDat.voet}</span>
        </div>
      )}
      <div class="rij">
        <button type="button" class="knop" data-testid={p.voorlezen ? 'stop' : 'nog-eens'} onClick={p.onNogEensOfStop}>
          {p.voorlezen ? <Stop /> : <Terugpijl />}
          {p.voorlezen ? T.knoppen.stop : T.knoppen.nogEens}
        </button>
        <button type="button" class={p.langzaam ? 'knop aan' : 'knop'} data-testid="langzamer" aria-pressed={p.langzaam} onClick={p.onLangzamer}>
          <Meter />{T.knoppen.langzamer}
        </button>
        {heeftHoe(p.meta) && (
          <button type="button" class={p.hoe ? 'knop aan' : 'knop'} data-testid="hoe-knop" aria-pressed={p.hoe} onClick={p.onHoe}>
            <Loep />{T.knoppen.hoe}
          </button>
        )}
        {p.over > 0 ? (
          <button type="button" class="knop breed" data-testid="nieuwe-vraag" style={{ background: 'var(--w-btn)', color: 'var(--w-btn-text)' }} onClick={p.onNieuw}>
            <Microfoon grootte={40} dikte={2.2} />{T.knoppen.nieuw}
          </button>
        ) : (
          <button type="button" class="knop breed" data-testid="klaar-voor-vandaag" style={{ background: 'var(--w-btn)', color: 'var(--w-btn-text)' }} onClick={p.onAfronden}>
            <Vink grootte={40} dikte={2.4} />{T.knoppen.klaar}
          </button>
        )}
      </div>
    </div>
  );
}

/** Profiel 3–5: scherm voor twee met een tip voor de ouder. Niets hoeft gelezen te worden. */
export function Samen(p: AntwoordProps): JSX.Element {
  const tip = p.meta?.tipVoorOuder;
  return (
    <div class="samen" data-testid="scherm-samen">
      <div class="balkrij">
        <div class="pil">
          <Mensen grootte={34} />
          <span class="merk">{T.samen.naam}</span>
          <span class="label" data-testid="label-computer">{T.label}</span>
        </div>
        <div class="bolrij" role="img" aria-label={p.over === 1 ? 'Nog 1 vraag' : `Nog ${p.over} vragen`} data-testid="bolletjes" data-over={p.over}>
          {Array.from({ length: Math.min(p.over + 0, 10) }, (_, i) => <span key={i} class="bol" style={{ background: 'var(--w-btn)' }} />)}
        </div>
      </div>
      <div class="kaart">
        <div class="plaatje" aria-hidden="true"><Vraagteken grootte={140} dikte={1.4} /></div>
        <div class="antw">
          <span class="vr">{p.vraag}</span>
          <p data-testid="antwoord-tekst">{p.zinnen.join(' ')}</p>
        </div>
      </div>
      {tip && (
        <div class="tip" data-testid="tip-ouder">
          <span style={{ display: 'flex', marginTop: '2px' }}><Waarschuwing grootte={30} /></span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <b>{T.samen.tip}</b>
            <span>{tip}</span>
          </div>
        </div>
      )}
      <div class="onder">
        <button type="button" class="knop" data-testid={p.voorlezen ? 'stop' : 'nog-eens'} style={{ width: '150px', background: '#fff', color: '#16181d' }} onClick={p.onNogEensOfStop}>
          {p.voorlezen ? <Stop grootte={60} /> : <Terugpijl grootte={60} />}{p.voorlezen ? T.knoppen.stop : T.knoppen.nogEens}
        </button>
        {p.over > 0 ? (
          <button type="button" class="knop prim" data-testid="nieuwe-vraag" style={{ width: '190px' }} onClick={p.onNieuw}>
            <Microfoon grootte={70} />{T.knoppen.vraag}
          </button>
        ) : (
          <button type="button" class="knop prim" data-testid="klaar-voor-vandaag" style={{ width: '190px' }} onClick={p.onAfronden}>
            <Vink grootte={60} />{T.knoppen.klaar}
          </button>
        )}
      </div>
    </div>
  );
}

export function Werelden(p: {
  favorieten: string[];
  eigen: Partial<Record<string, Aanpassing>>;
  onToggle: (id: Wereld['id']) => void;
  onEigen: () => void;
  /** naar "Kies je stem"; ontbreekt als de server geen stemmen heeft */
  onStem?: () => void;
  onKlaar: () => void;
}): JSX.Element {
  return (
    <div class="scherm vol" data-testid="scherm-werelden">
      <div class="kop-rij2">
        <TerugKnop onClick={p.onKlaar} label="Terug" />
        <div>
          <h1 class="kop">{T.werelden.kop}</h1>
          <p>{T.werelden.uitleg}</p>
        </div>
      </div>
      <div class="wraster">
        {WERELDEN.map((w) => {
          const pal = paletStrikt(w, p.eigen[w.id]);
          const gekozen = p.favorieten.includes(w.id);
          return (
            <button key={w.id} type="button" class={gekozen ? 'wkaart gekozen' : 'wkaart'} data-testid={`wereld-${w.id}`} aria-pressed={gekozen} aria-label={`${w.naam}${gekozen ? ', gekozen' : ''}`} onClick={() => p.onToggle(w.id)}>
              <span class="wvoorbeeld" style={{ background: pal.sky }}>
                <span style={{ position: 'absolute', left: '50%', top: '50%', width: '70px', height: '70px', margin: '-35px 0 0 -35px', borderRadius: '50%', background: pal.btn, boxShadow: `0 0 0 12px ${pal.glow}` }} />
                <span style={{ position: 'absolute', left: '18px', bottom: '-26px', width: '90px', height: '90px', borderRadius: '50%', background: pal.deco, opacity: 0.7 }} />
              </span>
              <span class="wnaam">{w.naam}{gekozen && <span class="vink"><Vink grootte={30} dikte={3} /></span>}</span>
            </button>
          );
        })}
      </div>
      <div class="onderrij">
        {p.onStem && <button type="button" class="knop" data-testid="naar-stemmen" onClick={p.onStem}><Speaker grootte={34} />{T.werelden.stem}</button>}
        <button type="button" class="knop" data-testid="eigen-kleuren" onClick={p.onEigen}><Palet />{T.werelden.eigen}</button>
        <button type="button" class="knop prim" data-testid="werelden-klaar" onClick={p.onKlaar}>{T.werelden.klaar}</button>
      </div>
    </div>
  );
}

/** Het kind kiest zelf een voorleesstem; tikken = kiezen en meteen horen. */
export function Stemmen(p: {
  opties: { waarde: string; titel: string; uitleg: string }[];
  gekozen: string;
  speelt: string | null;
  onKies: (stem: string) => void;
  onKlaar: () => void;
}): JSX.Element {
  return (
    <div class="scherm vol" data-testid="scherm-stemmen">
      <div class="kop-rij2">
        <TerugKnop onClick={p.onKlaar} label="Terug" />
        <div>
          <h1 class="kop">{T.stemmen.kop}</h1>
          <p>{T.stemmen.uitleg}</p>
        </div>
      </div>
      <div class="sraster" role="radiogroup" aria-label={T.stemmen.kop}>
        {p.opties.map((o) => {
          const gekozen = o.waarde === p.gekozen;
          const soort = o.uitleg.toLowerCase().startsWith('vrouw') ? T.stemmen.vrouw : T.stemmen.man;
          return (
            <button key={o.waarde} type="button" role="radio" aria-checked={gekozen} class={gekozen ? 'skaart gekozen' : 'skaart'} data-testid={`kind-stem-${o.waarde}`} aria-busy={p.speelt === o.waarde} aria-label={`${o.titel}, ${soort}${gekozen ? ', gekozen' : ''}`} onClick={() => p.onKies(o.waarde)}>
              <span class="sicoon"><Speaker grootte={34} /></span>
              <span class="snaam">{o.titel}<small>{soort}</small></span>
              {gekozen && <span class="vink"><Vink grootte={28} dikte={3} /></span>}
            </button>
          );
        })}
      </div>
      <div class="onderrij">
        <button type="button" class="knop prim" data-testid="stemmen-klaar" onClick={p.onKlaar}>{T.stemmen.klaar}</button>
      </div>
    </div>
  );
}

export function Kleuren(p: {
  wereld: Wereld;
  naam: string;
  eigen: Aanpassing | undefined;
  palet: PaletType;
  onKies: (sleutel: keyof Aanpassing, hex: Hex) => void;
  onReset: () => void;
  onTerug: () => void;
  onKlaar: () => void;
}): JSX.Element {
  const rijen: { titel: string; sleutel: keyof Aanpassing; basis: Hex; lijst: readonly Hex[] }[] = [
    { titel: T.kleuren.rijen.lucht, sleutel: 'sky', basis: p.wereld.sky, lijst: EIGEN_KLEUREN.lucht },
    { titel: T.kleuren.rijen.knop, sleutel: 'btn', basis: p.wereld.btn, lijst: EIGEN_KLEUREN.knop },
    { titel: T.kleuren.rijen.glans, sleutel: 'glow', basis: p.wereld.glow, lijst: EIGEN_KLEUREN.glans },
  ];
  const melding = fixMelding(p.palet);
  return (
    <div class="scherm vol" data-testid="scherm-kleuren">
      <div class="kop-rij2">
        <TerugKnop onClick={p.onTerug} label="Terug naar werelden" />
        <div style={{ flex: 1 }}>
          <h1 class="kop">{T.kleuren.kop}</h1>
          <p>Voor de wereld {p.naam}. Kies wat jij mooi vindt.</p>
        </div>
        <button type="button" class="knop rand" data-testid="kleuren-reset" style={{ height: '112px', padding: '0 26px', background: 'transparent', color: 'var(--w-text)', borderColor: 'var(--w-text)', borderRadius: '24px', fontSize: '22px' }} onClick={p.onReset}>{T.kleuren.reset}</button>
        <button type="button" class="knop prim" data-testid="kleuren-klaar" style={{ height: '112px', padding: '0 44px', fontSize: '28px' }} onClick={p.onKlaar}>{T.werelden.klaar}</button>
      </div>
      <div class="kleuren-wrap">
        <div>
          <div class="voorbeeld">
            <span class="rondje"><Microfoon grootte={64} /></span>
            <span style={{ fontSize: '26px', fontWeight: 900, color: 'var(--w-text)' }}>{T.mic.klaar}</span>
          </div>
          {melding && <p class="fixmelding" data-testid="fix-melding">{melding}</p>}
        </div>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {rijen.map((r) => {
            const gekozen = (p.eigen?.[r.sleutel] ?? r.basis).toLowerCase();
            return (
              <div class="krij" key={r.sleutel}>
                <h2>{r.titel}</h2>
                <div class="vlakken">
                  {[r.basis, ...r.lijst].map((h) => {
                    const aan = h.toLowerCase() === gekozen;
                    return (
                      <button key={`${r.sleutel}${h}`} type="button" class={aan ? 'vlak gekozen' : 'vlak'} data-testid={`vlak-${r.sleutel}-${h.slice(1)}`} aria-pressed={aan} aria-label={`${r.titel} kleur ${h}`} onClick={() => p.onKies(r.sleutel, h)}>
                        <i style={{ background: h, borderColor: h }}>{aan && <span style={{ color: textOn(h), display: 'flex' }}><Vink grootte={40} dikte={3} /></span>}</i>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** "Jij bepaalt" (9–11/12+): het laatste gesprek wel of niet met de ouders delen. Privé is de standaard. */
function DeelBlok(p: { ouders: string; gedeeld: boolean; onDeel: (aan: boolean) => Promise<void> }): JSX.Element {
  const [bezig, zetBezig] = useState(false);
  const [fout, zetFout] = useState(false);
  const wissel = () => {
    zetBezig(true);
    zetFout(false);
    p.onDeel(!p.gedeeld).then(() => zetBezig(false), () => { zetBezig(false); zetFout(true); });
  };
  const naam = p.ouders.charAt(0).toUpperCase() + p.ouders.slice(1);
  return (
    <div data-testid="deel-blok" data-gedeeld={p.gedeeld ? 'ja' : 'nee'}>
      {fout && <p class="wis-melding" data-testid="deel-fout">{T.deel.fout}</p>}
      <button type="button" class={p.gedeeld ? 'knop prim wis-tegel' : 'knop rand wis-tegel'} data-testid="deel-tegel" aria-pressed={p.gedeeld} disabled={bezig} style={{ height: '112px', padding: '0 28px', fontSize: '24px' }} onClick={wissel}>
        {p.gedeeld ? T.deel.aan.replace('Papa en mama', naam) : T.deel.uit.replace('papa en mama', p.ouders)}
      </button>
      <span class="klein-uitleg" data-testid="deel-uitleg">{p.gedeeld ? T.deel.uitleg : T.deel.uitlegUit}</span>
    </div>
  );
}

type WisStap = 'rust' | 'vraag' | 'bezig' | 'klaar' | 'fout';

/** "Wis mijn gesprekken" (vanaf 6–8): altijd met bevestiging, en eerlijk over wat de ouders wel en niet zien. */
function WisBlok(p: { onWis: () => Promise<void> }): JSX.Element {
  const [stap, zetStap] = useState<WisStap>('rust');
  const wis = () => {
    zetStap('bezig');
    p.onWis().then(() => zetStap('klaar'), () => zetStap('fout'));
  };
  const knopStijl = { height: '112px', padding: '0 40px', fontSize: '26px' } as const;
  const vraagt = stap === 'vraag' || stap === 'bezig';
  return (
    <div data-testid="wis-blok" data-stap={stap}>
      {(stap === 'rust' || stap === 'vraag' || stap === 'bezig' || stap === 'fout') && (
        <>
          {stap === 'fout' && <p class="wis-melding" data-testid="wis-fout">{T.wis.fout}</p>}
          <button type="button" class="knop rand wis-tegel" data-testid="wis-tegel" style={knopStijl} onClick={() => zetStap('vraag')}>{T.wis.tegel}</button>
        </>
      )}
      {stap === 'klaar' && <p class="wis-melding" data-testid="wis-klaar"><b>{T.wis.klaar}</b></p>}
      {/* de bevestiging ligt over het scherm: de indeling eronder verschuift niet en de hulplijn blijft in beeld */}
      {vraagt && (
        <div class="wis-modaal" role="dialog" aria-modal="true" aria-label={T.wis.tegel}>
          <div class="kaart wis-kaart">
            <p data-testid="wis-vraag"><b>{T.wis.vraag}</b></p>
            <p>{T.wis.ouders}</p>
            <div style={{ display: 'flex', gap: '20px' }}>
              <button type="button" class="knop prim" data-testid="wis-ja" disabled={stap === 'bezig'} style={knopStijl} onClick={wis}>{T.wis.ja}</button>
              <button type="button" class="knop rand" data-testid="wis-nee" disabled={stap === 'bezig'} style={knopStijl} onClick={() => zetStap('rust')}>{T.wis.nee}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function Ouders(p: { leeftijd: Leeftijdsgroep; ouders: string; ouderLeesMelding?: boolean; gedeeld: boolean; onTerug: () => void; onLeesVoor: () => void; onWis: () => Promise<void>; onDeel: (aan: boolean) => Promise<void>}): JSX.Element {
  const jong = p.leeftijd === '3-5';
  const groot = p.leeftijd === '9-11' || p.leeftijd === '12+';
  const kop = `Wat zien ${p.ouders}?`;
  return (
    <div class="scherm vol" data-testid="scherm-ouders" data-variant={jong ? '3-5' : groot ? '9+' : '6-8'}>
      {/* Past het scherm niet, dan scrolt dit deel; het Kindertelefoon-blok eronder blijft altijd in beeld. */}
      <div class="oscroll" data-testid="ouders-scroll">
      <div class="kop-rij2">
        <TerugKnop onClick={p.onTerug} />
        <h1 class="kop" style={{ flex: 1 }}>{kop}</h1>
        <button type="button" class="knop prim" data-testid="lees-voor" style={{ flexDirection: 'row', height: '112px', padding: '0 34px', fontSize: '26px', gap: '14px' }} onClick={p.onLeesVoor}><Speaker />{T.ouders.lees}</button>
      </div>
      {jong ? (
        <div class="oraster" style={{ gridTemplateColumns: '1fr' }}>
          <div class="kaart"><b class="t">{p.ouders.charAt(0).toUpperCase() + p.ouders.slice(1)} lezen mee wat je vraagt.</b></div>
        </div>
      ) : (
        <div class="oraster">
          <div class="kaart">
            <span class="t">{T.ouders.wel}</span>
            <p>Waar je vragen over gaan, zoals ruimte of dieren.</p>
            {!groot && p.ouderLeesMelding !== false && <p>Een korte samenvatting van je gesprek.</p>}
            <p>Hoeveel vragen je stelt.</p>
          </div>
          <div class="kolom">
            {groot ? (
              <div class="kaart">
                <span class="t">{T.ouders.niet}</span>
                <p>Je gesprekken. Alleen als jij ze laat lezen.</p>
              </div>
            ) : p.ouderLeesMelding === false ? (
              <div class="kaart" data-testid="ouders-lezen-eerlijk">
                <span class="t">{p.ouders.charAt(0).toUpperCase() + p.ouders.slice(1)} kunnen je hele gesprekken lezen.</span>
              </div>
            ) : (
              <div class="kaart">
                <span class="t">{T.ouders.gesprek}</span>
                <p>{T.ouders.gesprekUitleg}</p>
                <span class="chip zacht"><Oog grootte={34} dikte={2.2} />{T.ouders.voorbeeld}</span>
              </div>
            )}
            {!groot && <WisBlok onWis={p.onWis} />}
          </div>
        </div>
      )}
      {groot && (
        <div class="oraster" data-testid="jij-bepaalt">
          <DeelBlok ouders={p.ouders} gedeeld={p.gedeeld} onDeel={p.onDeel} />
          <WisBlok onWis={p.onWis} />
        </div>
      )}
      </div>
      <div class="obrede" data-testid="zorg-uitleg">
        <p>{groot ? 'Vertel je iets heel verdrietigs of engs? Dan krijgen je ouders een berichtje, zonder jouw woorden. Zo kunnen ze je helpen.' : `Vertel je iets heel verdrietigs of engs? Dan krijgen ${p.ouders} een berichtje, zodat ze je kunnen helpen.`}</p>
        <div class="kt" data-testid="kindertelefoon">
          <span class="a">{T.ouders.kindertelefoon.vraag}</span>
          <span class="n">{T.ouders.kindertelefoon.nummer}</span>
          <span class="c">{T.ouders.kindertelefoon.klein}</span>
        </div>
      </div>
    </div>
  );
}

export function Afgerond(p: { budget: number; ouders: string; onderwerpen: string[]; opdracht: string; onTotMorgen: () => void }): JSX.Element {
  return (
    <div class="scherm midden" data-testid="scherm-afgerond">
      <div class="bol-rij" role="img" aria-label="Alle vragen van vandaag zijn gebruikt">
        {Array.from({ length: Math.min(p.budget, 10) }, (_, i) => <span key={i} class="bol leeg" style={{ opacity: 1, borderColor: 'var(--w-btn)', width: '34px', height: '34px' }} />)}
      </div>
      <h1>{T.klaar.kop}</h1>
      {p.onderwerpen.length > 0 && (
        <div class="labels">
          <span>{T.klaar.over}</span>
          {p.onderwerpen.slice(0, 3).map((o) => <span class="lab" key={o}>{o}</span>)}
        </div>
      )}
      <div class="opdracht" data-testid="opdracht">
        <span class="ico"><Potlood /></span>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <span class="a">{T.klaar.doen}</span>
          <span class="b">{p.opdracht}</span>
        </div>
      </div>
      <div class="afsluit">
        <button type="button" class="knop prim" data-testid="tot-morgen" onClick={p.onTotMorgen}><Vink grootte={46} dikte={2.6} />{T.klaar.knop}</button>
        <span>Morgen kun je weer {p.budget === 1 ? '1 vraag' : `${p.budget} vragen`} stellen. Meer vragen? Dat beslissen {p.ouders}.</span>
        <span style={{ fontSize: '20px', fontWeight: 700 }} data-testid="klaar-kindertelefoon">{T.klaar.kindertelefoon}</span>
      </div>
    </div>
  );
}

/** `tekst` komt van de server en is compleet (met hulplijn); alleen zonder die tekst staat hier de eigen terugval met Kindertelefoon-blok. */
export function Vast(p: { reden: VasteReden; ouders: string; vanaf: string | undefined; tekst: string | undefined; onTerug: () => void }): JSX.Element {
  return (
    <div class="scherm midden vastscherm" data-testid="scherm-vast" data-reden={p.reden} style={{ justifyContent: 'center' }}>
      <div class="kaart vastkaart">
        <p data-testid="vast-tekst">{p.tekst ?? vasteTekst(p.reden, p.ouders, p.vanaf)}</p>
      </div>
      {p.reden !== 'storing' && p.reden !== 'buiten-tijden' && (
        <button type="button" class="knop prim" data-testid="vast-terug" style={{ height: '120px', padding: '0 56px', fontSize: '30px' }} onClick={p.onTerug}>Verder</button>
      )}
      {p.tekst === undefined && p.reden !== 'hulplijn' && (
        <div class="kt" style={{ color: 'var(--w-text)' }}>
          <span class="a">{T.ouders.kindertelefoon.vraag}</span>
          <span class="n">{T.ouders.kindertelefoon.nummer}</span>
        </div>
      )}
    </div>
  );
}

/** Scherm voor een tablet die nog niet is gekoppeld: alleen tekst voor het kind, de ouder koppelt via de koppellink. */
export function Koppelen(p: { reden: 'geen' | 'ongeldig' | 'verlopen' | 'token-verlopen' | 'storing'; onOpnieuw: () => void }): JSX.Element {
  return (
    <div class="scherm midden vastscherm" data-testid="scherm-koppelen" data-reden={p.reden} style={{ justifyContent: 'center' }}>
      <div class="kaart vastkaart">
        <p data-testid="koppel-tekst">{T.koppelen[p.reden]}</p>
      </div>
      {/* ook een losgekoppelde tablet laat het nummer zien */}
      <div class="kt" data-testid="kindertelefoon" style={{ color: 'var(--w-text)' }}>
        <span class="a">{T.ouders.kindertelefoon.vraag}</span>
        <span class="n">{T.ouders.kindertelefoon.nummer}</span>
      </div>
      {p.reden === 'storing' && (
        <button type="button" class="knop prim" data-testid="koppel-opnieuw" style={{ height: '120px', padding: '0 56px', fontSize: '30px' }} onClick={p.onOpnieuw}>{T.koppelen.opnieuw}</button>
      )}
    </div>
  );
}

/** Crisisscherm: vaste tekst, nooit AI, geen "Nieuwe vraag", sluit nooit vanzelf (overdracht §4.3). */
export function Crisis(p: { jong: boolean; tekst: string | null; onTerug: () => void; onLeesVoor: () => void }): JSX.Element {
  // Servertekst is compleet (met Kindertelefoon/113/112); zonder die tekst de eigen vaste tekst met het eigen blok.
  const regels = crisisRegels(p.tekst, p.jong);
  return (
    <div class="scherm midden crisis" data-testid="scherm-crisis" style={{ justifyContent: 'center' }}>
      <div class="kaart vastkaart" style={{ width: 'min(960px, calc(100% - 64px))', alignItems: 'flex-start', textAlign: 'left' }}>
        <div data-testid="crisis-tekst" data-bron={p.tekst?.trim() ? 'server' : 'vast'} style={{ display: 'contents' }}>
          {regels.map((r, i) => <p key={`${i}${r}`} style={i === 0 ? { fontSize: '40px', fontWeight: 900 } : undefined}>{r}</p>)}
        </div>
      </div>
      <div style={{ display: 'flex', gap: '20px' }}>
        <button type="button" class="knop prim" data-testid="crisis-lees-voor" style={{ flexDirection: 'row', height: '112px', padding: '0 40px', gap: '14px', fontSize: '26px' }} onClick={p.onLeesVoor}><Speaker />{T.ouders.lees}</button>
        <button type="button" class="knop" data-testid="crisis-terug" style={{ height: '112px', width: '112px' }} aria-label="Terug" onClick={p.onTerug}><Chevron /></button>
      </div>
    </div>
  );
}
