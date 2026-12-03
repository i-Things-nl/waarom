-- M2-nawerk (review-r2 L2): per ouder een willekeurige WebAuthn user.id (16 bytes, base64url).
-- Authenticators overschrijven een discoverable credential met dezelfde rpId en user.id; met een
-- vaste waarde zou een herinstallatie op hetzelfde toestel de passkey van een ander overschrijven.
ALTER TABLE ouder ADD COLUMN webauthn_id TEXT;
