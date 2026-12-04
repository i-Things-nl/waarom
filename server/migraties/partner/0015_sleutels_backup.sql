-- M7 punt 4 (Partner, docs/partner-cryptografie.md v3).

-- De publieke gezinssleutel (X25519). Write-once (review-r2 D): alleen INSERT, nooit UPDATE.
CREATE TABLE gezin_pk (
  gezin_id TEXT NOT NULL PRIMARY KEY REFERENCES gezin(id) ON DELETE CASCADE,
  pk       BLOB NOT NULL CHECK (length(pk) = 32),
  gezet_op TEXT NOT NULL
) STRICT;

-- Back-up per tablet (review-r2 B): xchacha20poly1305 met B_t, die de server niet kent. Hooguit één per
-- tablet; het tijdstip staat leesbaar in de kop (en in de AAD), zodat de telefoon een oudere weigert.
CREATE TABLE tablet_backup (
  apparaat_id  TEXT NOT NULL PRIMARY KEY,
  gezin_id     TEXT NOT NULL,
  tijdstip     TEXT NOT NULL,
  inhoud       BLOB NOT NULL CHECK (length(inhoud) <= 5242880),
  ontvangen_op TEXT NOT NULL,
  FOREIGN KEY (apparaat_id, gezin_id) REFERENCES apparaat(id, gezin_id) ON DELETE CASCADE
) STRICT;
CREATE INDEX tablet_backup_gezin ON tablet_backup(gezin_id);
