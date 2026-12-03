// Nep-implementatie van OuderApi: vaste gegevens in het geheugen. Geen netwerk, geen echte kinderdata.

import type {
  BewaarUitkomst,
  Dashboard,
  Gezin,
  Gezinslaag,
  Melding,
  Onderwerp,
  OuderApi,
  OuderInstellingen,
  Rol,
} from './ouder-api.ts';
import { POORTCODE, TABLET_CODE, normaliseer } from './nep-sleutel.ts';
import { MAX_AFSPRAKEN, MAX_OVER_KIND } from './ouder-api.ts';
import { zichtbaarheid } from './ouder-regels.ts';

export interface NepOuderOpties {
  /** 'nieuw': leeg gezin voor de onboarding; 'bestaand': Sam (8) en Noor (11) met een melding */
  gezin: 'nieuw' | 'bestaand';
  melding: 'normaal' | 'generiek';
  ai: Gezin['ai']['status'];
  /** rol van de ingelogde persoon; de server dwingt dit later zelf af */
  rol: Rol;
  /** 'nieuw': de privacyverklaring is veranderd sinds de toestemming */
  privacy: 'huidig' | 'nieuw';
  /** pauze tussen gestreamde zinnen (ms) */
  pauzeMs: number;
}

export const STANDAARD_NEP_OUDER: NepOuderOpties = { gezin: 'bestaand', melding: 'normaal', ai: 'actief', rol: 'beheerder', privacy: 'huidig', pauzeMs: 60 };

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
    privacyVersieNu: o.privacy === 'nieuw' ? '2027-01-15' : '2026-12-01',
    herstelkaartBevestigd: bestaand,
    sleutelOpTelefoon: bestaand,
    backup: false,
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
          },
        ]
      : [],
  };

  const lagen = new Map<string, Gezinslaag>();
  const beoordeeld = new Map<string, 'ja' | 'nee'>();
  const extra = new Map<string, number>();
  const ingetrokken = new Set<string>();
  let bewaartermijn: OuderInstellingen['bewaartermijn'] = { gesprekkenDagen: 30, meldingenDagen: 90, verbruikMaanden: 13 };
  let nr = 0;

  const kind = (id: string) => {
    const k = gezin.kinderen.find((x) => x.id === id);
    if (!k) throw new Error('onbekend kind');
    return k;
  };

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
      kind(kindId).toestemming.ingetrokken = true;
    },
    async poortcode() {
      return { code: POORTCODE, verlooptOpMs: Date.now() + 5 * 60_000 };
    },
    async koppelTelefoon(invoer) {
      // QR-tekst of de code eronder; scannen zelf kan een nep niet
      const ok = normaliseer(invoer) === normaliseer(TABLET_CODE);
      if (ok) gezin.sleutelOpTelefoon = true;
      return { ok };
    },
    async herstelkaart() {
      return { sleutel: ['K7Q2', 'M9XD', '4HTR', 'W3NB', 'Z8PL', 'C5VE', 'J2YG', 'A6SU'], gezinsnaam: gezin.naam, datum: '3 december 2026' };
    },
    async bevestigHerstelkaart() {
      gezin.herstelkaartBevestigd = true;
    },
    async maakBackup() {
      gezin.backup = true;
      return { bestand: 'waarom-back-up.versleuteld' };
    },
    async gezin() {
      return structuredClone(gezin);
    },
    async geefToestemming(versie) {
      gezin.toestemmingVersie = versie;
      for (const k of gezin.kinderen) if (k.toestemming.versie) k.toestemming.versie = versie;
    },
    async koppelAi({ limietEuro, vervalMaanden }) {
      const verval = new Date(2026, 11, 3);
      verval.setMonth(verval.getMonth() + vervalMaanden);
      gezin.ai = { status: 'actief', limietEuro, vervaltOp: verval.toISOString().slice(0, 10) };
      return { ...gezin.ai };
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
    async koppelCode() {
      return { code: 'WRM-4K7Q-92XD', verlooptOpMs: Date.now() + 5 * 60_000 };
    },
    async wachtOpTablet() {
      await new Promise((r) => setTimeout(r, 400));
      return { apparaat: 'iPad woonkamer' };
    },
    async dashboard(kindId): Promise<Dashboard> {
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
        vandaag: { gebruikt: sam ? 3 : 2, totaal: (sam ? 5 : 5) + extraVraag },
        kosten: { totaalEuro: 2.1, maxEuro: 10, perKind: [{ naam: 'Sam', euro: 1.3 }, { naam: 'Noor', euro: 0.8 }] },
        tijden: ['Ma–vr 15:00–18:30', 'Za–zo 9:00–18:30'],
        leermodus: 'Leermodus: altijd aan',
        apparaten: [
          { id: 'a1', naam: 'iPad woonkamer', soort: 'kind', wie: k.bijnaam, status: ingetrokken.has('a1') ? 'Ingetrokken' : '12 min geleden actief' },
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
    },
    async geefExtraVraag(kindId) {
      extra.set(kindId, (extra.get(kindId) ?? 0) + 1);
      return { gebruikt: kindId === 'k1' ? 3 : 2, totaal: 5 + (extra.get(kindId) ?? 0) };
    },
    async trekApparaatIn(_kindId, apparaatId) {
      ingetrokken.add(apparaatId);
    },
    async melding(id): Promise<Melding> {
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
      };
    },
    async beoordeelMelding(id, nuttig) {
      beoordeeld.set(id, nuttig ? 'ja' : 'nee');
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
      return {
        kern: 'Je bent een computerprogramma, geen mens en geen vriend. Je hebt geen gevoelens en geen naam. Je geeft geen vleierij. Bij persoonlijke onderwerpen verwijs je naar een volwassene. Je vraagt nooit om persoonsgegevens. Deze regels gelden altijd en gaan voor alle andere afspraken.',
        leeftijd: `Het kind is in leeftijdsgroep ${k.groep}. Antwoord kort en eenvoudig, met een vraag terug aan het kind.`,
        gezin: `<afspraken_van_de_ouder>\nAntwoordlengte: ${laag.lengte}. Taalniveau: ${laag.taalniveau}. Leermodus: ${laag.leermodus}.\n${laag.afspraken ? `Gezinsafspraken: ${laag.afspraken}\n` : ''}De veiligheidskern gaat altijd voor.\n</afspraken_van_de_ouder>`,
      };
    },
    async instellingen() {
      return { bewaartermijn: { ...bewaartermijn }, ouders: structuredClone(gezin.ouders) };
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
