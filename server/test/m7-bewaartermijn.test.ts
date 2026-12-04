/**
 * M7 (Partner): de bewaartermijnen van de beheerder zijn een plafond voor elk gezin; de nachttaak ruimt
 * ook verlopen inloglinks en beheersessies op.
 */
import { describe, expect, it } from 'vitest';
import { nachtTaak } from '../src/taken/nacht.js';
import { m4Omgeving } from './m4-hulp.js';

const DAG = 86_400_000;

describe('M7: bewaartermijnen in Partner', () => {
  it('meldingen ouder dan het plafond van de beheerder gaan weg, ook als het gezin langer koos', async () => {
    const o = m4Omgeving({ modus: 'partner' });
    o.g.gezinInstellingen.zet({ ...o.g.gezinInstellingen.haal(), bewaartermijn: { meldingenDagen: 90 } });
    o.opslag.partner!.zetInstelling('bewaartermijnen', { meldingenDagen: 10, verbruikMaanden: 12, magicLinkMinuten: 15 });
    o.g.meldingen.voegToe({ kindId: o.kindId, categorie: 'eng', ernst: 'laag', gesprekId: null, samenvatting: null });
    o.klok.nu = new Date(o.klok.nu.getTime() + 11 * DAG);
    o.g.meldingen.voegToe({ kindId: o.kindId, categorie: 'eng', ernst: 'laag', gesprekId: null, samenvatting: null });
    const uit = await nachtTaak({ opslag: o.opslag, logger: o.logger, tijdzone: 'Europe/Amsterdam', nu: () => o.klok.nu, serversleutel: o.serversleutel, bezorger: o.bezorger });
    expect(uit.meldingen).toBe(1);
    expect(o.g.meldingen.lijst()).toHaveLength(1);
  });

  it('zonder instelling geldt de standaard van 30 dagen; een kortere keuze van het gezin blijft gelden', async () => {
    const o = m4Omgeving({ modus: 'partner' });
    o.g.meldingen.voegToe({ kindId: o.kindId, categorie: 'eng', ernst: 'laag', gesprekId: null, samenvatting: null });
    o.klok.nu = new Date(o.klok.nu.getTime() + 20 * DAG);
    o.g.meldingen.voegToe({ kindId: o.kindId, categorie: 'eng', ernst: 'laag', gesprekId: null, samenvatting: null });
    o.klok.nu = new Date(o.klok.nu.getTime() + 11 * DAG);
    const taak = () => nachtTaak({ opslag: o.opslag, logger: o.logger, tijdzone: 'Europe/Amsterdam', nu: () => o.klok.nu, serversleutel: o.serversleutel, bezorger: o.bezorger });
    expect((await taak()).meldingen).toBe(1);
    o.g.gezinInstellingen.zet({ ...o.g.gezinInstellingen.haal(), bewaartermijn: { meldingenDagen: 7 } });
    expect((await taak()).meldingen).toBe(1);
    expect(o.g.meldingen.lijst()).toHaveLength(0);
  });

  it('verlopen inloglinks en beheersessies worden opgeruimd', async () => {
    const o = m4Omgeving({ modus: 'partner' });
    const p = o.opslag.partner!;
    p.maakBeheerSessie('a'.repeat(64), 'beheer@example.test', new Date(o.klok.nu.getTime() - 1000).toISOString());
    p.maakBeheerSessie('b'.repeat(64), 'beheer@example.test', new Date(o.klok.nu.getTime() + DAG).toISOString());
    const uit = await nachtTaak({ opslag: o.opslag, logger: o.logger, tijdzone: 'Europe/Amsterdam', nu: () => o.klok.nu, serversleutel: o.serversleutel, bezorger: o.bezorger });
    expect(uit.verlopen).toBeGreaterThanOrEqual(1);
    expect(p.beheerSessie('a'.repeat(64))).toBeUndefined();
    expect(p.beheerSessie('b'.repeat(64))).toBeDefined();
  });
});
