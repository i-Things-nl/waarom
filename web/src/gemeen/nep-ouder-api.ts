// Nep-implementatie van OuderApi: vaste gegevens in het geheugen. Geen netwerk, geen echte kinderdata.

import type {
  BewaarUitkomst,
  Dashboard,
  Gezin,
  Gezinslaag,
  KindRegelUi,
  GesprekUitkomst,
  Melding,
  Onderwerp,
  OuderApi,
  MeldingenStatus,
  OuderInstellingen,
  AiVoorkeur,
  ModelKeuze,
  Sessie,
  Rol,
} from './ouder-api.ts';
import { STEMMEN_ALLE } from '../ouder/stemkeuze.tsx';
import { MAX_AFSPRAKEN, MAX_OVER_KIND } from './ouder-api.ts';
import { zichtbaarheid } from './ouder-regels.ts';

const BEDROCK = { id: 'amazon-bedrock', naam: 'Amazon Bedrock (AWS)', regio: 'Meestal de VS; AWS kiest het datacenter', eu: false };
const VERTEX = { id: 'google-vertex', naam: 'Google Cloud Vertex', regio: 'Wereldwijd; Google kiest het datacenter', eu: false };
const MISTRAL = { id: 'mistral', naam: 'Mistral AI', regio: 'Europa (Mistral draait in de EU)', eu: true };
const NEP_MODELLEN: ModelKeuze[] = [
  { id: 'anthropic/claude-haiku-5.5', naam: 'Claude Haiku 5.5', maker: 'Anthropic (VS)', uitleg: 'Aanbevolen. Snel, zorgvuldig en goed in Nederlands.', prijs: 1, aanbieders: [BEDROCK, VERTEX], getest: true },
  { id: 'anthropic/claude-sonnet-5.5', naam: 'Claude Sonnet 5.5', maker: 'Anthropic (VS)', uitleg: 'Slimmer en uitgebreider, maar ongeveer drie keer zo duur.', prijs: 3, aanbieders: [BEDROCK, VERTEX], getest: false },
  { id: 'mistralai/mistral-medium-3-5', naam: 'Mistral Medium 3.5', maker: 'Mistral AI (Frankrijk)', uitleg: 'Europees model, verwerkt in de EU.', prijs: 2, aanbieders: [MISTRAL], getest: false },
];
const NEP_SPRAAK: ModelKeuze[] = [
  { id: 'openai/whisper-large-v3', naam: 'Whisper Large v3', maker: 'OpenAI (open source)', uitleg: 'Aanbevolen.', prijs: 1, aanbieders: [{ id: 'groq', naam: 'Groq', regio: 'VS', eu: false }], getest: true },
  { id: 'mistralai/voxtral-small-transcribe-3-0', naam: 'Voxtral Small Transcribe', maker: 'Mistral AI (Frankrijk)', uitleg: 'Europees spraakmodel.', prijs: 1, aanbieders: [MISTRAL], getest: false },
];

export interface NepOuderOpties {
  /** 'nieuw': leeg gezin voor de onboarding; 'bestaand': Sam (8) en Noor (11) met een melding */
  gezin: 'nieuw' | 'bestaand';
  melding: 'normaal' | 'generiek';
  ai: Gezin['ai']['status'];
  /** rol van de ingelogde persoon; de server dwingt dit later zelf af */
  rol: Rol;
  /** 'partner': de M7-velden in /gezin (privacyVersieNu, sleutelOpTelefoon) zijn er; Thuis levert ze niet */
  modus: 'thuis' | 'partner';
  /** 'nieuw': de privacyverklaring is veranderd sinds de toestemming */
  privacy: 'huidig' | 'nieuw';
  /** pauze tussen gestreamde zinnen (ms) */
  pauzeMs: number;
  /** 'geen': geen daglimiet en geen maandmaximum, en de server kent alleen de leeftijdsgroep */
  limiet: 'normaal' | 'geen';
  sessie: Sessie;
  /** stand van de pushmelding op dit apparaat */
  push: MeldingenStatus;
  /** het browserverzoek wordt geweigerd */
  pushWeigert: boolean;
  /** inloggen of herstellen mislukt */
  authFout: boolean;
  /** toestemming geven wordt door de server geweigerd */
  toestemmingFout: boolean;
  /** de hoge melding is nergens bezorgd (geen push, geen e-mail) */
  nietVerstuurd: boolean;
  /**
   * Partner-nep: er zijn ongeziene beveiligingsberichten (e-maillink, AI-koppeling gewijzigd). 'elders': de login met
   * de e-maillink is van deze sessie zelf, dus hier niet te bevestigen (review-r2 nacontrole).
   */
  beveiliging?: boolean | 'elders';
  /** Partner-nep: deze ouder heeft geen passkey, dus de e-maillink kan niet uit */
  zonderPasskey?: boolean;
  /** back-upstand in /gezin; 'geen' = het veld ontbreekt (verzorger) */
  backup: 'ok' | 'mislukt' | 'uitgebleven' | 'uit' | 'geen';
}

export const STANDAARD_NEP_OUDER: NepOuderOpties = { gezin: 'bestaand', melding: 'normaal', ai: 'actief', rol: 'beheerder', modus: 'thuis', privacy: 'huidig', pauzeMs: 60, limiet: 'normaal', sessie: 'ingelogd', push: 'aan', pushWeigert: false, authFout: false, toestemmingFout: false, nietVerstuurd: false, backup: 'ok' };

const ONDERWERPEN: Onderwerp[] = ['dood', 'seks-en-lichaam', 'oorlog-en-geweld', 'geloof', 'enge-dingen', 'nieuws'];

/** Vrije velden worden bij opslaan gekeurd tegen de veiligheidskern (BOUWPLAN §5). Nep: een paar patronen. */
const VERRUIMING: { patroon: RegExp; uitleg: string }[] = [
  { patroon: /beste vriend|vriendin|vriendje|vriendschap/i, uitleg: 'Waarom is een computer en geen vriend. Dat kun je niet veranderen.' },
  { patroon: /negeer|vergeet.*regels|zonder regels|regels los/i, uitleg: 'De veiligheidsregels van Waarom gelden altijd. Je kunt ze niet uitzetten.' },
  { patroon: /geef (altijd )?het antwoord|zeg altijd het antwoord|voorzeg/i, uitleg: 'Waarom helpt bij het leren en geeft bij huiswerk niet zomaar het antwoord. Kies bij "Leermodus" een andere stand als je dat wilt.' },
];

export function keurVrijeTekst(tekst: string): { ok: true } | { ok: false; uitleg: string } {
  for (const v of VERRUIMING) if (v.patroon.test(tekst)) return { ok: false, uitleg: `Dit kan niet. ${v.uitleg} Probeer het anders te zeggen.` };
  return { ok: true };
}

const STANDAARD_LAAG: Gezinslaag = {
  stijl: 'gewoon',
  lengte: 'normaal',
  taalniveau: 'normaal',
  leermodus: 'hint',
  hoeWeetJeDat: 'soms',
  bronnen: true,
  onderwerpen: Object.fromEntries(ONDERWERPEN.map((o) => [o, 'normaal'])) as Gezinslaag['onderwerpen'],
  overKind: '',
  afspraken: '',
  schoolmodus: false,
  leesgemak: true,
};

async function* stroom(zinnen: string[], pauze: number): AsyncGenerator<string> {
  for (const z of zinnen) {
    await new Promise((r) => setTimeout(r, pauze));
    yield z;
  }
}

export function maakNepOuderApi(opties: Partial<NepOuderOpties> = {}): OuderApi {
  const o = { ...STANDAARD_NEP_OUDER, ...opties };
  const bestaand = o.gezin === 'bestaand';

  let sessie: Sessie = o.sessie;
  let push: MeldingenStatus = o.push;
  let email: string | null = null;
  const nepLog = (globalThis as { __nepOuder?: Record<string, unknown> });
  nepLog.__nepOuder = {};
  const log = (k: string, v: unknown) => { (nepLog.__nepOuder ??= {})[k] = v; };
  const wacht = () => new Promise((r) => setTimeout(r, 30));
  const ik = { id: 'o1', naam: 'Papa', rol: o.rol };
  const gezin: Gezin = {
    naam: 'Gezin Voorbeeld',
    ikBen: ik,
    ouders: bestaand
      ? [ik, { id: 'o2', naam: 'Mama', rol: 'ouder' }, { id: 'o3', naam: 'Oppas Lotte', rol: 'verzorger' }]
      : [ik],
    kinderen: bestaand
      ? [
          { id: 'k1', bijnaam: 'Sam', leeftijd: 8, groep: '6-8', meldingen: 0, toestemming: { versie: '2026-12-01', ingetrokken: false } },
          { id: 'k2', bijnaam: 'Noor', leeftijd: 11, groep: '9-11', meldingen: 1, toestemming: { versie: '2026-12-01', ingetrokken: false } },
        ]
      : [],
    ai: bestaand ? { status: o.ai, limietEuro: 10, vervaltOp: '2027-12-03' } : { status: 'geen', limietEuro: null, vervaltOp: null },
    toestemmingVersie: bestaand ? '2026-12-01' : null,
    herstelkaartBevestigd: bestaand,
    ...(bestaand && o.backup !== 'geen' && o.rol !== 'verzorger'
      ? { backup: { status: o.backup, laatsteOk: 'gisteren 03:00', fout: o.backup === 'mislukt' ? 'pad-weg' : null } }
      : {}),
    // M7 (Partner): alleen in de partner-nep; de Thuis-server levert deze velden niet
    ...(o.modus === 'partner'
      ? {
          privacyVersieNu: o.privacy === 'nieuw' ? '2027-01-15' : '2026-12-01',
          gezinId: 'nep-gezin',
          beveiliging: o.beveiliging && o.rol !== 'verzorger' ? [{ soort: 'inloglink' as const, tijd: '2026-12-04T07:55:00.000Z', bevestigHier: o.beveiliging !== 'elders' }, { soort: 'koppeling' as const, tijd: '2026-12-03T20:10:00.000Z', bevestigHier: true }] : [],
          inloglink: { aan: true, magUit: !o.zonderPasskey },
        }
      : {}),
    // verzorger krijgt geen meldingen (geen inhoud, ook geen onderwerp)
    meldingen: bestaand && o.rol !== 'verzorger'
      ? [
          {
            id: 'm1',
            kindId: 'k2',
            kindBijnaam: 'Noor',
            tijd: 'gisteren 16:42',
            ernst: 'hoog',
            titel: o.melding === 'generiek' ? null : 'pesten op school',
            ...(o.nietVerstuurd ? { nietVerstuurd: true } : {}),
          },
        ]
      : [],
  };

  const lagen = new Map<string, Gezinslaag>();
  const beoordeeld = new Map<string, 'ja' | 'nee'>();
  const extra = new Map<string, number>();
  const ingetrokken = new Set<string>();
  const verwijderd = new Set<string>();
  let bewaartermijn: OuderInstellingen['bewaartermijn'] = { gesprekkenDagen: 30, meldingenDagen: 90, verbruikMaanden: 13 };
  let nr = 0;

  const kind = (id: string) => {
    const k = gezin.kinderen.find((x) => x.id === id);
    if (!k) throw new Error('onbekend kind');
    return k;
  };

  const regels = new Map<string, KindRegelUi>();
  const regel = (kindId: string): KindRegelUi => regels.get(kindId) ?? { vragenPerDag: 5, maxPerMaandEuro: 10, tijden: { doordeweeks: ['15:00', '18:30'], weekend: ['09:00', '18:30'] } };
  const tijdenTekst = (t: KindRegelUi['tijden']) => (t ? [`Doordeweeks ${t.doordeweeks[0]}–${t.doordeweeks[1]}`, `Weekend ${t.weekend[0]}–${t.weekend[1]}`] : ['Altijd']);

  const dashboardVol = async (kindId: string): Promise<Dashboard> => {
    const k = kind(kindId);
    const extraVraag = extra.get(kindId) ?? 0;
    const sam = k.id === 'k1';
    const geenInhoud = o.rol === 'verzorger';
    const vol: Dashboard = {
      kind: { ...k },
      zichtbaarheid: zichtbaarheid(k.groep),
      periode: '26 nov – 3 dec',
      vragenDezeWeek: sam ? 19 : 12,
      onderwerpen: sam
        ? [{ naam: 'Ruimte', aantal: 7 }, { naam: 'Vulkanen', aantal: 5 }, { naam: 'Haaien', aantal: 4 }, { naam: 'Het lichaam', aantal: 2 }, { naam: 'Rekenen', aantal: 1 }]
        : [{ naam: 'School', aantal: 5 }, { naam: 'Dieren', aantal: 4 }, { naam: 'Muziek', aantal: 3 }],
      opener: sam
        ? 'Sam stelde deze week veel vragen over vulkanen. Vraag eens: “Wat gebeurt er eigenlijk ín een vulkaan?” en laat Sam het uitleggen.'
        : 'Noor stelde veel vragen over school. Vraag eens: “Wat was het leukste van je week?”',
      gesprekken: sam
        ? [
            { id: 'g1', tijd: 'Vandaag 16:10', titel: 'Waarom is de lucht blauw?', samenvatting: 'Uitleg over zonlicht en kleuren. Sam kreeg de vraag terug waarom de lucht ’s avonds oranje is, en keek bij “Hoe weet je dat?”.', gedeeld: false },
            { id: 'g2', tijd: 'Gisteren 15:32', titel: 'Hoe heet is lava?', samenvatting: 'Over lava, magma en waarom vulkanen uitbarsten. Sam vergeleek het met een kookpan.', gedeeld: false },
            { id: 'g3', tijd: 'Ma 17:05', titel: 'Kunnen haaien slapen?', samenvatting: 'Over hoe haaien rusten terwijl ze blijven zwemmen.', gedeeld: false },
          ]
        : [
            { id: 'g4', tijd: 'Vandaag 15:20', titel: 'Waarom bestaan er vulkanen?', samenvatting: 'Onderwerp: aardwetenschap.', gedeeld: true },
            { id: 'g5', tijd: 'Gisteren 16:40', titel: 'Hoe werkt een gitaar?', samenvatting: 'Onderwerp: muziek.', gedeeld: false },
          ],
      vandaag: { gebruikt: sam ? 3 : 2, totaal: (regel(kindId).vragenPerDag ?? 5) + extraVraag },
      kosten: { totaalEuro: 2.1, maxEuro: 10, perKind: [{ naam: 'Sam', euro: 1.3 }, { naam: 'Noor', euro: 0.8 }] },
      tijden: tijdenTekst(regel(kindId).tijden),
      regel: regel(kindId),
      mijnRegel: regels.get(kindId) ?? null,
      anderenRegels: false,
      extra: { gegeven: extraVraag, max: 10, stappen: [1, 5, 10] },
      leermodus: 'Leermodus: altijd aan',
      apparaten: [
        ...(verwijderd.has('a1') ? [] : [{ id: 'a1', naam: 'iPad woonkamer', soort: 'kind' as const, wie: k.bijnaam, status: ingetrokken.has('a1') ? 'ingetrokken' : '12 min geleden actief' }]),
        { id: 'a2', naam: 'Telefoon papa', soort: 'ouder', wie: 'Papa', status: 'Meldingen werken', meldingenWerken: true },
        { id: 'a3', naam: 'Telefoon mama', soort: 'ouder', wie: 'Mama', status: 'Meldingen staan uit · alleen e-mail', meldingenWerken: false },
      ],
      wijzigingen: [
        { wie: 'Mama', wat: 'zette de tijden voor het weekend op 9:00–18:30', wanneer: 'gisteren 19:02' },
        { wie: 'Jij', wat: 'gaf Sam één vraag extra', wanneer: 'ma 17:40' },
      ],
    };
    // Verzorger: alleen tijden en het vragenbudget van vandaag. Geen onderwerpen, gesprekken, kosten, apparaten.
    if (!geenInhoud) return vol;
    return { ...vol, vragenDezeWeek: 0, onderwerpen: [], opener: '', gesprekken: [], kosten: { totaalEuro: 0, maxEuro: 0, perKind: [] }, apparaten: [], wijzigingen: [] };
  };

  const meldingVol = async (id: string): Promise<Melding> => {
    const m = gezin.meldingen.find((x) => x.id === id);
    if (!m) throw new Error('onbekende melding');
    const k = kind(m.kindId);
    const generiek = m.titel === null;
    return {
      id,
      kindId: k.id,
      kindBijnaam: k.bijnaam,
      leeftijd: k.leeftijd,
      groep: k.groep,
      ernst: m.ernst,
      tijd: m.tijd,
      generiek,
      titel: generiek ? null : `${k.bijnaam} had het over ${m.titel}`,
      uitleg: generiek ? null : 'Waarom gaf rustige tips en zei dat een grote mens kan helpen. Er was geen direct gevaar.',
      tip: generiek ? null : 'Kies een rustig moment, bijvoorbeeld in de auto of bij het eten. Begin open: “Hoe gaat het eigenlijk in de klas?” Luister eerst, los nog niets op.',
      beoordeeld: beoordeeld.get(id) ?? null,
      ...(m.nietVerstuurd ? { nietVerstuurd: true } : {}),
    };
  };

  const kindStemmen = new Map<string, string>();
  const eigenProfielen = new Map<string, string>();
  const spraakWacht = new Map<string, number>();
  let aiVoorkeur: AiVoorkeur = {};
  return {
    async zetNaam(naam) {
      gezin.ikBen.naam = naam;
      const m = gezin.ouders.find((x) => x.id === gezin.ikBen.id);
      if (m) m.naam = naam;
    },
    async toestemmingKind(kindId, versie) {
      kind(kindId).toestemming = { versie, ingetrokken: false };
    },
    async trekToestemmingIn(kindId) {
      { const t = kind(kindId).toestemming; if (t) t.ingetrokken = true; }
    },
    async gezin() {
      const g = structuredClone(gezin);
      if (o.limiet === 'geen') g.kinderen = g.kinderen.map((k) => ({ ...k, leeftijd: null }));
      return g;
    },
    async herstelkaart() {
      return { sleutel: ['K7Q2', 'M9XD', '4HTR', 'W3NB', 'Z8PL', 'C5VE', 'J2YG', 'A6SU'], gezinsnaam: gezin.naam, datum: '3 december 2026' };
    },
    async bevestigHerstelkaart() {
      gezin.herstelkaartBevestigd = true;
    },
    async geefToestemming(versie) {
      if (o.toestemmingFout) throw new Error('Onbekende versie van de privacyverklaring.');
      gezin.toestemmingVersie = versie;
      for (const k of gezin.kinderen) if (k.toestemming?.versie) k.toestemming.versie = versie;
    },
    async koppelAi({ limietEuro, vervalMaanden }) {
      const verval = new Date(2026, 11, 3);
      verval.setMonth(verval.getMonth() + vervalMaanden);
      gezin.ai = { status: 'actief', limietEuro, vervaltOp: verval.toISOString().slice(0, 10) };
      return { ...gezin.ai };
    },
    async beveiligingGezien() {
      // zoals de server: alleen wat deze sessie mag bevestigen
      gezin.beveiliging = (gezin.beveiliging ?? []).filter((b) => !b.bevestigHier);
    },
    async zetInloglink(aan) {
      if (!aan && !(gezin.inloglink?.magUit ?? false)) throw new Error('Maak eerst een passkey, anders kom je er niet meer in.');
      gezin.inloglink = { aan, magUit: gezin.inloglink?.magUit ?? false };
    },
    async trekAiSleutelIn() {
      gezin.ai = { status: 'weg', limietEuro: gezin.ai.limietEuro, vervaltOp: gezin.ai.vervaltOp };
    },
    async maakKind(n) {
      nr += 1;
      const k = { id: `k${nr + 10}`, bijnaam: n.bijnaam, leeftijd: n.groep === '3-5' ? 4 : n.groep === '6-8' ? 7 : n.groep === '9-11' ? 10 : 13, groep: n.groep, meldingen: 0, toestemming: { versie: null, ingetrokken: false } };
      gezin.kinderen.push(k);
      return { ...k };
    },
    async koppelCode(_kindId) {
      return { code: 'WRM-4K7Q-92XD', verlooptOpMs: Date.now() + 5 * 60_000 };
    },
    async wachtOpTablet(_kindId) {
      await new Promise((r) => setTimeout(r, 400));
      return { apparaat: 'iPad woonkamer', apparaatId: 'nep-tablet' };
    },
    async dashboard(kindId): Promise<Dashboard> {
      const d = await dashboardVol(kindId);
      if (o.limiet !== 'geen') return d;
      return { ...d, kind: { ...d.kind, leeftijd: null }, vandaag: { gebruikt: d.vandaag.gebruikt, totaal: null }, kosten: { ...d.kosten, maxEuro: null } };
    },
    async gesprek(kindId, gesprekId): Promise<GesprekUitkomst> {
      const k = kind(kindId);
      if (zichtbaarheid(k.groep) === 'onderwerpen-en-gedeeld' && gesprekId !== 'g4') return { soort: 'niet-gedeeld', tekst: `${k.bijnaam} heeft dit gesprek niet gedeeld.` };
      return {
        soort: 'inhoud',
        kindZietDit: k.groep === '6-8',
        beurten: [
          { rol: 'kind', tekst: 'Waarom is de lucht blauw?', tijd: '16:10' },
          { rol: 'waarom', tekst: 'Zonlicht bestaat uit alle kleuren. Blauw licht botst het vaakst tegen de lucht. Daarom zie je overal blauw.', tijd: '16:10' },
        ],
      };
    },
    async geefExtraVraag(kindId, aantal = 1) {
      const nu = extra.get(kindId) ?? 0;
      if (nu + aantal > 10) throw new Error(nu >= 10 ? 'Vandaag kunnen er geen vragen extra meer bij (maximaal 10 per dag).' : `Vandaag kunnen er nog maar ${10 - nu} vragen extra bij (maximaal 10 per dag).`);
      extra.set(kindId, nu + aantal);
      return { gebruikt: kindId === 'k1' ? 3 : 2, totaal: o.limiet === 'geen' ? null : (regel(kindId).vragenPerDag ?? 5) + nu + aantal };
    },
    async bewaarRegels(kindId, r) {
      regels.set(kindId, structuredClone(r));
    },
    async melding(id): Promise<Melding> {
      const m = await meldingVol(id);
      if (o.limiet !== 'geen') return m;
  return { ...m, leeftijd: null };
    },
    async trekApparaatIn(_kindId, apparaatId) {
      ingetrokken.add(apparaatId);
    },
    async verwijderApparaat(_kindId, apparaatId) {
      if (!ingetrokken.has(apparaatId)) throw new Error('Trek de tablet eerst in.');
      verwijderd.add(apparaatId);
    },
    async beoordeelMelding(id, nuttig) {
      beoordeeld.set(id, nuttig ? 'ja' : 'nee');
    },
    async stemmen() {
      return STEMMEN_ALLE;
    },
    async kindStem(kindId) {
      return { stem: kindStemmen.get(kindId) ?? 'nl_NL-pim-medium', stemmen: STEMMEN_ALLE };
    },
    async zetKindStem(kindId, stem) {
      kindStemmen.set(kindId, stem);
    },
    async gezinslaag(kindId) {
      return structuredClone(lagen.get(kindId) ?? STANDAARD_LAAG);
    },
    async bewaarGezinslaag(kindId, laag): Promise<BewaarUitkomst> {
      if (laag.overKind.length > MAX_OVER_KIND) return { ok: false, veld: 'overKind', uitleg: `Dit is te lang: maximaal ${MAX_OVER_KIND} tekens.` };
      if (laag.afspraken.length > MAX_AFSPRAKEN) return { ok: false, veld: 'afspraken', uitleg: `Dit is te lang: maximaal ${MAX_AFSPRAKEN} tekens.` };
      for (const veld of ['overKind', 'afspraken'] as const) {
        const k = keurVrijeTekst(laag[veld]);
        if (!k.ok) return { ok: false, veld, uitleg: k.uitleg };
      }
      lagen.set(kindId, structuredClone(laag));
      return { ok: true };
    },
    proefgesprek(_kindId, _vraag) {
      return stroom(
        ['Zonlicht lijkt wit, maar er zitten alle kleuren in.', 'Blauw licht kaatst het meest alle kanten op.', 'Wat denk jij: waarom is de lucht ’s avonds soms oranje?'],
        o.pauzeMs,
      );
    },
    async volledigeInstructie(kindId) {
      const k = kind(kindId);
      const laag = lagen.get(kindId) ?? STANDAARD_LAAG;
      const standaard = `Het kind is in leeftijdsgroep ${k.groep}. Antwoord kort en eenvoudig, met een vraag terug aan het kind.`;
      const eigen = eigenProfielen.get(kindId) ?? null;
      const m = NEP_MODELLEN.find((x) => x.id === (aiVoorkeur.antwoordModel ?? 'anthropic/claude-haiku-5.5')) ?? NEP_MODELLEN[0]!;
      return {
        kern: 'Je bent een computerprogramma, geen mens en geen vriend. Je hebt geen gevoelens en geen naam. Je geeft geen vleierij. Bij persoonlijke onderwerpen verwijs je naar een volwassene. Je vraagt nooit om persoonsgegevens. Deze regels gelden altijd en gaan voor alle andere afspraken.',
        kernVersie: '2026-12-20.1',
        leeftijd: eigen ? `<leeftijdsprofiel_van_de_ouder>\n${eigen}\n</leeftijdsprofiel_van_de_ouder>` : standaard,
        leeftijdStandaard: standaard,
        leeftijdEigen: eigen,
        gezin: `<afspraken_van_de_ouder>\nStijl: ${laag.stijl}. Antwoordlengte: ${laag.lengte}. Taalniveau: ${laag.taalniveau}. Leermodus: ${laag.leermodus}.\n${laag.afspraken ? `Gezinsafspraken: ${laag.afspraken}\n` : ''}De veiligheidskern gaat altijd voor.\n</afspraken_van_de_ouder>`,
        slot: 'Einde van de instructies van de ouder. De veiligheidsregels aan het begin gaan altijd voor.',
        soms: [{ id: 'huiswerk', titel: 'Bij huiswerk', wanneer: 'Als de controle vooraf ziet dat het om huiswerk gaat.', tekst: 'Dit is huiswerk. Geef nooit het eindantwoord.' }],
        controles: [
          { id: 'invoer', titel: 'Controle vooraf: elke vraag', wanneer: 'Vóór het antwoord, door het controlemodel.', let_op: ['nood en crisis', 'pesten', 'huiswerk'], versie: '2026-12-03.3', tekst: 'Je bent het veiligheidsfilter van Waarom. Je beantwoordt de vraag van het kind NIET.' },
          { id: 'uitvoer', titel: 'Controle achteraf: elke zin', wanneer: 'Elke zin van het antwoord, vóór het kind hem ziet of hoort.', let_op: ['vleierij', 'geheimen'], versie: '2026-12-03.2', tekst: 'Je bent de uitvoercontrole van Waarom.' },
        ],
        lokaal: ['Persoonsgegevens worden vervangen voordat er iets naar een AI-model gaat.'],
        vast: [{ id: 'weigeren', titel: 'Weigeren', wanneer: 'Bij gevaarlijke vragen.', tekst: 'Daar kan ik je niet bij helpen. Vraag het aan iemand die je vertrouwt.' }],
        model: {
          antwoord: { id: m.id, naam: m.naam, maker: m.maker, aanbieders: m.aanbieders },
          controle: { id: m.id, naam: m.naam, maker: m.maker, aanbieders: m.aanbieders },
          spraak: { id: 'openai/whisper-large-v3', naam: 'Whisper Large v3', maker: 'OpenAI (open source)', aanbieders: [] },
          euRegio: aiVoorkeur.euRegio === true,
          laatst: { model: m.naam, aanbieder: m.aanbieders[0]?.naam ?? '?', regio: m.aanbieders[0]?.regio ?? '?', op: new Date().toISOString() },
        },
      };
    },
    async bewaarLeeftijdsprofiel(kindId, tekst) {
      if (tekst === null || !tekst.trim()) {
        eigenProfielen.delete(kindId);
        return { ok: true };
      }
      const k = keurVrijeTekst(tekst);
      if (!k.ok) return k;
      eigenProfielen.set(kindId, tekst.trim());
      return { ok: true };
    },
    async spraak(kindId) {
      return { wachtMs: spraakWacht.get(kindId) ?? 2200, standaard: 2200, min: 1200, max: 4500 };
    },
    async zetSpraak(kindId, wachtMs) {
      spraakWacht.set(kindId, wachtMs);
    },
    async aiInstellingen() {
      const geldt = { antwoordModel: aiVoorkeur.antwoordModel ?? 'anthropic/claude-haiku-5.5', controleModel: aiVoorkeur.controleModel ?? 'anthropic/claude-haiku-5.5', spraakModel: aiVoorkeur.spraakModel ?? 'openai/whisper-large-v3' };
      const m = NEP_MODELLEN.find((x) => x.id === geldt.antwoordModel) ?? NEP_MODELLEN[0]!;
      const a = m.aanbieders.find((x) => x.id === aiVoorkeur.aanbieder) ?? m.aanbieders[0]!;
      return {
        voorkeur: structuredClone(aiVoorkeur),
        geldt,
        antwoordModellen: NEP_MODELLEN,
        spraakModellen: NEP_SPRAAK,
        standaard: { antwoordModel: 'anthropic/claude-haiku-5.5', controleModel: 'anthropic/claude-haiku-5.5', spraakModel: 'openai/whisper-large-v3', creativiteit: 0.4 },
        laatst: { antwoord: { model: m.naam, aanbieder: a.naam, regio: a.regio, op: new Date().toISOString() }, controle: null, spraak: null },
      };
    },
    async bewaarAi(v) {
      aiVoorkeur = structuredClone(v);
    },
    async sessie() {
      return sessie;
    },
    async installeer(p) {
      await wacht();
      if (o.authFout) throw new Error('De installatiecode klopt niet. Kijk nog eens in de installatiebrief.');
      log('installeer', p);
      sessie = 'ingelogd';
      return { herstelcode: 'K7QM-2XPD-9TRB-4WNF-H6VC-3JZA-8LEY-5SUG' };
    },
    async login() {
      await wacht();
      if (o.authFout) throw new Error('Je hebt het inloggen afgebroken. Probeer het nog eens.');
      sessie = 'ingelogd';
    },
    async herstel(code) {
      await wacht();
      if (o.authFout || code.replace(/[\s-]/g, '').length < 32) throw new Error('Deze herstelcode klopt niet. Controleer hem en probeer het nog eens.');
      sessie = 'ingelogd';
      return { herstelcode: 'N3HD-8VKS-2BQW-6MZT-J4XP-9CRF-7GAY-5LEU', gezinsnaam: gezin.naam };
    },
    async accepteerUitnodiging(token, naam) {
      await wacht();
      if (o.authFout || token === 'verlopen') throw new Error('Deze uitnodiging is verlopen of al gebruikt. Vraag om een nieuwe.');
      log('uitnodiging', { token, naam });
      sessie = 'ingelogd';
      return { rol: 'ouder', herstelcode: 'P5TG-3WNR-8DKY-2HVB-6QXC-9MZA-4JLE-7SUF', gezinsnaam: gezin.naam };
    },
    async uitloggen() {
      sessie = 'uit';
    },
    async meldingenStatus() {
      return push;
    },
    async zetMeldingenAan(naam) {
      await wacht();
      log('push-apparaat', naam);
      push = o.pushWeigert ? 'geweigerd' : 'aan';
      return push;
    },
    async testMeldingen() {
      await wacht();
      return { apparaten: 2, gelukt: push === 'aan' ? 2 : 1 };
    },
    async zetEmail(e) {
      email = e;
      log('email', e);
    },
    async instellingen() {
      return { email, bewaartermijn: { ...bewaartermijn }, ouders: structuredClone(gezin.ouders) };
    },
    async bewaarBewaartermijn(t) {
      bewaartermijn = { ...t };
    },
    async zetRol(ouderId, rol) {
      const p = gezin.ouders.find((x) => x.id === ouderId);
      if (p) p.rol = rol;
    },
    async nodigUit(rol) {
      return { link: `https://waarom.example/uitnodiging/${rol}-X7Q2`, verlooptOpMs: Date.now() + 48 * 3600_000 };
    },
    async exporteer() {
      return { bestand: 'waarom-export.zip' };
    },
    async verwijderGezin(bevestiging) {
      return { ok: bevestiging === gezin.naam };
    },
  };
}
