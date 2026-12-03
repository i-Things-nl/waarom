# Spike (a): microfoon en afspelen in een iPad-PWA op het beginscherm

**Vraag:** werkt opnemen (`getUserMedia` + `MediaRecorder`) en afspelen (`AudioContext`) in een
PWA die op het beginscherm van een iPad staat? Vraagt iOS opnieuw om toestemming bij elke
opname, bij schermwissels zonder URL-wijziging, of na het opnieuw openen van de app?

**Status:** wacht op ouder (iPad nodig). De testpagina laadt zonder fouten in Chromium
(gecontroleerd op 3 december 2026); op een echte iPad is hij nog niet geprobeerd.

## Wat de ouder doet (± 15 minuten)

Nodig: een iPad (liefst met de iPadOS-versie die het kind gebruikt), een computer met de repo
en [Tailscale](https://tailscale.com) op beide (voor HTTPS; microfoon werkt alleen via HTTPS).

1. Op de computer, in de hoofdmap van de repo:
   ```bash
   node docs/spikes/serveer.mjs docs/spikes 8090
   tailscale serve --bg 8090
   ```
   `tailscale serve status` toont het adres, bijvoorbeeld `https://computer.tailnet.ts.net/`.
2. Open op de iPad in Safari `https://<adres>/a-microfoon/`.
3. Deel → **Zet op beginscherm**. Open de app vanaf het beginscherm (bovenaan moet
   "Geïnstalleerd op beginscherm: ja" staan).
4. Doe de proeven hieronder en vul de tabel in. Tik daarna op "Kopieer logboek" en plak het
   logboek onder "Logboek".
5. Stop met `tailscale serve --bg 8090 off` en Ctrl+C.

| # | Proef | Uitkomst (ja/nee + opmerking) |
|---|---|---|
| 1 | Eerste tik op "Tik om te praten": vraagt iOS om toestemming? | |
| 2 | Opname stopt vanzelf na ± 2 s stilte | |
| 3 | Tweede tik stopt de opname | |
| 4 | "Speel af" laat de opname horen | |
| 5 | Tweede en derde opname: vraagt iOS opnieuw om toestemming? | |
| 6 | Na "Wissel scherm" en opnieuw opnemen: opnieuw toestemming? | |
| 7 | App sluiten (wegvegen) en opnieuw openen, opnemen: opnieuw toestemming? | |
| 8 | iPad 5 minuten op slot, daarna opnemen: werkt het nog? | |
| 9 | Welk formaat meldt het logboek (`audio/mp4`?) | |
| 10 | "zichtbare reactie na … ms" bij een tik (doel < 100 ms) | |

## Logboek

*Nog niet gedaan.*
