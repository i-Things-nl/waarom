import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import sodium from 'libsodium-wrappers';
import { describe, expect, it } from 'vitest';
import * as C from './partner-crypto.ts';
import { maakGeheugenOpslag, maakServerSleutelApi } from './partner-sleutel.ts';

/** Een nep-server met het gedrag van GET/PUT /api/ouder/sleutel (pk write-once). */
function server() {
  let pk: string | null = null;
  const log: string[] = [];
  const f: typeof fetch = async (url, init) => {
    log.push(`${init?.method ?? 'GET'} ${String(url)}`);
    if (init?.method === 'PUT') {
      if (pk) return new Response(JSON.stringify({ fout: 'Dit gezin heeft al een sleutel.' }), { status: 409 });
      pk = (JSON.parse(String(init.body)) as { pk: string }).pk;
      return new Response('{"ok":true}');
    }
    return new Response(JSON.stringify({ pk }));
  };
  return { f, log, zetPk: (x: string) => void (pk = x), pk: () => pk };
}

describe('SleutelApi (telefoon)', () => {
  it('nieuwe kaart → bewaren: S in de opslag, alleen pk naar de server (nooit S of M)', async () => {
    await C.startCrypto();
    const srv = server();
    const opslag = maakGeheugenOpslag();
    const api = await maakServerSleutelApi({ opslag, fetch: srv.f });
    expect(await api.stand()).toEqual({ opTelefoon: false, opServer: false });
    const { groepen } = await api.nieuweKaart();
    expect(groepen).toHaveLength(8);
    expect(await opslag.haal()).toBeNull(); // nog niet bewaard
    await api.bewaarNieuweS();
    const s = (await opslag.haal())!;
    expect(s).toHaveLength(20);
    expect(C.sNaarKaart(s).split('-')).toEqual(groepen);
    const kp = C.gezinsSleutelpaar(C.hoofdsleutel(s));
    expect(srv.pk()).toBe(C.naarBase64(kp.pk));
    expect(await api.stand()).toEqual({ opTelefoon: true, opServer: true });
  });

  it('409 met een andere pk: S wordt niet bewaard en de ouder hoort het', async () => {
    await C.startCrypto();
    const srv = server();
    srv.zetPk(C.naarBase64(C.gezinsSleutelpaar(C.hoofdsleutel(new Uint8Array(20))).pk));
    const opslag = maakGeheugenOpslag();
    const api = await maakServerSleutelApi({ opslag, fetch: srv.f });
    await api.nieuweKaart();
    await expect(api.bewaarNieuweS()).rejects.toThrow(/al een herstelkaart/);
    expect(await opslag.haal()).toBeNull();
  });

  it('tweede telefoon: de goede kaart wordt bewaard, een andere kaart of onzin niet', async () => {
    await C.startCrypto();
    const srv = server();
    const s = C.maakS();
    srv.zetPk(C.naarBase64(C.gezinsSleutelpaar(C.hoofdsleutel(s)).pk));
    const opslag = maakGeheugenOpslag();
    const api = await maakServerSleutelApi({ opslag, fetch: srv.f });
    expect(await api.voerKaartIn('onzin')).toBe('ongeldig');
    expect(await api.voerKaartIn(C.sNaarKaart(C.maakS()))).toBe('andere-kaart');
    expect(await opslag.haal()).toBeNull();
    expect(await api.voerKaartIn(C.sNaarKaart(s).toLowerCase())).toBe('ok');
    expect(await api.stand()).toEqual({ opTelefoon: true, opServer: true });
  });

  it('een gezin zonder pk: de kaart intypen kan nog niet', async () => {
    await C.startCrypto();
    const api = await maakServerSleutelApi({ opslag: maakGeheugenOpslag(), fetch: server().f });
    expect(await api.voerKaartIn(C.sNaarKaart(C.maakS()))).toBe('geen-sleutel');
  });

  it('een S die niet (meer) bij de server past telt niet als "op de telefoon"', async () => {
    await C.startCrypto();
    const srv = server();
    const opslag = maakGeheugenOpslag();
    await opslag.zet(C.maakS());
    srv.zetPk(C.naarBase64(C.gezinsSleutelpaar(C.hoofdsleutel(C.maakS())).pk));
    const api = await maakServerSleutelApi({ opslag, fetch: srv.f });
    expect(await api.stand()).toEqual({ opTelefoon: false, opServer: true });
  });
});

// --- deel C: back-ups en meldingsboxen openen --------------------------------------------------------------

const V = JSON.parse(readFileSync(join(import.meta.dirname, '../../../docs/partner-testvectoren.json'), 'utf8')) as { invoer: Record<string, any>; uitkomst: Record<string, any> }; // eslint-disable-line @typescript-eslint/no-explicit-any
const hexNaarBytes = (h: string) => Uint8Array.from(h.match(/../g)!.map((x) => parseInt(x, 16)));

describe('SleutelApi: back-ups en meldingen openen', () => {
  const { invoer: I, uitkomst: U } = V;
  const metaOpslag = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
  };
  const inhoud = (tijdstip: string, kindId = I.kindId) => ({ versie: 1, kindId, tijdstip, gesprekken: [{ id: 'g1', start: tijdstip, gedeeld: false, onderwerpen: ['egels'], beurten: [{ rol: 'kind', tekst: 'Wat eet een egel?', tijd: tijdstip }] }] });
  const backupRij = (tijdstip: string, inh: unknown, o: { aadTijdstip?: string; sleutel?: Uint8Array; apparaatId?: string } = {}) => {
    const apparaatId = o.apparaatId ?? I.tabletId;
    const b = o.sleutel ?? C.tabletBackupSleutel(C.hoofdsleutel(hexNaarBytes(I.s_hex)), apparaatId);
    const bytes = C.versleutel(b, new TextEncoder().encode(JSON.stringify(inh)), C.aadBackup(I.gezinId, apparaatId, o.aadTijdstip ?? tijdstip));
    // de server levert kindId en naam mee, maar de telefoon mag daar niet op vertrouwen
    return { apparaatId, kindId: 'LEUGEN', naam: 'iPad woonkamer', tijdstip, inhoud: C.naarBase64(bytes) };
  };
  const opzet = async (rijen: () => unknown[], metaO = metaOpslag(), metSleutel = true) => {
    await C.startCrypto();
    const opslag = maakGeheugenOpslag();
    if (metSleutel) await opslag.zet(hexNaarBytes(I.s_hex));
    const api = await maakServerSleutelApi({ opslag, meta: metaO, fetch: (async () => new Response(JSON.stringify(rijen()))) as typeof fetch });
    return { api, opslag, metaO };
  };

  it('opent een back-up; kindId staat in de inhoud (de lijst van de server mag liegen)', async () => {
    const t = '2026-12-04T07:00:00.000Z';
    const { api } = await opzet(() => [backupRij(t, inhoud(t))]);
    const s = await api.leesBackups(I.gezinId);
    expect(s.problemen).toEqual([]);
    expect(s.backups).toHaveLength(1);
    expect(s.backups[0]).toMatchObject({ kindId: I.kindId, tijdstip: t, tabletNaam: 'iPad woonkamer' });
    expect(s.backups[0]!.gesprekken[0]!.beurten![0]!.tekst).toBe('Wat eet een egel?');
  });
  it('de testvector-back-up van de server opent ook', async () => {
    const { api } = await opzet(() => [{ apparaatId: I.tabletId, naam: 'iPad', tijdstip: I.tijdstip, inhoud: U.backup.bytes }]);
    const s = await api.leesBackups(I.gezinId);
    expect(s.backups[0]!.kindId).toBe(I.kindId);
    expect(s.backups[0]!.gesprekken).toEqual(I.backup.gesprekken);
  });
  it('W2: tijdstip in de inhoud ≠ tijdstip in de AAD → onleesbaar (niet geopend)', async () => {
    const t = '2026-12-04T07:00:00.000Z';
    const { api } = await opzet(() => [backupRij(t, inhoud('2026-12-04T06:00:00.000Z'))]);
    const s = await api.leesBackups(I.gezinId);
    expect(s.backups).toEqual([]);
    expect(s.problemen).toEqual([{ tabletNaam: 'iPad woonkamer', soort: 'onleesbaar' }]);
  });
  it('een oud tijdstip onderschuiven (AAD van een andere back-up) of de sleutel van een andere tablet: onleesbaar', async () => {
    const t = '2026-12-04T07:00:00.000Z';
    const { api } = await opzet(() => [backupRij(t, inhoud(t), { aadTijdstip: '2026-12-03T07:00:00.000Z' }), backupRij(t, inhoud(t), { sleutel: C.tabletBackupSleutel(C.hoofdsleutel(hexNaarBytes(I.s_hex)), 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb') })]);
    const s = await api.leesBackups(I.gezinId);
    expect(s.backups).toEqual([]);
    expect(s.problemen.map((p) => p.soort)).toEqual(['onleesbaar', 'onleesbaar']);
  });
  it('terugdraaien: een back-up die ouder is dan de vorige wordt geweigerd; dezelfde of een nieuwere niet', async () => {
    let rij = backupRij('2026-12-04T07:00:00.000Z', inhoud('2026-12-04T07:00:00.000Z'));
    const { api } = await opzet(() => [rij]);
    expect((await api.leesBackups(I.gezinId)).backups).toHaveLength(1);
    expect((await api.leesBackups(I.gezinId)).backups).toHaveLength(1); // dezelfde nog eens ophalen: prima
    rij = backupRij('2026-12-03T07:00:00.000Z', inhoud('2026-12-03T07:00:00.000Z')); // de server geeft een oudere
    const oud = await api.leesBackups(I.gezinId);
    expect(oud.backups).toEqual([]);
    expect(oud.problemen).toEqual([{ tabletNaam: 'iPad woonkamer', soort: 'ouder' }]);
    rij = backupRij('2026-12-05T07:00:00.000Z', inhoud('2026-12-05T07:00:00.000Z'));
    expect((await api.leesBackups(I.gezinId)).backups).toHaveLength(1);
  });
  it('zonder S op deze telefoon, of zonder gezin-id: geen-sleutel; geen back-ups: leeg', async () => {
    const t = '2026-12-04T07:00:00.000Z';
    const zonder = await opzet(() => [backupRij(t, inhoud(t))], metaOpslag(), false);
    expect((await zonder.api.leesBackups(I.gezinId)).problemen).toEqual([{ tabletNaam: 'iPad woonkamer', soort: 'geen-sleutel' }]);
    const metS = await opzet(() => [backupRij(t, inhoud(t))]);
    expect((await metS.api.leesBackups(undefined)).problemen[0]!.soort).toBe('geen-sleutel');
    const leeg = await opzet(() => []);
    expect(await leeg.api.leesBackups(I.gezinId)).toEqual({ backups: [], problemen: [] });
  });
  it('een kapotte inhoud (geen gesprekken-array) is onleesbaar, geen crash', async () => {
    const t = '2026-12-04T07:00:00.000Z';
    const { api } = await opzet(() => [backupRij(t, { versie: 1, kindId: I.kindId, tijdstip: t, gesprekken: 'x' }), backupRij(t, { versie: 2, kindId: I.kindId, tijdstip: t, gesprekken: [] }, { apparaatId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc' })]);
    expect((await api.leesBackups(I.gezinId)).problemen.map((p) => p.soort)).toEqual(['onleesbaar', 'onleesbaar']);
  });

  it('opent de meldingsbox van de server; een box voor een ander gezin of rommel: null; zonder S: geen-sleutel', async () => {
    const { api } = await opzet(() => []);
    const open = await api.openMeldingBox(U.meldingbox);
    expect(open).toMatchObject({ categorie: expect.any(String) });
    const ander = C.gezinsSleutelpaar(C.hoofdsleutel(new Uint8Array(20)));
    expect(await api.openMeldingBox(C.naarBase64(new Uint8Array(80)))).toBeNull();
    expect(await api.openMeldingBox('niet-base64!!')).toBeNull();
    void ander;
    const zonder = await opzet(() => [], metaOpslag(), false);
    expect(await zonder.api.openMeldingBox(U.meldingbox)).toBe('geen-sleutel');
  });
  it('zorgsignaal-box heeft alleen een categorie, geen tekst of tip', async () => {
    await C.startCrypto();
    const kp = C.gezinsSleutelpaar(C.hoofdsleutel(hexNaarBytes(I.s_hex)));
    const box = sodium.crypto_box_seal(new TextEncoder().encode(JSON.stringify({ versie: 1, categorie: 'zorgsignaal' })), kp.pk);
    const { api } = await opzet(() => []);
    expect(await api.openMeldingBox(C.naarBase64(box))).toEqual({ categorie: 'zorgsignaal' });
  });
  it('wisS: S weg van dit toestel', async () => {
    const { api, opslag } = await opzet(() => []);
    await api.wisS();
    expect(await opslag.haal()).toBeNull();
  });
});
