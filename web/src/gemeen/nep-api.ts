// Nep-implementatie van KindApi: vaste antwoorden, streaming per zin. Geen netwerk.

import { crisisRegels } from '../kind/vast-teksten.ts';
import { NietGekoppeld } from './api.ts';
import type { AntwoordMeta, KindApi, KindProfiel, Leeftijdsgroep, VasteReden, VraagUitkomst } from './api.ts';
import { vasteTekst } from '../kind/teksten.ts';
import type { WereldId } from '../../thema/index.ts';

/** Nep: de tien stemmen (5 mannen, 5 vrouwen), zoals de server ze geeft. */
const NEP_STEMMEN = ['Man', 'Vrouw', 'Man', 'Vrouw', 'Man', 'Vrouw', 'Man', 'Vrouw', 'Man', 'Vrouw'].map((g, i) => ({
  waarde: ['nl_NL-pim-medium', 'nl-NL-Chirp3-HD-Aoede', 'nl_NL-ronnie-medium', 'nl-NL-Chirp3-HD-Kore', 'nl_NL-alex-medium', 'nl-NL-Chirp3-HD-Leda', 'nl_BE-rdh-medium', 'nl-NL-Chirp3-HD-Zephyr', 'nl_BE-flemishguy-medium', 'nl_BE-nathalie-medium'][i] as string,
  titel: `Stem ${i + 1}`,
  uitleg: g,
}));

export type NepGedrag = 'antwoord' | 'crisis' | VasteReden;

export interface NepOpties {
  gedrag: NepGedrag;
  leeftijd: Leeftijdsgroep;
  dagBudget: number;
  gebruikt: number;
  introGezien: boolean;
  /** de ouder las een gesprek (6–8): het kind krijgt één keer de melding */
  bekeken: boolean;
  /** ?modus=partner: de server weet niet wat een ouder opent, dus geen "ouder las" en de eerlijke 6–8-tekst */
  partner?: boolean;
  /** `true`: delen weigert */
  deelFout: boolean;
  /** `true`: bevestigen dat het gelezen is mislukt */
  bekekenFout: boolean;
  wereld: WereldId;
  favorieten: WereldId[];
  /** pauze tussen gestreamde zinnen (ms) */
  zinPauzeMs: number;
  /** wachttijd voor de eerste zin (ms) */
  denkMs: number;
  /** `true`: het antwoord blijft in "denkt na" tot de test `window.__nepDenkVrij()` aanroept (geen tijdwedstrijd) */
  denkHoud: boolean;
  /** de meta komt zoveel ms na de laatste zin ('mislukt' = de meta weigert) */
  metaMs: number | 'mislukt';
  /** de tablet is nog niet gekoppeld; koppelen lukt met `goed` als code */
  ongekoppeld: boolean;
  /** `mislukt`: wisGesprekken weigert */
  wisFout: boolean;
  /** de server stuurt lege velden in de meta mee (leervraag, Hoe weet je dat, opdracht) */
  metaLeeg: boolean;
}

export const STANDAARD_NEP: NepOpties = {
  gedrag: 'antwoord',
  leeftijd: '6-8',
  dagBudget: 5,
  gebruikt: 0,
  introGezien: false,
  bekeken: false,
  deelFout: false,
  bekekenFout: false,
  wereld: 'ruimte',
  favorieten: ['ruimte'],
  zinPauzeMs: 150,
  denkMs: 400,
  denkHoud: false,
  metaMs: 0,
  ongekoppeld: false,
  wisFout: false,
  metaLeeg: false,
};

/** de code die de nep-server als geldig kent */
export const NEP_KOPPELCODE = 'goed';

const ZINNEN_6_8 = [
  'Zonlicht lijkt wit, maar er zitten alle kleuren in.',
  'Als het licht door de lucht gaat, botst het tegen heel kleine deeltjes.',
  'Blauw licht kaatst daarbij het meest alle kanten op.',
  'Daarom zie je overal blauw.',
];
const ZINNEN_3_5 = [
  'De lucht is blauw door het zonlicht.',
  'Blauw licht gaat alle kanten op.',
];

async function* stroom(zinnen: string[], pauzeMs: number): AsyncGenerator<string> {
  for (const z of zinnen) {
    await new Promise((r) => setTimeout(r, pauzeMs));
    yield z;
  }
}

export function maakNepApi(opties: Partial<NepOpties> = {}): KindApi {
  const o = { ...STANDAARD_NEP, ...opties };
  let gebruikt = o.gebruikt;
  let introGezien = o.introGezien;
  let gedeeld = false;
  let bekeken = o.bekeken ? { door: 'Papa', tijd: 'gisteren 19:02' } : null;
  let gekoppeld = !o.ongekoppeld;
  let wisAantal = 0;
  let stemKeuze = 'nl_NL-pim-medium';
  let thema = { favorieteWerelden: o.favorieten, actieveWereld: o.wereld, eigenKleuren: {} as KindProfiel['eigenKleuren'] };

  return {
    async profiel() {
      if (!gekoppeld) throw new NietGekoppeld();
      return {
        bijnaam: 'Sam',
        leeftijdsgroep: o.leeftijd,
        dagBudget: o.dagBudget,
        gebruikt,
        ouders: 'papa en mama',
        leesgemak: true,
        introGezien,
        laatsteGesprekGedeeld: gedeeld,
        bekekenDoorOuder: o.partner ? null : bekeken,
        ...(o.partner ? { ouderLeesMelding: false } : {}),
        ...thema,
        stem: stemKeuze,
        stemmen: NEP_STEMMEN,
      };
    },
    async bewaarThema(t) {
      thema = { ...t };
    },
    async bewaarStem(s) {
      stemKeuze = s;
    },
    async deelLaatsteGesprek(nieuw) {
      await new Promise((r) => setTimeout(r, 30));
      if (o.deelFout) throw new Error('delen mislukt');
      gedeeld = nieuw;
      (globalThis as { __nepGedeeld?: boolean }).__nepGedeeld = nieuw;
    },
    async bevestigBekeken() {
      if (o.bekekenFout) throw new Error('bekeken mislukt');
      bekeken = null;
      (globalThis as { __nepBekekenBevestigd?: boolean }).__nepBekekenBevestigd = true;
    },
    async markeerIntroGezien() {
      introGezien = true;
    },
    async koppel(code) {
      if (code === NEP_KOPPELCODE) {
        gekoppeld = true;
        return { ok: true };
      }
      return { ok: false, reden: code === 'oud' ? 'verlopen' : code === 'storing' ? 'storing' : 'ongeldig' };
    },
    async wisGesprekken() {
      await new Promise((r) => setTimeout(r, 50));
      if (o.wisFout) throw new Error('wissen mislukt');
      wisAantal += 1;
      (globalThis as { __nepGewist?: number }).__nepGewist = wisAantal;
    },
    async vraag(_tekst): Promise<VraagUitkomst> {
      // met denkHoud staat de vrijgave klaar vóór er iets te wachten valt, zodat de test haar nooit te vroeg of te laat aanroept
      const vrijgave = o.denkHoud ? new Promise<void>((vrij) => { (globalThis as { __nepDenkVrij?: () => void }).__nepDenkVrij = vrij; }) : null;
      await new Promise((r) => setTimeout(r, o.denkMs));
      if (vrijgave) await vrijgave;
      if (o.gedrag === 'crisis') {
        return { soort: 'crisis', tekst: crisisRegels(null, o.leeftijd === '3-5').join('\n') };
      }
      if (o.gedrag !== 'antwoord') {
        const vanaf = o.gedrag === 'buiten-tijden' ? '15:00' : undefined;
        const tekst = `${vasteTekst(o.gedrag, 'papa en mama', vanaf)} Wil je praten? Bel de Kindertelefoon: 0800-0432.`;
        return vanaf ? { soort: 'vast', reden: o.gedrag, tekst, vanaf } : { soort: 'vast', reden: o.gedrag, tekst };
      }
      gebruikt += 1;
      const jong = o.leeftijd === '3-5';
      const meta: AntwoordMeta = {
          leervraag: 'Wat denk jij: waarom is de lucht ’s avonds soms oranje?',
          ...(jong ? { tipVoorOuder: 'Zoek samen een plaatje van de lucht en wijs de kleuren aan.' } : {}),
          hoeWeetJeDat: {
            wie: 'Wetenschappers die licht onderzoeken.',
            hoe: 'Ze doen proeven met licht en meten welke kleuren alle kanten op gaan.',
            anderen: 'Zoek op Wikikids naar “lucht”, of vraag het aan je juf.',
          },
          opdracht: 'Teken hoe de lucht er ’s avonds uitziet. Laat het aan een grote mens zien.',
          onderwerpen: ['de lucht'],
      };
      const zinnen = jong ? ZINNEN_3_5 : ZINNEN_6_8;
      // De meta volgt na de laatste zin, zoals bij de echte server.
      if (o.metaLeeg) Object.assign(meta, { leervraag: '', opdracht: '', hoeWeetJeDat: { wie: '', hoe: 'Ze meten het.', anderen: '' } });
      const metaKlaar = new Promise<AntwoordMeta>((los, faal) => {
        setTimeout(() => (o.metaMs === 'mislukt' ? faal(new Error('meta mislukt')) : los(meta)), zinnen.length * o.zinPauzeMs + (o.metaMs === 'mislukt' ? 0 : o.metaMs));
      });
      metaKlaar.catch(() => undefined); // geen "unhandled rejection" als niemand luistert
      return { soort: 'antwoord', zinnen: stroom(zinnen, o.zinPauzeMs), meta: metaKlaar };
    },
  };
}
