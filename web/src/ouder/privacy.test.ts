import { describe, expect, it } from 'vitest';
import { PRIVACY_VERSIE, PRIVACY_VERSIE_KIND, versieUit, zichtbareTekst } from './privacy.tsx';

describe('privacyteksten', () => {
  it('de versie komt uit het bestand en ouder- en kindtekst delen hem', () => {
    expect(PRIVACY_VERSIE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(PRIVACY_VERSIE_KIND).toBe(PRIVACY_VERSIE);
  });
  it('versieUit leest alleen een datumregel', () => {
    expect(versieUit('# Titel\n\nVersie: 2030-01-02\n')).toBe('2030-01-02');
    expect(versieUit('Versie: morgen')).toBe('');
  });
  it('de jurist-sectie wordt de ouder niet getoond', () => {
    expect(zichtbareTekst('a\n\n# Voor de jurist\n\nb')).toBe('a\n\n');
  });
});
