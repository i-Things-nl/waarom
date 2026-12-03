# Spike (d): Piper met Nederlandse stem op Raspberry Pi 5

**Vraag:** is lokale spraak met Piper snel genoeg op een Pi 5 (doel < 1 s per zin), en klinken de
Nederlandse stemmen goed genoeg voor kinderen?

**Status:**
- Snelheid op een gewone pc: **gemeten** (zie hieronder), ruim binnen het doel.
- Pi 5 en luistertest: **wacht op ouder** (hardware en oren nodig).

## Wat de ouder doet op de Pi 5 (± 10 minuten)

1. Installeer Node 24 op de Pi (Raspberry Pi OS 64-bit).
2. Haal de repo op en draai in de hoofdmap:
   ```bash
   node docs/spikes/d-piper/piper.mjs
   ```
   Het script downloadt eenmalig Piper (`rhasspy/piper` release 2023.11.14-2, voor aarch64) en
   de stemmen `nl_NL-pim-medium` en `nl_BE-nathalie-medium` (± 200 MB) naar
   `docs/spikes/d-piper/.cache/` (staat in `.gitignore`).
3. Plak de tabellen onder "Resultaat Pi 5".
4. Beluister de WAV-bestanden (het pad staat in de uitvoer). Welke stem is het prettigst voor
   een kind? Noteer het onder "Luistertest". Andere stemmen proberen:
   `--stem nl_NL-ronnie-medium,nl_NL-alex-medium,nl_BE-rdh-medium`.

## Hoe het script meet

Piper draait als één proces dat blijft lopen (zoals de server dat straks doet), en krijgt tien
zinnen één voor één. Per zin wordt gemeten tot het audiobestand klaar is. De eerste zin bevat
ook het laden van het model; de server laadt het model één keer bij het starten.

*Let op voor M3:* deze spike schrijft WAV-bestanden naar schijf om te kunnen luisteren. De
server mag dat niet (BOUWPLAN §1.9: audio alleen in geheugen); daar gebruiken we
`--output-raw` naar stdout.

## Resultaat pc (3 december 2026)

Intel Core i7-6700HQ (2015, 4 kernen / 8 threads), x86_64, Piper 2023.11.14-2.

| Stem | Eerste zin (met model laden) | Warm gemiddeld | Langzaamste warm |
|---|---|---|---|
| `nl_NL-pim-medium` | 1147 ms | 339 ms | 500 ms |
| `nl_BE-nathalie-medium` | 611 ms | 306 ms | 556 ms |

Een Pi 5 is naar verwachting 2 tot 4 keer langzamer dan deze pc; dan zou het warm rond de
0,6–1,4 s per zin liggen. **Dat is een schatting, geen meting.** Daarom blijft de Pi-meting nodig.

## Resultaat Pi 5

*Nog niet gemeten.*

## Luistertest

*Nog niet gedaan.*
