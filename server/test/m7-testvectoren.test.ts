/**
 * M7 punt 4: testvectoren voor de web-app (docs/partner-testvectoren.json). Vaste invoer (ook vaste nonces),
 * zodat web en server aantoonbaar hetzelfde rekenen. Opnieuw maken (alleen als het ontwerp verandert):
 * WAAROM_VECTOREN_SCHRIJF=1 npx vitest run test/m7-testvectoren.test.ts
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sodium from 'libsodium-wrappers';
import { describe, expect, it } from 'vitest';
import {
  aadBackup,
  aadBeurtLokaal,
  aadRelais,
  gezinsSleutelpaar,
  hoofdsleutel,
  kaartNaarS,
  openMelding,
  ontsleutel,
  relaisSleutels,
  sNaarKaart,
  tabletBackupSleutel,
  tabletGesprekSleutel,
  versleutel,
} from '../src/partner/sleutels.js';

const BESTAND = join(import.meta.dirname, '..', '..', 'docs', 'partner-testvectoren.json');
const b64 = (x: Uint8Array) => Buffer.from(x).toString('base64');
const van = (x: string) => new Uint8Array(Buffer.from(x, 'base64'));
const hex = (x: Uint8Array) => Buffer.from(x).toString('hex');

const INVOER = {
  s_hex: '00112233445566778899aabbccddeeff01234567',
  gezinId: '11111111-2222-4333-8444-555555555555',
  tabletId: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',
  kindId: '99999999-8888-4777-8666-555555555555',
  gesprekId: 'gesprek-0001',
  volgnummer: 3,
  r: 'ABCDE-FGHJK-MNPQR-STVWX'.replace(/-/g, ''),
  nonce_hex: '000102030405060708090a0b0c0d0e0f1011121314151617',
  tijdstip: '2026-12-04T07:00:00.000Z',
  beurt: 'Een egel eet insecten.',
  backup: { versie: 1, kindId: '99999999-8888-4777-8666-555555555555', tijdstip: '2026-12-04T07:00:00.000Z', gesprekken: [{ id: 'gesprek-0001', start: '2026-12-04T06:50:00.000Z', gedeeld: false, onderwerpen: ['egels'], beurten: [{ rol: 'kind', tekst: 'Wat eet een egel?', tijd: '2026-12-04T06:50:00.000Z' }] }] },
};

function bereken() {
  const s = new Uint8Array(Buffer.from(INVOER.s_hex, 'hex'));
  const m = hoofdsleutel(s);
  const sp = gezinsSleutelpaar(m);
  const gt = tabletGesprekSleutel(m, INVOER.tabletId, INVOER.kindId);
  const bt = tabletBackupSleutel(m, INVOER.tabletId);
  const nonce = new Uint8Array(Buffer.from(INVOER.nonce_hex, 'hex'));
  const rel = relaisSleutels(INVOER.r);
  const tekst = (x: string) => new TextEncoder().encode(x);
  return {
    kaart: sNaarKaart(s),
    m_hex: hex(m),
    pk: b64(sp.pk),
    sk: b64(sp.sk),
    g_t_hex: hex(gt),
    b_t_hex: hex(bt),
    beurt_lokaal: { aad: aadBeurtLokaal(INVOER.kindId, INVOER.gesprekId, INVOER.volgnummer), bytes: b64(versleutel(gt, tekst(INVOER.beurt), aadBeurtLokaal(INVOER.kindId, INVOER.gesprekId, INVOER.volgnummer), nonce)) },
    relais: {
      id: rel.id,
      sleutel_hex: hex(rel.sleutel),
      telefoon: { aad: aadRelais(INVOER.gezinId, 'telefoon'), c: b64(versleutel(rel.sleutel, s, aadRelais(INVOER.gezinId, 'telefoon'), nonce)) },
      tablet: { aad: aadRelais(INVOER.gezinId, 'tablet'), c: b64(versleutel(rel.sleutel, new Uint8Array([...gt, ...bt]), aadRelais(INVOER.gezinId, 'tablet'), nonce)) },
    },
    backup: { aad: aadBackup(INVOER.gezinId, INVOER.tabletId, INVOER.tijdstip), bytes: b64(versleutel(bt, tekst(JSON.stringify(INVOER.backup)), aadBackup(INVOER.gezinId, INVOER.tabletId, INVOER.tijdstip), nonce)) },
  };
}

describe('M7: testvectoren partner-cryptografie', () => {
  it('het bestand klopt met de server (en S ↔ kaart heen en terug)', () => {
    const uit = bereken();
    // Een sealed box is willekeurig (efemere sleutel): er staat er één in die de server maakte; de web-app moet hem openen.
    const box = b64(sodium.crypto_box_seal(new TextEncoder().encode(JSON.stringify({ versie: 1, categorie: 'zorgsignaal' })), van(uit.pk)));
    if (process.env['WAAROM_VECTOREN_SCHRIJF'] === '1') {
      writeFileSync(BESTAND, `${JSON.stringify({ toelichting: 'Zie server/src/partner/sleutels.ts. Bytes: base64 (standaard, met =) of _hex. nonce = de eerste 24 bytes van elke "bytes"/"c".', invoer: INVOER, uitkomst: { ...uit, meldingbox: box } }, null, 2)}\n`);
    }
    expect(existsSync(BESTAND), 'docs/partner-testvectoren.json ontbreekt').toBe(true);
    const bestand = JSON.parse(readFileSync(BESTAND, 'utf8')) as { invoer: unknown; uitkomst: Record<string, unknown> & { pk: string; sk: string; meldingbox: string } };
    expect(bestand.invoer).toEqual(INVOER);
    const { meldingbox, ...rest } = bestand.uitkomst;
    expect(rest).toEqual(uit);
    expect(openMelding(van(meldingbox), van(uit.pk), van(uit.sk))).toEqual({ versie: 1, categorie: 'zorgsignaal' });

    expect(kaartNaarS(uit.kaart)).toEqual(new Uint8Array(Buffer.from(INVOER.s_hex, 'hex')));
    expect(kaartNaarS(uit.kaart.toLowerCase().replace(/-/g, ' ').replace(/1/g, 'l').replace(/0/g, 'o'))).toEqual(kaartNaarS(uit.kaart));
    expect(kaartNaarS(uit.kaart.replace(/^./, 'U'))).toBeNull();
    expect(uit.kaart).toMatch(/^([0-9A-HJKMNP-TV-Z]{4}-){7}[0-9A-HJKMNP-TV-Z]{4}$/);
    expect(uit.relais.id).toMatch(/^[A-Za-z0-9_-]{22}$/);
    // Ontsleutelen met de verkeerde AAD (ander gezin of tablet) lukt niet.
    const gt = new Uint8Array(Buffer.from(uit.g_t_hex, 'hex'));
    expect(ontsleutel(gt, van(uit.beurt_lokaal.bytes), uit.beurt_lokaal.aad)).not.toBeNull();
    expect(ontsleutel(gt, van(uit.beurt_lokaal.bytes), aadBeurtLokaal(INVOER.kindId, INVOER.gesprekId, 4))).toBeNull();
    const bt = new Uint8Array(Buffer.from(uit.b_t_hex, 'hex'));
    expect(ontsleutel(bt, van(uit.backup.bytes), aadBackup(INVOER.gezinId, INVOER.tabletId, '2026-12-03T07:00:00.000Z'))).toBeNull();
  });

  it('G_t verschilt per kind op dezelfde tablet, en een relais past in 256 bytes', () => {
    const m = hoofdsleutel(new Uint8Array(20));
    expect(hex(tabletGesprekSleutel(m, INVOER.tabletId, INVOER.kindId))).not.toBe(hex(tabletGesprekSleutel(m, INVOER.tabletId, INVOER.gezinId)));
    expect(van(bereken().relais.tablet.c).length).toBeLessThanOrEqual(256);
  });
});
