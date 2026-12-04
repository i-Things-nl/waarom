-- Review-r2 L2 (M4): de verzorger ziet in het wijzigingslog alleen regels over budget, tijden en
-- apparaten. Per logregel een vlag; oude regels krijgen 0 (strenger: niet zichtbaar voor de verzorger).
ALTER TABLE wijziging ADD COLUMN voor_verzorger INTEGER NOT NULL DEFAULT 0 CHECK (voor_verzorger IN (0, 1));
