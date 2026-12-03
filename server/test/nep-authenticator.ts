/**
 * Software-authenticator voor tests: maakt echte WebAuthn-antwoorden (ES256, attestation "none")
 * die SimpleWebAuthn zonder uitzonderingen controleert. Geen echte apparaten nodig; passkeys op
 * echte toestellen blijven "wacht op ouder".
 */
import { createHash, generateKeyPairSync, randomBytes, sign, type KeyObject } from 'node:crypto';

type Cbor = number | string | Uint8Array | Map<number | string, Cbor>;

function kop(soort: number, n: number): number[] {
  if (n < 24) return [(soort << 5) | n];
  if (n < 256) return [(soort << 5) | 24, n];
  if (n < 65536) return [(soort << 5) | 25, n >> 8, n & 255];
  throw new Error('te groot');
}

function cbor(w: Cbor): Uint8Array {
  if (typeof w === 'number') return Uint8Array.from(w >= 0 ? kop(0, w) : kop(1, -1 - w));
  if (typeof w === 'string') {
    const b = Buffer.from(w, 'utf8');
    return Buffer.concat([Uint8Array.from(kop(3, b.length)), b]);
  }
  if (w instanceof Uint8Array) return Buffer.concat([Uint8Array.from(kop(2, w.length)), w]);
  const delen: Uint8Array[] = [Uint8Array.from(kop(5, w.size))];
  for (const [k, v] of w) delen.push(cbor(k), cbor(v));
  return Buffer.concat(delen);
}

const b64 = (b: Uint8Array | string) => Buffer.from(b).toString('base64url');
const sha = (b: Uint8Array | string) => createHash('sha256').update(b).digest();

export interface OptiesJson {
  challenge: string;
  rp?: { id?: string };
  rpId?: string;
}

export class NepAuthenticator {
  readonly credentialId = randomBytes(16);
  private readonly sleutel: { privateKey: KeyObject; publicKey: KeyObject } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  private teller = 0;

  constructor(
    private readonly origin: string,
    private readonly rpId = new URL(origin).hostname,
  ) {}

  get id(): string {
    return b64(this.credentialId);
  }

  private clientData(type: string, challenge: string, origin = this.origin): Buffer {
    return Buffer.from(JSON.stringify({ type, challenge, origin, crossOrigin: false }));
  }

  registreer(opties: OptiesJson, overschrijf: { origin?: string } = {}) {
    const jwk = this.sleutel.publicKey.export({ format: 'jwk' });
    const cose = cbor(
      new Map<number, Cbor>([
        [1, 2],
        [3, -7],
        [-1, 1],
        [-2, Buffer.from(jwk.x ?? '', 'base64url')],
        [-3, Buffer.from(jwk.y ?? '', 'base64url')],
      ]),
    );
    const lengte = Buffer.alloc(2);
    lengte.writeUInt16BE(this.credentialId.length);
    const authData = Buffer.concat([sha(this.rpId), Uint8Array.from([0x45]), Buffer.alloc(4), Buffer.alloc(16), lengte, this.credentialId, cose]);
    const attestatie = cbor(new Map<string, Cbor>([['fmt', 'none'], ['attStmt', new Map()], ['authData', authData]]));
    return {
      id: this.id,
      rawId: this.id,
      type: 'public-key',
      response: { clientDataJSON: b64(this.clientData('webauthn.create', opties.challenge, overschrijf.origin)), attestationObject: b64(attestatie), transports: ['internal'] },
      clientExtensionResults: {},
    };
  }

  inloggen(opties: OptiesJson, overschrijf: { origin?: string; teller?: number } = {}) {
    this.teller = overschrijf.teller ?? this.teller + 1;
    const t = Buffer.alloc(4);
    t.writeUInt32BE(this.teller);
    const authData = Buffer.concat([sha(this.rpId), Uint8Array.from([0x05]), t]);
    const cd = this.clientData('webauthn.get', opties.challenge, overschrijf.origin);
    const handtekening = sign('sha256', Buffer.concat([authData, sha(cd)]), this.sleutel.privateKey);
    return {
      id: this.id,
      rawId: this.id,
      type: 'public-key',
      response: { clientDataJSON: b64(cd), authenticatorData: b64(authData), signature: b64(handtekening) },
      clientExtensionResults: {},
    };
  }
}
