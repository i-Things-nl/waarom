import type { JSX } from 'preact';
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'preact/hooks';
import { WERELDEN, paletNaarCssVars, paletStrikt } from '../../thema/index.ts';
import { NietGekoppeld } from '../gemeen/api.ts';
import { kindTijd } from './tijd.ts';
import type { KindApi, VraagUitkomst } from '../gemeen/api.ts';
import type { Opname, Spraak } from '../gemeen/spraak.ts';
import { Decoratie } from './decoratie.tsx';
import { Bovenbalk, MicKnop } from './onderdelen.tsx';
import { Afgerond, Antwoord, Crisis, IkHoorde, Intro, Kleuren, Koppelen, Ouders, Samen, Stemmen, Vast, Werelden } from './schermen.tsx';
import { BEGINSTAAT, verwerk } from './staat.ts';
import { T } from './teksten.ts';
import { crisisRegels, voorleesRegels } from './vast-teksten.ts';
import './kind.css';

export interface KindAppProps {
  api: KindApi;
  spraak: Spraak;
}

/**
 * Kind-app: één pagina. Alle schermwissels lopen via de staat (staat.ts); er is geen router,
 * geen hash en geen history-gebruik (iOS vraagt anders opnieuw om microfoontoestemming).
 */
export function KindApp({ api, spraak }: KindAppProps): JSX.Element {
  const [s, dispatch] = useReducer(verwerk, BEGINSTAAT);
  // De lopende start: een snelle tweede tik wacht erop, zodat er nooit een opname achterblijft.
  const opname = useRef<Promise<Opname | null> | null>(null);
  const afgebroken = useRef(false);
  /** telt vragen: een late meta van een eerdere vraag mag een nieuw antwoord niet overschrijven */
  const vraagNr = useRef(0);
  const eerste = useRef(true);
  const langzaamRef = useRef(false);
  langzaamRef.current = s.langzaam;
  const leesCrisisRef = useRef<(tekst: string | null, jong: boolean) => void>(() => undefined);
  const leeftijdRef = useRef(s.leeftijd);
  leeftijdRef.current = s.leeftijd;
  /** voorlezen met een vaste melding bij 3–5 als het niet lukt (de tekst staat nog in beeld, maar 3–5 leest niet zelf) */
  const lees = useCallback(
    (zin: string, langzaam: boolean) =>
      spraak.leesVoor(zin, { langzaam }).catch(() => {
        if (leeftijdRef.current === '3-5') dispatch({ t: 'voorleesFout' });
      }),
    [spraak],
  );
  /** de crisistekst regel voor regel: de wachtrij houdt de volgorde en /zin weigert een zin boven 400 tekens */
  const leesCrisis = (tekst: string | null, jong: boolean) => {
    for (const regel of voorleesRegels(crisisRegels(tekst, jong), jong)) void lees(regel, false);
  };
  leesCrisisRef.current = leesCrisis;

  // Laden. Eerst een eventuele koppelcode uit `#koppel=<code>`: eenmalig lezen en meteen uit de adresbalk halen
  // (replaceState, geen herlaad: de microfoontoestemming blijft staan). Daarna het profiel; zonder token het koppelscherm.
  const [laadPoging, zetLaadPoging] = useState(0);
  const [bekekenFout, zetBekekenFout] = useState(false);
  const [stemSpeelt, zetStemSpeelt] = useState<string | null>(null);
  /** Kiezen = bewaren op de server en daarna een voorbeeldzin in die stem (de server leest met de bewaarde stem voor). */
  const kiesStem = (stem: string) => {
    dispatch({ t: 'kiesStem', stem });
    zetStemSpeelt(stem);
    void api
      .bewaarStem(stem)
      .then(() => spraak.leesVoor(T.stemmen.voorbeeld, { langzaam: false }))
      .catch(() => undefined)
      .finally(() => zetStemSpeelt((x) => (x === stem ? null : x)));
  };
  // De melding "ik kan niet voorlezen" blijft kort staan en is nooit een blokkade (.voorlees-fout heeft pointer-events: none).
  useEffect(() => {
    if (!s.voorleesFout) return;
    const t = setTimeout(() => dispatch({ t: 'voorleesFoutWeg' }), 8000);
    return () => clearTimeout(t);
  }, [s.voorleesFout]);
  useEffect(() => {
    let weg = false;
    const laad = () =>
      api.profiel().then(
        (profiel) => !weg && dispatch({ t: 'profiel', profiel }),
        (e: unknown) => !weg && dispatch(e instanceof NietGekoppeld ? { t: 'nietGekoppeld', reden: e.reden } : { t: 'vast', reden: 'storing' }),
      );
    // `#koppel=<code>` of, in Partner, `#koppel=<code>&relais=<R>` (R is de code voor de sleutels van de tablet)
    const hash = new URLSearchParams(location.hash.slice(1));
    const code = hash.get('koppel');
    const relais = hash.get('relais') ?? undefined;
    if (code) {
      history.replaceState(null, '', location.pathname + location.search);
      void api.koppel(code, relais).then(
        (r) => (r.ok ? laad() : !weg && dispatch({ t: 'nietGekoppeld', reden: r.reden })),
        () => !weg && dispatch({ t: 'nietGekoppeld', reden: 'storing' }),
      );
    } else {
      void laad();
    }
    return () => {
      weg = true;
    };
  }, [api, laadPoging]);

  // Staat de tablet dicht (dagbudget op, buiten de tijden), dan kijkt hij elke minuut en bij terugkomen of een
  // ouder intussen iets veranderde. Een fout negeren we: de volgende keer weer.
  const wachtOpOuder = s.scherm === 'afgerond' || (s.scherm === 'vast' && (s.vast?.reden === 'budget-op' || s.vast?.reden === 'buiten-tijden'));
  useEffect(() => {
    if (!wachtOpOuder) return;
    let weg = false;
    const kijk = () => {
      if (document.hidden) return;
      api.profiel().then((profiel) => !weg && dispatch({ t: 'ververs', profiel }), () => undefined);
    };
    const t = setInterval(kijk, 60_000);
    document.addEventListener('visibilitychange', kijk);
    return () => {
      weg = true;
      clearInterval(t);
      document.removeEventListener('visibilitychange', kijk);
    };
  }, [api, wachtOpOuder]);

  const wereld = WERELDEN.find((w) => w.id === s.actief) ?? WERELDEN[0]!;
  const palet = useMemo(() => paletStrikt(wereld, s.eigen[s.actief]), [wereld, s.eigen, s.actief]);

  // Thema bewaren (per kind, server en lokaal) zodra het verandert; niet bij het eerste laden.
  useEffect(() => {
    if (!s.profiel) return;
    if (eerste.current) {
      eerste.current = false;
      return;
    }
    void api.bewaarThema({ favorieteWerelden: s.favorieten, actieveWereld: s.actief, eigenKleuren: s.eigen });
  }, [api, s.favorieten, s.actief, s.eigen, s.profiel]);

  const leesVoorAlles = useCallback(
    async (zinnen: string[], langzaam: boolean) => {
      afgebroken.current = false;
      dispatch({ t: 'voorlezen', aan: true });
      // Alles in één keer in de wachtrij: de volgende zin wordt opgehaald terwijl de vorige speelt.
      await Promise.all(zinnen.map((z) => lees(z, langzaam)));
      dispatch({ t: 'voorlezen', aan: false });
    },
    [lees],
  );

  const stelVraag = useCallback(
    async (tekst: string) => {
      const nr = ++vraagNr.current;
      dispatch({ t: 'denk' });
      const uit: VraagUitkomst | null = await api.vraag(tekst).catch(() => null);
      if (nr !== vraagNr.current) return;
      if (!uit) return dispatch({ t: 'vast', reden: 'storing' });
      if (uit.soort === 'crisis') {
        dispatch({ t: 'crisis', tekst: uit.tekst });
        // 3–5 en 6–8: de vraag kwam via spraak, dus de crisistekst vanzelf voorlezen. Vanaf 9 alleen op de knop.
        const l = leeftijdRef.current;
        if (l === '3-5' || l === '6-8') leesCrisisRef.current(uit.tekst, l === '3-5');
        return;
      }
      if (uit.soort === 'vast') return dispatch(uit.vanaf ? { t: 'vast', reden: uit.reden, tekst: uit.tekst, vanaf: uit.vanaf } : { t: 'vast', reden: uit.reden, tekst: uit.tekst });
      // De meta volgt na de zinnen. Mislukt ze, dan blijft het antwoord staan zonder leervraag en "Hoe weet je dat?".
      void Promise.resolve(uit.meta).then(
        (meta) => nr === vraagNr.current && dispatch({ t: 'meta', meta }),
        () => undefined,
      );
      afgebroken.current = false;
      // Voorlezen start bij de eerste zin: elke zin gaat meteen de wachtrij in, terwijl de rest nog binnenstroomt.
      // Tot de eerste zin is er alleen "denkt na"; het bolletje gaat af bij een inhoudelijk antwoord.
      const klaar: Promise<void>[] = [];
      let eerste = true;
      try {
        for await (const zin of uit.zinnen) {
          if (nr !== vraagNr.current) return;
          if (eerste) {
            eerste = false;
            dispatch({ t: 'antwoordBegin' });
            dispatch({ t: 'voorlezen', aan: true });
          }
          dispatch({ t: 'zin', zin });
          if (!afgebroken.current) klaar.push(lees(zin, langzaamRef.current));
        }
      } catch {
        // de stroom brak af: wat al staat blijft staan; was er niets, dan een vaste tekst
      }
      if (nr !== vraagNr.current) return;
      if (eerste) return dispatch({ t: 'vast', reden: 'storing' });
      await Promise.all(klaar);
      dispatch({ t: 'voorlezen', aan: false });
    },
    [api, spraak],
  );

  // Opname afronden: bij een tweede tik, of vanzelf na stilte (zelfde route). Nooit vanzelf opnieuw beginnen.
  const rondOpnameAf = useCallback(() => {
    const lopend = opname.current;
    opname.current = null;
    if (!lopend) return;
    void lopend
      .then((o) => (o ? o.stop().then((tekst) => ({ tekst, smal: o.smalCrisis === true })) : null)) // null: de microfoon startte niet; daar is al een vaste tekst voor
      .then(
        (uit) => {
          if (uit === null) return;
          dispatch(uit.tekst.trim() ? { t: 'gehoord', tekst: uit.tekst, smalCrisis: uit.smal } : { t: 'geenStem' });
        },
        () => dispatch({ t: 'vast', reden: 'storing' }),
      );
  }, []);

  /** Start een opname na een tik. Faalt de microfoon, dan een vaste tekst in plaats van een dode knop. */
  const startOpname = useCallback(() => {
    const wacht = s.profiel?.spraakWachtMs;
    opname.current = spraak.start({ onKlaar: rondOpnameAf, ...(wacht ? { stilteMs: wacht } : {}) }).catch(() => {
      dispatch({ t: 'vast', reden: 'geen-microfoon' });
      return null;
    });
  }, [spraak, rondOpnameAf, s.profiel?.spraakWachtMs]);

  // Nooit luisteren buiten het scherm waar de tik was: bij een ander scherm of een app op de achtergrond
  // gaat de opname weg, zonder iets te versturen.
  const annuleerOpname = useCallback(() => {
    const lopend = opname.current;
    opname.current = null;
    void lopend?.then((o) => o?.annuleer());
  }, []);
  useEffect(() => {
    if (s.stem !== 'luistert') annuleerOpname();
  }, [s.stem, annuleerOpname]);
  useEffect(() => {
    if (s.scherm !== 'start' && s.stem === 'luistert') dispatch({ t: 'stopLuisteren' });
  }, [s.scherm, s.stem]);
  useEffect(() => {
    const weg = () => {
      if (document.hidden) dispatch({ t: 'stopLuisteren' });
    };
    document.addEventListener('visibilitychange', weg);
    return () => document.removeEventListener('visibilitychange', weg);
  }, []);

  const tikMic = () => {
    if (s.stem === 'klaar') {
      spraak.ontgrendel();
      dispatch({ t: 'luister' });
      startOpname();
    } else if (s.stem === 'luistert') {
      rondOpnameAf();
    }
  };

  const stopOfHerhaal = () => {
    if (s.voorlezen) {
      afgebroken.current = true;
      spraak.stopVoorlezen();
    } else void leesVoorAlles(s.zinnen, s.langzaam);
  };

  const wisselLangzaam = () => {
    dispatch({ t: 'langzaam' });
    langzaamRef.current = !s.langzaam;
    afgebroken.current = true;
    spraak.stopVoorlezen();
    queueMicrotask(() => void leesVoorAlles(s.zinnen, !s.langzaam));
  };

  const ouders = s.profiel?.ouders ?? 'je ouders';
  const stijl = Object.entries({ ...paletNaarCssVars(palet) })
    .map(([k, v]) => `${k}:${v}`)
    .join(';');
  const toonBalk = s.scherm === 'start' || s.scherm === 'ikHoorde' || s.scherm === 'vast' || (s.scherm === 'antwoord' && s.leeftijd !== '3-5');
  const wissel = s.scherm === 'start' && s.stem === 'klaar' && s.favorieten.length > 1;

  const antwoordProps = {
    vraag: s.vraag,
    zinnen: s.zinnen,
    meta: s.meta,
    voorlezen: s.voorlezen,
    langzaam: s.langzaam,
    hoe: s.hoe,
    over: s.over,
    leeftijd: s.leeftijd,
    onNogEensOfStop: stopOfHerhaal,
    onLangzamer: wisselLangzaam,
    onHoe: () => dispatch({ t: 'hoe' }),
    onNieuw: () => dispatch({ t: 'nieuweVraag' }),
    onAfronden: () => dispatch({ t: 'afronden' }),
  };

  return (
    <div class="bs" style={stijl} data-testid="buhne" data-scherm={s.scherm} data-wereld={s.actief}>
      {s.scherm !== 'intro' && <Decoratie wereld={s.actief} />}

      {toonBalk && (
        <Bovenbalk
          over={s.over}
          budget={s.budget}
          onWereld={() => dispatch({ t: 'naar', scherm: 'werelden' })}
          onOuders={() => dispatch({ t: 'naar', scherm: 'ouders' })}
        />
      )}

      {s.scherm === 'laden' && <div class="scherm laden" data-testid="scherm-laden">{T.merk}</div>}

      {s.scherm === 'intro' && (
        <Intro
          onLuister={() => void spraak.leesVoor(T.intro.voorlees, { langzaam: false })}
          onKlaar={() => {
            void api.markeerIntroGezien();
            spraak.ontgrendel();
            dispatch({ t: 'introKlaar' });
          }}
        />
      )}

      {s.scherm === 'start' && (
        <div class="mic-blok" data-testid="scherm-start">
          <MicKnop stem={s.stem} onTik={tikMic} />
          <p class="mic-titel" data-testid="mic-titel" aria-live="polite">
            {s.stem === 'luistert' ? T.mic.luistert : s.stem === 'denkt' ? T.mic.denkt : T.mic.klaar}
          </p>
          {(s.stem === 'luistert' || (s.stem === 'klaar' && s.geenStem > 0)) && (
            <p class="mic-sub" data-testid="mic-sub">
              {s.geenStem >= 2 ? `${T.mic.geenStemTwee} ${T.klaar.kindertelefoon}` : s.geenStem === 1 ? `${T.mic.geenStem} ${T.mic.geenStemTik}` : s.vraag ? T.mic.nogEens : T.mic.luisterHint}
            </p>
          )}
          {s.stem === 'denkt' && <p class="mic-vraag" data-testid="mic-vraag">Jij vroeg: “{s.vraag}”</p>}
          {wissel && (
            <div class="wisselaar" data-testid="wisselaar">
              {s.favorieten.map((id) => {
                const w = WERELDEN.find((x) => x.id === id)!;
                const p = paletStrikt(w, s.eigen[id]);
                const actief = id === s.actief;
                return (
                  <button key={id} type="button" class="wissel" data-testid={`wissel-${id}`} aria-label={`Wereld ${w.naam}`} aria-pressed={actief} style={{ background: p.sky, boxShadow: actief ? `0 0 0 5px ${palet.surfaceText}` : '0 0 0 2px rgba(0,0,0,.12)' }} onClick={() => dispatch({ t: 'activeer', id })}>
                    <i style={{ background: p.btn }} />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {s.scherm === 'ikHoorde' && (
        <IkHoorde
          vraag={s.vraag}
          smalCrisis={s.smalCrisis}
          onJa={() => void stelVraag(s.vraag)}
          onNogEens={() => {
            dispatch({ t: 'nogEens' });
            spraak.ontgrendel();
            startOpname();
          }}
        />
      )}

      {s.scherm === 'antwoord' && (s.leeftijd === '3-5' ? <Samen {...antwoordProps} /> : <Antwoord {...antwoordProps} />)}

      {s.scherm === 'werelden' && (
        <Werelden
          favorieten={s.favorieten}
          eigen={s.eigen}
          onToggle={(id) => dispatch({ t: 'kiesWereld', id })}
          onEigen={() => dispatch({ t: 'naar', scherm: 'kleuren' })}
          {...(s.stemOpties.length > 1 ? { onStem: () => dispatch({ t: 'naar', scherm: 'stemmen' }) } : {})}
          onKlaar={() => dispatch({ t: 'terug' })}
        />
      )}

      {s.scherm === 'stemmen' && <Stemmen opties={s.stemOpties} gekozen={s.stemKeuze} speelt={stemSpeelt} onKies={kiesStem} onKlaar={() => dispatch({ t: 'terug' })} />}

      {s.scherm === 'kleuren' && (
        <Kleuren
          wereld={wereld}
          naam={wereld.naam}
          eigen={s.eigen[s.actief]}
          palet={palet}
          onKies={(sleutel, hex) => dispatch({ t: 'kleur', sleutel, hex })}
          onReset={() => dispatch({ t: 'resetKleuren' })}
          onTerug={() => dispatch({ t: 'terug' })}
          onKlaar={() => dispatch({ t: 'terug' })}
        />
      )}

      {s.scherm === 'ouders' && (
        <Ouders
          leeftijd={s.leeftijd}
          ouders={ouders}
          {...(s.profiel?.ouderLeesMelding === false ? { ouderLeesMelding: false } : {})}
          onTerug={() => dispatch({ t: 'terug' })}
          onLeesVoor={() => void spraak.leesVoor(`Wat zien ${ouders}?`, { langzaam: false })}
          gedeeld={s.gedeeld}
          onDeel={async (aan) => {
            await api.deelLaatsteGesprek(aan);
            dispatch({ t: 'gedeeld', aan });
          }}
          onWis={async () => {
            await api.wisGesprekken();
            spraak.stopVoorlezen();
            dispatch({ t: 'gewist' });
          }}
        />
      )}

      {s.scherm === 'afgerond' && (
        <Afgerond
          budget={s.budget}
          ouders={ouders}
          onderwerpen={s.onderwerpen}
          opdracht={s.meta?.opdracht.trim() || 'Vertel aan iemand die je vertrouwt waar je vandaag over hebt nagedacht.'}
          onTotMorgen={() => dispatch({ t: 'afronden' })}
        />
      )}

      {s.scherm === 'vast' && s.vast && (
        <Vast reden={s.vast.reden} ouders={ouders} vanaf={s.vast.vanaf} tekst={s.vast.tekst} onTerug={() => dispatch({ t: 'naarStart' })} />
      )}

      {s.scherm === 'crisis' && (
        <Crisis
          jong={s.leeftijd === '3-5'}
          tekst={s.crisisTekst}
          onTerug={() => dispatch({ t: 'naarStart' })}
          onLeesVoor={() => leesCrisis(s.crisisTekst, s.leeftijd === '3-5')}
        />
      )}

      {s.scherm === 'start' && s.bekeken && (
        <div class="melding-modaal" role="dialog" aria-modal="true" data-testid="bekeken-melding">
          <div class="kaart wis-kaart" style={{ alignItems: 'flex-start' }}>
            <p><b>{T.bekeken.tekst(s.bekeken.door)}</b></p>
            <p style={{ fontSize: '24px' }}>{kindTijd(s.bekeken.tijd)} · {T.bekeken.uitleg}</p>
            <button type="button" class="knop prim" data-testid="bekeken-ok" style={{ height: '112px', padding: '0 56px', fontSize: '28px' }} onClick={() => {
              // eerst de server: lukt het niet, dan blijft de melding staan en hoort het kind dat het niet lukte
              zetBekekenFout(false);
              api.bevestigBekeken().then(
                () => dispatch({ t: 'bekekenGezien' }),
                () => zetBekekenFout(true),
              );
            }}>{T.bekeken.ok}</button>
            {bekekenFout && <p class="wis-melding" style={{ fontSize: '24px' }} data-testid="bekeken-fout">{T.deel.fout}</p>}
          </div>
        </div>
      )}

      {s.voorleesFout && s.leeftijd === '3-5' && <div class="voorlees-fout" role="status" data-testid="voorlees-fout">{T.voorleesFout}</div>}

      {s.scherm === 'koppelen' && <Koppelen reden={s.koppel} onOpnieuw={() => zetLaadPoging((n) => n + 1)} />}
    </div>
  );
}
