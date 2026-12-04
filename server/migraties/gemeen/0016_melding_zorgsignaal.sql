-- M7 / review-r1 L1: per melding leesbaar of het een zorgsignaal (crisis) was. In Partner is de categorie
-- verzegeld; na een herstart telt de server alleen een zorgsignaal hoog mee voor de crisistoestand, niet elke
-- melding hoog. Geen inhoud: de ernst staat al leesbaar, dit zegt alleen "crisisroute".
ALTER TABLE melding ADD COLUMN zorgsignaal INTEGER NOT NULL DEFAULT 0 CHECK (zorgsignaal IN (0, 1));
UPDATE melding SET zorgsignaal = 1 WHERE categorie = 'zorgsignaal';
