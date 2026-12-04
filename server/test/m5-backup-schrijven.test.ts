/**
 * QA-B3: een back-up op een (bijna) volle schijf. writeSync kan minder schrijven dan gevraagd; dan
 * schrijft maakBackup door, en een bestand dat niet volledig en leesbaar is telt nooit als geslaagd,
 * laat geen .tmp achter en ruimt geen oudere goede back-ups op.
 */
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Hoe de nep-schijf zich gedraagt; per test gezet.
const schijf = vi.hoisted(() => ({ modus: 'echt' as 'echt' | 'half-dan-vol' | 'stil-afgekapt' | 'brokjes', aanroepen: 0 }));

vi.mock('node:fs', async (origineel) => {
  const echt = await origineel<typeof import('node:fs')>();
  const writeSync = ((fd: number, buf: Uint8Array, o?: number | null, l?: number | null) => {
    const offset = o ?? 0;
    const lengte = l ?? buf.length - offset;
    // Alleen het back-upbestand (een Buffer met offset); de rest gewoon.
    if (schijf.modus === 'echt' || !(buf instanceof Uint8Array)) return (echt.writeSync as (...a: unknown[]) => number)(fd, buf, o, l);
    schijf.aanroepen++;
    if (schijf.modus === 'half-dan-vol') {
      if (schijf.aanroepen > 1) throw Object.assign(new Error('ENOSPC: no space left on device'), { code: 'ENOSPC' });
      return echt.writeSync(fd, buf, offset, Math.floor(lengte / 2));
    }
    if (schijf.modus === 'stil-afgekapt') {
      // Een kapotte schijf/driver die "alles geschreven" zegt maar de helft schreef.
      echt.writeSync(fd, buf, offset, Math.floor(lengte / 2));
      return lengte;
    }
    // brokjes: telkens hooguit 4 KiB, zoals een trage of drukke schijf.
    return echt.writeSync(fd, buf, offset, Math.min(lengte, 4096));
  }) as typeof echt.writeSync;
  return { ...echt, writeSync, default: { ...echt, writeSync } };
});

const { maakBackup, lijstBackups, ontsleutelBackup } = await import('../src/backup/backup.js');
const { openSqliteOpslag } = await import('../src/opslag/index.js');

const mappen: string[] = [];
const map = () => {
  const m = mkdtempSync(join(tmpdir(), 'waarom-b3-'));
  mappen.push(m);
  return m;
};
afterEach(() => {
  schijf.modus = 'echt';
  schijf.aanroepen = 0;
  for (const m of mappen.splice(0)) rmSync(m, { recursive: true, force: true });
});

function omgeving() {
  const dataMap = map();
  const pad = map();
  const opslag = openSqliteOpslag({ modus: 'thuis', bestand: join(dataMap, 'waarom.db') });
  opslag.gezinnen.maak('Test');
  const serversleutel = new Uint8Array(32).fill(3);
  let t = Date.parse('2026-12-04T03:00:00.000Z');
  const maak = () => maakBackup({ opslag, dataMap, pad, serversleutel, bewaar: 2, nu: new Date((t += 86_400_000)) });
  return { pad, dataMap, serversleutel, maak };
}

describe('QA-B3: back-up op een bijna volle schijf', () => {
  it('schrijft in brokjes door tot alles weg is; het bestand gaat weer open', () => {
    const env = omgeving();
    schijf.modus = 'brokjes';
    const r = env.maak();
    expect(r.ok).toBe(true);
    expect(schijf.aanroepen).toBeGreaterThan(1);
    const [naam] = lijstBackups(env.pad);
    expect(() => ontsleutelBackup(readFileSync(join(env.pad, naam!)), env.serversleutel)).not.toThrow();
  });

  it('half geschreven en dan vol: mislukt (geen-ruimte), geen .tmp, de oude goede back-ups blijven', () => {
    const env = omgeving();
    expect(env.maak().ok).toBe(true);
    expect(env.maak().ok).toBe(true);
    const goed = lijstBackups(env.pad);
    schijf.modus = 'half-dan-vol';
    expect(env.maak()).toMatchObject({ ok: false, fout: 'geen-ruimte' });
    expect(readdirSync(env.pad).sort()).toEqual(goed);
    expect(readdirSync(env.dataMap).filter((n) => n.startsWith('.backup-'))).toEqual([]);
  });

  it('stil afgekapt ("alles geschreven" maar niet waar): beschadigd, niet ok, niets opgeruimd', () => {
    const env = omgeving();
    expect(env.maak().ok).toBe(true);
    expect(env.maak().ok).toBe(true);
    const goed = lijstBackups(env.pad);
    schijf.modus = 'stil-afgekapt';
    expect(env.maak()).toMatchObject({ ok: false, fout: 'beschadigd' });
    expect(readdirSync(env.pad).sort()).toEqual(goed);
  });
});

