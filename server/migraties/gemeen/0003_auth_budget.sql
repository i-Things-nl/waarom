-- M2: ouder-auth (sessies, herstelcodes, uitnodigingen), tablet koppelen, budget en tijden.
-- Tokens en codes staan hier alleen als hash; de waarde zelf staat nooit op de server.

-- Ouder-sessies. `soort = 'herstel'` mag alleen een nieuwe passkey registreren.
CREATE TABLE sessie (
  token_hash  TEXT NOT NULL PRIMARY KEY,
  gezin_id    TEXT NOT NULL,
  ouder_id    TEXT NOT NULL,
  soort       TEXT NOT NULL CHECK (soort IN ('volledig', 'herstel')),
  gemaakt_op  TEXT NOT NULL,
  verloopt_op TEXT NOT NULL,
  FOREIGN KEY (ouder_id, gezin_id) REFERENCES ouder(id, gezin_id) ON DELETE CASCADE
) STRICT;
CREATE INDEX sessie_ouder ON sessie(ouder_id);

-- Herstelcode per ouder (herstelkaart, Thuis). Argon2id; eenmalig, na gebruik vervangen.
CREATE TABLE herstelcode (
  ouder_id   TEXT NOT NULL PRIMARY KEY,
  gezin_id   TEXT NOT NULL,
  hash       TEXT NOT NULL,
  gemaakt_op TEXT NOT NULL,
  FOREIGN KEY (ouder_id, gezin_id) REFERENCES ouder(id, gezin_id) ON DELETE CASCADE
) STRICT;

-- Uitnodiging voor een tweede ouder of verzorger (link/QR met het token in het #fragment).
CREATE TABLE uitnodiging (
  token_hash   TEXT NOT NULL PRIMARY KEY,
  gezin_id     TEXT NOT NULL REFERENCES gezin(id) ON DELETE CASCADE,
  rol          TEXT NOT NULL CHECK (rol IN ('beheerder', 'ouder', 'verzorger')),
  gemaakt_door TEXT NOT NULL,
  gemaakt_op   TEXT NOT NULL,
  verloopt_op  TEXT NOT NULL,
  gebruikt_op  TEXT
) STRICT;
CREATE INDEX uitnodiging_gezin ON uitnodiging(gezin_id);

-- Eenmalige QR-code om een tablet aan een kind te koppelen (5 minuten geldig).
CREATE TABLE koppelcode (
  code_hash   TEXT NOT NULL PRIMARY KEY,
  gezin_id    TEXT NOT NULL,
  kind_id     TEXT NOT NULL,
  gemaakt_op  TEXT NOT NULL,
  verloopt_op TEXT NOT NULL,
  gebruikt_op TEXT,
  apparaat_id TEXT,
  FOREIGN KEY (kind_id, gezin_id) REFERENCES kind(id, gezin_id) ON DELETE CASCADE
) STRICT;
CREATE INDEX koppelcode_kind ON koppelcode(kind_id);

-- Budget en tijden per kind, per ouder. Per instelling geldt de strengste waarde van alle ouders
-- die er een hebben ingesteld; NULL = deze ouder heeft hier niets ingesteld.
CREATE TABLE kind_regel (
  kind_id             TEXT NOT NULL,
  gezin_id            TEXT NOT NULL,
  ouder_id            TEXT NOT NULL,
  vragen_per_dag      INTEGER CHECK (vragen_per_dag IS NULL OR vragen_per_dag BETWEEN 0 AND 100),
  max_maand_micro_eur INTEGER CHECK (max_maand_micro_eur IS NULL OR max_maand_micro_eur BETWEEN 0 AND 1000000000),
  tijden              TEXT CHECK (tijden IS NULL OR json_valid(tijden)),
  gewijzigd_op        TEXT NOT NULL,
  PRIMARY KEY (kind_id, ouder_id),
  FOREIGN KEY (kind_id, gezin_id) REFERENCES kind(id, gezin_id) ON DELETE CASCADE,
  FOREIGN KEY (ouder_id, gezin_id) REFERENCES ouder(id, gezin_id) ON DELETE CASCADE
) STRICT;

-- "Eén vraag extra" van een ouder, per dag.
ALTER TABLE verbruik ADD COLUMN extra_vragen INTEGER NOT NULL DEFAULT 0 CHECK (extra_vragen >= 0);
