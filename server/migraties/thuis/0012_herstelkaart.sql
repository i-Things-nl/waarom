-- M5 (Thuis): de herstelkaart per ouder.
-- code_blob: de herstelcode zelf, versleuteld met een subsleutel van de serversleutel, alleen tot de
--   ouder de kaart heeft bevestigd (wizard stap 3); daarna NULL. Op de server staat verder alleen
--   de argon2-hash (ouder.herstelcode).
-- wikkel/zout: de serversleutel, ingepakt met een sleutel uit de herstelcode (HKDF, 160 bits
--   willekeur). Elke back-up krijgt deze wikkels mee, zodat de herstelkaart de back-up opent op een
--   nieuwe computer; een losse back-up zonder kaart is niet te openen.
CREATE TABLE herstelkaart (
  ouder_id   TEXT NOT NULL PRIMARY KEY REFERENCES ouder(id) ON DELETE CASCADE,
  gezin_id   TEXT NOT NULL REFERENCES gezin(id) ON DELETE CASCADE,
  code_blob  BLOB,
  wikkel     BLOB NOT NULL,
  zout       BLOB NOT NULL,
  bevestigd  INTEGER NOT NULL DEFAULT 0 CHECK (bevestigd IN (0, 1)),
  gemaakt_op TEXT NOT NULL
) STRICT;
