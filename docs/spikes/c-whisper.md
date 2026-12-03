# Spike (c): Whisper via OpenRouter op Nederlandse zinnen

**Vraag:** hoe goed en hoe snel verstaat Whisper (via het OpenRouter-account van de ouder)
Nederlandse kindervragen? Doel: zo weinig woordfouten (WER) dat "Ik hoorde: …" meestal klopt,
en snel genoeg voor de keten van < 3 s (spike e).

**Status:** wacht op ouder (sleutel en opnames nodig). Het script werkt met `--nep`.

## Wat de ouder doet (± 15 minuten)

1. Zet een OpenRouter-sleutel in de omgeving: `export OPENROUTER_API_KEY=...`
   (kosten: ruim onder $ 0,05 voor alle zinnen en drie modellen).
2. Neem de 15 zinnen uit `c-whisper/zinnen.txt` op, elk als los bestand `01.m4a` … `15.m4a`
   (Dictafoon op de iPhone geeft m4a; wav, mp3 of webm mag ook). Zet ze in
   `docs/spikes/c-whisper/opnames/`. Die map staat in `.gitignore` en gaat nooit in de repo.
   - Eerst met de eigen stem. Of je ook een kind laat inspreken, is jouw keuze. De opnames blijven
     dan op je eigen computer en gaan alleen naar OpenRouter (met `zdr: true`).
3. Draai:
   ```bash
   node docs/spikes/c-whisper/whisper.mjs docs/spikes/c-whisper/opnames \
     --model openai/whisper-large-v3-turbo,openai/whisper-large-v3,openai/gpt-4o-mini-transcribe
   ```
4. Plak de uitvoer (een Markdown-tabel) onder "Resultaat" hieronder.

## Proef zonder sleutel

```bash
node docs/spikes/c-whisper/whisper.mjs --nep
```

Een lokale nepserver beantwoordt de aanroepen. Dit test alleen of het script werkt, niet Whisper.
De nepserver weigert verzoeken zonder `provider.zdr` en `data_collection: "deny"`, dus ook dat
wordt gecontroleerd.

## Wat het script doet

- Stuurt elke opname als base64-JSON naar `POST /api/v1/audio/transcriptions` met
  `language: "nl"` en `provider: { zdr: true, data_collection: "deny" }`.
  (Formaat gecontroleerd in de OpenRouter-documentatie op 3 december 2026; model
  `openai/whisper-large-v3-turbo` staat in `/api/v1/audio/transcriptions/models`.)
- Berekent per zin de WER (kleine letters, zonder leestekens) en de tijd.
- Telt de kosten uit `usage.cost`.

## Resultaat

*Nog niet gemeten.*
