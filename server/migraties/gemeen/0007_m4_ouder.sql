-- M4: instellingen per gezin (toestemming, bewaartermijnen), verval en limiet van de AI-koppeling,
-- en de bezorging van meldingen (direct, dag- of weekoverzicht).
CREATE TABLE gezin_instellingen (
  gezin_id     TEXT NOT NULL PRIMARY KEY REFERENCES gezin(id) ON DELETE CASCADE,
  instellingen TEXT NOT NULL CHECK (json_valid(instellingen)),
  gewijzigd_op TEXT NOT NULL
) STRICT;

ALTER TABLE koppeling_ai ADD COLUMN vervalt_op TEXT;
ALTER TABLE koppeling_ai ADD COLUMN limiet_micro_eur INTEGER CHECK (limiet_micro_eur IS NULL OR limiet_micro_eur >= 0);

ALTER TABLE melding ADD COLUMN bezorgd_op TEXT;
ALTER TABLE melding ADD COLUMN bezorging TEXT CHECK (bezorging IS NULL OR bezorging IN ('push', 'mail', 'dagoverzicht', 'weekoverzicht', 'geen'));
