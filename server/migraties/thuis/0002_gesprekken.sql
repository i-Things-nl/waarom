-- Alleen Thuis: gesprekken staan versleuteld (gezinssleutel) op de eigen server van het gezin.
-- In partnermodus bestaan deze tabellen niet; daar staan gesprekken alleen op gezinsapparaten.

CREATE TABLE gesprek (
  id         TEXT NOT NULL PRIMARY KEY,
  gezin_id   TEXT NOT NULL,
  kind_id    TEXT NOT NULL,
  gestart_op TEXT NOT NULL,
  UNIQUE (id, gezin_id),
  FOREIGN KEY (kind_id, gezin_id) REFERENCES kind(id, gezin_id) ON DELETE CASCADE
) STRICT;
CREATE INDEX gesprek_gezin ON gesprek(gezin_id, gestart_op);

CREATE TABLE bericht (
  id                 TEXT NOT NULL PRIMARY KEY,
  gezin_id           TEXT NOT NULL,
  gesprek_id         TEXT NOT NULL,
  rol                TEXT NOT NULL CHECK (rol IN ('kind', 'waarom', 'systeem')),
  inhoud_versleuteld BLOB NOT NULL,
  label              TEXT,
  tijd               TEXT NOT NULL,
  FOREIGN KEY (gesprek_id, gezin_id) REFERENCES gesprek(id, gezin_id) ON DELETE CASCADE
) STRICT;
CREATE INDEX bericht_gesprek ON bericht(gesprek_id, tijd);
