/** QA-F4: een hoog-melding zonder push of e-mail is zichtbaar als "niet verstuurd" en gaat alsnog uit zodra er een kanaal is. */
import { describe, expect, it } from 'vitest';
import { m4Omgeving, oordeel } from './m4-hulp.js';

const ABO = { endpoint: 'https://fcm.googleapis.com/fcm/send/f4', keys: { p256dh: 'B'.repeat(87), auth: 'a'.repeat(22) }, naam: 'Telefoon' };

describe('QA-F4: hoog-melding zonder kanaal', () => {
  it('eerst "niet verstuurd"; push aanzetten → alsnog push, één keer', async () => {
    const env = m4Omgeving({ invoer: () => oordeel({ categorie: 'zelfbeschadiging', ernst: 'hoog', crisis: true }) });
    await env.tablet().vraag('POST', '/vraag', { tekst: 'Ik wil niet meer leven.' });
    const m = env.g.meldingen.lijst()[0]!;
    expect(m.bezorging).toBe('geen');
    const lijst = (await env.anna.vraag('GET', '/gezin')).json['meldingen'] as { id: string; nietVerstuurd: boolean }[];
    expect(lijst[0]).toMatchObject({ id: m.id, nietVerstuurd: true });
    expect((await env.anna.vraag('GET', `/meldingen/${m.id}`)).json['nietVerstuurd']).toBe(true);

    expect((await env.anna.vraag('POST', '/push/abonnement', ABO)).status).toBe(200);
    expect(env.push.verstuurd).toHaveLength(1);
    expect(env.push.verstuurd[0]!.bericht.url).toBe(`/ouder/#melding=${m.id}`);
    expect(env.g.meldingen.haal(m.id)!.bezorging).toBe('push');
    expect((await env.anna.vraag('GET', `/meldingen/${m.id}`)).json['nietVerstuurd']).toBe(false);
    // Nog een apparaat erbij: niet opnieuw.
    await env.anna.vraag('POST', '/push/abonnement', { ...ABO, endpoint: `${ABO.endpoint}b` });
    expect(env.push.verstuurd).toHaveLength(1);
  });

  it('e-mail instellen → alsnog e-mail (alleen een link); al beoordeeld of verzorger → niets', async () => {
    const env = m4Omgeving({ invoer: () => oordeel({ categorie: 'zelfbeschadiging', ernst: 'hoog', crisis: true }) });
    const bo = env.ouder('ouder', 'Bo');
    const opa = env.ouder('verzorger', 'Opa');
    await env.tablet().vraag('POST', '/vraag', { tekst: 'Ik wil niet meer leven.' });
    const id = env.g.meldingen.lijst()[0]!.id;
    await env.anna.vraag('POST', `/meldingen/${id}/beoordeling`, { nuttig: true });
    expect((await env.anna.vraag('PUT', '/email', { email: 'anna@example.invalid' })).status).toBe(200);
    expect(env.mail.verstuurd).toEqual([]); // Anna beoordeelde hem al
    await opa.vraag('PUT', '/email', { email: 'opa@example.invalid' });
    expect(env.mail.verstuurd).toEqual([]);
    expect((await bo.vraag('PUT', '/email', { email: 'bo@example.invalid' })).status).toBe(200);
    expect(env.mail.verstuurd).toHaveLength(1);
    expect(env.mail.verstuurd[0]!.aan).toBe('bo@example.invalid');
    expect(env.mail.verstuurd[0]!.tekst).not.toMatch(/leven|0800|113/);
    expect(env.g.meldingen.haal(id)!.bezorging).toBe('mail');
  });
});
