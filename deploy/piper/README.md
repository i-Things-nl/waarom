# Piper (lokale spraak)

In het image staat `/opt/piper` klaar als vaste plek voor de Piper-binary en de Nederlandse
stemmen (`nl_NL-pim-medium`, `nl_BE-nathalie-medium`). De server leest de plek uit
`WAAROM_PIPER_MAP` (standaard `/opt/piper`).

**Stand M0:** de map is leeg. Piper en de stemmen zitten nog niet in het image; spike (d) in
`docs/spikes/d-piper.md` downloadt ze en meet de snelheid. Zie `docs/beslissingen.md`
("Piper nog niet in het image") voor het waarom.
