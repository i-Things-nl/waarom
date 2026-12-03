// Eén installatie per e2e-server, gedeeld door alle specs (anders wint de eerste spec en krijgt de
// rest 409 "Waarom is al ingesteld"). Race-vrij tussen spec-bestanden en workers: een lockbestand
// (O_EXCL) bepaalt wie installeert; die schrijft de sessiecookie in de e2e-datamap (eerst naar een
// tijdelijk bestand, dan hernoemd), de rest wacht daarop. Let op: de server wist de installatiecode
// zodra de installatie gelukt is, dus alleen de lockhouder leest dat bestand.
import { existsSync, openSync, closeSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { NepAuthenticator } from '../server/test/nep-authenticator.js';

export async function ouderCookie(api: string, origin: string, map = process.env['WAAROM_E2E_DATA_MAP'] ?? ''): Promise<string> {
  const bestand = join(map, 'e2e-ouder-cookie');
  const lock = join(map, 'e2e-ouder-cookie.lock');
  let ikInstalleer = false;
  try {
    closeSync(openSync(lock, 'wx'));
    ikInstalleer = true;
  } catch {
    /* een ander installeert of deed dat al */
  }
  if (ikInstalleer) {
    let cookie = '';
    const vraag = async (pad: string, body: unknown) => {
      const res = await fetch(`${api}${pad}`, { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify(body) });
      const gezet = res.headers.get('set-cookie');
      if (gezet) cookie = gezet.split(';')[0] ?? '';
      return { status: res.status, json: (await res.json().catch(() => ({}))) as Record<string, unknown> };
    };
    const code = readFileSync(join(map, 'installatiecode'), 'utf8').trim();
    const start = await vraag('/api/installatie/start', { installatiecode: code, gezinsnaam: 'Gezin E2E', naam: 'Ouder' });
    if (start.status !== 200) throw new Error(`Installeren lukte niet (${start.status} ${JSON.stringify(start.json)}).`);
    const klaar = await vraag('/api/installatie/voltooi', { uitdagingId: start.json['uitdagingId'], antwoord: new NepAuthenticator(origin).registreer(start.json['opties'] as never) });
    if (klaar.status !== 200 || !cookie) throw new Error(`Installeren lukte niet (${klaar.status} ${JSON.stringify(klaar.json)}).`);
    writeFileSync(`${bestand}.tmp`, cookie);
    renameSync(`${bestand}.tmp`, bestand);
    return cookie;
  }
  for (let i = 0; i < 300; i++) {
    if (existsSync(bestand)) return readFileSync(bestand, 'utf8');
    await new Promise((ok) => setTimeout(ok, 100));
  }
  throw new Error('Geen gedeelde ouder: de spec die installeerde, schreef binnen 30 s geen sessie.');
}
