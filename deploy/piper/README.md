# Piper (lokale spraak)

In het image staat in `/opt/piper`:

- `piper/piper`: `rhasspy/piper` release 2023.11.14-2 (MIT), voor amd64 of arm64;
- `nl_NL-pim-medium`, `nl_BE-nathalie-medium`, `nl_NL-ronnie-medium` en `nl_BE-rdh-medium`
  (`.onnx` + `.json`) uit `rhasspy/piper-voices` v1.0.0. Ronnie en rdh: dataset CC0.
- `nl_NL-alex-medium` en `nl_BE-flemishguy-medium` (dataset CC0) uit `rhasspy/piper-voices` op een vaste
  revisie (ze staan niet in v1.0.0). Ze zijn gemaakt voor de nieuwere Piper; `haal.mjs` haalt de tweeklanken
  (sleutels van meer dan één teken) uit hun `phoneme_id_map`, die deze Piper weigert en nooit maakt.
- De MLS-stemmen (stem 5-8 tot 2026-12-20) zijn eruit: te onduidelijk. Vier vrouwenstemmen komen nu van
  Google Text-to-Speech (zie `server/src/spraak/google.ts`); zonder sleutel leest Nathalie voor.

Alles wordt bij het bouwen gedownload met een vaste sha256 (`deploy/Dockerfile`, stap "Stem").
De server leest de plek uit `WAAROM_PIPER_MAP` (standaard `/opt/piper`). Per stem en tempo draait
één Piper-proces dat blijft lopen; audio gaat via een pipe, nooit naar schijf.

Ontbreekt Piper, dan start de server gewoon; de kind-app toont dan alleen tekst.

Licenties: Piper is MIT. Voor de stemmen geldt de `MODEL_CARD` per stem op Hugging Face
(rhasspy/piper-voices); die staan op de lijst voor de licentietoets (beslissingen V7, [jurist]).
