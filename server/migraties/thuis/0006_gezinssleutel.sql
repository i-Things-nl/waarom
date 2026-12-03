-- M3: gezinssleutel (willekeurig, 32 bytes), versleuteld met de serversleutel. Berichten en
-- meldingsamenvattingen in Thuis worden hiermee versleuteld (AES-256-GCM).
CREATE TABLE gezin_sleutel (
  gezin_id            TEXT NOT NULL PRIMARY KEY REFERENCES gezin(id) ON DELETE CASCADE,
  sleutel_versleuteld BLOB NOT NULL,
  gemaakt_op          TEXT NOT NULL
) STRICT;
