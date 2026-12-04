-- Review-r1 B1 (M4): crisis- en hulplijnbeurten zijn nooit zichtbaar voor ouders (een ouder kan de
-- dader zijn). Ze blijven in de database voor het vervolg van het gesprek (crisis_vervolg), maar
-- elke ouderweergave (gesprek, lijst, samenvatting, onderwerpen, tellingen, export) slaat ze over.
ALTER TABLE bericht ADD COLUMN verborgen INTEGER NOT NULL DEFAULT 0 CHECK (verborgen IN (0, 1));
