import { chmodSync, readFileSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GEHEIM_LENGTE, GeheimFout, zorgVoorServersleutel } from '../src/geheim.js';
import { tijdelijkeMap } from './hulp.js';

describe('serversleutel', () => {
  it('maakt bij de eerste start een sleutel van 32 bytes met rechten 600', () => {
    const map = tijdelijkeMap();
    const { sleutel, nieuw } = zorgVoorServersleutel(map);
    expect(nieuw).toBe(true);
    expect(sleutel).toHaveLength(GEHEIM_LENGTE);
    const pad = join(map, 'secret');
    expect(statSync(pad).mode & 0o777).toBe(0o600);
    expect(readFileSync(pad).equals(sleutel)).toBe(true);
  });

  it('hergebruikt een bestaande sleutel en overschrijft hem nooit', () => {
    const map = tijdelijkeMap();
    const eerste = zorgVoorServersleutel(map);
    const tweede = zorgVoorServersleutel(map);
    expect(tweede.nieuw).toBe(false);
    expect(tweede.sleutel.equals(eerste.sleutel)).toBe(true);
  });

  it('maakt een ontbrekende datamap aan', () => {
    const map = join(tijdelijkeMap(), 'nog', 'niet', 'er');
    expect(zorgVoorServersleutel(map).nieuw).toBe(true);
  });

  it('weigert een sleutel die voor anderen leesbaar is (fail-closed)', () => {
    const map = tijdelijkeMap();
    zorgVoorServersleutel(map);
    chmodSync(join(map, 'secret'), 0o644);
    expect(() => zorgVoorServersleutel(map)).toThrow(GeheimFout);
    expect(() => zorgVoorServersleutel(map)).toThrow(/chmod 600/);
  });

  it('weigert een sleutel van de verkeerde lengte', () => {
    const map = tijdelijkeMap();
    writeFileSync(join(map, 'secret'), 'kort', { mode: 0o600 });
    expect(() => zorgVoorServersleutel(map)).toThrow(/lengte/);
  });

  it('weigert een symbolische link als sleutelbestand', () => {
    const map = tijdelijkeMap();
    const elders = join(tijdelijkeMap(), 'elders');
    writeFileSync(elders, Buffer.alloc(GEHEIM_LENGTE), { mode: 0o600 });
    symlinkSync(elders, join(map, 'secret'));
    expect(() => zorgVoorServersleutel(map)).toThrow(/geen gewoon bestand/);
  });
});
