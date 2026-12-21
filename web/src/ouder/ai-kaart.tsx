// "AI-model en regio": welk model Waarom gebruikt, wie het draait en waar. Simpel: het model kiezen en zien waar het
// draait. Geavanceerd: ook het controle- en spraakmodel, de aanbieder, alleen-EU en de creativiteit.
import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { AiInstellingen, AiVoorkeur, LaatsteAanroep, ModelKeuze, OuderApi } from '../gemeen/ouder-api.ts';
import type { Modus } from './modus.tsx';
import { KaartKop } from './onderdelen.tsx';

const komma = (x: number) => x.toLocaleString('nl-NL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

const prijs = (p: 1 | 2 | 3) => '€'.repeat(p);

function Laatst({ l, wat }: { l: LaatsteAanroep | null; wat: string }): JSX.Element | null {
  if (!l) return null;
  const tijd = new Date(l.op).toLocaleString('nl-NL', { dateStyle: 'short', timeStyle: 'short' });
  return <span class="klein" data-testid={`laatst-${wat}`}>Laatste {wat} ({tijd}): <b>{l.model}</b> via <b>{l.aanbieder}</b> · regio: {l.regio}</span>;
}

function ModelSelect(p: { id: string; label: string; modellen: ModelKeuze[]; waarde: string; standaard: string; onKies: (id: string) => void }): JSX.Element {
  return (
    <div class="veld">
      <label for={p.id}>{p.label}</label>
      <select id={p.id} data-testid={p.id} value={p.waarde} onChange={(e) => p.onKies(e.currentTarget.value)}>
        {p.modellen.map((m) => (
          <option key={m.id} value={m.id}>{m.naam} · {m.maker} · {prijs(m.prijs)}{m.id === p.standaard ? ' · aanbevolen' : ''}</option>
        ))}
      </select>
    </div>
  );
}

export function AiKaart(p: { api: OuderApi; modus: Modus }): JSX.Element {
  const [ai, zetAi] = useState<AiInstellingen | null>(null);
  const [v, zetV] = useState<AiVoorkeur>({});
  const [bewaard, zetBewaard] = useState(false);
  const [fout, zetFout] = useState<string | null>(null);

  const laad = () => p.api.aiInstellingen().then((x) => { zetAi(x); zetV(x.voorkeur); }, (e: unknown) => zetFout(e instanceof Error ? e.message : 'Laden lukte niet.'));
  useEffect(() => { void laad(); }, [p.api]);
  if (!ai) return <section class="kaart" data-testid="ai-kaart"><KaartKop titel="AI-model en regio" icoon="schild" kleur="blauw" /><span class="klein" role="status">{fout ?? 'Laden…'}</span></section>;

  const wijzig = (n: { [K in keyof AiVoorkeur]?: AiVoorkeur[K] | undefined }) => {
    const nieuw: Record<string, unknown> = { ...v, ...n };
    for (const k of Object.keys(nieuw)) if (nieuw[k] === undefined) delete nieuw[k];
    zetV(nieuw as AiVoorkeur);
    zetBewaard(false);
    zetFout(null);
  };
  const antwoordId = v.antwoordModel ?? ai.geldt.antwoordModel ?? ai.standaard.antwoordModel;
  const antwoord = ai.antwoordModellen.find((m) => m.id === antwoordId) ?? ai.antwoordModellen[0];
  const spraakId = v.spraakModel ?? ai.standaard.spraakModel;
  const spraak = ai.spraakModellen.find((m) => m.id === spraakId);
  const aanbieder = antwoord?.aanbieders.find((a) => a.id === v.aanbieder);
  const geavanceerd = p.modus === 'geavanceerd';
  const creativiteit = v.creativiteit ?? ai.standaard.creativiteit;

  const bewaar = () => {
    // Een aanbieder die het nieuwe model niet kent, valt weg (anders zou elke vraag mislukken).
    const schoon: AiVoorkeur = { ...v };
    if (schoon.aanbieder && !antwoord?.aanbieders.some((a) => a.id === schoon.aanbieder)) delete schoon.aanbieder;
    void p.api.bewaarAi(schoon).then(() => { zetBewaard(true); void laad(); }, (e: unknown) => zetFout(e instanceof Error ? e.message : 'Bewaren lukte niet.'));
  };

  return (
    <section class="kaart" data-testid="ai-kaart">
      <KaartKop titel="AI-model en regio" icoon="schild" kleur="blauw" />
      <span class="klein">Waarom stuurt de vragen van je kind via OpenRouter naar een AI-model. Altijd zonder opslag bij de aanbieder (Zero Data Retention) en zonder dat ze ervan leren. De veiligheidsregels gelden bij elk model.</span>

      <div class="ai-nu" data-testid="ai-nu">
        <div><span class="klein">Model</span><b>{antwoord?.naam ?? antwoordId}</b><span class="klein">{antwoord?.maker}</span></div>
        <div><span class="klein">Draait bij</span><b>{aanbieder?.naam ?? (ai.laatst.antwoord?.aanbieder ?? antwoord?.aanbieders.map((a) => a.naam).join(' of ') ?? '?')}</b>
          <span class="klein">{v.euRegio ? 'Alleen in de EU (OpenRouter EU)' : (aanbieder?.regio ?? ai.laatst.antwoord?.regio ?? antwoord?.aanbieders.map((a) => a.regio).join(' / '))}</span></div>
      </div>
      {!aanbieder && !v.euRegio && antwoord && antwoord.aanbieders.length > 1 && <span class="klein">OpenRouter kiest per vraag een van deze aanbieders. Kies er zelf één bij Geavanceerd.</span>}
      {antwoord?.aanbieders.some((a) => a.eu) && <span class="klein goed">Dit model draait in Europa.</span>}

      <ModelSelect id="ai-antwoordmodel" label="Model voor de antwoorden" modellen={ai.antwoordModellen} waarde={antwoordId} standaard={ai.standaard.antwoordModel} onKies={(id) => wijzig({ antwoordModel: id })} />
      {antwoord && <span class="klein" data-testid="ai-uitleg">{antwoord.uitleg}{antwoord.getest ? '' : ' Nog niet getest met de veiligheidstests van Waarom: probeer het eerst met een proefgesprek.'}</span>}

      {geavanceerd && (
        <div class="geavanceerd" data-testid="ai-geavanceerd">
          <ModelSelect id="ai-controlemodel" label="Model voor de veiligheidscontrole" modellen={ai.antwoordModellen} waarde={v.controleModel ?? ai.geldt.controleModel ?? ai.standaard.controleModel} standaard={ai.standaard.controleModel} onKies={(id) => wijzig({ controleModel: id })} />
          <span class="klein">Dit model keurt elke vraag en elk antwoord. Kies hier liefst een zorgvuldig model; het kost per vraag iets extra.</span>

          <div class="veld">
            <label for="ai-spraakmodel">Spraakherkenning (wat je kind zegt → tekst)</label>
            <select id="ai-spraakmodel" data-testid="ai-spraakmodel" value={spraakId} onChange={(e) => wijzig({ spraakModel: e.currentTarget.value })}>
              {ai.spraakModellen.map((m) => <option key={m.id} value={m.id}>{m.naam} · {m.maker}{m.id === ai.standaard.spraakModel ? ' · aanbevolen' : ''}</option>)}
            </select>
            {spraak && <span class="klein">{spraak.uitleg}{spraak.aanbieders.length > 0 && ` Draait bij: ${spraak.aanbieders.map((a) => `${a.naam} (${a.regio})`).join(', ')}.`}</span>}
          </div>

          <div class="veld">
            <label for="ai-aanbieder">Aanbieder (wie het model draait)</label>
            <select id="ai-aanbieder" data-testid="ai-aanbieder" value={aanbieder?.id ?? 'auto'} onChange={(e) => wijzig({ aanbieder: e.currentTarget.value === 'auto' ? undefined : e.currentTarget.value })}>
              <option value="auto">Automatisch (OpenRouter kiest)</option>
              {antwoord?.aanbieders.map((a) => <option key={a.id} value={a.id}>{a.naam} · {a.regio}</option>)}
            </select>
            <span class="klein">Met één vaste aanbieder weet je precies wie je vragen verwerkt. Is die aanbieder even onbereikbaar, dan werkt Waarom niet tot hij terug is.</span>
          </div>

          <label class="schakel"><input type="checkbox" data-testid="ai-eu" checked={v.euRegio === true} onChange={(e) => wijzig({ euRegio: e.currentTarget.checked || undefined })} /><span>Alles alleen in de EU verwerken</span></label>
          {v.euRegio && <div class="waarsch" data-testid="ai-eu-uitleg">Dit werkt alleen met een OpenRouter Business- of Enterprise-account. Met een gewoon account mislukt dan elke vraag. Doe na het bewaren een proefgesprek.</div>}

          <div class="veld">
            <label for="ai-creativiteit">Creativiteit van de antwoorden: {komma(creativiteit)}</label>
            <input id="ai-creativiteit" type="range" min={0} max={1} step={0.1} value={creativiteit} data-testid="ai-creativiteit" onInput={(e) => wijzig({ creativiteit: Number(e.currentTarget.value) })} />
            <span class="klein">Laag = voorspelbaar en feitelijk. Hoog = speelser, met meer variatie. Standaard {komma(ai.standaard.creativiteit)}. De veiligheidscontrole blijft altijd op de strengste stand.</span>
          </div>

          <Laatst l={ai.laatst.antwoord} wat="antwoord" />
          <Laatst l={ai.laatst.controle} wat="controle" />
          <Laatst l={ai.laatst.spraak} wat="spraak" />
          <button type="button" class="knop" style={{ alignSelf: 'flex-start' }} data-testid="ai-standaard" onClick={() => { zetV({}); zetBewaard(false); }}>Alles terug naar standaard</button>
        </div>
      )}

      <button type="button" class="knop blauw" style={{ alignSelf: 'flex-start' }} data-testid="ai-bewaar" onClick={bewaar}>Bewaren</button>
      {bewaard && <span class="klein goed" role="status" data-testid="ai-bewaard">Bewaard. De volgende vraag gaat al via deze keuze.</span>}
      {fout && <div class="fout" role="alert" data-testid="ai-fout">{fout}</div>}
    </section>
  );
}
