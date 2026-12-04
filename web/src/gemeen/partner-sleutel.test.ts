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
