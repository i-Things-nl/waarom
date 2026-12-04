-- M7-nawerk, review-r2 nacontrole (B1-gat): wie als een ouder inlogde (bv. met een onderschepte e-maillink), kon de
-- banner "Was jij dit?" van die ouder zelf wegklikken. Nu:
--  - elke gebeurtenis onthoudt de hash van de sessie die hem veroorzaakte (de loginsessie, of de sessie die koppelde);
--  - "gezien" geldt per gebeurtenis en per ouder, en alleen vanuit een sessie die al bestond vóór de gebeurtenis en
--    hem niet zelf veroorzaakte. De indringer heeft alleen sessies van ná zijn eigen login: hij kan niets wegklikken.
ALTER TABLE beveiliging_gebeurtenis ADD COLUMN sessie_hash TEXT;

CREATE TABLE beveiliging_gezien (
  gebeurtenis_id INTEGER NOT NULL REFERENCES beveiliging_gebeurtenis(id) ON DELETE CASCADE,
  ouder_id       TEXT NOT NULL REFERENCES ouder(id) ON DELETE CASCADE,
  PRIMARY KEY (gebeurtenis_id, ouder_id)
) STRICT;

ALTER TABLE ouder DROP COLUMN beveiliging_gezien_op;
