import { describe, expect, it } from 'vitest';
import { maakNepBeheerApi } from './nep-partner-api.ts';

// Harde eis (M7 criterium 6): de beheerder ziet nooit gesprekken, kinderen of sleutels. Het contract
// (partner-api.ts) kent er geen veld voor; deze test bewaakt dat ook de gegevens van de nep zo blijven.
const VERBODEN_SLEUTEL = /gesprek|onderwerp|bijnaam|melding(?!en)|api.?key|sleutel|geheim|token|wachtwoord$/i;

function sleutels(v: unknown, pad = ''): string[] {
  if (Array.isArray(v)) return v.flatMap((x) => sleutels(x, pad));
  if (v && typeof v === 'object') return Object.entries(v).flatMap(([k, w]) => [pad + k, ...sleutels(w, `${pad}${k}.`)]);
  return [];
}

describe('beheer-API', () => {
  it('geeft nergens velden over gesprekken, kinderen, onderwerpen of sleutels', async () => {
    const api = maakNepBeheerApi({ pauzeMs: 0 });
    const antwoorden = [
      await api.overzicht(),
      await api.gezinnen(''),
      await api.koppelingen(),
      await api.huisstijl(),
      await api.smtp(),
      await api.bewaartermijnen(),
      await api.incident(),
      await api.auditlog(),
    ];
    // "wachtwoordIngesteld" is een boolean, geen waarde; verder mag geen veld de verboden namen dragen
    const namen = antwoorden.flatMap((a) => sleutels(a)).filter((k) => k !== 'wachtwoordIngesteld');
    for (const n of namen) expect(n, `veld ${n}`).not.toMatch(VERBODEN_SLEUTEL);
  });

  it('toont e-mailadressen alleen gemaskeerd, behalve na "tonen" (dat wordt vastgelegd)', async () => {
    const api = maakNepBeheerApi();
    for (const g of await api.gezinnen('')) expect(g.emailGemaskeerd).toMatch(/^.\*\*\*@/);
    expect(JSON.stringify(await api.gezinnen(''))).not.toMatch(/jan@voorbeeld/);
    expect(await api.auditlog()).toHaveLength(0);
    await api.toonEmail('G-7K3Q');
    expect((await api.auditlog())[0]?.wat).toContain('G-7K3Q');
  });

  it('verwijdert pas na het juiste gezins-id en het incident pas na WAARSCHUW', async () => {
    const api = maakNepBeheerApi({ pauzeMs: 0 });
    expect((await api.verwijder('G-7K3Q', 'nee')).ok).toBe(false);
    expect((await api.verwijder('G-7K3Q', 'G-7K3Q')).ok).toBe(true);
    expect((await api.verstuurIncident('x', 'waarschuw')).ok).toBe(false);
    expect((await api.verstuurIncident('', 'WAARSCHUW')).ok).toBe(false);
    expect(await api.verstuurIncident('Gelekt.', 'WAARSCHUW')).toMatchObject({ ok: true, aantal: 1 });
  });
});
