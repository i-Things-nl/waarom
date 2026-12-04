import { describe, expect, it } from 'vitest';
import { PRIVACY_VERSIE, PRIVACY_VERSIE_KIND, PRIVACY_VERSIE_PARTNER, partnerDeel, versieUit, vulPartnerVelden, zichtbareTekst } from './privacy.tsx';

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

describe('partner-verklaring', () => {
  it('heeft een eigen Versie-regel', () => {
    expect(PRIVACY_VERSIE_PARTNER).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
  it('vult de velden in; een leeg veld blijft zichtbaar leeg', () => {
    const t = 'Wij: `[Naam partner]`, `[adres]`, contact `[contact]`, `[links]`, `[contact bibliotheek]`.';
    const vol = vulPartnerVelden(t, 'Bibliotheek Zuid', { adres: 'Markt 1', contact: 'privacy@zuid.nl', links: 'zuid.nl/privacy', contactBibliotheek: '088 123' });
    expect(vol).toBe('Wij: Bibliotheek Zuid, Markt 1, contact privacy@zuid.nl, zuid.nl/privacy, 088 123.');
    const half = vulPartnerVelden(t, 'Bibliotheek Zuid', { adres: '', contact: '  ', links: 'x', contactBibliotheek: '' });
    expect(half).toContain('`[adres]`');
    expect(half).toContain('`[contact]`');
    expect(half).not.toContain('`[links]`');
  });
  it('redactionele noten worden een rustige regel, lege velden blijven zichtbaar', () => {
    const t = 'Controle: `[Beschrijf of en hoe medewerkers meekijken.]` en `[naam, land]`; adres `[adres]`; stichting `[naam stichting]`.';
    const uit = vulPartnerVelden(t, 'X', { adres: '', contact: '', links: '', contactBibliotheek: '' });
    expect(uit).not.toContain('Beschrijf');
    expect(uit).not.toContain('naam, land');
    expect(uit.match(/Dit vult de partner nog in/g)).toHaveLength(2);
    expect(uit).toContain('`[adres]`');
    expect(uit).toContain('`[naam stichting]`');
  });
  it('Deel A voor ouders, Deel B voor kinderen', () => {
    const t = '# Titel\n# Deel A: voor ouders\nA\n# Deel B: voor kinderen\nB';
    expect(partnerDeel(t, 'ouders')).toContain('A');
    expect(partnerDeel(t, 'ouders')).not.toContain('B');
    expect(partnerDeel(t, 'kind')).toContain('B');
    expect(partnerDeel(t, 'kind')).not.toContain('Deel A');
  });
});
