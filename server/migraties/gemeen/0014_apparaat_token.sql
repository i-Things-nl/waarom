-- Review-r2 O3 (M7): het apparaattoken van een tablet heeft een maximale levensduur.
-- token_op: wanneer dit token is uitgegeven. Na 300 dagen vraagt de server de tablet om een nieuw token;
-- na 365 dagen werkt het niet meer (opnieuw koppelen). Bij vernieuwen blijft het vorige token nog 7 dagen
-- geldig, zodat een verloren antwoord de tablet niet ontkoppelt.
ALTER TABLE apparaat ADD COLUMN token_op TEXT;
ALTER TABLE apparaat ADD COLUMN vorige_token_hash TEXT;
ALTER TABLE apparaat ADD COLUMN vorige_tot TEXT;
-- Bestaande tablets: hun token telt vanaf nu (anders zou een tablet van een jaar oud meteen ontkoppeld zijn).
UPDATE apparaat SET token_op = strftime('%Y-%m-%dT%H:%M:%fZ', 'now');
CREATE UNIQUE INDEX apparaat_vorige_token ON apparaat(vorige_token_hash) WHERE vorige_token_hash IS NOT NULL;
