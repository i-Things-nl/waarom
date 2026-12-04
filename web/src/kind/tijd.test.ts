import { describe, expect, it } from 'vitest';
import { kindTijd } from './tijd.ts';

describe('kindTijd', () => {
  const nu = new Date(2026, 11, 4, 12, 0, 0);
  const iso = (d: Date) => d.toISOString();
  it('vandaag, gisteren en eerder, zonder ruwe ISO-tijd', () => {
    expect(kindTijd(iso(new Date(2026, 11, 4, 7, 49, 25)), nu)).toBe('vandaag om 07:49');
    expect(kindTijd(iso(new Date(2026, 11, 3, 18, 5)), nu)).toBe('gisteren om 18:05');
    expect(kindTijd(iso(new Date(2026, 10, 20, 9, 0)), nu)).toBe('20 november om 09:00');
  });
  it('laat tekst die geen tijd is ongemoeid', () => {
    expect(kindTijd('vandaag 12:30', nu)).toBe('vandaag 12:30');
    expect(kindTijd('2026-12-04T06:49:25.237Z', nu)).not.toContain('T06');
  });
});
