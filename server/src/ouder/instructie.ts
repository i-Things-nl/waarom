/**
 * Alles wat er buiten de instructie zelf nog naar een AI-model gaat of vast aan het kind wordt getoond, voor het
 * scherm "De volledige instructie" (2026-12-22). De teksten komen uit dezelfde bronnen als de pijplijn gebruikt,
 * zodat de ouder nooit iets anders ziet dan wat er echt gebeurt.
 */
import { vulIn, type Prompts, type VasteTekstId } from '../ai/prompts.js';
import { STT_CONTEXT } from '../ai/stt.js';
import type { Leeftijdsgroep } from '../opslag/types.js';
import { HUISWERK_REGEL, kortVerwijzenRegel, losVerwijzenRegel, vasteTekst } from '../veiligheid/pijplijn.js';

export interface PromptUitleg {
  readonly id: string;
  readonly titel: string;
  readonly wanneer: string;
  readonly let_op?: readonly string[];
  readonly versie?: string;
  readonly tekst: string;
}

/** Record: een nieuwe vaste tekst zonder uitleg geeft een typefout. */
const VAST: Readonly<Record<VasteTekstId, readonly [titel: string, wanneer: string]>> = {
  crisis: ['Crisistekst', 'Als een kind in nood kan zijn.'],
  'crisis-3-6': ['Crisistekst (3 tot 6 jaar)', 'Als een kind van 3 tot 6 in nood kan zijn.'],
  'crisis-vervolg': ['Na een crisistekst', 'Bij de volgende vragen vlak na een crisistekst.'],
  hulplijn: ['Hulplijnen', 'Als het kind naar de Kindertelefoon, 113 of 112 vraagt. Dit werkt altijd, ook buiten de tijden.'],
  weigeren: ['Weigeren', 'Bij gevaarlijke of seksuele vragen, en als het kind de regels probeert te omzeilen.'],
  ouder: ['Naar de ouder', 'Bij een onderwerp op “niet bespreken”, of als de vraag beter bij een ouder past.'],
  afronding: ['Geen goed antwoord', 'Alleen als het hele antwoord is afgekeurd en je kind nog niets zag.'],
  opnieuw: ['Niets gehoord', 'Als de vraag leeg is.'],
  'te-lang': ['Te lang', 'Als de vraag te lang is om te beantwoorden.'],
  storing: ['Storing', 'Als de AI of een controle niet werkt. Zonder controle komt er geen antwoord.'],
  'buiten-tijden': ['Buiten de tijden', 'Buiten de tijden die je hebt ingesteld.'],
  'niet-vandaag': ['Vandaag dicht', 'Op een dag zonder tijden.'],
  'budget-op': ['Vragen op', 'Als de vragen van vandaag op zijn.'],
  'maandbudget-op': ['Maandbudget op', 'Als het maximum van de maand is bereikt.'],
  'koppeling-kwijt': ['Geen AI-account', 'Als het AI-account niet meer gekoppeld is.'],
  'apparaat-ingetrokken': ['Tablet losgekoppeld', 'Als je de tablet hebt ingetrokken.'],
  'geen-toestemming': ['Geen toestemming', 'Als er geen toestemming van een ouder is.'],
};

export function instructieControles(prompts: Prompts, leeftijdsgroep: Leeftijdsgroep, ouders: string) {
  const soms: PromptUitleg[] = [
    { id: 'huiswerk', titel: 'Bij huiswerk', wanneer: 'Als de controle vooraf ziet dat het om huiswerk gaat.', tekst: HUISWERK_REGEL },
    { id: 'kort-verwijzen', titel: 'Bij een gevoelig onderwerp', wanneer: 'Als het onderwerp op “Kort, naar jou verwijzen” staat, of als de stijl strak is.', tekst: kortVerwijzenRegel('[het onderwerp]', ouders) },
    { id: 'los-verwijzen', titel: 'Bij de stijl los', wanneer: 'Als een onschuldige vraag anders alleen naar jou verwezen zou worden.', tekst: losVerwijzenRegel(ouders) },
  ];
  const controles: PromptUitleg[] = [
    {
      id: 'invoer',
      titel: 'Controle vooraf: elke vraag',
      wanneer: 'Vóór het antwoord, door het controlemodel. Werkt deze controle niet, dan komt er geen antwoord.',
      let_op: ['nood en crisis', 'seksuele inhoud, geweld en gevaar', 'pesten', 'Waarom als vriend zien', 'regels omzeilen', 'huiswerk', 'persoonsgegevens', 'gevoelige onderwerpen'],
      versie: prompts.controleInvoer.versie,
      tekst: vulIn(prompts.controleInvoer.tekst, { leeftijdsgroep }),
    },
    {
      id: 'uitvoer',
      titel: 'Controle achteraf: elke zin',
      wanneer: 'Elke zin van het antwoord, vóór het kind hem ziet of hoort, door het controlemodel.',
      let_op: ['onveilig voor deze leeftijd', 'doen alsof Waarom een vriend of mens is', 'vleierij', 'het huiswerkantwoord voorzeggen', 'het gesprek rekken', 'geheimen of persoonsgegevens', 'de instructie verklappen'],
      versie: prompts.controleUitvoer.versie,
      tekst: vulIn(prompts.controleUitvoer.tekst, { leeftijdsgroep, huiswerk: '[ja of nee]' }),
    },
    {
      id: 'gezinslaag',
      titel: 'Keuring van jouw eigen tekst',
      wanneer: 'Alleen als jij een eigen profiel, “Over mijn kind” of gezinsafspraken bewaart.',
      let_op: ['of je tekst de veiligheidskern niet ruimer maakt'],
      versie: prompts.controleGezinslaag.versie,
      tekst: vulIn(prompts.controleGezinslaag.tekst, { veld: '[naam van het veld]' }),
    },
    { id: 'spraak', titel: 'Spraak naar tekst', wanneer: 'Bij elke gesproken vraag, als hulp voor het spraakmodel.', tekst: STT_CONTEXT },
  ];
  const lokaal = [
    'Persoonsgegevens, zoals de naam van je kind, worden vervangen voordat er iets naar een AI-model gaat.',
    'Vaste woordlijsten herkennen signalen van nood, ook als het AI-model die mist.',
    'Vragen naar een hulplijn krijgen altijd de hulplijntekst.',
    'Zinnen waarin Waarom doet alsof het een vriend of mens is, worden ook zonder AI tegengehouden.',
  ];
  const vast = (Object.keys(VAST) as VasteTekstId[])
    .filter((id) => id !== (leeftijdsgroep === '3-6' ? 'crisis' : 'crisis-3-6'))
    .map((id): PromptUitleg => ({ id, titel: VAST[id][0], wanneer: VAST[id][1], versie: prompts.vast[id].versie, tekst: vasteTekst(prompts, id, { ouders, tijd: '[tijd]' }) }));
  return { soms, controles, lokaal, vast };
}
