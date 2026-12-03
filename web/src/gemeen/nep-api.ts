// Nep-implementatie van KindApi: vaste antwoorden, streaming per zin. Geen netwerk.

import type { KindApi, KindProfiel, Leeftijdsgroep, VasteReden, VraagUitkomst } from './api.ts';
import type { WereldId } from '../../thema/index.ts';

export type NepGedrag = 'antwoord' | 'crisis' | VasteReden;

export interface NepOpties {
  gedrag: NepGedrag;
  leeftijd: Leeftijdsgroep;
  dagBudget: number;
  gebruikt: number;
  introGezien: boolean;
  wereld: WereldId;
  favorieten: WereldId[];
  /** pauze tussen gestreamde zinnen (ms) */
  zinPauzeMs: number;
  /** wachttijd voor de eerste zin (ms) */
  denkMs: number;
}

export const STANDAARD_NEP: NepOpties = {
  gedrag: 'antwoord',
  leeftijd: '6-8',
  dagBudget: 5,
  gebruikt: 0,
  introGezien: false,
  wereld: 'ruimte',
  favorieten: ['ruimte'],
  zinPauzeMs: 150,
  denkMs: 400,
};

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
  let thema = { favorieteWerelden: o.favorieten, actieveWereld: o.wereld, eigenKleuren: {} as KindProfiel['eigenKleuren'] };

  return {
    async profiel() {
      return {
        bijnaam: 'Sam',
        leeftijdsgroep: o.leeftijd,
        dagBudget: o.dagBudget,
        gebruikt,
        ouders: 'papa en mama',
        leesgemak: true,
        introGezien,
        ...thema,
      };
    },
    async bewaarThema(t) {
      thema = { ...t };
    },
    async markeerIntroGezien() {
      introGezien = true;
    },
    async vraag(_tekst): Promise<VraagUitkomst> {
      await new Promise((r) => setTimeout(r, o.denkMs));
      if (o.gedrag === 'crisis') return { soort: 'crisis' };
      if (o.gedrag !== 'antwoord') {
        return o.gedrag === 'buiten-tijden'
          ? { soort: 'vast', reden: o.gedrag, vanaf: '15:00' }
          : { soort: 'vast', reden: o.gedrag };
      }
      gebruikt += 1;
      const jong = o.leeftijd === '3-5';
      return {
        soort: 'antwoord',
        meta: {
          leervraag: 'Wat denk jij: waarom is de lucht ’s avonds soms oranje?',
          ...(jong ? { tipVoorOuder: 'Zoek samen een plaatje van de lucht en wijs de kleuren aan.' } : {}),
          hoeWeetJeDat: {
            wie: 'Wetenschappers die licht onderzoeken.',
            hoe: 'Ze doen proeven met licht en meten welke kleuren alle kanten op gaan.',
            anderen: 'Zoek op Wikikids naar “lucht”, of vraag het aan je juf.',
          },
          opdracht: 'Teken hoe de lucht er ’s avonds uitziet. Laat het aan een grote mens zien.',
          onderwerpen: ['de lucht'],
        },
        zinnen: stroom(jong ? ZINNEN_3_5 : ZINNEN_6_8, o.zinPauzeMs),
      };
    },
  };
}
