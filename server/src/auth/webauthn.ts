/**
 * Passkeys (WebAuthn) voor de partnerroutes (M7): registreren en inloggen met een discoverable passkey.
 * Zelfde instellingen als routes/auth.ts (user verification verplicht, resident key, geen attestatie).
 */
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from '@simplewebauthn/server';

export interface NieuwePasskey {
  credentialId: string;
  publiekeSleutel: Uint8Array;
  teller: number;
  transports: string[];
}

export function maakWebauthn(origin: string, rpName = 'Waarom') {
  const rpID = new URL(origin).hostname;
  const bytes = (b64: string) => new Uint8Array(Buffer.from(b64, 'base64url'));
  return {
    async registratieOpties(g: { webauthnId: string; naam: string; uitdaging: string; uitsluiten: string[] }) {
      return generateRegistrationOptions({
        rpName,
        rpID,
        userName: g.naam,
        userDisplayName: g.naam,
        userID: bytes(g.webauthnId),
        challenge: bytes(g.uitdaging),
        attestationType: 'none',
        excludeCredentials: g.uitsluiten.map((id) => ({ id })),
        authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
        timeout: 5 * 60_000,
      });
    },
    async controleerRegistratie(antwoord: unknown, uitdaging: string): Promise<NieuwePasskey | undefined> {
      try {
        const uit = await verifyRegistrationResponse({ response: antwoord as RegistrationResponseJSON, expectedChallenge: uitdaging, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true });
        if (!uit.verified) return undefined;
        const k = uit.registrationInfo.credential;
        return { credentialId: k.id, publiekeSleutel: k.publicKey, teller: k.counter, transports: k.transports ?? [] };
      } catch {
        return undefined;
      }
    },
    async inlogOpties(uitdaging: string) {
      return generateAuthenticationOptions({ rpID, challenge: bytes(uitdaging), userVerification: 'required', timeout: 5 * 60_000 });
    },
    /** Nieuwe teller als het klopt, anders undefined. */
    async controleerInloggen(antwoord: AuthenticationResponseJSON, uitdaging: string, p: { credentialId: string; publiekeSleutel: Uint8Array; teller: number; transports: readonly string[] }): Promise<number | undefined> {
      try {
        const uit = await verifyAuthenticationResponse({
          response: antwoord,
          expectedChallenge: uitdaging,
          expectedOrigin: origin,
          expectedRPID: rpID,
          credential: { id: p.credentialId, publicKey: new Uint8Array(p.publiekeSleutel), counter: p.teller, transports: [...p.transports] as never },
          requireUserVerification: true,
        });
        return uit.verified ? uit.authenticationInfo.newCounter : undefined;
      } catch {
        return undefined;
      }
    },
  };
}
