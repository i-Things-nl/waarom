/* eslint-disable @typescript-eslint/no-explicit-any */
// QA (dev-qa), M7 punt 1: drie gezinnen op één Partner-server. Met de sessie of het tablettoken van gezin B (en C)
// wordt ELKE route uit de app zelf (app.routes) aangeroepen met de echte ids van gezin A, en met verzonnen ids.
// Eisen: nooit 2xx voor een route met een A-id; het antwoord lekt niets van A; het antwoord op een A-id is gelijk
// aan dat op een niet-bestaand id (geen bestaansorakel); de rijen van A veranderen niet. Een nieuwe route doet
// automatisch mee; een route buiten de bekende voorvoegsels laat de test falen tot hij is ingedeeld.
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { type Gezin, type Wereld, wereld } from './qa-m7-hulp.js';

let w: Wereld;
let A: Gezin, B: Gezin, C: Gezin;

beforeAll(async () => {
  w = await wereld();
  A = await w.maakGezin('A');
  B = await w.maakGezin('B');
  C = await w.maakGezin('C');
}, 120_000);

// Openbaar of zonder gezin: hier hoort geen A-gegevens achter te zitten. Alles daarbuiten wordt getest.
const OPENBAAR = [/^\/api\/gezondheid$/, /^\/api\/installatie\//, /^\/api\/auth\//, /^\/api\/partner\//, /^\/api\/kind\/koppel$/, /^\/api\/beheer\/auth\//];
const ALLEEN_BEHEER = /^\/api\/beheer\//;

function routes() {
  return [...new Set(w.app.routes.filter((r) => r.method !== 'ALL' && r.path.startsWith('/api/')).map((r) => `${r.method} ${r.path}`))].map((s) => {
    const [methode, pad] = s.split(' ') as [string, string];
    return { methode, pad };
  });
}

/** Vul :parameters met de id's van gezin A, of met een verzonnen id van dezelfde vorm. */
function vul(pad: string, g: Gezin | 'verzonnen'): string {
  const v = (naam: string): string => {
    if (g === 'verzonnen') return naam === 'code' ? 'G-ZZZZZZ' : naam === 'gesprekId' ? 'gesprek-nepnep-9' : randomUUID();
    switch (naam) {
      case 'kindId': return g.kinderen[0]!.id;
      case 'apparaatId': return g.tablet.apparaatId;
      case 'ouderId': return g.ouder.id;
      case 'meldingId': return g.meldingId;
      case 'gesprekId': return g.gesprekId;
      case 'code': return g.code;
      default: throw new Error(`onbekende padparameter :${naam} in ${pad}: deel hem in in qa-m7-scheiding.test.ts`);
    }
  };
  return pad.replace(/:([A-Za-z]+)/g, (_m, n: string) => encodeURIComponent(v(n)));
}

/** Een geldig lichaam per route (anders weigert de validatie vóór de autorisatie en bewijst de test niets). */
function body(methode: string, pad: string, g: Gezin | 'verzonnen'): unknown {
  if (methode === 'GET' || methode === 'DELETE') return undefined;
  const id = g === 'verzonnen' ? randomUUID() : g;
  const kind = g === 'verzonnen' ? id : (id as Gezin).kinderen[0]!.id;
  const app = g === 'verzonnen' ? id : (id as Gezin).tablet.apparaatId;
  if (pad.endsWith('/regels')) return { vragenPerDag: 99, maxPerMaandEuro: 999, tijden: null };
  if (pad.endsWith('/rol')) return { rol: 'verzorger' };
  if (pad.endsWith('/uitnodigingen')) return { rol: 'beheerder' };
  if (pad.endsWith('/relais')) return { doel: 'tablet', apparaatId: app, id: 'QAINDRINGER'.padEnd(24, 'y'), c: Buffer.alloc(48, 1).toString('base64') };
  if (pad.endsWith('/relais/ophalen')) return { id: g === 'verzonnen' ? 'nepnepnepnepnepnepnep' : (g as Gezin).relaisId };
  if (pad.endsWith('/sleutel')) return { pk: Buffer.alloc(32, 9).toString('base64') };
  if (pad.endsWith('/backup')) return pad.startsWith('/api/kind') ? { tijdstip: '2026-12-04T09:59:30.000Z', inhoud: Buffer.alloc(80, 5).toString('base64') } : { aan: false };
  if (pad.endsWith('/toestemming')) return { versie: '2026-12-01' };
  if (pad.endsWith('/beoordeling')) return { terecht: false };
  if (pad.endsWith('/extra-plafond')) return { plafond: 500 };
  if (pad.endsWith('/gezinslaag')) return { lengte: 'kort' };
  if (pad.endsWith('/email')) return { email: 'kaping@aanvaller.nl' };
  if (pad.endsWith('/bewaartermijn')) return { dagen: 1 };
  if (pad.endsWith('/verwijder')) return { bevestiging: g === 'verzonnen' ? 'G-ZZZZZZ' : (g as Gezin).code };
  if (pad.endsWith('/blokkeer')) return { geblokkeerd: true };
  if (pad.endsWith('/vraag')) return { tekst: 'hallo', gesprekId: g === 'verzonnen' ? 'gesprek-nepnep-9' : (g as Gezin).gesprekId, volgnummer: 0, gesprek: [] };
  return { kindId: kind, apparaatId: app, ouderId: g === 'verzonnen' ? id : (id as Gezin).ouder.id, gezinId: g === 'verzonnen' ? id : (id as Gezin).gezinId, id: 'x'.repeat(24), versie: '2026-12-01' };
}

const lekt = (tekst: string, g: Gezin): string[] => {
  const mogelijk = [g.gezinId, g.email, g.gezinsnaam, `Voornaam${g.letter}Geheim`, `Tweede${g.letter}Geheim`, `Oppas${g.letter}Geheim`, ...g.kinderen.map((k) => k.bijnaam), ...g.kinderen.map((k) => k.id), g.tablet.apparaatId, g.tablet.token, g.ouder.token, g.ouder2.token, g.verzorger.token, g.meldingId, g.uitnodigingToken, g.relaisId, g.pushEndpoint, g.aiSleutel, g.pk, g.backupBytes, `Tablet${g.letter}Geheim`, `Telefoon${g.letter}Geheim`, `ZEBRA${g.letter}VRAAG`, `QACRISIS ${g.letter}`];
  return mogelijk.filter((m) => m && tekst.includes(m));
};

describe('M7 punt 1: gezinsscheiding over alle routes uit de app', () => {
  it('de routelijst komt uit de app en elke route is ingedeeld', () => {
    const alle = routes();
    expect(alle.length).toBeGreaterThan(80);
    const onbekend = alle.filter((r) => !OPENBAAR.some((p) => p.test(r.pad)) && !/^\/api\/(ouder|kind|beheer)\//.test(r.pad));
    expect(onbekend, `routes buiten de bekende indeling: ${JSON.stringify(onbekend)}`).toEqual([]);
  });

  for (const [naam, aanvaller] of [['B', () => B], ['C', () => C]] as const) {
    it(`ouder-sessie van gezin ${naam}: elke ouder-route met id's van A geeft 4xx, lekt niets en laat A ongemoeid`, async () => {
      const wie = aanvaller();
      const voor = w.dump(A.gezinId);
      const log: string[] = [];
      for (const r of routes().filter((x) => x.pad.startsWith('/api/ouder/'))) {
        const metId = /:/.test(r.pad);
        for (const sessie of [wie.ouder, wie.ouder2]) {
          const echt = await w.vraag(r.methode, vul(r.pad, A), { cookie: sessie.cookie, body: body(r.methode, r.pad, A) });
          const nep = await w.vraag(r.methode, vul(r.pad, 'verzonnen'), { cookie: sessie.cookie, body: body(r.methode, r.pad, 'verzonnen') });
          const etiket = `${r.methode} ${r.pad}`;
          expect(lekt(echt.tekst, A), `${etiket} lekt gegevens van A`).toEqual([]);
          if (metId) {
            expect(echt.status, `${etiket} met id van A gaf ${echt.status}: ${echt.tekst.slice(0, 120)}`).toBeGreaterThanOrEqual(400);
            expect(echt.status, `${etiket} bestaansorakel: A-id ${echt.status} versus verzonnen id ${nep.status}`).toBe(nep.status);
            expect(echt.tekst.replace(/\s+/g, ''), `${etiket} bestaansorakel in de tekst`).toBe(nep.tekst.replace(/\s+/g, ''));
          }
          log.push(`${echt.status} ${etiket}`);
        }
      }
      expect(w.dump(A.gezinId)).toBe(voor);
      expect(log.length).toBeGreaterThan(60);
    }, 120_000);

    it(`ouder-sessie van gezin ${naam}: gezinsbrede routes zonder id geven alleen het eigen gezin (geen A in het antwoord)`, async () => {
      const wie = aanvaller();
      const voor = w.dump(A.gezinId);
      for (const r of routes().filter((x) => x.pad.startsWith('/api/ouder/') && !/:/.test(x.pad) && x.methode === 'GET')) {
        const res = await w.vraag('GET', r.pad, { cookie: wie.ouder.cookie });
        expect(lekt(res.tekst, A), `GET ${r.pad} lekt A`).toEqual([]);
      }
      // Eigen gegevens zijn er wel (het instrument ziet dus iets): B ziet B.
      const eigen = await w.vraag('GET', '/api/ouder/gezin', { cookie: wie.ouder.cookie });
      expect(eigen.status).toBe(200);
      expect(eigen.tekst).toContain(wie.kinderen[0]!.bijnaam);
      expect(w.dump(A.gezinId)).toBe(voor);
    });

    it(`tablettoken van gezin ${naam}: elke kind-route werkt alleen op het eigen gezin; A blijft ongemoeid`, async () => {
      const wie = aanvaller();
      const voor = w.dump(A.gezinId);
      for (const r of routes().filter((x) => x.pad.startsWith('/api/kind/') && x.pad !== '/api/kind/koppel')) {
        const res = await w.vraag(r.methode, r.pad, { token: wie.tablet.token, body: body(r.methode, r.pad, A) });
        expect(lekt(res.tekst, A), `${r.methode} ${r.pad} lekt A`).toEqual([]);
        // Het relais van A met het token van een tablet van B: nooit.
        if (r.pad === '/api/kind/relais') expect(res.status).toBe(404);
      }
      // Een tablettoken opent nooit een ouder- of beheerroute.
      for (const r of routes().filter((x) => /^\/api\/(ouder|beheer)\//.test(x.pad) && !/^\/api\/beheer\/auth\//.test(x.pad))) {
        const res = await w.vraag(r.methode, vul(r.pad, A), { token: wie.tablet.token, body: body(r.methode, r.pad, A) });
        expect([401, 403, 404], `tablettoken ${wie.letter} op ${r.methode} ${r.pad}: ${res.status}`).toContain(res.status);
      }
      expect(w.dump(A.gezinId)).toBe(voor);
    }, 120_000);
  }

  it('instrumentcontrole: dezelfde GET-routes met de eigen ids van B geven wel 2xx (de test faalt dus niet alleen op vorm)', async () => {
    let goed = 0;
    for (const r of routes().filter((x) => x.methode === 'GET' && x.pad.startsWith('/api/ouder/kinderen/') && /:kindId/.test(x.pad) && !/:gesprekId/.test(x.pad))) {
      const res = await w.vraag('GET', vul(r.pad, B), { cookie: B.ouder.cookie });
      if (res.status < 300) goed++;
    }
    expect(goed).toBeGreaterThanOrEqual(5);
    expect((await w.vraag('GET', `/api/ouder/meldingen/${B.meldingId}`, { cookie: B.ouder.cookie })).status).toBe(200);
  });

  it('het tablettoken van A werkt niet als ouder-sessie en het sessiecookie van A niet als tablettoken', async () => {
    expect((await w.vraag('GET', '/api/ouder/gezin', { cookie: `waarom_sessie=${A.tablet.token}` })).status).toBe(401);
    expect((await w.vraag('GET', '/api/ouder/gezin', { token: A.tablet.token })).status).toBe(401);
    expect((await w.vraag('GET', '/api/kind/profiel', { token: A.ouder.token })).status).toBe(401);
    expect((await w.vraag('GET', '/api/kind/profiel', { cookie: A.ouder.cookie })).status).toBe(401);
  });

  it('een ouder-sessie van een gezin opent het beheer niet, ook niet met de id\'s van het eigen of een ander gezin', async () => {
    const beheer = routes().filter((r) => ALLEEN_BEHEER.test(r.pad) && !/^\/api\/beheer\/auth\//.test(r.pad));
    expect(beheer.length).toBeGreaterThan(12);
    for (const aanv of [A, B, C]) for (const r of beheer) {
      const res = await w.vraag(r.methode, vul(r.pad, 'verzonnen'), { cookie: aanv.ouder.cookie, body: body(r.methode, r.pad, aanv) });
      expect(res.status, `${r.methode} ${r.pad} met ouder-sessie ${aanv.letter}`).toBe(401);
    }
  });

  it('opgeraden/opgesomde ids: een lange reeks verzonnen en afgeleide ids geeft overal hetzelfde 404/403, nooit 2xx', async () => {
    const kandidaten = [randomUUID(), '1', '2', '0', '00000000-0000-0000-0000-000000000000', A.kinderen[0]!.id.toUpperCase(), `${A.kinderen[0]!.id}%00`, `${A.kinderen[0]!.id}%2f..%2f${B.kinderen[0]!.id}`, '..%2f..%2fgezin', "' OR 1=1 --", A.kinderen[0]!.id.slice(0, -1) + (A.kinderen[0]!.id.endsWith('0') ? '1' : '0')];
    for (const k of kandidaten) {
      for (const pad of [`/api/ouder/kinderen/${k}/dashboard`, `/api/ouder/kinderen/${k}/overzicht`, `/api/ouder/kinderen/${k}/gesprekken`, `/api/ouder/meldingen/${k}`, `/api/ouder/ouders/${k}/rol`]) {
        const res = await w.vraag(pad.endsWith('/rol') ? 'PUT' : 'GET', pad, { cookie: B.ouder.cookie, body: pad.endsWith('/rol') ? { rol: 'verzorger' } : undefined });
        expect([400, 403, 404], `${pad} -> ${res.status}`).toContain(res.status);
        expect(lekt(res.tekst, A)).toEqual([]);
      }
    }
  });

  it('een uitnodiging, koppelcode of relais van A kan door B niet worden ingewisseld in het eigen gezin of omgekeerd gebruikt', async () => {
    // Een koppelcode van A koppelt een tablet aan A (zoals bedoeld), nooit aan B; B's ouder ziet dat apparaat niet.
    const na = await w.vraag('POST', '/api/kind/koppel', { body: { code: A.koppelcode, naam: 'Vreemde' } });
    expect(na.status).toBe(200);
    const oB = await w.vraag('GET', `/api/ouder/kinderen/${B.kinderen[1]!.id}/overzicht`, { cookie: B.ouder.cookie });
    expect(oB.tekst).not.toContain('Vreemde');
    const oA = await w.vraag('GET', `/api/ouder/kinderen/${A.kinderen[1]!.id}/overzicht`, { cookie: A.ouder.cookie });
    expect(oA.tekst).toContain('Vreemde');
    // Het relais van A ophalen met de sessie van B (ouder) of een tablet van B: 404.
    expect((await w.vraag('POST', '/api/ouder/relais/ophalen', { cookie: B.ouder.cookie, body: { id: A.relaisId } })).status).toBe(404);
    expect((await w.vraag('POST', '/api/kind/relais', { token: B.tablet.token, body: { id: A.relaisId } })).status).toBe(404);
    // En het relais is voor A nog altijd te halen (B heeft het niet verbruikt).
    expect((await w.vraag('POST', '/api/ouder/relais/ophalen', { cookie: A.ouder.cookie, body: { id: A.relaisId } })).status).toBe(200);
  });
});
