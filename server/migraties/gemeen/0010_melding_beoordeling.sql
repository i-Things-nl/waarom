-- Review-r1 M3 (M4): "Was dit terecht?" per ouder. Een zorgsignaal blijft bij elke ouder open tot
-- die het zelf beoordeelt (niet: één ouder beoordeelt en het verdwijnt bij de ander). De oude
-- kolom melding.terecht had geen ouder; die beoordelingen tellen niet mee (strenger: weer open).
CREATE TABLE melding_beoordeling (
  melding_id  TEXT NOT NULL REFERENCES melding(id) ON DELETE CASCADE,
  ouder_id    TEXT NOT NULL REFERENCES ouder(id) ON DELETE CASCADE,
  gezin_id    TEXT NOT NULL,
  terecht     INTEGER NOT NULL CHECK (terecht IN (0, 1)),
  op          TEXT NOT NULL,
  PRIMARY KEY (melding_id, ouder_id)
) STRICT;
