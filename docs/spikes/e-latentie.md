# Spike (e): latentie van de keten < 3 s

**Vraag:** haalt de keten "kind stopt met praten → eerste voorgelezen zin" de 3 seconden
(BOUWPLAN §6)? Keten: STT (Whisper via OpenRouter) → antwoordmodel (streaming) → eerste hele
zin → Piper → eerste audio.

**Status:** wacht op ouder (sleutel nodig). Het script werkt met `--nep`; het Piper-deel is dan
wel echt (als spike d eerst is gedraaid).

## Wat de ouder doet (± 5 minuten)

1. Draai eerst spike (d), zodat Piper en de stem in de cache staan. Liefst op de Pi 5 zelf:
   dat is de echte situatie.
2. `export OPENROUTER_API_KEY=...`
3. Gebruik één opname uit spike (c), bijvoorbeeld de vraag "Waarom is de lucht blauw?":
   ```bash
   node docs/spikes/e-latentie/latentie.mjs --audio docs/spikes/c-whisper/opnames/01.m4a
   ```
   Kosten: minder dan $ 0,01 voor 5 rondes met `anthropic/claude-haiku-5.5`.
   Ander model proberen: `--model openai/gpt-5-mini`.
4. Plak de uitvoer onder "Resultaat".

## Wat het script meet

Per ronde vanaf het moment dat de opname klaar is:

| Kolom | Betekenis |
|---|---|
| STT | tijd tot de tekst terug is |
| Eerste token / eerste zin | tijd vanaf het versturen van de vraag aan het antwoordmodel |
| Piper eerste audio | tijd tot Piper de eerste bytes audio van de eerste zin geeft |
| Totaal | einde opname → eerste audio |

- Elke aanroep gaat met `provider: { zdr: true, data_collection: "deny" }`.
- Piper draait warm en geeft ruwe audio naar stdout (`--output-raw`): niets op schijf.
- **Niet meegemeten:** uploaden vanaf de tablet, de controlemodellen van M1 (invoer- en
  uitvoercontrole) en afspelen op de tablet. De invoercontrole komt in M1 vóór het antwoord en
  kost een extra modelaanroep; houd daar ruimte voor binnen de 3 s.

## Proef zonder sleutel (3 december 2026, pc uit spike d)

`node docs/spikes/e-latentie/latentie.mjs --nep`: de nepserver wacht kunstmatig 300 ms (STT) en
400 ms (eerste token). Totaal tot eerste audio ± 1,2 s, waarvan Piper ± 0,3 s. Dit zegt niets over
OpenRouter, alleen dat het script werkt.

## Resultaat

*Nog niet gemeten.*
