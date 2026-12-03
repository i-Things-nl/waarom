-- Basisdatamodel, gelijk in beide modi.
-- Bron: reports/Kindvriendelijk ontwerp en ouderomgeving.md §4 en BOUWPLAN §8.
-- Tijden zijn ISO-8601 in UTC (tekst). Bedragen in micro-euro (geheel getal).

CREATE TABLE meta (
  sleutel TEXT PRIMARY KEY,
  waarde  TEXT NOT NULL
) STRICT;

CREATE TABLE gezin (
  id                TEXT PRIMARY KEY,
  naam              TEXT NOT NULL,
  -- Metadata van de gezinssleutel (algoritme, salt voor Argon2id, versie). Nooit de sleutel zelf.
  sleutel_meta      TEXT,
  geblokkeerd_op    TEXT,
  gemaakt_op        TEXT NOT NULL
) STRICT;

CREATE TABLE ouder (
  id          TEXT NOT NULL PRIMARY KEY,
  gezin_id    TEXT NOT NULL REFERENCES gezin(id) ON DELETE CASCADE,
  rol         TEXT NOT NULL CHECK (rol IN ('beheerder', 'ouder', 'verzorger')),
  weergavenaam TEXT NOT NULL,
  email       TEXT,
  gemaakt_op  TEXT NOT NULL,
  UNIQUE (id, gezin_id)
) STRICT;
CREATE INDEX ouder_gezin ON ouder(gezin_id);
CREATE UNIQUE INDEX ouder_email ON ouder(email) WHERE email IS NOT NULL;

CREATE TABLE passkey (
  id               TEXT NOT NULL PRIMARY KEY,
  gezin_id         TEXT NOT NULL,
  ouder_id         TEXT NOT NULL,
  credential_id    TEXT NOT NULL UNIQUE,
  publieke_sleutel BLOB NOT NULL,
  teller           INTEGER NOT NULL DEFAULT 0,
  transports       TEXT,
  gemaakt_op       TEXT NOT NULL,
  laatst_gebruikt  TEXT,
  FOREIGN KEY (ouder_id, gezin_id) REFERENCES ouder(id, gezin_id) ON DELETE CASCADE
) STRICT;
CREATE INDEX passkey_gezin ON passkey(gezin_id);

CREATE TABLE kind (
  id             TEXT NOT NULL PRIMARY KEY,
  gezin_id       TEXT NOT NULL REFERENCES gezin(id) ON DELETE CASCADE,
  -- Bijnaam, geen echte naam; geen geboortedatum.
  bijnaam        TEXT NOT NULL,
  leeftijdsgroep TEXT NOT NULL CHECK (leeftijdsgroep IN ('3-6', '6-9', '9-12', '12+')),
  gemaakt_op     TEXT NOT NULL,
  UNIQUE (id, gezin_id)
) STRICT;
CREATE INDEX kind_gezin ON kind(gezin_id);

CREATE TABLE kind_instellingen (
  kind_id      TEXT NOT NULL PRIMARY KEY,
  gezin_id     TEXT NOT NULL,
  instellingen TEXT NOT NULL CHECK (json_valid(instellingen)),
  gewijzigd_op TEXT NOT NULL,
  FOREIGN KEY (kind_id, gezin_id) REFERENCES kind(id, gezin_id) ON DELETE CASCADE
) STRICT;

CREATE TABLE apparaat (
  id               TEXT NOT NULL PRIMARY KEY,
  gezin_id         TEXT NOT NULL REFERENCES gezin(id) ON DELETE CASCADE,
  soort            TEXT NOT NULL CHECK (soort IN ('kind', 'ouder')),
  kind_id          TEXT,
  ouder_id         TEXT,
  -- Alleen een hash van het apparaattoken; het token zelf staat nooit op de server.
  token_hash       TEXT NOT NULL UNIQUE,
  publieke_sleutel BLOB,
  naam             TEXT,
  laatst_gezien    TEXT,
  ingetrokken_op   TEXT,
  gemaakt_op       TEXT NOT NULL,
  UNIQUE (id, gezin_id),
  CHECK ((soort = 'kind' AND kind_id IS NOT NULL AND ouder_id IS NULL)
      OR (soort = 'ouder' AND ouder_id IS NOT NULL AND kind_id IS NULL)),
  FOREIGN KEY (kind_id, gezin_id) REFERENCES kind(id, gezin_id) ON DELETE CASCADE,
  FOREIGN KEY (ouder_id, gezin_id) REFERENCES ouder(id, gezin_id) ON DELETE CASCADE
) STRICT;
CREATE INDEX apparaat_gezin ON apparaat(gezin_id);

CREATE TABLE koppeling_ai (
  id                  TEXT NOT NULL PRIMARY KEY,
  gezin_id            TEXT NOT NULL REFERENCES gezin(id) ON DELETE CASCADE,
  soort               TEXT NOT NULL CHECK (soort IN ('openrouter', 'eigen_sleutel', 'lokaal')),
  protocol            TEXT NOT NULL CHECK (protocol IN ('openai', 'anthropic')),
  basis_url           TEXT,
  -- Versleuteld met de serversleutel (/data/secret). Nooit in logs, responses of exports.
  sleutel_versleuteld BLOB,
  model_antwoord      TEXT,
  model_controle      TEXT,
  uitleg_bevestigd_op TEXT,
  gemaakt_op          TEXT NOT NULL,
  ingetrokken_op      TEXT
) STRICT;
CREATE INDEX koppeling_ai_gezin ON koppeling_ai(gezin_id);

CREATE TABLE melding (
  id                       TEXT NOT NULL PRIMARY KEY,
  gezin_id                 TEXT NOT NULL,
  kind_id                  TEXT NOT NULL,
  categorie                TEXT NOT NULL,
  ernst                    TEXT NOT NULL CHECK (ernst IN ('laag', 'middel', 'hoog')),
  tijd                     TEXT NOT NULL,
  -- Versleuteld; in partnermodus een sealed box naar de ouderapparaten die de server niet kan openen.
  samenvatting_versleuteld BLOB,
  terecht                  INTEGER CHECK (terecht IN (0, 1)),
  FOREIGN KEY (kind_id, gezin_id) REFERENCES kind(id, gezin_id) ON DELETE CASCADE
) STRICT;
CREATE INDEX melding_gezin ON melding(gezin_id, tijd);

CREATE TABLE verbruik (
  gezin_id         TEXT NOT NULL,
  kind_id          TEXT NOT NULL,
  dag              TEXT NOT NULL,
  aantal_vragen    INTEGER NOT NULL DEFAULT 0 CHECK (aantal_vragen >= 0),
  kosten_micro_eur INTEGER NOT NULL DEFAULT 0 CHECK (kosten_micro_eur >= 0),
  PRIMARY KEY (kind_id, dag),
  FOREIGN KEY (kind_id, gezin_id) REFERENCES kind(id, gezin_id) ON DELETE CASCADE
) STRICT;
CREATE INDEX verbruik_gezin ON verbruik(gezin_id, dag);

CREATE TABLE wijziging (
  id        TEXT NOT NULL PRIMARY KEY,
  gezin_id  TEXT NOT NULL REFERENCES gezin(id) ON DELETE CASCADE,
  ouder_id  TEXT,
  kind_id   TEXT,
  wat       TEXT NOT NULL,
  wanneer   TEXT NOT NULL
  -- ouder_id en kind_id zonder verwijssleutel: het wijzigingslog blijft leesbaar nadat een
  -- ouder of kind is verwijderd. De repository controleert bij schrijven dat ze bij dit gezin horen.
) STRICT;
CREATE INDEX wijziging_gezin ON wijziging(gezin_id, wanneer);

CREATE TABLE push_abonnement (
  id          TEXT NOT NULL PRIMARY KEY,
  gezin_id    TEXT NOT NULL,
  apparaat_id TEXT NOT NULL,
  endpoint    TEXT NOT NULL UNIQUE,
  p256dh      TEXT NOT NULL,
  auth        TEXT NOT NULL,
  gemaakt_op  TEXT NOT NULL,
  FOREIGN KEY (apparaat_id, gezin_id) REFERENCES apparaat(id, gezin_id) ON DELETE CASCADE
) STRICT;
CREATE INDEX push_abonnement_gezin ON push_abonnement(gezin_id);
