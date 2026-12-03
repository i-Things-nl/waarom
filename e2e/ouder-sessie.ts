// Eén installatie per e2e-server, gedeeld door alle specs (anders wint de eerste spec en krijgt de
// rest 409 "Waarom is al ingesteld"). Wie installeert, schrijft de sessiecookie in de e2e-datamap;
// de rest wacht daarop en gebruikt dezelfde ouder.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { NepAuthenticator } from '../server/test/nep-authenticator.js';

export async function ouderCookie(api: string, origin: string): Promise<string> {
  const map = process.env['WAAROM_E2E_DATA_MAP'] ?? '';
  const bestand = join(map, 'e2e-ouder-cookie');
  if (existsSync(bestand)) return readFileSync(bestand, 'utf8');
  let cookie = '';
  const vraag = async (pad: string, body: unknown) => {
    const res = await fetch(`${api}${pad}`, { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const gezet = res.headers.get('set-cookie');
    if (gezet) cookie = gezet.split(';')[0] ?? '';
    return { status: res.status, json: (await res.json().catch(() => ({}))) as Record<string, unknown> };
  };
  const code = readFileSync(join(map, 'installatiecode'), 'utf8').trim();
  const start = await vraag('/api/installatie/start', { installatiecode: code, gezinsnaam: 'Gezin E2E', naam: 'Ouder' });
  if (start.status === 200) {
    const klaar = await vraag('/api/installatie/voltooi', { uitdagingId: start.json['uitdagingId'], antwoord: new NepAuthenticator(origin).registreer(start.json['opties'] as never) });
    if (klaar.status === 200 && cookie) {
      writeFileSync(bestand, cookie);
      return cookie;
    }
  }
  // Een andere spec installeerde al (of tegelijk): wacht op zijn cookie.
  for (let i = 0; i < 100; i++) {
    if (existsSync(bestand)) return readFileSync(bestand, 'utf8');
    await new Promise((ok) => setTimeout(ok, 100));
  }
  throw new Error(`Installeren lukte niet en er is geen gedeelde ouder (${start.status} ${JSON.stringify(start.json)}).`);
}
