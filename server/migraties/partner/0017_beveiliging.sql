-- M7-nawerk, review-r2 B1: wie de SMTP beheert, kan een inloglink van een ouder lezen. Daarom ziet het gezin
-- elke login met een e-maillink en elke nieuwe AI-koppeling (push, en een banner tot een ouder hem gezien heeft),
-- en kan een ouder met een passkey inloggen met een e-maillink uitzetten.
ALTER TABLE ouder ADD COLUMN inloglink_uit INTEGER NOT NULL DEFAULT 0 CHECK (inloglink_uit IN (0, 1));
ALTER TABLE ouder ADD COLUMN beveiliging_gezien_op TEXT;

CREATE TABLE beveiliging_gebeurtenis (
  id       INTEGER PRIMARY KEY,
  gezin_id TEXT NOT NULL REFERENCES gezin(id) ON DELETE CASCADE,
  soort    TEXT NOT NULL CHECK (soort IN ('inloglink', 'koppeling')),
  tijd     TEXT NOT NULL
) STRICT;
CREATE INDEX beveiliging_gebeurtenis_gezin ON beveiliging_gebeurtenis(gezin_id, tijd);
