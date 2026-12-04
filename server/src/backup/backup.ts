/**
 * Dagelijkse back-up (Thuis, M5): de hele database, versleuteld, naar een gemount pad (USB/NAS).
 *
 * - Kopie met `VACUUM INTO` (consistent, ook tijdens schrijven), versleuteld met AES-256-GCM met een
 *   eigen subsleutel van de serversleutel (HKDF-SHA256, info 'waarom-backup-v1'). De serversleutel
 *   zelf staat NIET in de back-up: terugzetten op nieuwe hardware kan alleen met de back-upsleutel
 *   van de herstelkaart (= de serversleutel, zie `backupSleutelTekst`).
 * - Het onversleutelde tussenbestand staat alleen kort in de datamap (0600) en wordt daarna gewist.
 * - Alleen paden die de compose-file mount (`kiesbarePaden`), nooit een vrij pad.
 *
 * Bestandsvorm v2: "WAAROMBK" (8) | versie 2 (1) | aantal wikkels (1) | per wikkel: zout (16) |
 * lengte (2, big-endian) | wikkel | kluis-blob (versie | iv | tag | data). Een wikkel is de serversleutel,
 * ingepakt met een sleutel uit de herstelcode van een ouder (thuis/herstelkaart.ts): zo opent de
 * herstelkaart de back-up op een nieuwe computer, en is een losse back-up zonder kaart niet te openen.
 * v1 (zonder wikkels, M5-tussenstand) blijft leesbaar met de serversleutel.
 */
import { hkdfSync, randomBytes } from 'node:crypto';
import { closeSync, existsSync, fsyncSync, openSync, readdirSync, readFileSync, renameSync, rmSync, statfsSync, statSync, writeFileSync, writeSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { KluisFout, ontsleutel, versleutel } from '../kluis.js';
import { openWikkel, type Wikkel } from '../thuis/herstelkaart.js';
import { gezinssleutelBlobLeesbaar } from '../opslag/gezinssleutel.js';
import type { Opslag } from '../opslag/types.js';

const MAGIE = Buffer.from('WAAROMBK', 'ascii');
/** v3: tijdstip in de kop en in de AAD (review-r2 nit: een oudere echte back-up kan niet als nieuwere doorgaan). */
const VERSIE = 3;
const CONTEXT = 'waarom-backup-v1';
const EXTENSIE = '.waarom-backup';
/** Minder vrije ruimte dan dit: "te-vol" (ook als de database nog klein is). */
const MIN_VRIJ_BYTES = 200 * 1024 * 1024;

export type PadFout = 'bestaat-niet' | 'niet-beschrijfbaar' | 'zelfde-schijf' | 'te-vol';
export type BackupFout = 'pad-weg' | 'geen-ruimte' | 'niet-beschrijfbaar' | 'versleutelen-mislukt' | 'beschadigd';

export interface BackupRun {
  readonly tijdstip: string;
  readonly ok: boolean;
  readonly grootteMb: number | null;
  readonly fout: BackupFout | null;
}

export interface BackupStand {
  readonly pad: string | null;
  readonly uur: string;
  readonly bewaar: number;
  readonly overgeslagen: boolean;
  readonly laatste: BackupRun | null;
  /** Dag (YYYY-MM-DD, lokaal) van de laatste geplande run, zodat de taak één keer per dag draait. */
  readonly laatsteDag: string | null;
  /** Tijdstip van de laatste geslaagde back-up (ook als de laatste run mislukte). */
  readonly laatsteOk: string | null;
  /** Wanneer de beheerder het pad (opnieuw) koos: vanaf dan telt "uitgebleven". */
  readonly ingesteldOp: string | null;
  /** Wanneer de ouders voor het laatst een melding kregen dat de back-up niet werkt (null = niet gemeld). */
  readonly gemeldOp: string | null;
}

/** Na zo lang zonder geslaagde back-up is hij "uitgebleven" (dagelijks + marge). */
export const UITGEBLEVEN_MS = 36 * 3_600_000;

/**
 * Hoe het met de back-up staat (M5-aanvulling, "honest errors"): `uit` = geen pad gekozen (overgeslagen
 * of nog in de wizard); `mislukt` = de laatste run mislukte; `uitgebleven` = langer dan 36 uur geen
 * geslaagde back-up sinds het pad gekozen werd.
 */
export interface BackupGezondheid {
  readonly status: 'ok' | 'mislukt' | 'uitgebleven' | 'uit';
  readonly laatsteOk: string | null;
  readonly fout: BackupFout | null;
}

export function backupGezondheid(b: BackupStand, nu: Date): BackupGezondheid {
  const laatsteOk = b.laatsteOk ?? (b.laatste?.ok ? b.laatste.tijdstip : null);
  if (!b.pad) return { status: 'uit', laatsteOk, fout: null };
  if (b.laatste && !b.laatste.ok) return { status: 'mislukt', laatsteOk, fout: b.laatste.fout };
  const ref = [laatsteOk, b.ingesteldOp].filter((x): x is string => !!x).map((x) => Date.parse(x)).filter(Number.isFinite);
  // Zonder enig ijkpunt (oude stand) streng: uitgebleven.
  if (ref.length === 0 || nu.getTime() - Math.max(...ref) > UITGEBLEVEN_MS) return { status: 'uitgebleven', laatsteOk, fout: null };
  return { status: 'ok', laatsteOk, fout: null };
}

/** De stand na een run: `laatsteOk` schuift alleen bij een geslaagde back-up op. */
export function metRun(b: BackupStand, r: BackupRun): BackupStand {
  return { ...b, laatste: r, laatsteOk: r.ok ? r.tijdstip : b.laatsteOk };
}

export type TerugzetTest =
  | { ok: true; kinderen: number; gesprekken: number; gemaakt: string }
  | { ok: false; fout: 'geen-backup' | 'beschadigd' | 'verkeerde-sleutel' };

const STANDAARD: BackupStand = { pad: null, uur: '03:00', bewaar: 14, overgeslagen: false, laatste: null, laatsteDag: null, laatsteOk: null, ingesteldOp: null, gemeldOp: null };

const backupSleutel = (serversleutel: Uint8Array) => new Uint8Array(hkdfSync('sha256', serversleutel, new Uint8Array(0), CONTEXT, 32));

export function leesStand(dataMap: string): BackupStand {
  const pad = join(dataMap, 'backup.json');
  if (!existsSync(pad)) return STANDAARD;
  try {
    return { ...STANDAARD, ...(JSON.parse(readFileSync(pad, 'utf8')) as Partial<BackupStand>) };
  } catch {
    return STANDAARD;
  }
}

export function bewaarStand(dataMap: string, stand: BackupStand): void {
  const pad = join(dataMap, 'backup.json');
  writeFileSync(`${pad}.tmp`, JSON.stringify(stand, null, 2), { mode: 0o600 });
  renameSync(`${pad}.tmp`, pad);
}

/** Controle van een gekozen pad, zonder iets achter te laten. */
export function controleerPad(pad: string, dataMap: string): { ok: true; vrijGb: number } | { ok: false; fout: PadFout } {
  if (!existsSync(pad) || !statSync(pad).isDirectory()) return { ok: false, fout: 'bestaat-niet' };
  const proef = join(pad, `.waarom-proef-${randomBytes(4).toString('hex')}`);
  try {
    writeFileSync(proef, 'proef', { mode: 0o600 });
    rmSync(proef, { force: true });
  } catch {
    return { ok: false, fout: 'niet-beschrijfbaar' };
  }
  const vrij = (() => {
    const s = statfsSync(pad);
    return Number(s.bavail) * Number(s.bsize);
  })();
  if (vrij < MIN_VRIJ_BYTES) return { ok: false, fout: 'te-vol' };
  // Op dezelfde schijf als de gegevens: geen bescherming tegen een kapotte schijf.
  if (statSync(pad).dev === statSync(dataMap).dev) return { ok: false, fout: 'zelfde-schijf' };
  return { ok: true, vrijGb: Math.round((vrij / 1024 ** 3) * 10) / 10 };
}

function foutVan(e: unknown): BackupFout {
  const code = (e as NodeJS.ErrnoException | undefined)?.code;
  if (code === 'ENOENT') return 'pad-weg';
  if (code === 'ENOSPC' || code === 'EDQUOT') return 'geen-ruimte';
  if (code === 'EACCES' || code === 'EPERM' || code === 'EROFS') return 'niet-beschrijfbaar';
  return 'versleutelen-mislukt';
}

/** Eén back-up nu. Gooit nooit: de uitkomst zegt wat er misging. */
export function maakBackup(a: { opslag: Opslag; dataMap: string; pad: string; serversleutel: Uint8Array; bewaar: number; nu: Date; wikkels?: readonly Wikkel[] }): BackupRun {
  const tijdstip = a.nu.toISOString();
  const tussen = join(a.dataMap, `.backup-${randomBytes(6).toString('hex')}.db`);
  let tmp: string | null = null;
  try {
    if (!existsSync(a.pad)) return { tijdstip, ok: false, grootteMb: null, fout: 'pad-weg' };
    a.opslag.kopieNaar(tussen);
    const db = readFileSync(tussen);
    let blob: Uint8Array;
    try {
      blob = versleutel(backupSleutel(a.serversleutel), db, aad(tijdstip));
    } finally {
      db.fill(0);
    }
    const naam = `waarom-${tijdstip.replace(/[:.]/g, '-')}${EXTENSIE}`;
    const doel = join(a.pad, naam);
    tmp = `${doel}.tmp`;
    const inhoud = Buffer.concat([kop(a.wikkels ?? [], tijdstip), blob]);
    // Atomair: eerst een tijdelijk bestand, fsync, dan hernoemen (nooit een halve back-up).
    // QA-B3: writeSync kan minder schrijven dan gevraagd (bijna vol): door tot alles weg is.
    const fd = openSync(tmp, 'w', 0o600);
    try {
      let weg = 0;
      while (weg < inhoud.length) {
        const n = writeSync(fd, inhoud, weg, inhoud.length - weg);
        if (n <= 0) throw Object.assign(new Error('niets geschreven'), { code: 'ENOSPC' });
        weg += n;
      }
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
    // Pas na controle telt hij: grootte klopt en hij gaat weer open met deze sleutel.
    if (statSync(tmp).size !== inhoud.length) return { tijdstip, ok: false, grootteMb: null, fout: 'beschadigd' };
    try {
      ontsleutelBackup(readFileSync(tmp), a.serversleutel).fill(0);
    } catch {
      return { tijdstip, ok: false, grootteMb: null, fout: 'beschadigd' };
    }
    renameSync(tmp, doel);
    tmp = null;
    // Oude back-ups pas opruimen na een gecontroleerde nieuwe.
    ruimOp(a.pad, a.bewaar);
    return { tijdstip, ok: true, grootteMb: Math.round((inhoud.length / 1024 ** 2) * 100) / 100, fout: null };
  } catch (e) {
    return { tijdstip, ok: false, grootteMb: null, fout: foutVan(e) };
  } finally {
    rmSync(tussen, { force: true });
    // QA-B3: een mislukte poging laat geen .tmp achter (die werden nooit opgeruimd).
    if (tmp) rmSync(tmp, { force: true });
  }
}

const aad = (tijdstip: string | null) => (tijdstip === null ? CONTEXT : `${CONTEXT}|${tijdstip}`);

function kop(wikkels: readonly Wikkel[], tijdstip: string): Buffer {
  const t = Buffer.from(tijdstip, 'ascii');
  const delen: Buffer[] = [MAGIE, Buffer.from([VERSIE, t.length]), t, Buffer.from([Math.min(wikkels.length, 255)])];
  for (const w of wikkels.slice(0, 255)) {
    const lengte = Buffer.alloc(2);
    lengte.writeUInt16BE(w.wikkel.length);
    delen.push(Buffer.from(w.zout), lengte, Buffer.from(w.wikkel));
  }
  return Buffer.concat(delen);
}

/** Kop en versleutelde database uit elkaar; gooit 'beschadigd' bij een onbekende vorm. */
function leesBestand(bestand: Uint8Array): { wikkels: Wikkel[]; blob: Buffer; tijdstip: string | null } {
  const b = Buffer.from(bestand);
  if (b.length < 10 || !b.subarray(0, 8).equals(MAGIE)) throw new Error('beschadigd');
  if (b[8] === 1) return { wikkels: [], blob: b.subarray(9), tijdstip: null };
  let i = 9;
  let tijdstip: string | null = null;
  if (b[8] === 3) {
    const l = b[9] ?? 0;
    if (10 + l + 1 > b.length) throw new Error('beschadigd');
    tijdstip = b.subarray(10, 10 + l).toString('ascii');
    i = 10 + l;
  } else if (b[8] !== 2) throw new Error('beschadigd');
  const aantal = b[i] ?? 0;
  i += 1;
  const wikkels: Wikkel[] = [];
  for (let n = 0; n < aantal; n++) {
    if (i + 18 > b.length) throw new Error('beschadigd');
    const zout = b.subarray(i, i + 16);
    const lengte = b.readUInt16BE(i + 16);
    i += 18;
    if (i + lengte > b.length) throw new Error('beschadigd');
    wikkels.push({ zout, wikkel: b.subarray(i, i + lengte) });
    i += lengte;
  }
  return { wikkels, blob: b.subarray(i), tijdstip };
}

/** De serversleutel uit een back-up met de herstelcode van een ouder, of null als die niet past. */
export function serversleutelMetHerstelcode(bestand: Uint8Array, herstelcode: string): Uint8Array | null {
  for (const w of leesBestand(bestand).wikkels) {
    const s = openWikkel(herstelcode, w);
    if (s) return s;
  }
  return null;
}

/**
 * Review-r2 L2: bij het verwijderen van het gezin gaan ook de back-ups in het ingestelde pad weg (ook
 * half geschreven .tmp-bestanden), en de back-upinstelling begint opnieuw. Back-ups in een pad dat
 * eerder gekozen was, of kopieën die de ouder zelf maakte, kan de server niet zien. Geeft het aantal.
 */
export function wisAlleBackups(dataMap: string): number {
  const { pad } = leesStand(dataMap);
  let n = 0;
  if (pad && existsSync(pad)) {
    for (const naam of readdirSync(pad)) {
      if (naam.startsWith('waarom-') && (naam.endsWith(EXTENSIE) || naam.endsWith(`${EXTENSIE}.tmp`))) {
        rmSync(join(pad, naam), { force: true });
        n++;
      }
    }
  }
  rmSync(join(dataMap, 'backup.json'), { force: true });
  return n;
}

export function lijstBackups(pad: string): string[] {
  return backups(pad);
}

function backups(pad: string): string[] {
  if (!existsSync(pad)) return [];
  return readdirSync(pad)
    .filter((n) => n.startsWith('waarom-') && n.endsWith(EXTENSIE))
    .sort();
}

function ruimOp(pad: string, bewaar: number): void {
  const alle = backups(pad);
  for (const oud of alle.slice(0, Math.max(0, alle.length - bewaar))) rmSync(join(pad, oud), { force: true });
}

/** Ontsleutelt een back-upbestand naar de databasebytes. Gooit KluisFout bij een verkeerde sleutel. */
export function ontsleutelBackup(bestand: Uint8Array, serversleutel: Uint8Array): Buffer {
  const { blob, tijdstip } = leesBestand(bestand);
  return ontsleutel(backupSleutel(serversleutel), blob, aad(tijdstip));
}

/** Het tijdstip uit de (v3-)kop; bij v1/v2 null. Alleen geloofwaardig na een geslaagde ontsleuteling. */
export function backupTijdstip(bestand: Uint8Array): string | null {
  return leesBestand(bestand).tijdstip;
}

/** Leest de nieuwste back-up terug in een tijdelijke map, zonder iets te overschrijven. */
export function testTerugzetten(a: { pad: string | null; dataMap: string; serversleutel: Uint8Array }): TerugzetTest {
  const laatste = a.pad ? backups(a.pad).at(-1) : undefined;
  if (!a.pad || !laatste) return { ok: false, fout: 'geen-backup' };
  let db: Buffer;
  let inKop: string | null;
  try {
    const bytes = readFileSync(join(a.pad, laatste));
    db = ontsleutelBackup(bytes, a.serversleutel);
    inKop = backupTijdstip(bytes);
  } catch (e) {
    return { ok: false, fout: e instanceof KluisFout ? 'verkeerde-sleutel' : 'beschadigd' };
  }
  const tijdelijk = join(a.dataMap, `.terugzet-test-${randomBytes(6).toString('hex')}.db`);
  try {
    writeFileSync(tijdelijk, db, { mode: 0o600 });
    const lezer = new DatabaseSync(tijdelijk, { readOnly: true });
    try {
      if (String(lezer.prepare('PRAGMA integrity_check').get()?.['integrity_check']) !== 'ok') return { ok: false, fout: 'beschadigd' };
      const tel = (tabel: string) => Number(lezer.prepare(`SELECT count(*) AS n FROM ${tabel}`).get()?.['n'] ?? 0);
      // De gesprekken zijn alleen leesbaar als de gezinssleutel met deze serversleutel opengaat.
      for (const rij of lezer.prepare('SELECT gezin_id, sleutel_versleuteld FROM gezin_sleutel').all()) {
        if (!gezinssleutelBlobLeesbaar(rij['sleutel_versleuteld'] as Uint8Array, String(rij['gezin_id']), a.serversleutel)) return { ok: false, fout: 'verkeerde-sleutel' };
      }
      // v3: het tijdstip uit de geauthenticeerde kop (een hernoemd oud bestand verraadt zich); anders de naam.
      const gemaakt = inKop ?? laatste.slice('waarom-'.length, -EXTENSIE.length).replace(/^(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z$/, '$1T$2:$3:$4.$5Z');
      // Review-r1 W2: alleen gesprekken die een ouder ook ziet (met minstens één niet-verborgen beurt).
      const gesprekken = Number(lezer.prepare('SELECT count(*) AS n FROM gesprek g WHERE EXISTS (SELECT 1 FROM bericht b WHERE b.gesprek_id = g.id AND b.verborgen = 0)').get()?.['n'] ?? 0);
      return { ok: true, kinderen: tel('kind'), gesprekken, gemaakt };
    } finally {
      lezer.close();
    }
  } catch {
    return { ok: false, fout: 'beschadigd' };
  } finally {
    db.fill(0);
    rmSync(tijdelijk, { force: true });
  }
}

/**
 * Terugzetten (server gestopt): back-up → `<dataMap>/waarom.db`, met de back-upsleutel van de
 * herstelkaart als serversleutel. Weigert als er al een database staat.
 */
export function zetTerug(a: { bestand: string; dataMap: string; serversleutel: Uint8Array }): void {
  const doel = join(a.dataMap, 'waarom.db');
  if (existsSync(doel)) throw new Error(`Er staat al een database in ${a.dataMap}. Terugzetten gaat alleen naar een lege map.`);
  const db = ontsleutelBackup(readFileSync(a.bestand), a.serversleutel);
  try {
    writeFileSync(`${doel}.tmp`, db, { mode: 0o600 });
    renameSync(`${doel}.tmp`, doel);
  } finally {
    db.fill(0);
  }
  const secret = join(a.dataMap, 'secret');
  // Zelfde vorm als geheim.ts: 32 ruwe bytes, rechten 600.
  if (!existsSync(secret)) writeFileSync(secret, Buffer.from(a.serversleutel), { mode: 0o600 });
}

/** De back-upsleutel voor de herstelkaart: de serversleutel in groepjes van 4 (base32, zonder verwarrende tekens). */
const ALFABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function backupSleutelTekst(serversleutel: Uint8Array): string {
  let bits = 0;
  let waarde = 0;
  let uit = '';
  for (const b of serversleutel) {
    waarde = (waarde << 8) | b;
    bits += 8;
    while (bits >= 5) {
      uit += ALFABET[(waarde >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) uit += ALFABET[(waarde << (5 - bits)) & 31];
  return uit.match(/.{1,4}/g)?.join('-') ?? uit;
}

export function leesBackupSleutelTekst(tekst: string): Uint8Array {
  const schoon = tekst.toUpperCase().replace(/[^A-Z0-9]/g, '');
  let bits = 0;
  let waarde = 0;
  const uit: number[] = [];
  for (const t of schoon) {
    const i = ALFABET.indexOf(t);
    if (i < 0) throw new Error('Deze back-upsleutel bevat een teken dat er niet in hoort.');
    waarde = ((waarde << 5) | i) & 0xffff;
    bits += 5;
    if (bits >= 8) {
      uit.push((waarde >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  if (uit.length !== 32) throw new Error('Deze back-upsleutel is niet compleet.');
  return new Uint8Array(uit);
}
