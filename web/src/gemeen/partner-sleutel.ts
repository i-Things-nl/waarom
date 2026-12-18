// S op de telefoon (M7 punt 4, deel A): maken, bewaren en terugvinden. S staat alleen in IndexedDB van deze
// telefoon en op de herstelkaart; de server krijgt alleen pk. Het UI praat met `SleutelApi`; de echte versie
// gebruikt libsodium (partner-crypto.ts, dynamisch geladen: Thuis betaalt er niet voor).
import type { BackupGesprek, BackupStand, SleutelApi } from './partner-api.ts';

/** Waar S staat. In de browser IndexedDB; in tests een Map. */
export interface SleutelOpslag {
  haal(): Promise<Uint8Array | null>;
  zet(s: Uint8Array): Promise<void>;
  wis(): Promise<void>;
}

const DB = 'waarom-partner';
const STORE = 'sleutel';
const SLEUTEL = 'gezinsgeheim';
const TIJDSTIPPEN = 'waarom_backup_tijdstippen';

/** Controleert de vorm van `gesprekken` uit een ontsleutelde back-up; null = onbruikbaar. */
function leesGesprekken(x: unknown): BackupGesprek[] | null {
  if (!Array.isArray(x)) return null;
  const uit: BackupGesprek[] = [];
  for (const g of x as Record<string, unknown>[]) {
    if (!g || typeof g['id'] !== 'string' || typeof g['start'] !== 'string' || typeof g['gedeeld'] !== 'boolean' || !Array.isArray(g['onderwerpen']) || !(g['onderwerpen'] as unknown[]).every((o) => typeof o === 'string')) return null;
    const b = g['beurten'];
    if (b !== null && !(Array.isArray(b) && (b as Record<string, unknown>[]).every((t) => t && (t['rol'] === 'kind' || t['rol'] === 'waarom') && typeof t['tekst'] === 'string' && typeof t['tijd'] === 'string'))) return null;
    uit.push({ id: g['id'], start: g['start'], gedeeld: g['gedeeld'], onderwerpen: g['onderwerpen'] as string[], beurten: b as BackupGesprek['beurten'] });
  }
  return uit;
}

export function maakIndexedDbOpslag(): SleutelOpslag {
  const open = () =>
    new Promise<IDBDatabase>((ok, mis) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => ok(r.result);
      r.onerror = () => mis(r.error ?? new Error('IndexedDB niet beschikbaar'));
    });
  const doe = async <T>(modus: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
    const db = await open();
    try {
      return await new Promise<T>((ok, mis) => {
        const t = db.transaction(STORE, modus);
        const r = f(t.objectStore(STORE));
        t.oncomplete = () => ok(r.result);
        t.onerror = () => mis(t.error ?? new Error('IndexedDB-fout'));
        t.onabort = () => mis(t.error ?? new Error('IndexedDB afgebroken'));
      });
    } finally {
      db.close();
    }
  };
  return {
    async haal() {
      const w = await doe('readonly', (s) => s.get(SLEUTEL) as IDBRequest<unknown>);
      return w instanceof Uint8Array ? w : null;
    },
    zet: async (s) => void (await doe('readwrite', (st) => st.put(s, SLEUTEL))),
    wis: async () => void (await doe('readwrite', (st) => st.delete(SLEUTEL))),
  };
}

export function maakGeheugenOpslag(): SleutelOpslag {
  let s: Uint8Array | null = null;
  return {
    haal: async () => (s ? new Uint8Array(s) : null),
    zet: async (x) => void (s = new Uint8Array(x)),
    wis: async () => void (s = null),
  };
}

export interface ServerSleutelOpties {
  opslag?: SleutelOpslag;
  fetch?: typeof fetch;
  /** waar de laatst geziene back-up-tijdstippen staan (tegen terugdraaien); standaard localStorage */
  meta?: Pick<Storage, 'getItem' | 'setItem'>;
}

/** De echte SleutelApi: S in IndexedDB, pk bij de server (GET/PUT /api/ouder/sleutel). */
export async function maakServerSleutelApi(o: ServerSleutelOpties = {}): Promise<SleutelApi> {
  const C = await import('./partner-crypto.ts');
  await C.startCrypto();
  const opslag = o.opslag ?? maakIndexedDbOpslag();
  const geheugen = new Map<string, string>();
  const meta = o.meta ?? (typeof localStorage === 'undefined' ? { getItem: (k: string) => geheugen.get(k) ?? null, setItem: (k: string, v: string) => void geheugen.set(k, v) } : localStorage);
  const doeFetch = o.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  /** Een kaart die nog niet bewaard is: alleen in het geheugen van dit scherm. */
  let nieuw: Uint8Array | null = null;

  const serverPk = async (): Promise<Uint8Array | null> => {
    const res = await doeFetch('/api/ouder/sleutel', { credentials: 'same-origin' });
    if (!res.ok) throw new Error('De gezinssleutel kon niet worden opgehaald. Probeer het straks nog eens.');
    const pk = ((await res.json().catch(() => ({}))) as { pk?: unknown }).pk;
    return typeof pk === 'string' ? C.vanBase64(pk) : null;
  };
  const pkVan = (s: Uint8Array): Uint8Array => {
    const m = C.hoofdsleutel(s);
    const kp = C.gezinsSleutelpaar(m);
    C.wis(m, kp.sk);
    return kp.pk;
  };
  const groepen = (s: Uint8Array) => C.sNaarKaart(s).split('-');

  return {
    async stand() {
      const s = await opslag.haal();
      const pk = await serverPk();
      if (!s) return { opTelefoon: false, opServer: pk !== null };
      // Klopt S nog met de server? (pk(S) == pk van de server; een verkeerde S is geen sleutel van dit gezin)
      const klopt = pk === null || C.zelfde(pkVan(s), pk);
      C.wis(s);
      return { opTelefoon: klopt, opServer: pk !== null };
    },
    async nieuweKaart() {
      if (nieuw) C.wis(nieuw);
      nieuw = C.maakS();
      return { groepen: groepen(nieuw) };
    },
    async bewaarNieuweS() {
      if (!nieuw) throw new Error('Maak eerst een herstelkaart.');
      const s = nieuw;
      // Eerst S bewaren, dan pk op de server: valt het tweede uit, dan staat S er nog en kan de ouder opnieuw proberen.
      await opslag.zet(s);
      const pk = pkVan(s);
      const res = await doeFetch('/api/ouder/sleutel', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ pk: C.naarBase64(pk) }),
      });
      if (res.status === 409) {
        // Er was al een sleutel: alleen goed als het dezelfde is (een tweede poging na een haperende verbinding).
        const bestaand = await serverPk();
        if (!bestaand || !C.zelfde(bestaand, pk)) {
          await opslag.wis();
          C.wis(s);
          nieuw = null;
          throw new Error('Dit gezin heeft al een herstelkaart. Typ die in op deze telefoon.');
        }
      } else if (!res.ok) {
        const d = (await res.json().catch(() => ({}))) as { fout?: unknown };
        throw new Error(typeof d.fout === 'string' ? d.fout : 'De sleutel kon niet worden opgeslagen. Probeer het nog eens.');
      }
      C.wis(s);
      nieuw = null;
    },
    async bewaarVernieuwdeS() {
      if (!nieuw) throw new Error('Maak eerst een herstelkaart.');
      const s = nieuw;
      const oud = await serverPk();
      if (!oud) throw new Error('Dit gezin heeft nog geen herstelkaart.');
      const pk = pkVan(s);
      // Eerst de server (die kan weigeren); pas daarna de oude S op dit toestel vervangen.
      const res = await doeFetch('/api/ouder/sleutel/vernieuw', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ pk: C.naarBase64(pk), oud: C.naarBase64(oud) }),
      });
      const d = (await res.json().catch(() => ({}))) as { fout?: unknown; tablets?: unknown };
      if (!res.ok) throw new Error(typeof d.fout === 'string' ? d.fout : 'De nieuwe kaart kon niet worden opgeslagen. Probeer het nog eens.');
      await opslag.zet(s);
      C.wis(s);
      nieuw = null;
      return { tablets: typeof d.tablets === 'number' ? d.tablets : 0 };
    },
    async voerKaartIn(tekst) {
      const s = C.kaartNaarS(tekst);
      if (!s) return 'ongeldig';
      const pk = await serverPk();
      if (!pk) return 'geen-sleutel';
      if (!C.zelfde(pkVan(s), pk)) {
        C.wis(s);
        return 'andere-kaart';
      }
      await opslag.zet(s);
      C.wis(s);
      return 'ok';
    },
    nieuweRelaiscode: () => C.maakRelaisCode(),
    async zetTabletRelais(a) {
      const s = await opslag.haal();
      if (!s || !a.gezinId) return 'geen-sleutel';
      const m = C.hoofdsleutel(s);
      const g = C.tabletGesprekSleutel(m, a.apparaatId, a.kindId);
      const b = C.tabletBackupSleutel(m, a.apparaatId);
      const inhoud = new Uint8Array(64);
      inhoud.set(g, 0);
      inhoud.set(b, 32);
      const r = C.relaisSleutels(a.relaiscode);
      const c = C.versleutel(r.sleutel, inhoud, C.aadRelais(a.gezinId, 'tablet'));
      C.wis(s, m, g, b, inhoud, r.sleutel);
      const res = await doeFetch('/api/ouder/relais', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ doel: 'tablet', apparaatId: a.apparaatId, id: r.id, c: C.naarBase64(c) }),
      });
      if (res.ok) return 'ok';
      if (res.status === 429 || res.status === 400 || res.status === 404) return 'verlopen';
      throw new Error('De sleutels voor de tablet konden niet worden klaargezet. Probeer het nog eens.');
    },
    async leesBackups(gezinId) {
      const s = await opslag.haal();
      const res = await doeFetch('/api/ouder/backups', { credentials: 'same-origin' });
      if (!res.ok) throw new Error('De back-ups van de tablets konden niet worden opgehaald. Probeer het straks nog eens.');
      const lijst = ((await res.json().catch(() => [])) as unknown) as { apparaatId?: unknown; naam?: unknown; tijdstip?: unknown; inhoud?: unknown }[];
      const stand: BackupStand = { backups: [], problemen: [] };
      if (!Array.isArray(lijst) || lijst.length === 0) return stand;
      const naamVan = (b: { naam?: unknown }) => (typeof b.naam === 'string' ? b.naam : 'een tablet');
      if (!s || !gezinId) {
        for (const b of lijst) stand.problemen.push({ tabletNaam: naamVan(b), soort: 'geen-sleutel' });
        return stand;
      }
      const m = C.hoofdsleutel(s);
      const gezien = JSON.parse(meta.getItem(TIJDSTIPPEN) ?? '{}') as Record<string, string>;
      for (const b of lijst) {
        if (typeof b.apparaatId !== 'string' || typeof b.tijdstip !== 'string' || typeof b.inhoud !== 'string') continue;
        const bt = C.tabletBackupSleutel(m, b.apparaatId);
        const inhoud = ((): Record<string, unknown> | null => {
          try {
            const ruw = C.ontsleutel(bt, C.vanBase64(b.inhoud as string), C.aadBackup(gezinId, b.apparaatId as string, b.tijdstip as string));
            return ruw ? (JSON.parse(new TextDecoder().decode(ruw)) as Record<string, unknown>) : null;
          } catch {
            return null;
          }
        })();
        C.wis(bt);
        const gesprekken = inhoud ? leesGesprekken(inhoud['gesprekken']) : null;
        // r2-W2: kindId en tijdstip komen uit de ontsleutelde inhoud, en het tijdstip daarin moet het tijdstip uit de AAD zijn.
        if (!inhoud || inhoud['versie'] !== 1 || typeof inhoud['kindId'] !== 'string' || inhoud['tijdstip'] !== b.tijdstip || !gesprekken) {
          stand.problemen.push({ tabletNaam: naamVan(b), soort: 'onleesbaar' });
          continue;
        }
        const vorige = gezien[b.apparaatId];
        if (vorige && Date.parse(b.tijdstip) < Date.parse(vorige)) {
          stand.problemen.push({ tabletNaam: naamVan(b), soort: 'ouder' });
          continue;
        }
        gezien[b.apparaatId] = b.tijdstip;
        stand.backups.push({ apparaatId: b.apparaatId, tabletNaam: naamVan(b), kindId: inhoud['kindId'], tijdstip: b.tijdstip, gesprekken });
      }
      meta.setItem(TIJDSTIPPEN, JSON.stringify(gezien));
      C.wis(m, s);
      return stand;
    },
    async openMeldingBox(box) {
      const s = await opslag.haal();
      if (!s) return 'geen-sleutel';
      const m = C.hoofdsleutel(s);
      const kp = C.gezinsSleutelpaar(m);
      const uit = ((): ReturnType<typeof C.openMelding> => {
        try {
          return C.openMelding(C.vanBase64(box), kp.pk, kp.sk);
        } catch {
          return null;
        }
      })();
      C.wis(s, m, kp.sk);
      if (!uit || uit.versie !== 1 || typeof uit.categorie !== 'string') return null;
      return { categorie: uit.categorie, ...(typeof uit.tekst === 'string' ? { tekst: uit.tekst } : {}), ...(uit.gesprekstip !== undefined ? { gesprekstip: uit.gesprekstip } : {}) };
    },
    wisS: () => opslag.wis(),
    async bestaandeKaart() {
      const s = await opslag.haal();
      if (!s) return null;
      const g = groepen(s);
      C.wis(s);
      return g;
    },
    async vraagBlijvendeOpslag() {
      try {
        return (await navigator.storage?.persist?.()) ?? false;
      } catch {
        return false;
      }
    },
  };
}
