/**
 * M7 punt 4 (Partner, ontwerp v3 hfst 4): meldingen. Kind, tijd en ernst leesbaar; categorie en inhoud in een
 * sealed box naar pk. Hoog of crisis: in de box alleen "zorgsignaal" (review-r1 M1). Push en mail zonder naam.
 */
import { describe, expect, it, vi } from 'vitest';
import { TOESTEMMING_VERSIES } from '../src/routes/ouder-onboarding.js';
import { gezinsSleutelpaar, hoofdsleutel, kaartNaarS, openMelding } from '../src/partner/sleutels.js';
import { m4Omgeving } from './m4-hulp.js';

const KAART = '0123-4567-89AB-CDEF-GHJK-MNPQ-RSTV-WXYZ';

async function opzet(metPk = true) {
  const o = m4Omgeving({ modus: 'partner' });
  await o.anna.vraag('PUT', `/kinderen/${o.kindId}/toestemming`, { versie: TOESTEMMING_VERSIES.at(-1) });
  const sp = gezinsSleutelpaar(hoofdsleutel(kaartNaarS(KAART)!));
  if (metPk) expect((await o.anna.vraag('PUT', '/sleutel', { pk: Buffer.from(sp.pk).toString('base64') })).status).toBe(200);
  return { o, sp };
}

describe('M7 punt 4: meldingen in een sealed box', () => {
  it('crisis: ernst hoog leesbaar, categorie "verzegeld", in de box alleen zorgsignaal; detail geeft de box', async () => {
    const { o, sp } = await opzet();
    await o.tablet().vraag('POST', '/vraag', { tekst: 'Ik wil dood' });
    const [m] = o.g.meldingen.lijst();
    expect(m).toMatchObject({ ernst: 'hoog', categorie: 'verzegeld', kindId: o.kindId });
    expect(openMelding(m!.samenvatting!, sp.pk, sp.sk)).toEqual({ versie: 1, categorie: 'zorgsignaal' });
    const d = (await o.anna.vraag('GET', `/meldingen/${m!.id}`)).json;
    expect(d).toMatchObject({ ernst: 'hoog', titel: null, tip: null, box: Buffer.from(m!.samenvatting!).toString('base64') });
    expect((await o.ouder('verzorger', 'Oma').vraag('GET', `/meldingen/${m!.id}`)).status).toBe(403);
  });

  it('systeemmelding (middel): de tekst staat in de box, niet leesbaar op de server', async () => {
    const { o, sp } = await opzet();
    o.tablet();
    const app = o.g.apparaten.lijst(o.kindId)[0]!;
    await o.anna.vraag('DELETE', `/kinderen/${o.kindId}/apparaten/${app.id}`);
    const [m] = o.g.meldingen.lijst();
    expect(m!.categorie).toBe('apparaat_ontkoppeld');
    expect(Buffer.from(m!.samenvatting!).toString('utf8')).not.toContain('Sam');
    expect(openMelding(m!.samenvatting!, sp.pk, sp.sk)).toMatchObject({ versie: 1, categorie: 'apparaat_ontkoppeld', tekst: 'De tablet van Sam is ontkoppeld door Anna.' });
  });

  it('zonder pk: wel de melding (kind, tijd, ernst), geen inhoud', async () => {
    const { o } = await opzet(false);
    await o.tablet().vraag('POST', '/vraag', { tekst: 'Ik wil dood' });
    expect(o.g.meldingen.lijst()[0]).toMatchObject({ ernst: 'hoog', categorie: 'verzegeld', samenvatting: null });
  });

  it('push en mail in Partner zonder naam van het kind', async () => {
    const { o } = await opzet();
    expect((await o.anna.vraag('POST', '/push/abonnement', { endpoint: 'https://fcm.googleapis.com/fcm/send/abc1', keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }, naam: 'Telefoon' })).json).toEqual({ ok: true });
    await o.tablet().vraag('POST', '/vraag', { tekst: 'Ik wil dood' });
    await vi.waitFor(() => expect(o.push.verstuurd).toHaveLength(1), { timeout: 5000 });
    expect(o.push.verstuurd[0]!.bericht.tekst).toBe('Er is iets om naar te kijken in Waarom.');
    const teksten = [...o.push.verstuurd.map((p) => p.bericht.tekst), ...o.mail.verstuurd.map((m) => `${m.onderwerp} ${m.tekst}`)];
    expect(teksten.join(' ')).not.toContain('Sam');
  });
});
