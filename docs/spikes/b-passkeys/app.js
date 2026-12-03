// Spike (b): werken passkeys (aanmaken en inloggen) binnen een geïnstalleerde PWA op iOS en
// Android? Meet ook of de PRF-extensie werkt (mogelijke extra herstelroute voor de gezinssleutel
// in M7). Er is geen server: de handtekening wordt hier niet gecontroleerd; dat doet M2 met
// SimpleWebAuthn. De vraag is alleen of het besturingssysteem de passkey-dialoog toont en afrondt.
'use strict';

const $ = (id) => document.getElementById(id);
const regels = [];
function log(tekst) {
  regels.push(`${new Date().toISOString().slice(11, 23)} ${tekst}`);
  $('log').textContent = regels.join('\n');
}

const standalone =
  window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
$('omgeving').textContent = `Geïnstalleerd op beginscherm: ${standalone ? 'ja' : 'NEE (voeg eerst toe aan beginscherm)'}`;
log(`userAgent: ${navigator.userAgent}`);
log(`standalone: ${standalone}; rpId: ${location.hostname}`);
log(`PublicKeyCredential: ${typeof PublicKeyCredential !== 'undefined'}`);

const willekeurig = (n) => crypto.getRandomValues(new Uint8Array(n));
const naarBase64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const PRF_ZOUT = new TextEncoder().encode('waarom-spike-prf-zout-v1');

(async () => {
  if (typeof PublicKeyCredential === 'undefined') return;
  try {
    log(`platform-authenticator beschikbaar: ${await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()}`);
    if (PublicKeyCredential.getClientCapabilities) {
      log(`clientCapabilities: ${JSON.stringify(await PublicKeyCredential.getClientCapabilities())}`);
    }
  } catch (fout) {
    log(`capabilities-fout: ${fout.name}: ${fout.message}`);
  }
})();

$('maak').addEventListener('click', async () => {
  const start = performance.now();
  try {
    const cred = await navigator.credentials.create({
      publicKey: {
        challenge: willekeurig(32),
        rp: { id: location.hostname, name: 'Waarom spike' },
        user: { id: willekeurig(16), name: `spike-${Date.now()}`, displayName: 'Spike ouder' },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
        timeout: 120000,
        extensions: { prf: { eval: { first: PRF_ZOUT } } },
      },
    });
    const ext = cred.getClientExtensionResults();
    log(`AANGEMAAKT na ${Math.round(performance.now() - start)} ms; id ${naarBase64(cred.rawId).slice(0, 16)}…`);
    log(`transports: ${cred.response.getTransports?.().join(',') ?? 'onbekend'}; attachment: ${cred.authenticatorAttachment}`);
    log(`PRF bij aanmaken: enabled=${ext.prf?.enabled}; resultaat=${ext.prf?.results ? 'ja' : 'nee'}`);
  } catch (fout) {
    log(`FOUT bij aanmaken: ${fout.name}: ${fout.message}`);
  }
});

$('log-in').addEventListener('click', async () => {
  const start = performance.now();
  try {
    const cred = await navigator.credentials.get({
      publicKey: {
        challenge: willekeurig(32),
        rpId: location.hostname,
        userVerification: 'required',
        timeout: 120000,
        // Zonder allowCredentials: test ook "kies een passkey" (discoverable credentials).
        extensions: { prf: { eval: { first: PRF_ZOUT } } },
      },
    });
    const ext = cred.getClientExtensionResults();
    const prf = ext.prf?.results?.first;
    log(`INGELOGD na ${Math.round(performance.now() - start)} ms; id ${naarBase64(cred.rawId).slice(0, 16)}…`);
    log(`userHandle aanwezig: ${cred.response.userHandle ? 'ja' : 'nee'}`);
    log(`PRF bij inloggen: ${prf ? `ja (${prf.byteLength} bytes)` : 'nee'}`);
  } catch (fout) {
    log(`FOUT bij inloggen: ${fout.name}: ${fout.message}`);
  }
});

$('kopieer').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(regels.join('\n'));
    log('logboek gekopieerd');
  } catch (fout) {
    log(`kopiëren mislukt: ${fout.message}`);
  }
});
