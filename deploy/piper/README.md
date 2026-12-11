# Piper (lokale spraak)

In het image staat in `/opt/piper`:

- `piper/piper`: `rhasspy/piper` release 2023.11.14-2 (MIT), voor amd64 of arm64;
- `nl_NL-pim-medium`, `nl_BE-nathalie-medium`, `nl_NL-ronnie-medium` en `nl_BE-rdh-medium`
  (`.onnx` + `.json`) uit `rhasspy/piper-voices` v1.0.0. Ronnie en rdh: dataset CC0.
  `nl_NL-alex-medium` en `nl_BE-flemishguy-medium` (ook CC0) werken niet met Piper 2023.11.14
  ("Phonemes must be one codepoint"); die kunnen erbij na een upgrade naar de nieuwe Piper.

Alles wordt bij het bouwen gedownload met een vaste sha256 (`deploy/Dockerfile`, stap "Stem").
De server leest de plek uit `WAAROM_PIPER_MAP` (standaard `/opt/piper`). Per stem en tempo draait
één Piper-proces dat blijft lopen; audio gaat via een pipe, nooit naar schijf.

Ontbreekt Piper, dan start de server gewoon; de kind-app toont dan alleen tekst.

Licenties: Piper is MIT. Voor de stemmen geldt de `MODEL_CARD` per stem op Hugging Face
(rhasspy/piper-voices); die staan op de lijst voor de licentietoets (beslissingen V7, [jurist]).
