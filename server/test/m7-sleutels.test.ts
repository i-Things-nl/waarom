/**
 * M7 punt 4 (Partner, ontwerp v3 hfst 2 en 4): pk write-once, het relais telefoon → apparaat, en de back-up
 * per tablet. De server ziet alleen pk en cijfertekst. Een verzorger krijgt nooit S (review-r2), een tablet kan
 * alleen uploaden (en een relais voor zichzelf ophalen), en een ander gezin ziet niets.
 */
import { describe, expect, it } from 'vitest';
import { hashToken, nieuwToken } from '../src/auth/tokens.js';
import { RELAIS_MS } from '../src/partner/relais.js';
import { m4Omgeving, ORIGIN } from './m4-hulp.js';

const pk = () => Buffer.from(nieuwToken().slice(0, 32).padEnd(32, 'x')).toString('base64');
const cijfer = (n = 80) => Buffer.alloc(n, 7).toString('base64');
const relaisId = () => nieuwToken().slice(0, 32);

function opzet() {
  const o = m4Omgeving({ modus: 'partner' });
  /** Een ouder van een ander gezin op dezelfde server. */
  const ander = () => {
    const gezin = o.opslag.gezinnen.maak('B');
    const ouder = o.opslag.voorGezin(gezin.id).ouders.voegToe('beheerder', 'Bert');
    const token = nieuwToken();
    o.opslag.toegang.maakSessie(hashToken(token), gezin.id, ouder.id, 'volledig', '2099-01-01T00:00:00.000Z');
    return async (methode: string, pad: string, body?: unknown) => {
      const r = await o.app.request(`/api/ouder${pad}`, { method: methode, headers: { origin: ORIGIN, cookie: `waarom_sessie=${token}`, ...(body !== undefined ? { 'content-type': 'application/json' } : {}) }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
      return { status: r.status, json: (await r.json().catch(() => ({}))) as Record<string, unknown> };
    };
  };
  const apparaatId = () => o.g.apparaten.lijst(o.kindId).at(-1)!.id;
  return { o, ander, apparaatId };
}

describe('M7 punt 4: pk is write-once', () => {
  it('beheerder zet pk één keer; daarna niemand meer; ouder leest, verzorger niet; een tablet kan pk niet ophalen', async () => {
    const { o } = opzet();
    const sleutel = pk();
    expect((await o.anna.vraag('PUT', '/sleutel', { pk: 'kort' })).status).toBe(400);
    expect((await o.ouder('ouder', 'Bo').vraag('PUT', '/sleutel', { pk: sleutel })).status).toBe(403);
    expect((await o.anna.vraag('PUT', '/sleutel', { pk: sleutel })).status).toBe(200);
    expect((await o.anna.vraag('PUT', '/sleutel', { pk: pk() })).status).toBe(409);
    expect((await o.ouder('ouder', 'Cas').vraag('GET', '/sleutel')).json).toEqual({ pk: sleutel });
    expect((await o.ouder('verzorger', 'Oma').vraag('GET', '/sleutel')).status).toBe(403);
    expect((await o.tablet().vraag('GET', '/sleutel')).status).toBe(404);
    expect(Buffer.from(o.opslag.partner!.pk(o.gezinId)!).toString('base64')).toBe(sleutel);
  });
});

describe('M7 review-r2 S1: geen tablet koppelen zonder pk', () => {
  it('koppelcode 409 tot de beheerder pk heeft gezet; daarna wel', async () => {
    const { o } = opzet();
    const r = await o.anna.vraag('POST', `/kinderen/${o.kindId}/koppelcode`, {});
    expect(r.status).toBe(409);
    expect(r.json['fout']).toContain('herstelkaart');
    await o.anna.vraag('PUT', '/sleutel', { pk: pk() });
    expect((await o.anna.vraag('POST', `/kinderen/${o.kindId}/koppelcode`, {})).status).toBe(200);
  });
});

describe('M7 punt 4: relais', () => {
  it('S naar een tweede telefoon: ouder maakt, een andere ouder haalt één keer op; verzorger mag maken noch ophalen', async () => {
    const { o } = opzet();
    const id = relaisId();
    const oma = o.ouder('verzorger', 'Oma');
    expect((await oma.vraag('POST', '/relais', { id, c: cijfer(), doel: 'telefoon' })).status).toBe(403);
    expect((await o.anna.vraag('POST', '/relais', { id, c: cijfer(), doel: 'telefoon' })).status).toBe(200);
    expect((await oma.vraag('POST', '/relais/ophalen', { id })).status).toBe(403);
    const bo = o.ouder('ouder', 'Bo');
    expect((await bo.vraag('POST', '/relais/ophalen', { id })).json).toEqual({ c: cijfer() });
    expect((await bo.vraag('POST', '/relais/ophalen', { id })).status).toBe(404);
  });

  it('ander gezin en verkeerd soort apparaat krijgen niets, en het relais blijft voor wie het wel mag', async () => {
    const { o, ander } = opzet();
    const id = relaisId();
    await o.anna.vraag('POST', '/relais', { id, c: cijfer(), doel: 'telefoon' });
    expect((await ander()('POST', '/relais/ophalen', { id })).status).toBe(404);
    expect((await o.tablet().vraag('POST', '/relais', { id })).status).toBe(404);
    expect((await o.anna.vraag('POST', '/relais/ophalen', { id })).status).toBe(200);
  });

  it('nieuwe tablet: koppelen, dan het relais met G_t/B_t ophalen; voor een bestaande tablet alleen die tablet', async () => {
    const { o, apparaatId } = opzet();
    const t1 = o.tablet();
    const id = relaisId();
    expect((await o.anna.vraag('POST', '/relais', { id, c: cijfer(96), doel: 'tablet' })).status).toBe(200);
    expect((await t1.vraag('POST', '/relais', { id })).json).toEqual({ c: cijfer(96) });

    const eigen = apparaatId();
    const t2 = o.tablet();
    const id2 = relaisId();
    expect((await o.anna.vraag('POST', '/relais', { id: id2, c: cijfer(), doel: 'tablet', apparaatId: eigen })).status).toBe(200);
    expect((await t2.vraag('POST', '/relais', { id: id2 })).status).toBe(404);
    expect((await t1.vraag('POST', '/relais', { id: id2 })).status).toBe(200);
    expect((await o.anna.vraag('POST', '/relais', { id: relaisId(), c: cijfer(), doel: 'tablet', apparaatId: 'bestaat-niet' })).status).toBe(404);
  });

  it('review-r2 S2: twee ouders die tegelijk S doorgeven, verdringen elkaar niet', async () => {
    const { o } = opzet();
    const [a, b] = [relaisId(), relaisId()];
    await o.anna.vraag('POST', '/relais', { id: a, c: cijfer(), doel: 'telefoon' });
    await o.ouder('ouder', 'Bo').vraag('POST', '/relais', { id: b, c: cijfer(), doel: 'telefoon' });
    expect((await o.anna.vraag('POST', '/relais/ophalen', { id: a })).status).toBe(200);
    expect((await o.anna.vraag('POST', '/relais/ophalen', { id: b })).status).toBe(200);
  });

  it('profiel geeft in Partner de ids voor de lokale sleutels (gezin, kind, tablet); in Thuis niet', async () => {
    const { o, apparaatId } = opzet();
    const p = (await o.tablet().vraag('GET', '/profiel')).json;
    expect(p).toMatchObject({ gezinId: o.gezinId, kindId: o.kindId, apparaatId: apparaatId() });
    expect((await o.anna.vraag('GET', '/gezin')).json['gezinId']).toBe(o.gezinId);
    const thuis = m4Omgeving({ modus: 'thuis' });
    const pt = (await thuis.tablet().vraag('GET', '/profiel')).json;
    for (const sleutel of ['gezinId', 'kindId', 'apparaatId', 'backup']) expect(pt, sleutel).not.toHaveProperty(sleutel);
    expect((await thuis.anna.vraag('GET', '/gezin')).json).not.toHaveProperty('gezinId');
  });

  it('5 minuten, hooguit 256 bytes, één open per doel (een nieuw relais vervangt het vorige)', async () => {
    const { o } = opzet();
    expect((await o.anna.vraag('POST', '/relais', { id: relaisId(), c: cijfer(257), doel: 'telefoon' })).status).toBe(400);
    expect((await o.anna.vraag('POST', '/relais', { id: 'kort', c: cijfer(), doel: 'telefoon' })).status).toBe(400);
    const oud = relaisId();
    const nieuw = relaisId();
    await o.anna.vraag('POST', '/relais', { id: oud, c: cijfer(), doel: 'telefoon' });
    await o.anna.vraag('POST', '/relais', { id: nieuw, c: cijfer(), doel: 'telefoon' });
    expect((await o.anna.vraag('POST', '/relais/ophalen', { id: oud })).status).toBe(404);
    o.klok.nu = new Date(o.klok.nu.getTime() + RELAIS_MS + 1);
    expect((await o.anna.vraag('POST', '/relais/ophalen', { id: nieuw })).status).toBe(404);
  });
});

describe('M7 punt 4: back-up per tablet (review-r2 B)', () => {
  const tijd = (o: ReturnType<typeof opzet>['o'], min = 0) => new Date(o.klok.nu.getTime() + min * 60_000).toISOString();

  it('tablet uploadt, ouder leest; geen rollback; tablet kan niets ophalen; verzorger en ander gezin zien niets', async () => {
    const { o, ander } = opzet();
    const t = o.tablet();
    expect((await t.vraag('PUT', '/backup', { tijdstip: tijd(o), inhoud: cijfer(100) })).status).toBe(200);
    expect((await t.vraag('PUT', '/backup', { tijdstip: tijd(o, -1), inhoud: cijfer(120) })).status).toBe(409);
    expect((await t.vraag('PUT', '/backup', { tijdstip: tijd(o, 60), inhoud: cijfer(100) })).status).toBe(400);
    const lijst = (await o.anna.vraag('GET', '/backups')).json as unknown as { kindId: string; tijdstip: string; inhoud: string }[];
    expect(lijst).toHaveLength(1);
    expect(lijst[0]).toMatchObject({ kindId: o.kindId, tijdstip: tijd(o), inhoud: cijfer(100) });
    expect((await o.ouder('verzorger', 'Oma').vraag('GET', '/backups')).status).toBe(403);
    expect((await ander()('GET', '/backups')).json).toEqual([]);
    for (const pad of ['/backup', '/backups', '/meldingen', '/sleutel']) expect([404, 405]).toContain((await t.vraag('GET', pad)).status);
  });

  it('per kind uit te zetten: dan weg en geweigerd; te groot geweigerd; ingetrokken tablet geweigerd', async () => {
    const { o, apparaatId } = opzet();
    const t = o.tablet();
    await t.vraag('PUT', '/backup', { tijdstip: tijd(o), inhoud: cijfer(100) });
    expect((await t.vraag('GET', '/profiel')).json['backup']).toBe(true);
    expect((await o.ouder('verzorger', 'Oma').vraag('PUT', `/kinderen/${o.kindId}/backup`, { aan: false })).status).toBe(403);
    expect((await o.anna.vraag('PUT', `/kinderen/${o.kindId}/backup`, { aan: false })).status).toBe(200);
    expect((await o.anna.vraag('GET', '/backups')).json).toEqual([]);
    expect((await t.vraag('GET', '/profiel')).json['backup']).toBe(false);
    expect((await t.vraag('PUT', '/backup', { tijdstip: tijd(o, 1), inhoud: cijfer(100) })).status).toBe(409);
    await o.anna.vraag('PUT', `/kinderen/${o.kindId}/backup`, { aan: true });
    expect((await t.vraag('PUT', '/backup', { tijdstip: tijd(o, 2), inhoud: Buffer.alloc(5 * 1024 * 1024 + 1).toString('base64') })).status).toBe(400);
    expect((await t.vraag('PUT', '/backup', { tijdstip: tijd(o, 2), inhoud: Buffer.alloc(6 * 1024 * 1024).toString('base64') })).status).toBe(413);
    // Andere routes houden de kleine limiet.
    expect((await t.vraag('POST', '/vraag', { tekst: 'x'.repeat(70 * 1024) })).status).toBe(413);
    o.g.apparaten.trekIn(apparaatId());
    expect((await t.vraag('PUT', '/backup', { tijdstip: tijd(o, 3), inhoud: cijfer(100) })).status).toBe(403);
  });
});

describe('Herstelkaart kwijt: pk vernieuwen (2026-12-18)', () => {
  it('alleen de beheerder, alleen met de huidige pk (CAS); tablets ontkoppeld en back-ups weg', async () => {
    const { o } = opzet();
    const eerste = pk();
    const tweede = pk();
    // Zonder kaart valt er niets te vernieuwen.
    expect((await o.anna.vraag('POST', '/sleutel/vernieuw', { pk: tweede, oud: eerste })).status).toBe(409);
    await o.anna.vraag('PUT', '/sleutel', { pk: eerste });
    const tablet = o.tablet();
    expect((await tablet.vraag('GET', '/sessie')).status).not.toBe(401);
    const apparaat = o.g.apparaten.lijst().find((a) => !a.ingetrokkenOp)!;
    o.opslag.partner!.zetBackup(o.gezinId, apparaat.id, '2026-12-18T07:00:00.000Z', new Uint8Array(64));
    expect(o.opslag.partner!.backups(o.gezinId)).toHaveLength(1);

    expect((await o.ouder('ouder', 'Bo').vraag('POST', '/sleutel/vernieuw', { pk: tweede, oud: eerste })).status).toBe(403);
    expect((await o.anna.vraag('POST', '/sleutel/vernieuw', { pk: 'kort', oud: eerste })).status).toBe(400);
    expect((await o.anna.vraag('POST', '/sleutel/vernieuw', { pk: tweede, oud: pk() })).status).toBe(409);
    const r = await o.anna.vraag('POST', '/sleutel/vernieuw', { pk: tweede, oud: eerste });
    expect(r.status).toBe(200);
    expect(r.json['tablets']).toBe(1);
    expect(Buffer.from(o.opslag.partner!.pk(o.gezinId)!).toString('base64')).toBe(tweede);
    expect(o.opslag.partner!.backups(o.gezinId)).toHaveLength(0);
    expect(o.g.apparaten.lijst().every((a) => a.ingetrokkenOp)).toBe(true);
    // Een tweede keer met de oude pk (verouderd scherm) faalt.
    expect((await o.anna.vraag('POST', '/sleutel/vernieuw', { pk: pk(), oud: eerste })).status).toBe(409);
    // PUT blijft write-once.
    expect((await o.anna.vraag('PUT', '/sleutel', { pk: pk() })).status).toBe(409);
  });
});
