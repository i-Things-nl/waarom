// De web-kant rekent hetzelfde als de server: docs/partner-testvectoren.json (gemaakt met server/src/partner/sleutels.ts).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import * as C from './partner-crypto.ts';

const V = JSON.parse(readFileSync(join(import.meta.dirname, '../../../docs/partner-testvectoren.json'), 'utf8')) as {
  invoer: Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  uitkomst: Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
};
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const vanHex = (h: string) => Uint8Array.from(h.match(/../g)!.map((x) => parseInt(x, 16)));
const { invoer: I, uitkomst: U } = V;

beforeAll(async () => {
  await C.startCrypto();
});

describe('partner-crypto tegen de testvectoren van de server', () => {
  const s = vanHex(I.s_hex);
  const m = () => C.hoofdsleutel(s);
  it('S ↔ kaart', () => {
    expect(C.sNaarKaart(s)).toBe(U.kaart);
    expect(hex(C.kaartNaarS(U.kaart)!)).toBe(I.s_hex);
    // invoer zoals een ouder hem typt: kleine letters, spaties, I/L/O
    expect(hex(C.kaartNaarS(U.kaart.toLowerCase().replace(/-/g, ' '))!)).toBe(I.s_hex);
    expect(C.kaartNaarS('0000-0000-0000-0000-0000-0000-0000-000U')).toBeNull();
    expect(C.kaartNaarS('kort')).toBeNull();
  });
  it('M, pk en sk', () => {
    expect(hex(m())).toBe(U.m_hex);
    const kp = C.gezinsSleutelpaar(m());
    expect(C.naarBase64(kp.pk)).toBe(U.pk);
    expect(C.naarBase64(kp.sk)).toBe(U.sk);
  });
  it('G_t en B_t', () => {
    expect(hex(C.tabletGesprekSleutel(m(), I.tabletId, I.kindId))).toBe(U.g_t_hex);
    expect(hex(C.tabletBackupSleutel(m(), I.tabletId))).toBe(U.b_t_hex);
  });
  it('lokale beurt: dezelfde bytes met dezelfde nonce, en terug te openen; verkeerde AAD of sleutel niet', () => {
    const g = vanHex(U.g_t_hex);
    const aad = C.aadBeurtLokaal(I.kindId, I.gesprekId, I.volgnummer);
    expect(aad).toBe(U.beurt_lokaal.aad);
    const bytes = C.versleutelMetNonce(g, new TextEncoder().encode(I.beurt), aad, vanHex(I.nonce_hex));
    expect(C.naarBase64(bytes)).toBe(U.beurt_lokaal.bytes);
    expect(new TextDecoder().decode(C.ontsleutel(g, C.vanBase64(U.beurt_lokaal.bytes), aad)!)).toBe(I.beurt);
    expect(C.ontsleutel(g, C.vanBase64(U.beurt_lokaal.bytes), aad.replace('|3', '|4'))).toBeNull();
    expect(C.ontsleutel(vanHex(U.b_t_hex), C.vanBase64(U.beurt_lokaal.bytes), aad)).toBeNull();
  });
  it('relais: id, sleutel en beide inhouden', () => {
    const r = C.relaisSleutels(I.r);
    expect(r.id).toBe(U.relais.id);
    expect(hex(r.sleutel)).toBe(U.relais.sleutel_hex);
    const telefoon = C.ontsleutel(r.sleutel, C.vanBase64(U.relais.telefoon.c), C.aadRelais(I.gezinId, 'telefoon'));
    expect(hex(telefoon!)).toBe(I.s_hex);
    const tablet = C.ontsleutel(r.sleutel, C.vanBase64(U.relais.tablet.c), C.aadRelais(I.gezinId, 'tablet'))!;
    expect(tablet).toHaveLength(64);
    expect(hex(tablet.subarray(0, 32))).toBe(U.g_t_hex);
    expect(hex(tablet.subarray(32))).toBe(U.b_t_hex);
    // een relais voor 'tablet' opent niet als 'telefoon'
    expect(C.ontsleutel(r.sleutel, C.vanBase64(U.relais.tablet.c), C.aadRelais(I.gezinId, 'telefoon'))).toBeNull();
  });
  it('back-up: AAD en inhoud', () => {
    const b = vanHex(U.b_t_hex);
    const aad = C.aadBackup(I.gezinId, I.tabletId, I.tijdstip);
    expect(aad).toBe(U.backup.aad);
    const inhoud = JSON.parse(new TextDecoder().decode(C.ontsleutel(b, C.vanBase64(U.backup.bytes), aad)!));
    expect(inhoud).toEqual(I.backup);
    // een ander tijdstip (een oudere back-up onderschuiven) opent niet
    expect(C.ontsleutel(b, C.vanBase64(U.backup.bytes), C.aadBackup(I.gezinId, I.tabletId, '2026-12-03T07:00:00.000Z'))).toBeNull();
    const nonce = vanHex(I.nonce_hex);
    expect(C.naarBase64(C.versleutelMetNonce(b, new TextEncoder().encode(JSON.stringify(I.backup)), aad, nonce))).toBe(U.backup.bytes);
  });
  it('de sealed meldingsbox van de server gaat open met pk/sk', () => {
    const kp = C.gezinsSleutelpaar(m());
    const melding = C.openMelding(C.vanBase64(U.meldingbox), kp.pk, kp.sk);
    expect(melding).toMatchObject({ versie: 1 });
    // met de sleutel van een ander gezin niet
    const ander = C.gezinsSleutelpaar(C.hoofdsleutel(new Uint8Array(20)));
    expect(C.openMelding(C.vanBase64(U.meldingbox), ander.pk, ander.sk)).toBeNull();
  });
  it('versleutel gebruikt elke keer een nieuwe nonce en opent weer', () => {
    const g = vanHex(U.g_t_hex);
    const a = C.versleutel(g, new TextEncoder().encode('x'), 'aad');
    const b = C.versleutel(g, new TextEncoder().encode('x'), 'aad');
    expect(C.naarBase64(a)).not.toBe(C.naarBase64(b));
    expect(new TextDecoder().decode(C.ontsleutel(g, a, 'aad')!)).toBe('x');
  });
  it('maakS en maakRelaisCode: juiste vorm, verschillend per keer', () => {
    expect(C.maakS()).toHaveLength(20);
    expect(C.maakRelaisCode()).toMatch(/^[0-9A-HJKMNP-TV-Z]{20}$/);
    expect(C.maakRelaisCode()).not.toBe(C.maakRelaisCode());
    const kaart = C.sNaarKaart(C.maakS());
    expect(kaart).toMatch(/^([0-9A-HJKMNP-TV-Z]{4}-){7}[0-9A-HJKMNP-TV-Z]{4}$/);
  });
});
