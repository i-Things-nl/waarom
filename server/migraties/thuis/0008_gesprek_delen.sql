-- M4: wat de ouder van een gesprek ziet. 9+: alleen als het kind het laatste gesprek deelt.
-- 6-8: de ouder mag het hele gesprek openen en het kind ziet dat (bekeken_op, bekeken_door).
-- Het onderwerp per antwoord staat versleuteld in bericht.label (base64).
ALTER TABLE gesprek ADD COLUMN gedeeld INTEGER NOT NULL DEFAULT 0 CHECK (gedeeld IN (0, 1));
ALTER TABLE gesprek ADD COLUMN bekeken_op TEXT;
ALTER TABLE gesprek ADD COLUMN bekeken_door TEXT;
ALTER TABLE gesprek ADD COLUMN bekeken_gezien INTEGER NOT NULL DEFAULT 1 CHECK (bekeken_gezien IN (0, 1));
