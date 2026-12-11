# Piper (lokale spraak)

In het image staat in `/opt/piper`:

- `piper/piper`: `rhasspy/piper` release 2023.11.14-2 (MIT), voor amd64 of arm64;
- `nl_NL-pim-medium`, `nl_BE-nathalie-medium`, `nl_NL-ronnie-medium` en `nl_BE-rdh-medium`
  (`.onnx` + `.json`) uit `rhasspy/piper-voices` v1.0.0. Ronnie en rdh: dataset CC0.
  `nl_NL-alex-medium` en `nl_BE-flemishguy-medium` (ook CC0) werken niet met Piper 2023.11.14
  ("Phonemes must be one codepoint"); die kunnen erbij na een upgrade naar de nieuwe Piper.
- `nl_NL-mls-medium` (`.onnx` + `.json`), een model met 52 sprekers. Waarom gebruikt er vier van,
  alle vier vrouwenstemmen (sprekers 7432, 880, 10079 en 4174; zie `STEMMEN` in
  `server/src/spraak/piper.ts`).

  Naamsvermelding (CC BY 4.0): gebaseerd op *Multilingual LibriSpeech* (Pratap e.a., 2020,
  https://www.openslr.org/94/), opnames van vrijwilligers van LibriVox. Licentie:
  https://creativecommons.org/licenses/by/4.0/. Het stemmodel is getraind door het Piper-project.

Alles wordt bij het bouwen gedownload met een vaste sha256 (`deploy/Dockerfile`, stap "Stem").
De server leest de plek uit `WAAROM_PIPER_MAP` (standaard `/opt/piper`). Per stem en tempo draait
één Piper-proces dat blijft lopen; audio gaat via een pipe, nooit naar schijf.

Ontbreekt Piper, dan start de server gewoon; de kind-app toont dan alleen tekst.

Licenties: Piper is MIT. Voor de stemmen geldt de `MODEL_CARD` per stem op Hugging Face
(rhasspy/piper-voices); die staan op de lijst voor de licentietoets (beslissingen V7, [jurist]).
