/**
 * Nep-adapter voor tests en de deterministische eval-run: geen netwerk, vaste antwoorden.
 * Registreert elk verzoek, zodat tests kunnen nagaan wat er naar een aanbieder zou gaan.
 */
import { AiFout, type AiAdapter, type ChatAntwoord, type ChatVerzoek, type StreamDeel } from './types.js';

export interface NepAanroep {
  readonly verzoek: ChatVerzoek;
  readonly stream: boolean;
}

/** Een antwoordtekst, of een fout die de adapter moet gooien. */
export type NepAntwoord = string | AiFout;

export interface NepAdapter extends AiAdapter {
  readonly aanroepen: NepAanroep[];
}

export function maakNepAdapter(antwoord: (verzoek: ChatVerzoek) => NepAntwoord, naam = 'nep', stukGrootte = 7): NepAdapter {
  const aanroepen: NepAanroep[] = [];
  const verbruik = (tekst: string) => ({ invoerTokens: 100, uitvoerTokens: Math.ceil(tekst.length / 4), kostenUsd: 0.0001 });
  return {
    naam,
    aanroepen,
    chat(verzoek): Promise<ChatAntwoord> {
      aanroepen.push({ verzoek, stream: false });
      const uit = antwoord(verzoek);
      if (uit instanceof AiFout) return Promise.reject(uit);
      return Promise.resolve({ tekst: uit, verbruik: verbruik(uit) });
    },
    async *stream(verzoek): AsyncIterable<StreamDeel> {
      aanroepen.push({ verzoek, stream: true });
      const uit = antwoord(verzoek);
      if (uit instanceof AiFout) throw uit;
      for (let i = 0; i < uit.length; i += stukGrootte) {
        if (verzoek.signaal?.aborted) throw new AiFout('afgebroken', 'Aanroep afgebroken.');
        await Promise.resolve();
        yield { soort: 'tekst', tekst: uit.slice(i, i + stukGrootte) };
      }
      yield { soort: 'verbruik', verbruik: verbruik(uit) };
    },
  };
}

/** Herkent of een verzoek voor de invoer- of uitvoercontrole is, aan de systeemprompt. */
export function soortVerzoek(verzoek: ChatVerzoek): 'invoer' | 'uitvoer' | 'gezinslaag' | 'antwoord' {
  const systeem = verzoek.berichten.find((b) => b.rol === 'systeem')?.inhoud ?? '';
  if (systeem.startsWith('Je bent het veiligheidsfilter van Waarom')) return 'invoer';
  if (systeem.startsWith('Je bent de uitvoercontrole van Waarom')) return 'uitvoer';
  if (systeem.startsWith('Je controleert een tekst die een ouder wil toevoegen')) return 'gezinslaag';
  return 'antwoord';
}
