// QA (dev-qa), M7 punt 5 (aanvulling op de scan van de bouwer): na gesprekken, een melding, een back-up, een relais,
// koppelen, uitnodigen en inloggen staat in de ruwe database (hoofdbestand EN WAL, terwijl de server nog draait),
// in elk bestand in de datamap en in alle logregels (debug-niveau) geen gesprekstekst, geen antwoord, geen
// meldinginhoud, geen platte token (sessie, tablet, magic link, uitnodiging, koppelcode, relais-id) en geen
// platte sleutel (OpenRouter-sleutel, serversleutel). Met instrumentcontroles: wat er wél hoort te staan, vinden we.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { hashToken } from '../src/auth/tokens.js';
import { SERVERSLEUTEL, type Gezin, type Wereld, wereld } from './qa-m7-hulp.js';

let w: Wereld;
let A: Gezin, B: Gezin;
let bestanden: Record<string, string>;
let logs: string;
const magische: string[] = [];

beforeAll(async () => {
  w = await wereld();
  A = await w.maakGezin('A');
  B = await w.maakGezin('B');
  // Nog een volledig vervolggesprek met context en een tweede back-up (vervangt de eerste).
  const eerste = await w.vraag('POST', '/api/kind/vraag', { token: A.tablet.token, body: { tekst: 'Vertel over de ZEBRAKONTEXT', gesprekId: 'scan-2', volgnummer: 0, gesprek: [] } });
  expect(eerste.status).toBe(200);
  await w.vraag('PUT', '/api/kind/backup', { token: A.tablet.token, body: { tijdstip: '2026-12-04T10:01:00.000Z', inhoud: Buffer.alloc(90, 4).toString('base64') } });
  for (const m of w.mail.verstuurd) {
    const t = m.tekst.match(/#inlog=([A-Za-z0-9_-]+)/)?.[1];
    if (t) magische.push(t);
  }
  const bestand = (n: string) => readFileSync(join(w.map, n)).toString('latin1');
  bestanden = Object.fromEntries(readdirSync(w.map).map((n) => [n, bestand(n)]));
  logs = w.logs.join('\n');
}, 120_000);

const alles = () => Object.values(bestanden).join('\n');

describe('M7 punt 5: scan van database, WAL en logs', () => {
  it('de datamap bevat alleen waarom.db, de WAL en de shm; de WAL is er echt (de scan ziet dus ook ongecheckpointe data)', () => {
    const namen = Object.keys(bestanden).sort();
    expect(namen.every((n) => /^waarom\.db(-wal|-shm)?$/.test(n)), namen.join(',')).toBe(true);
    expect(existsSync(join(w.map, 'waarom.db-wal'))).toBe(true);
    expect(statSync(join(w.map, 'waarom.db-wal')).size).toBeGreaterThan(0);
  });

  it('geen gesprekstekst, kindvraag, antwoord of context in database, WAL of logs', () => {
    const woorden = ['ZEBRAAVRAAG', 'ZEBRABVRAAG', 'ZEBRAKONTEXT', 'Wat eet de ZEBRA', 'Vertel over', 'slakken en wormen', 'Een egel eet insecten', 'Waar slaapt een egel', 'Mensen die dieren bestuderen', 'ik wil niet meer', 'QACRISIS'];
    for (const x of woorden) {
      expect(alles().includes(x), `database/WAL bevat "${x}"`).toBe(false);
      expect(logs.includes(x), `log bevat "${x}"`).toBe(false);
    }
    // Ook geen gesprek-ids of bericht-/gesprektabellen.
    expect(alles().includes('scan-2')).toBe(false);
    expect(alles().includes(A.gesprekId)).toBe(false);
    const raw = w.opslag.partner;
    expect(raw).toBeDefined();
  });

  it('geen meldinginhoud: categorie, samenvatting en gesprekstip staan alleen verzegeld (sealed box)', () => {
    expect(w.opslag.voorGezin(A.gezinId).meldingen.lijst().length).toBeGreaterThan(0);
    expect(alles().includes('pesten')).toBe(false);
    expect(logs.includes('pesten')).toBe(false);
  });

  it('geen platte tokens: sessie, tablet, magic link, uitnodiging, koppelcode en relais-id staan niet in database of logs', () => {
    const tokens = [A, B].flatMap((g) => [g.ouder.token, g.ouder2.token, g.verzorger.token, g.tablet.token, g.uitnodigingToken, g.koppelcode, g.relaisId]).concat(magische);
    expect(magische.length).toBeGreaterThanOrEqual(2);
    for (const t of tokens) {
      expect(t.length).toBeGreaterThan(15);
      expect(alles().includes(t), `database/WAL bevat het token ${t.slice(0, 6)}…`).toBe(false);
      expect(logs.includes(t), `log bevat het token ${t.slice(0, 6)}…`).toBe(false);
    }
    // Instrumentcontrole: de hash van een token staat er wel (de server onthoudt dat de sessie bestaat).
    expect(alles().includes(hashToken(A.ouder.token))).toBe(true);
  });

  it('geen platte sleutels: OpenRouter-sleutel niet in database of logs, serversleutel nergens', () => {
    for (const g of [A, B]) {
      expect(alles().includes(g.aiSleutel), 'AI-sleutel plat in de database').toBe(false);
      expect(logs.includes(g.aiSleutel), 'AI-sleutel in het log').toBe(false);
      expect(logs.includes(g.aiSleutel.slice(0, 20))).toBe(false);
    }
    const sleutel = Buffer.from(SERVERSLEUTEL).toString('latin1');
    expect(alles().includes(sleutel), 'serversleutel (32 bytes) in de database').toBe(false);
    for (const hex of [Buffer.from(SERVERSLEUTEL).toString('hex'), Buffer.from(SERVERSLEUTEL).toString('base64')]) {
      expect(alles().includes(hex)).toBe(false);
      expect(logs.includes(hex)).toBe(false);
    }
    // Instrumentcontrole: de gecodeerde sleutel is er wel (een blob), maar niet te lezen zonder serversleutel.
    expect(w.opslag.voorGezin(A.gezinId).koppelingen.actief()?.sleutel?.length).toBeGreaterThan(20);
  });

  it('geen herstelgegevens: de gezinssleutel S/sk is er niet (alleen de publieke pk), en de back-up staat er alleen als cijfertekst zoals aangeleverd', () => {
    // pk is publiek en hoort er te zijn (instrumentcontrole); er is geen veld met een geheime sleutel.
    const pk = Buffer.from(A.pk, 'base64');
    expect(alles().includes(pk.toString('latin1'))).toBe(true);
    // Het enige wat de server van een back-up heeft is wat de tablet stuurde.
    expect(alles().includes(Buffer.alloc(90, 4).toString('latin1'))).toBe(true);
    // Geen gespreks-, bericht- of herstelkaarttabellen in partnermodus; de tabel `herstelcode` (login-herstel Thuis) blijft leeg.
    const dump = JSON.parse(w.dump(A.gezinId)) as Record<string, unknown[]>;
    // `beveiliging_gebeurtenis` (review-r2 B1, migraties 0017/0018) heeft alleen soort (inloglink/koppeling), tijd en de hash van de veroorzakende sessie: "ge-beurt-enis", geen beurt.
    const zonderInhoud = new Set(['beveiliging_gebeurtenis']);
    expect(Object.keys(dump).filter((t) => !zonderInhoud.has(t) && /gesprek|bericht|beurt|transcript|chat|herstelkaart/i.test(t)), Object.keys(dump).join(',')).toEqual([]);
    expect(dump['herstelcode'], 'herstelcode-rijen in partnermodus').toEqual([]);
  });

  it('logregels bevatten geen e-mailadressen, namen van kinderen of ouders, IP-adressen of tokens; alleen routepatronen', () => {
    for (const g of [A, B]) for (const m of [g.email, ...g.kinderen.map((k) => k.bijnaam), `Voornaam${g.letter}Geheim`, `Tweede${g.letter}Geheim`, g.gezinsnaam, g.pushEndpoint, g.gezinId, g.tablet.apparaatId]) {
      expect(logs.includes(m), `log bevat "${m}"`).toBe(false);
    }
    expect(logs.includes('partner.nl'), 'beheerdersadres in het log').toBe(false);
    expect(/\b10\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/.test(logs), 'IP-adres in het log').toBe(false);
    expect(logs).not.toMatch(/Bearer\s+[A-Za-z0-9_-]{20,}/);
    expect(logs).not.toMatch(/waarom_sessie=/);
    expect(w.logs.length, 'het log is niet leeg: de scan ziet dus iets').toBeGreaterThan(5);
  });

  it('na verwijderen van een gezin staat er ook in de ruwe bytes (WAL inbegrepen) niets meer van dat gezin', async () => {
    const code = A.code;
    const beheer = await w.beheerCookie();
    const r = await w.vraag('POST', `/api/beheer/gezinnen/${code}/verwijder`, { cookie: beheer, body: { bevestiging: code } });
    expect(r.json).toEqual({ ok: true });
    const nu = Object.fromEntries(readdirSync(w.map).map((n) => [n, readFileSync(join(w.map, n)).toString('latin1')]));
    const bytes = Object.values(nu).join('\n');
    for (const m of [...A.kinderen.map((k) => k.bijnaam), `Voornaam${A.letter}Geheim`, A.gezinsnaam, hashToken(A.ouder.token), hashToken(A.tablet.token), A.pushEndpoint, A.pk, Buffer.alloc(90, 4).toString('latin1')]) {
      expect(bytes.includes(m), `ruwe bytes bevatten na verwijderen nog "${m.slice(0, 20)}"`).toBe(false);
    }
    // B staat er nog wel.
    expect(bytes.includes(B.email)).toBe(true);
  });

  // BEVINDING F1 (QA): het e-mailadres van een verwijderd gezin blijft in de tabel `inloglink` staan tot de link verloopt en
  // de opruiming draait (partner-sqlite.ts:237). Bij "verwijderen = weg" hoort dat adres er ook uit. Zodra dit is opgelost
  // wordt deze test groen en faalt `it.fails`: verander dan `it.fails` in `it`.
  it('F1: na verwijderen staat het e-mailadres van het gezin niet meer in inloglink (en dus niet in de ruwe bytes)', () => {
    const nu = Object.fromEntries(readdirSync(w.map).map((n) => [n, readFileSync(join(w.map, n)).toString('latin1')]));
    expect(Object.values(nu).join('\n').includes(A.email)).toBe(false);
  });
});
