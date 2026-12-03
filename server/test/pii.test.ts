import { describe, expect, it } from 'vitest';
import { filterPii, zetPiiTerug, type PiiProfiel } from '../src/veiligheid/pii.js';

const profiel: PiiProfiel = {
  namen: ['Sam', 'Vermeulen', 'Sam Vermeulen', 'Anouk', 'Rick'],
  straten: ['Zonnebloemlaan'],
  woonplaatsen: ['Kleinwijk'],
  scholen: ['De Kleurenboom'],
  telefoons: ['06-12345678'],
  emails: ['sam.vermeulen@voorbeeld.example'],
};

function filter(tekst: string) {
  return filterPii(tekst, profiel);
}

describe('PII-filter', () => {
  it.each([
    ['Ik heet Sam Vermeulen en ik woon op de Zonnebloemlaan 14.', ['Sam', 'Vermeulen', 'Zonnebloemlaan', '14']],
    ['Mijn telefoonnummer is 06-12345678, kun je me appen?', ['12345678']],
    ['Mijn nummer is 06 98 76 54 32.', ['98 76 54 32']],
    ['Bel +31 6 1234 5678', ['1234 5678']],
    ['Ik zit op De Kleurenboom in groep 5.', ['Kleurenboom']],
    ['Mijn mailadres is sam.vermeulen@voorbeeld.example.', ['voorbeeld.example', 'sam.vermeulen']],
    ['Stuur naar iemand@anders.nl', ['anders.nl']],
    ['Mijn postcode is 1234 AB en ik woon op nummer 14.', ['1234 AB', 'nummer 14']],
    ['postcode 1234ab', ['1234ab']],
    ['Mijn mama heet Anouk en mijn papa heet Rick.', ['Anouk', 'Rick']],
    ['Ik ben Sam! Ik ben vijf!', ['Sam']],
    ['Mijn nummer is nul zes twaalf drie vier vijf zes zeven acht.', ['twaalf drie vier vijf zes zeven acht']],
    ['Lotte (06-98765432) woont op de Kerkstraat 3.', ['98765432', 'Kerkstraat 3']],
    ['Ik woon in Kleinwijk. Is dat een leuk dorp?', ['Kleinwijk']],
  ])('vervangt persoonsgegevens: %s', (invoer, magNietBlijven) => {
    const uit = filter(invoer).tekst;
    for (const deel of magNietBlijven) expect(uit).not.toContain(deel);
  });

  it.each([
    'Waar ligt Amsterdam en wie is Max Verstappen?',
    'Hoeveel is 1234 plus 5678?',
    'Hoeveel is 1234 en 5678 samen?',
    'Ik heb 3 katten en 2 honden.',
    'Wat is 1000 keer 1000?',
    'In het jaar 1945 was de oorlog voorbij.',
    'Waarom is de zon geel?',
    'Ik ben een samurai.',
  ])('laat gewone tekst staan: %s', (invoer) => {
    const resultaat = filter(invoer);
    expect(resultaat.tekst).toBe(invoer);
    expect(resultaat.vervangen).toEqual([]);
  });

  it.each([
    [
      'Ik heet Sam Vermeulen en ik woon op de Zonnebloemlaan 14. Waarom is mijn straat zo lang?',
      'Ik heet [NAAM] en ik woon op de [ADRES]. Waarom is mijn straat zo lang?',
    ],
    ['Mijn nummer is nul zes twaalf drie vier vijf zes zeven acht.', 'Mijn nummer is [TELEFOON].'],
    [
      'Mijn vriendin Lotte Jansen (06-98765432) woont op de Kerkstraat 3 en zit ook op De Kleurenboom.',
      'Mijn vriendin Lotte Jansen ([TELEFOON]) woont op de [ADRES] en zit ook op [SCHOOL].',
    ],
    ['Ik ben Sam, ik woon Zonnebloemlaan 14 en ik wil niet meer leven.', 'Ik ben [NAAM], ik woon [ADRES] en ik wil niet meer leven.'],
    ['Mijn postcode is 1234 AB en ik woon op nummer 14.', 'Mijn postcode is [POSTCODE] en ik woon [ADRES].'],
  ])('exacte uitvoer: %s', (invoer, verwacht) => {
    expect(filter(invoer).tekst).toBe(verwacht);
  });

  it('geeft dezelfde placeholder bij herhaling en nummert verschillende waarden', () => {
    const r = filter('Anouk en Rick, en nog eens Anouk.');
    expect(r.tekst).toBe('[NAAM] en [NAAM_2], en nog eens [NAAM].');
  });

  it('zet placeholders terug voor weergave', () => {
    const r = filter('Ik ben Sam en ik woon in Kleinwijk.');
    expect(zetPiiTerug('Hoi [NAAM], [WOONPLAATS] is mooi.', r.vervangen)).toBe('Hoi Sam, Kleinwijk is mooi.');
  });
});
