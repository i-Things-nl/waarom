-- M7 (Partner): inloggen met een magic link, beheer van de partner en zijn instellingen.
-- Niets hier bevat gespreksinhoud. E-mailadressen staan alleen bij ouder.email en bij de beheer-tabellen.

-- Magic links (ouders én beheerders). Alleen de hash van het token; het token zelf staat in de mail.
-- `gebruikt_op` blijft tot de link verloopt, zodat een tweede klik "al gebruikt" kan zeggen.
CREATE TABLE inloglink (
  token_hash  TEXT NOT NULL PRIMARY KEY,
  email       TEXT NOT NULL,
  doel        TEXT NOT NULL CHECK (doel IN ('ouder', 'beheer')),
  verloopt_op TEXT NOT NULL,
  gebruikt_op TEXT,
  gemaakt_op  TEXT NOT NULL
) STRICT;
CREATE INDEX inloglink_email ON inloglink(email, gemaakt_op);

-- Instellingen van de partner (huisstijl, SMTP, koppelingen, modellen, bewaartermijnen, incident).
-- Waarde is JSON. Het SMTP-wachtwoord staat er versleuteld in (subsleutel van de serversleutel).
CREATE TABLE partner_instelling (
  sleutel TEXT NOT NULL PRIMARY KEY,
  waarde  TEXT NOT NULL
) STRICT;

-- Beheerders: wie mag, staat in de config (WAAROM_BEHEER_EMAILS); hier alleen sessies en passkeys.
CREATE TABLE beheer_sessie (
  token_hash  TEXT NOT NULL PRIMARY KEY,
  email       TEXT NOT NULL,
  verloopt_op TEXT NOT NULL,
  gemaakt_op  TEXT NOT NULL
) STRICT;

CREATE TABLE beheer_passkey (
  credential_id    TEXT NOT NULL PRIMARY KEY,
  email            TEXT NOT NULL,
  publieke_sleutel BLOB NOT NULL,
  teller           INTEGER NOT NULL DEFAULT 0,
  transports       TEXT NOT NULL DEFAULT '[]',
  gemaakt_op       TEXT NOT NULL
) STRICT;
CREATE INDEX beheer_passkey_email ON beheer_passkey(email);

-- Auditlog van het beheer: wie (e-mail van de beheerder), wanneer, wat. Nooit inhoud van een gezin.
CREATE TABLE beheer_audit (
  id   INTEGER PRIMARY KEY AUTOINCREMENT,
  tijd TEXT NOT NULL,
  wie  TEXT NOT NULL,
  wat  TEXT NOT NULL
) STRICT;

-- Een ouder die zich met een magic link aanmeldde, heeft nog geen voornaam gekozen (de app vraagt hem).
ALTER TABLE ouder ADD COLUMN naam_nodig INTEGER NOT NULL DEFAULT 0 CHECK (naam_nodig IN (0, 1));
