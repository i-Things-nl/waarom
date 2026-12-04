/**
 * M7 punt 9: de compose-file van Partner zoals Docker hem leest (`docker compose config`, start niets). Bewaakt:
 * - de proxy op een vaste versie mét digest (review-r2 L1), de server zonder eigen poort;
 * - beide alleen-lezen, zonder rechten (de proxy alleen NET_BIND_SERVICE);
 * - zonder WAAROM_BEHEER_EMAILS een duidelijke fout; deploy/.env.example werkt als startpunt (QA M7 L2);
 * - de proxy kent WAAROM_ORIGIN, zodat http naar https de poort behoudt (QA M7 L1).
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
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
  ports?: { target: number; published: string }[];
  environment?: Record<string, string>;
  security_opt?: string[];
}

const config = (env: Record<string, string>, extra: string[] = []) =>
  JSON.parse(
    execFileSync('docker', ['compose', '-p', 'waarom-partner', '-f', 'deploy/docker-compose.partner.yml', ...extra, 'config', '--format', 'json'], {
      cwd: wortel,
      encoding: 'utf8',
      // Een lege omgeving voor de compose-variabelen: geen deploy/.env van deze computer meelezen.
      env: { PATH: process.env['PATH'] ?? '', HOME: process.env['HOME'] ?? '', ...env },
      stdio: ['ignore', 'pipe', 'pipe'],
    }),
  ) as { services: Record<string, Dienst> };

describe.skipIf(!compose)('M7 docker-compose.partner.yml', () => {
  const { server, proxy } = config({ WAAROM_BEHEER_EMAILS: 'beheer@voorbeeld.nl', WAAROM_DOMEIN: 'waarom.localhost', WAAROM_ORIGIN: 'https://waarom.localhost:8443' }).services;

  it('proxy op een vaste versie met digest; server zonder poort, proxy alleen 443 en 80', () => {
    expect(proxy?.image).toMatch(/^caddy:\d+\.\d+\.\d+-alpine@sha256:[0-9a-f]{64}$/);
    expect(server?.ports ?? []).toEqual([]);
    expect((proxy?.ports ?? []).map((p) => p.target).sort()).toEqual([443, 80].sort());
  });

  it('beide alleen-lezen en zonder rechten', () => {
    for (const d of [server, proxy]) {
      expect(d?.read_only).toBe(true);
      expect(d?.cap_drop).toEqual(['ALL']);
      expect(d?.security_opt).toContain('no-new-privileges:true');
    }
    expect(server?.cap_add ?? []).toEqual([]);
    expect(proxy?.cap_add).toEqual(['NET_BIND_SERVICE']);
  });

  it('de proxy kent het echte adres (met poort) voor de doorverwijzing naar https', () => {
    expect(proxy?.environment?.['WAAROM_ORIGIN']).toBe('https://waarom.localhost:8443');
    expect(server?.environment?.['WAAROM_ORIGIN']).toBe('https://waarom.localhost:8443');
    const caddy = readFileSync(join(wortel, 'deploy/partner/Caddyfile'), 'utf8');
    expect(caddy).toMatch(/redir \{\$WAAROM_ORIGIN[^}]*\}\{uri\} 308/);
  });

  it('zonder WAAROM_BEHEER_EMAILS een duidelijke fout; met deploy/.env.example als env-file start hij wel', () => {
    expect(() => config({})).toThrow(/WAAROM_BEHEER_EMAILS/);
    const metVoorbeeld = config({}, ['--env-file', 'deploy/.env.example']).services;
    expect(metVoorbeeld.server?.environment?.['WAAROM_BEHEER_EMAILS']).toMatch(/@/);
    // Het voorbeeld bevat geen echte geheimen: geen SMTP-wachtwoord dat aan staat.
    expect(readFileSync(join(wortel, 'deploy/.env.example'), 'utf8')).not.toMatch(/^WAAROM_SMTP_URL=/m);
  });
});
