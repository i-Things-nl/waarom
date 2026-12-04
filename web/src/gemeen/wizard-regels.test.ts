import { describe, expect, it } from 'vitest';
import { BACKUP_FOUT, FUNNEL_HERSTEL, PAD_FOUT, TERUGZET_FOUT, backupMoment, geldigUur } from './wizard-regels.ts';
import { startStap } from '../wizard/WizardApp.tsx';
import type { Gezin } from './ouder-api.ts';
import type { WizardStand } from './wizard-api.ts';

const TECHNISCH = /ECONN|ENOENT|EACCES|HTTP \d|undefined|null|stack|Error|exception|0x[0-9a-f]+/i;

describe('wizardteksten', () => {
  it('elke fout heeft een titel, wat er is en minstens één ding om te doen', () => {
    for (const [fout, r] of Object.entries(FUNNEL_HERSTEL)) {
      expect(r.titel.length, fout).toBeGreaterThan(10);
      expect(r.wat.length, fout).toBeGreaterThan(20);
      expect(r.doen.length, fout).toBeGreaterThan(0);
      expect(r.opnieuw, fout).toBeTruthy();
    }
  });
  it('geen jargon of foutcodes in wat een ouder leest', () => {
    const alle = [
      ...Object.values(FUNNEL_HERSTEL).flatMap((r) => [r.titel, r.wat, ...r.doen]),
      ...Object.values(PAD_FOUT), ...Object.values(BACKUP_FOUT), ...Object.values(TERUGZET_FOUT),
    ];
    for (const t of alle) expect(t).not.toMatch(TECHNISCH);
  });
  it('uur', () => {
    expect(geldigUur('03:00')).toBe(true);
    expect(geldigUur('24:00')).toBe(false);
    expect(geldigUur('3:00')).toBe(false);
    expect(backupMoment('03:00')).toBe('elke dag om 03:00');
  });
});

const stand = (o: Partial<WizardStand> = {}): WizardStand => ({ https: { status: 'werkt', adres: 'https://x.ts.net' }, opVeiligAdres: true, beheerder: 'passkey', backup: 'open', klaar: false, ...o });
const gezin = (o: Partial<Gezin> = {}): Gezin => ({ herstelkaartBevestigd: true, toestemmingVersie: '2026-12-01', ai: { status: 'actief' }, kinderen: [{ id: 'k' }], ...o }) as unknown as Gezin;

describe('startStap: de wizard hervat waar de installatie stond', () => {
  it('zonder werkend of bereikt veilig adres: https', () => {
    expect(startStap(stand({ https: { status: 'niet-gestart' } }), null)).toBe('https');
    expect(startStap(stand({ https: { status: 'fout', fout: 'niet-bereikbaar' } }), null)).toBe('https');
    expect(startStap(stand({ opVeiligAdres: false }), null)).toBe('https');
  });
  it('de volgorde klopt', () => {
    expect(startStap(stand({ beheerder: 'geen' }), null)).toBe('passkey');
    expect(startStap(stand(), gezin({ herstelkaartBevestigd: false }))).toBe('herstel-uitleg');
    expect(startStap(stand(), gezin({ toestemmingVersie: null }))).toBe('toestemming');
    expect(startStap(stand(), gezin({ ai: { status: 'geen' } } as unknown as Partial<Gezin>))).toBe('ai-uitleg');
    expect(startStap(stand(), gezin({ kinderen: [] }))).toBe('kind');
    expect(startStap(stand(), gezin())).toBe('backup');
    expect(startStap(stand({ backup: 'ingesteld' }), gezin())).toBe('klaar');
    expect(startStap(stand({ backup: 'overgeslagen' }), gezin())).toBe('klaar');
  });
});
