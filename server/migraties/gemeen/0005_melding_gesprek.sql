-- M3: bij welk gesprek een melding hoort, zodat de route het al gemelde niveau uit de tabel haalt
-- (review-r1 R4). In partnermodus leeg (geen gesprekken op de server).
ALTER TABLE melding ADD COLUMN gesprek_id TEXT;
CREATE INDEX melding_gesprek ON melding(gesprek_id);
