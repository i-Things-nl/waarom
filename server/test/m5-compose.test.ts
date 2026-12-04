/**
 * M5: de compose-file (Thuis) zoals Docker hem leest (`docker compose config`, start niets). Bewaakt:
 * - de server: read_only, cap_drop ALL, geen eigen poort, alleen het netwerk van tailscale, Tailscale-modus;
 * - tailscale: vaste versie, userspace (geen tun, geen extra rechten), de serve-map alleen lezen;
 * - de enige gepubliceerde poort is 8080 (de wizard). Dat het LAN na de installatie niets meer krijgt
 *   dan een doorverwijzing, bewaakt de server zelf (m5-wizard.test.ts, "Poort en slot").
 */
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const wortel = join(import.meta.dirname, '..', '..');
const compose = (() => {
  try {
    execFileSync('docker', ['compose', 'version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
})();

interface Dienst {
  image?: string;
  read_only?: boolean;
  cap_drop?: string[];
  cap_add?: string[];
  devices?: unknown[];
  ports?: { target: number; published: string; host_ip?: string }[];
  network_mode?: string;
  environment?: Record<string, string>;
  volumes?: { type: string; source: string; target: string; read_only?: boolean }[];
  security_opt?: string[];
  user?: string;
  restart?: string;
  tmpfs?: string[];
}

describe.skipIf(!compose)('M5 docker-compose.yml', () => {
  const config = JSON.parse(
    execFileSync('docker', ['compose', '-p', 'waarom', 'config', '--format', 'json'], { cwd: wortel, encoding: 'utf8', env: { ...process.env, WAAROM_BACKUP_MAP: '/mnt/usb', TS_AUTHKEY: '' } }),
  ) as { name: string; services: Record<string, Dienst> };
  const { server, tailscale, voorbereiden } = config.services;

  it('projectnaam waarom, images met waarom-prefix (eigen) of een vaste versie (tailscale)', () => {
    expect(config.name).toBe('waarom');
    expect(server?.image).toMatch(/^waarom-/);
    expect(tailscale?.image).toMatch(/^tailscale\/tailscale:v\d+\.\d+\.\d+@sha256:[0-9a-f]{64}$/);
  });

  it('server: alleen-lezen, geen rechten, geen eigen poort, achter tailscale, in Tailscale-modus', () => {
    expect(server?.read_only).toBe(true);
    expect(server?.cap_drop).toEqual(['ALL']);
    expect(server?.cap_add ?? []).toEqual([]);
    expect(server?.security_opt).toContain('no-new-privileges:true');
    expect(server?.user ?? '').not.toMatch(/^0|root/);
    expect(server?.ports ?? []).toEqual([]);
    expect(server?.network_mode).toBe('service:tailscale');
    expect(server?.environment).toMatchObject({ WAAROM_MODUS: 'thuis', WAAROM_TAILSCALE_SOCKET: '/var/run/tailscale/tailscaled.sock', WAAROM_TAILSCALE_SERVE_MAP: '/tailscale-config', WAAROM_BACKUP_PADEN: '/backup' });
    expect(server?.environment?.['WAAROM_ORIGIN']).toBeUndefined();
    expect(server?.environment?.['WAAROM_NEP_AI']).toBeUndefined();
    const doelen = Object.fromEntries((server?.volumes ?? []).map((v) => [v.target, v]));
    expect(doelen['/data']?.type).toBe('volume');
    expect(doelen['/var/run/tailscale']?.read_only).toBe(true);
    expect(doelen['/backup']?.source).toBe('/mnt/usb');
  });

  it('tailscale: userspace zonder tun of extra rechten; de serve-map alleen lezen; alleen poort 8080', () => {
    expect(tailscale?.environment).toMatchObject({ TS_USERSPACE: 'true', TS_SERVE_CONFIG: '/config/serve.json', TS_SOCKET: '/var/run/tailscale/tailscaled.sock' });
    expect(tailscale?.cap_add ?? []).toEqual([]);
    expect(tailscale?.devices ?? []).toEqual([]);
    expect((tailscale?.volumes ?? []).find((v) => v.target === '/config')?.read_only).toBe(true);
    expect((tailscale?.ports ?? []).map((p) => p.target)).toEqual([8080]);
    // Review-r2 B1(b): alleen IPv4, zodat het bronadres klopt (geen docker-proxy voor IPv6).
    expect((tailscale?.ports ?? []).map((p) => p.host_ip)).toEqual(['0.0.0.0']);
    expect((tailscale as Record<string, unknown> | undefined)?.['hostname']).toBe('waarom');
  });

  it('voorbereiden: eenmalig, zonder netwerk, alleen CHOWN en FOWNER', () => {
    expect(voorbereiden?.restart).toBe('no');
    expect(voorbereiden?.network_mode).toBe('none');
    expect(voorbereiden?.cap_drop).toEqual(['ALL']);
    expect([...(voorbereiden?.cap_add ?? [])].sort()).toEqual(['CHOWN', 'FOWNER']);
  });
});
