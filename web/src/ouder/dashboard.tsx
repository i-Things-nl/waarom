import type { ComponentChildren, JSX } from 'preact';
import { NIET_VERSTUURD } from './meldingen.tsx';
import { useEffect, useState } from 'preact/hooks';
import { KoppelBlok } from './koppelblok.tsx';
import type { Dashboard as DashboardData, Gezin, KindKort, OuderApi } from '../gemeen/ouder-api.ts';
import { BACKUP_FOUT } from '../gemeen/wizard-regels.ts';
import type { BackupFout } from '../gemeen/wizard-api.ts';
import { isLeeftijd, kindZietInzage, leeftijdTekst, tijdTekst } from '../gemeen/ouder-regels.ts';

/** wat de server als leermodus meegeeft, in gewone taal */
const LEERMODUS_TEKST: Record<string, string> = {
  hint: 'hint (Waarom geeft een aanwijzing, geen antwoord)',
  uitleg: 'uitleg',
  'antwoord-buiten-huiswerk': 'antwoord, behalve bij huiswerk',
};
import { Kaart, Slot, Symbool, Waarschuwing } from './onderdelen.tsx';
import { TijdenKaart, VandaagKaart } from './regels.tsx';
import { GesprekkenGids } from './lezen.tsx';

export function Kopbalk(p: { gezin: Gezin; actief: string | null; onKind: (id: string) => void; onNieuwKind: () => void; onInstellingen: () => void }): JSX.Element {
  const rol = p.gezin.ikBen.rol;
  return (
    <header class="kop" data-testid="kopbalk" data-rol={rol}>
      <div>
        <span class="merk"><Symbool /><span class="merk-tekst">Waarom <span class="klein" style={{ fontWeight: 400 }}>voor ouders</span></span></span>
        <nav class="tabs" aria-label="Kinderen">
          {p.gezin.kinderen.map((k) => (
            <button key={k.id} type="button" class="tab" data-kleur={kleurVan(k.id)} data-testid={`tab-${k.id}`} aria-current={p.actief === k.id ? 'page' : undefined} onClick={() => p.onKind(k.id)}>
              {k.bijnaam}<span class="tab-leeftijd"> · {leeftijdTekst(k)}</span>
              {k.meldingen > 0 && <span class="stip" role="img" aria-label={`${k.meldingen} melding`} />}
            </button>
          ))}
          {rol !== 'verzorger' && <button type="button" class="tab tab-nieuw" data-testid="kind-toevoegen" onClick={p.onNieuwKind}>+ Kind</button>}
        </nav>
        {rol !== 'verzorger' && (
          <button type="button" class="tab icoon" aria-label="Gezin en instellingen" data-testid="naar-instellingen" onClick={p.onInstellingen}>
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          </button>
        )}
      </div>
    </header>
  );
}

/** Vaste kleur per kind (uit de wereldkleuren van de kind-app), zodat elk kind zijn eigen kleur houdt. */
const KIND_KLEUREN = ['oranje', 'blauw', 'roze', 'groen', 'paars', 'geel'] as const;
export function kleurVan(id: string): (typeof KIND_KLEUREN)[number] {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return KIND_KLEUREN[h % KIND_KLEUREN.length] ?? 'oranje';
}

const VERBORGEN = 'waarom.beveiliging.verborgen';
function leesVerborgen(): string[] {
  try {
    const w = JSON.parse(localStorage.getItem(VERBORGEN) ?? '[]') as unknown;
    return Array.isArray(w) ? w.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}
function bewaarVerborgen(lijst: string[]): void {
  try { localStorage.setItem(VERBORGEN, JSON.stringify(lijst.slice(-40))); } catch { /* privémodus: alleen voor nu */ }
}

export function Dashboard(p: {
  api: OuderApi;
  gezin: Gezin;
  kind: KindKort;
  onMelding: (id: string) => void;
  onGesprek: (id: string) => void;
  onGezinslaag: () => void;
  onInstructie: () => void;
  onAi: () => void;
  onGezinVernieuw: () => void;
  /** plek direct onder de zorgmelding (bijv. de regel dat meldingen uit staan) */
  naMelding?: ComponentChildren;
}): JSX.Element {
  const [d, zetD] = useState<DashboardData | null>(null);
  const [intrekken, zetIntrekken] = useState<string | null>(null);
  const [sleutelIntrekken, zetSleutel] = useState(false);
  const [koppelen, zetKoppelen] = useState(false);
  // Review-r2 nacontrole: zonder push is de beveiligingsbanner het enige signaal; zeg dat.
  const [pushAan, zetPushAan] = useState(true);
  // Gebeurtenissen die deze sessie niet mag bevestigen (ze veroorzaakte ze zelf) kan de ouder hier wel verbergen:
  // alleen op dit toestel. Op een eerder ingelogd toestel blijft de melding staan tot hij daar bevestigd is.
  const [verborgen, zetVerborgen] = useState<string[]>(() => leesVerborgen());
  const beveiliging = (p.gezin.beveiliging ?? []).filter((b) => b.bevestigHier || !verborgen.includes(`${b.soort}|${b.tijd}`));
  useEffect(() => {
    if (beveiliging.length > 0) void p.api.meldingenStatus().then((s) => zetPushAan(s === 'aan'), () => undefined);
  }, [beveiliging.length]);
  const { api, kind } = p;

  const laad = () => void api.dashboard(kind.id).then(zetD);
  useEffect(() => {
    zetD(null);
    zetKoppelen(false);
    laad();
  }, [kind.id]);

  const melding = p.gezin.meldingen[0];
  const ai = p.gezin.ai.status;
  const rol = p.gezin.ikBen.rol;
  // Verzorger: alleen tijden en het vragenbudget van vandaag. De server levert hem ook geen inhoud.
  const alleenBudget = rol === 'verzorger';
  const backup = p.gezin.backup;
  const backupProbleem = backup?.status === 'mislukt' || backup?.status === 'uitgebleven' ? backup : null;

  return (
    <main class="pagina" data-testid="dashboard" data-kind={kind.id}>
      {!alleenBudget && ai === 'weg' && (
        <div class="banner rood" role="alert" data-testid="banner-ai-weg">
          <Waarschuwing />
          <span><strong>Waarom staat stil:</strong> de koppeling met de AI werkt niet. Je kinderen kunnen nu geen vragen stellen.</span>
          {rol === 'beheerder' && <button type="button" onClick={p.onAi}>Koppeling herstellen</button>}
        </div>
      )}
      {!alleenBudget && backupProbleem && (
        <div class="banner rood" role="alert" data-testid="banner-backup">
          <Waarschuwing />
          <span>
            <strong>{backupProbleem.status === 'mislukt' ? 'De laatste back-up is mislukt.' : 'Er is al meer dan een dag geen back-up gemaakt.'}</strong>{' '}
            {backupProbleem.status === 'mislukt' ? (BACKUP_FOUT[backupProbleem.fout as BackupFout] ?? 'Kijk bij Back-up beheren wat er mis is.') : 'Staat de computer aan, en zit de USB-stick of NAS-map er nog?'}{' '}
            {backupProbleem.laatsteOk ? `Laatste geslaagde back-up: ${tijdTekst(backupProbleem.laatsteOk)}.` : 'Er is nog geen back-up gelukt.'} Zolang dat zo blijft, kun je je gegevens niet terugzetten.
            {rol !== 'beheerder' && ' Vraag de beheerder het te herstellen.'}
          </span>
          {rol === 'beheerder' && <a class="knop" style={{ textDecoration: 'none' }} href="/wizard/?alleenbackup=1" data-testid="banner-backup-open">Back-up beheren</a>}
        </div>
      )}
      {!alleenBudget && ai === 'laag-tegoed' && (
        <div class="banner geel" data-testid="banner-laag-tegoed">
          <Waarschuwing />
          <span>Je tegoed bij OpenRouter is bijna op. Daarna stopt Waarom.</span>
          <a class="l" href="https://openrouter.ai/credits" rel="noreferrer noopener" target="_blank">Tegoed bekijken</a>
        </div>
      )}
      {!alleenBudget && p.gezin.toestemmingVersie && p.gezin.privacyVersieNu && p.gezin.toestemmingVersie !== p.gezin.privacyVersieNu && (
        <div class="banner geel" data-testid="banner-privacy">
          <Waarschuwing />
          <span>De privacyverklaring is veranderd. Lees en bevestig opnieuw.</span>
          <button type="button" data-testid="privacy-bevestig" onClick={() => void api.geefToestemming(p.gezin.privacyVersieNu ?? p.gezin.toestemmingVersie ?? '').then(() => p.onGezinVernieuw())}>Lezen en bevestigen</button>
        </div>
      )}
      {kind.toestemming?.ingetrokken && (
        <div class="banner rood" role="alert" data-testid="banner-toestemming">
          <Waarschuwing />
          <span><strong>Waarom staat stil voor {kind.bijnaam}:</strong> de toestemming is ingetrokken.</span>
          {!alleenBudget && <button type="button" data-testid="toestemming-opnieuw" onClick={() => void api.toestemmingKind(kind.id, p.gezin.privacyVersieNu ?? p.gezin.toestemmingVersie ?? '').then(() => p.onGezinVernieuw())}>Opnieuw toestemming geven</button>}
        </div>
      )}
      {beveiliging.length > 0 && (
        <div class="banner rood" role="alert" data-testid="banner-beveiliging">
          <Waarschuwing />
          <span>
            <strong>Was jij dit?</strong>
            {beveiliging.map((b) => (
              <span key={`${b.soort}-${b.tijd}`} style={{ display: 'block' }} data-testid={`beveiliging-${b.soort}`}>
                {b.soort === 'inloglink' ? 'Er is ingelogd met een e-maillink' : 'De AI-koppeling is gewijzigd'} · {tijdTekst(b.tijd)}
              </span>
            ))}
            <span style={{ display: 'block' }}>Was jij dit niet? Trek dan de sleutel in en log opnieuw in met je passkey.</span>
            {beveiliging.some((b) => !b.bevestigHier) && (
              <span style={{ display: 'block' }} data-testid="beveiliging-ander-apparaat">Je deed dit op dit toestel, dus hier kun je de melding alleen verbergen. Op een telefoon waar je al eerder was ingelogd blijft hij staan tot je daar "Ja, dat was ik" kiest (of 30 dagen).</span>
            )}
            {!pushAan && <span style={{ display: 'block' }} data-testid="beveiliging-push-uit">Meldingen staan uit op dit apparaat, dus je hoort dit niet meteen. Zet ze aan bij Instellingen.</span>}
          </span>
          {beveiliging.some((b) => b.bevestigHier) && <button type="button" data-testid="beveiliging-ja" onClick={() => void api.beveiligingGezien().then(() => p.onGezinVernieuw())}>Ja, dat was ik</button>}
          {beveiliging.some((b) => !b.bevestigHier) && <button type="button" data-testid="beveiliging-verberg" onClick={() => { const nieuw = [...verborgen, ...beveiliging.filter((b) => !b.bevestigHier).map((b) => `${b.soort}|${b.tijd}`)]; bewaarVerborgen(nieuw); zetVerborgen(nieuw); }}>Ik was het: verbergen op dit toestel</button>}
          {rol === 'beheerder' && <button type="button" class="gevaar" data-testid="beveiliging-intrek" onClick={() => void api.trekAiSleutelIn().then(() => api.beveiligingGezien()).then(() => p.onGezinVernieuw())}>Sleutel intrekken</button>}
        </div>
      )}
      {melding && (
        <a class="banner" href="#melding" data-testid="banner-melding" onClick={(e) => { e.preventDefault(); p.onMelding(melding.id); }}>
          <Waarschuwing />
          {/* Banner noemt geen onderwerp bij een generiek zorgsignaal */}
          <span>
            <strong>Er is iets om naar te kijken bij {melding.kindBijnaam}.</strong>
            {melding.nietVerstuurd && <><br /><span data-testid="banner-niet-verstuurd">{NIET_VERSTUURD}</span></>}
            {melding.titel ? ` Onderwerp: ${melding.titel} · ${tijdTekst(melding.tijd)}` : ` Zorgsignaal · ${tijdTekst(melding.tijd)}`}
          </span>
          <span style={{ flex: 'none', minWidth: 0, fontWeight: 600, textDecoration: 'underline' }}>Bekijken</span>
        </a>
      )}
      {/* de oranje regel over meldingen komt ná een zorgsignaal: dat is het belangrijkste */}
      {p.naMelding}

      <div class="kindkop" data-kleur={kleurVan(kind.id)}>
        <span class="avatar" aria-hidden="true">{kind.bijnaam.trim().charAt(0).toUpperCase() || '?'}</span>
        <div class="kindkop-tekst">
        <h1>{kind.bijnaam}</h1>
        {!alleenBudget && (
        <span class="klein">
          Profiel {kind.groep === '12+' ? '12+' : kind.groep.replace('-', '–')} jaar ·{' '}
          {d?.zichtbaarheid === 'hele-gesprekken' ? 'je ziet hele gesprekken' : d?.zichtbaarheid === 'samenvatting-en-heel' ? 'je ziet samenvattingen en onderwerpen' : 'je ziet onderwerpen en wat je kind deelt'}
        </span>
        )}
        </div>
        {!alleenBudget && <button type="button" class="knop kindkop-knop" data-testid="naar-gezinslaag" onClick={p.onGezinslaag}>Hoe praat Waarom met {kind.bijnaam}?</button>}
        {!alleenBudget && <button type="button" class="knop kindkop-knop" data-testid="dashboard-naar-instructie" onClick={p.onInstructie}>Instructie en controles</button>}
      </div>

      {!d ? (
        <p class="klein" role="status">Laden…</p>
      ) : (
        <>
        {!alleenBudget && (
          <GesprekkenGids
            d={d}
            kind={kind}
            onKoppel={() => { zetKoppelen(true); requestAnimationFrame(() => document.querySelector('[data-testid="apparaten"]')?.scrollIntoView({ behavior: 'smooth', block: 'start' })); }}
            onNaarGesprekken={() => document.querySelector('[data-testid="gesprekken"]')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            onVernieuw={laad}
          />
        )}
        <div class="kolommen">
          {!alleenBudget && (
          <div class="hoofd">
            <Kaart titel="Deze week" icoon="week" kleur="paars" groot testid="deze-week">
              <div class="statrij">
                <div class="stat"><b>{d.vragenDezeWeek}</b><span>vragen</span></div>
                <div class="stat"><b>{d.onderwerpen.length}</b><span>onderwerpen</span></div>
                <div class="stat"><b>{d.gesprekken.length}</b><span>gesprekken</span></div>
                <span class="klein" style={{ marginLeft: 'auto', alignSelf: 'flex-end' }}>{d.periode}</span>
              </div>
              <div class="chips">
                {d.onderwerpen.map((o) => (
                  <span class="chip" key={o.naam}>{o.naam} <i>· {o.aantal}</i></span>
                ))}
              </div>
              {d.opener.trim() !== '' && (
                <div class="opener" data-testid="opener">
                  <div>
                    <b>Gespreksopener</b>
                    <br />
                    {d.opener}
                  </div>
                </div>
              )}
            </Kaart>

            <Kaart titel="Gesprekken" icoon="gesprek" kleur="blauw" groot testid="gesprekken">
              <span class="klein" data-testid="gesprekken-bewaar">{d.overzicht ? `De gesprekken staan versleuteld op de tablet van ${kind.bijnaam}. Hier staat wat in de laatste back-up zit; wist ${kind.bijnaam} gesprekken op de tablet, dan verdwijnen ze hier bij de volgende back-up.` : 'Worden na de bewaartermijn gewist (die stel je in bij Instellingen)'}</span>
              {d.overzicht && <OverzichtStand o={d.overzicht} tablet={kind.bijnaam} />}
              {d.gesprekken.map((g) => {
                const kanLezen = d.zichtbaarheid !== 'onderwerpen-en-gedeeld' || g.gedeeld;
                return (
                  <div class="gesprek" key={g.id} data-testid={`gesprek-${g.id}`}>
                    <span class="tijd">{tijdTekst(g.tijd)}</span>
                    <div class="inhoud">
                      <b>{g.titel}</b>
                      <span>{g.samenvatting}</span>
                    </div>
                    {kanLezen ? (
                      <a href="#heel-gesprek" style={{ alignSelf: 'center' }} class="heel" data-testid={`heel-${g.id}`} onClick={(e) => { e.preventDefault(); p.onGesprek(g.id); }}>Heel gesprek</a>
                    ) : (
                      <span class="klein" style={{ alignSelf: 'center' }} data-testid={`niet-gedeeld-${g.id}`}>{kind.bijnaam} heeft dit gesprek niet gedeeld.</span>
                    )}
                  </div>
                );
              })}
              <div class="slot" style={{ background: '#f6f5f1' }} data-testid="inzage-uitleg">
                <Slot />
                <span>
                  {kindZietInzage(kind.groep) && d.overzicht
                    ? `${kind.bijnaam} ${isLeeftijd(kind)}. Je kunt de gesprekken lezen die op de tablet zijn bewaard. Praat er ook met ${kind.bijnaam} over: in deze versie ziet ${kind.bijnaam} niet in de app dat je een gesprek las.`
                    : kindZietInzage(kind.groep)
                    ? `Open je een heel gesprek, dan ziet ${kind.bijnaam} in de app dat je het gelezen hebt. Zo blijft het eerlijk.`
                    : d.zichtbaarheid === 'hele-gesprekken'
                      ? `${kind.bijnaam} gebruikt Waarom samen met jou. Je kunt de hele gesprekken lezen.`
                      : `${kind.bijnaam} ${isLeeftijd(kind)}. Een heel gesprek zie je alleen als ${kind.bijnaam} het deelt. Bij een zorgmelding krijg je het onderwerp, nooit de woorden.`}
                </span>
              </div>
            </Kaart>
          </div>

          )}
          <aside class="zij">
            <VandaagKaart api={api} kindId={kind.id} naam={kind.bijnaam} d={d} onGegeven={laad} />
            <TijdenKaart api={api} kindId={kind.id} naam={kind.bijnaam} d={d} leermodus={LEERMODUS_TEKST[d.leermodus] ?? d.leermodus} onBewaard={laad} />

            {!alleenBudget && (
            <Kaart titel="AI-kosten deze maand" icoon="euro" kleur="groen" testid="kosten">
              <div class="rij" style={{ alignItems: 'baseline' }}>
                <span style={{ fontSize: '28px', fontWeight: 700 }}>€ {d.kosten.totaalEuro.toFixed(2).replace('.', ',')}</span>
                <span class="klein" data-testid="kosten-max">{d.kosten.maxEuro === null ? 'geen maximum ingesteld' : `van € ${d.kosten.maxEuro.toFixed(2).replace('.', ',')}`}</span>
              </div>
              {d.kosten.maxEuro !== null && d.kosten.maxEuro > 0 && (
                <div class="balk" role="img" aria-label={`${Math.round((d.kosten.totaalEuro / d.kosten.maxEuro) * 100)} procent van het budget gebruikt`}><div style={{ width: `${Math.min(100, (d.kosten.totaalEuro / d.kosten.maxEuro) * 100)}%` }} /></div>
              )}
              <span class="klein">{d.kosten.perKind.map((k) => `${k.naam} € ${k.euro.toFixed(2).replace('.', ',')}`).join(' · ')}. Betaald via je eigen OpenRouter-account.</span>
              {!alleenBudget && d.kosten.maxEuro !== null && p.gezin.ai.limietEuro !== null && p.gezin.ai.limietEuro !== d.kosten.maxEuro && <span class="klein" data-testid="kosten-uitleg">€ {d.kosten.maxEuro.toFixed(2).replace('.', ',')} is het budget dat jij {kind.bijnaam} gaf. € {p.gezin.ai.limietEuro} is het maximum voor je hele OpenRouter-account: dat stopt de AI altijd.</span>}
              {ai === 'actief' && <span class="klein goed" data-testid="ai-status">✓ Gekoppeld · maximum € {p.gezin.ai.limietEuro ?? '—'} per maand</span>}
              {rol === 'beheerder' && (
                <div class="rij">
                  <button type="button" class="knop gevaar" data-testid="sleutel-intrekken" onClick={() => zetSleutel(true)}>Sleutel intrekken</button>
                </div>
              )}
              {sleutelIntrekken && (
                <div class="waarsch" role="alertdialog" aria-label="Sleutel intrekken" data-testid="sleutel-modaal">
                  Waarom kan dan geen vragen meer beantwoorden tot je opnieuw koppelt. Je kunt de sleutel ook bij OpenRouter verwijderen.
                  <div class="rij" style={{ marginTop: '10px' }}>
                    <button type="button" class="knop gevaar" data-testid="sleutel-ja" onClick={() => void api.trekAiSleutelIn().then(() => { zetSleutel(false); p.onGezinVernieuw(); })}>Ja, intrekken</button>
                    <button type="button" class="knop" onClick={() => zetSleutel(false)}>Nee, laat staan</button>
                  </div>
                </div>
              )}
            </Kaart>

            )}


            {!alleenBudget && (
              <>
            <Kaart titel="Apparaten" icoon="apparaat" kleur="roze" testid="apparaten">
              {d.apparaten.map((a) => (
                <div class="apparaat" key={a.id} data-testid={`apparaat-${a.id}`}>
                  <div class="naam">{a.naam}<span class={a.soort === 'ouder' ? (a.meldingenWerken ? 'goed' : 'let-op') : ''}>{a.soort === 'kind' ? `${a.wie} · ${a.status}` : a.status}</span></div>
                  {a.soort === 'kind' && /ingetrokken/i.test(a.status) && (
                    intrekken === a.id ? (
                      <span class="rij">
                        <span class="klein">Weg uit het overzicht? De back-up van deze tablet gaat ook weg.</span>
                        <button type="button" class="knop gevaar" data-testid={`verwijderen-ja-${a.id}`} onClick={() => void api.verwijderApparaat(kind.id, a.id).then(() => { zetIntrekken(null); laad(); })}>Ja, verwijderen</button>
                        <button type="button" class="knop" onClick={() => zetIntrekken(null)}>Nee</button>
                      </span>
                    ) : (
                      <button type="button" class="knop" data-testid={`verwijderen-${a.id}`} onClick={() => zetIntrekken(a.id)}>Verwijderen</button>
                    )
                  )}
                  {a.soort === 'kind' && !/ingetrokken/i.test(a.status) && (
                    intrekken === a.id ? (
                      <span class="rij">
                        <button type="button" class="knop gevaar" data-testid={`intrekken-ja-${a.id}`} onClick={() => void api.trekApparaatIn(kind.id, a.id).then(() => { zetIntrekken(null); laad(); })}>Ja, intrekken</button>
                        <button type="button" class="knop" onClick={() => zetIntrekken(null)}>Nee</button>
                      </span>
                    ) : (
                      <button type="button" class="knop gevaar" data-testid={`intrekken-${a.id}`} onClick={() => zetIntrekken(a.id)}>Intrekken</button>
                    )
                  )}
                  {a.soort === 'ouder' && a.meldingenWerken === false && <a href="#oplossen" style={{ fontSize: '14px' }} onClick={(e) => e.preventDefault()}>Oplossen</a>}
                </div>
              ))}
              {koppelen ? (
                <>
                  <KoppelBlok api={api} kindId={kind.id} naam={kind.bijnaam} onGekoppeld={() => laad()} />
                  <button type="button" class="knop" style={{ alignSelf: 'flex-start' }} data-testid="tablet-koppelen-klaar" onClick={() => zetKoppelen(false)}>Sluiten</button>
                </>
              ) : (
                <button type="button" class="knop blauw" style={{ alignSelf: 'flex-start' }} data-testid="tablet-koppelen" onClick={() => zetKoppelen(true)}>Tablet of telefoon koppelen (QR)</button>
              )}
            </Kaart>

            <Kaart titel="Wijzigingen" icoon="lijst" kleur="geel" testid="wijzigingen">
              {d.wijzigingen.map((w) => (
                <span class="klein" style={{ color: '#3f3e3a' }} key={w.wanneer + w.wat}><strong>{w.wie}</strong> {w.wat} · {tijdTekst(w.wanneer)}</span>
              ))}
              <span class="klein">Zijn jullie het niet eens? Dan geldt de strengste instelling.</span>
            </Kaart>
              </>
            )}
          </aside>
        </div>
        </>
      )}
    </main>
  );
}

/**
 * Partner: de gesprekken komen uit de back-up van de tablet, niet live van de server. Dit zegt eerlijk hoe actueel dat is,
 * en wat er mis is als er iets mis is (anders lijkt een lege lijst op "geen gesprekken").
 */
function OverzichtStand(p: { o: NonNullable<DashboardData['overzicht']>; tablet: string }): JSX.Element {
  const { o } = p;
  return (
    <div data-testid="overzicht-stand" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
      {o.laatsteBackup ? (
        <span class="klein" data-testid="overzicht-laatste">Bijgewerkt met de back-up van {tijdTekst(o.laatsteBackup)}. Nieuwe gesprekken verschijnen hier ongeveer 10 minuten nadat de tablet ze kreeg (zolang Waarom daar open staat).</span>
      ) : o.problemen.length === 0 ? (
        <span class="klein" data-testid="overzicht-geen">Er is nog geen back-up van de tablet van {p.tablet}. Gesprekken verschijnen hier zodra de tablet ze doorstuurt (zolang Waarom daar open staat).</span>
      ) : null}
      {o.problemen.map((x) => (
        <div class="waarsch" role="status" key={`${x.tabletNaam}-${x.soort}`} data-testid={`overzicht-probleem-${x.soort}`}>
          {x.soort === 'geen-sleutel'
            ? 'Deze telefoon heeft de herstelkaart niet, dus de gesprekken kunnen niet worden gelezen. Typ de herstelkaart in op deze telefoon.'
            : x.soort === 'ouder'
              ? `De server gaf een oudere back-up van ${x.tabletNaam} dan eerder. Die is genegeerd.`
              : `De back-up van ${x.tabletNaam} kon niet worden gelezen: hij is beschadigd of hoort bij een andere herstelkaart.`}
        </div>
      ))}
    </div>
  );
}
