/**
 * Review-r2 O4 (M6-securityreview, vóór Partner): de Piper-wachtrij is begrensd, de tijdslimiet telt pas
 * als een zin aan de beurt is, en één tablet heeft hoogstens ZINNEN_PER_TABLET zinnen tegelijk lopen.
 * Met een nep-Piper (shellscript dat per regel na een pauze een kleine WAV schrijft), zodat dit ook zonder
 * het echte Piper draait.
 */
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { maakLogger } from '../src/logger.js';
import { maakPiper, MAX_RIJ, SpraakFout, type Stemmen } from '../src/spraak/piper.js';
import { ZINNEN_PER_GEZIN, ZINNEN_PER_TABLET, ZINNEN_WACHTEND_PER_TABLET } from '../src/routes/kind.js';
import { MAX_TABLETS_PARTNER } from '../src/routes/ouder.js';
import { hashToken, nieuwToken } from '../src/auth/tokens.js';
import { tijdelijkeMap } from './hulp.js';
import { m4Omgeving } from './m4-hulp.js';

const logger = maakLogger('fout', () => {});

/** Nep-Piper: leest regels en schrijft per regel na `pauze` seconden een WAV van 44 bytes naar fd 3. */
function nepPiper(pauze: number): string {
  const map = tijdelijkeMap();
  mkdirSync(join(map, 'piper'));
  const script = join(map, 'piper', 'piper');
  writeFileSync(script, `#!/bin/sh\nwhile read -r regel; do sleep ${pauze}; printf 'RIFF\\044\\000\\000\\000WAVExxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx' >&3; done\n`);
  chmodSync(script, 0o755);
  writeFileSync(join(map, 'nl_NL-pim-medium.onnx'), '');
  writeFileSync(join(map, 'nl_NL-pim-medium.onnx.json'), '{}');
  return map;
}

const open: { sluit(): void }[] = [];
afterEach(() => {
  for (const p of open.splice(0)) p.sluit();
});

describe('O4: Piper-wachtrij', () => {
  it('de nep-Piper werkt: een zin geeft een WAV', async () => {
    const p = maakPiper(nepPiper(0), 'nl_NL-pim-medium', logger)!;
    open.push(p);
    const wav = await p.zin('Hallo.');
    expect(wav.toString('ascii', 0, 4)).toBe('RIFF');
    expect(wav.length).toBe(44);
  });

  it(`hoogstens ${MAX_RIJ} zinnen in de rij; daarboven meteen "te druk"`, async () => {
    const p = maakPiper(nepPiper(0.05), 'nl_NL-pim-medium', logger)!;
    open.push(p);
    const zinnen = Array.from({ length: MAX_RIJ }, (_, i) => p.zin(`Zin ${i}.`));
    await expect(p.zin('Eén te veel.')).rejects.toThrow(SpraakFout);
    await expect(p.zin('Eén te veel.')).rejects.toThrow(/te druk/);
    const wavs = await Promise.all(zinnen);
    expect(wavs).toHaveLength(MAX_RIJ);
    // Daarna is er weer plaats.
    expect((await p.zin('Weer ruimte.')).length).toBe(44);
  }, 20_000);

  it('de tijdslimiet telt pas als een zin aan de beurt is (wachten in de rij telt niet)', async () => {
    // Elke zin 0,3 s, limiet 0,5 s: vier zinnen achter elkaar duren 1,2 s. Met een timer vanaf het
    // in de rij zetten zou de derde zin te laat zijn en Piper worden gestopt.
    const p = maakPiper(nepPiper(0.3), 'nl_NL-pim-medium', logger, 1.0, 500)!;
    open.push(p);
    const wavs = await Promise.all([1, 2, 3, 4].map((i) => p.zin(`Zin ${i}.`)));
    expect(wavs.map((w) => w.length)).toEqual([44, 44, 44, 44]);
  }, 20_000);

  it('een zin die zelf te lang duurt, wordt nog steeds gestopt', async () => {
    const p = maakPiper(nepPiper(1), 'nl_NL-pim-medium', logger, 1.0, 300)!;
    open.push(p);
    await expect(p.zin('Te traag.')).rejects.toThrow(/gestopt/);
  }, 20_000);
});

describe('O4: zinnen per tablet', () => {
  it(`hoogstens ${ZINNEN_PER_TABLET} tegelijk per tablet; een andere tablet heeft eigen ruimte`, async () => {
    const wachtend: (() => void)[] = [];
    const stemmen: Stemmen = {
      zin: () => new Promise((klaar) => wachtend.push(() => klaar(Buffer.alloc(0)))),
      beschikbaar: () => true,
      sluit: () => {},
    };
    const o = m4Omgeving({ stemmen });
    const t1 = o.tablet();
    const t2 = o.tablet();
    const lopend = Array.from({ length: ZINNEN_PER_TABLET }, () => t1.vraag('POST', '/zin', { zin: 'Hallo.' }));
    await new Promise((r) => setTimeout(r, 20));
    // De derde zin wacht op zijn beurt (geen 429: dan was hij stil gebleven) en komt pas bij Piper als er plek is.
    const derde = t1.vraag('POST', '/zin', { zin: 'Derde.' });
    await new Promise((r) => setTimeout(r, 20));
    expect(wachtend).toHaveLength(ZINNEN_PER_TABLET);
    const ander = t2.vraag('POST', '/zin', { zin: 'Andere tablet.' });
    await new Promise((r) => setTimeout(r, 20));
    expect(wachtend).toHaveLength(ZINNEN_PER_TABLET + 1);
    for (const w of wachtend.splice(0)) w();
    expect((await Promise.all([...lopend, ander])).map((r) => r.status)).toEqual([200, 200, 200]);
    await new Promise((r) => setTimeout(r, 20));
    for (const w of wachtend.splice(0)) w();
    expect((await derde).status).toBe(200);
    // Klaar = weer ruimte.
    const weer = t1.vraag('POST', '/zin', { zin: 'Weer.' });
    await new Promise((r) => setTimeout(r, 20));
    for (const w of wachtend.splice(0)) w();
    expect((await weer).status).toBe(200);
  });

  it(`een antwoord van veel zinnen: allemaal in volgorde; boven ${ZINNEN_PER_TABLET} + ${ZINNEN_WACHTEND_PER_TABLET} wachtend 429`, async () => {
    const wachtend: { zin: string; klaar: () => void }[] = [];
    const stemmen: Stemmen = {
      zin: (_stem, zin) => new Promise((klaar) => wachtend.push({ zin, klaar: () => klaar(Buffer.alloc(0)) })),
      beschikbaar: () => true,
      sluit: () => {},
    };
    const t = m4Omgeving({ stemmen }).tablet();
    const totaal = ZINNEN_PER_TABLET + ZINNEN_WACHTEND_PER_TABLET;
    const alle = Array.from({ length: totaal }, (_, i) => t.vraag('POST', '/zin', { zin: `Zin ${i}.` }));
    await new Promise((r) => setTimeout(r, 30));
    expect((await t.vraag('POST', '/zin', { zin: 'Te veel.' })).status).toBe(429);
    const volgorde: string[] = [];
    while (volgorde.length < totaal) {
      await new Promise((r) => setTimeout(r, 10));
      for (const w of wachtend.splice(0)) {
        volgorde.push(w.zin);
        w.klaar();
      }
    }
    expect((await Promise.all(alle)).every((r) => r.status === 200)).toBe(true);
    expect(volgorde).toEqual(Array.from({ length: totaal }, (_, i) => `Zin ${i}.`));
  });
});

describe('review-r2 M2: één gezin vult de stem niet voor iedereen', () => {
  it(`hoogstens ${ZINNEN_PER_GEZIN} zinnen tegelijk per gezin over alle tablets; een ander gezin heeft eigen ruimte`, async () => {
    const wachtend: (() => void)[] = [];
    const stemmen: Stemmen = { zin: () => new Promise((klaar) => wachtend.push(() => klaar(Buffer.alloc(0)))), beschikbaar: () => true, sluit: () => {} };
    const o = m4Omgeving({ stemmen, modus: 'partner' });
    const tablets = Array.from({ length: 4 }, () => o.tablet());
    // 4 tablets x 2 zinnen = 8 verzoeken; per gezin mogen er 4 tegelijk naar Piper.
    const alle = tablets.flatMap((t) => [t.vraag('POST', '/zin', { zin: 'Een.' }), t.vraag('POST', '/zin', { zin: 'Twee.' })]);
    await new Promise((r) => setTimeout(r, 30));
    expect(wachtend).toHaveLength(ZINNEN_PER_GEZIN);
    // Een ander gezin op dezelfde server heeft eigen ruimte.
    const ander = o.opslag.gezinnen.maak('Ander');
    const ag = o.opslag.voorGezin(ander.id);
    const kind = ag.kinderen.voegToe({ bijnaam: 'Noor', leeftijdsgroep: '6-9' });
    ag.regels.zet(kind.id, ag.ouders.voegToe('beheerder', 'Ria').id, { vragenPerDag: 10, maxMaandMicroEur: null, tijden: null });
    const code = nieuwToken();
    o.opslag.toegang.maakKoppelcode(hashToken(code), ander.id, kind.id, '2099-01-01T00:00:00.000Z');
    const token = nieuwToken();
    o.opslag.toegang.gebruikKoppelcode(hashToken(code), '2026-12-03T14:00:00.000Z', hashToken(token), 'iPad');
    const res = o.app.request('/api/kind/zin', { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ zin: 'Ander gezin.' }) });
    await new Promise((r) => setTimeout(r, 30));
    expect(wachtend).toHaveLength(ZINNEN_PER_GEZIN + 1);
    while (wachtend.length) {
      for (const w of wachtend.splice(0)) w();
      await new Promise((r) => setTimeout(r, 10));
    }
    expect((await Promise.all(alle)).map((r) => r.status)).toEqual(Array(8).fill(200));
    expect((await res).status).toBe(200);
  });
});

describe('review-r2 M2: hoogstens zoveel tablets per gezin (Partner)', () => {
  it(`koppelcode en koppelen weigeren boven ${MAX_TABLETS_PARTNER} actieve tablets; na intrekken kan het weer`, async () => {
    const o = m4Omgeving({ modus: 'partner' });
    o.opslag.partner!.zetPk(o.gezinId, new Uint8Array(32).fill(1));
    // Een code van vóór het plafond (zo testen we ook de controle bij het koppelen zelf).
    const vroeg = (await o.anna.vraag('POST', `/kinderen/${o.kindId}/koppelcode`, {})).json['code'] as string;
    for (let i = 0; i < MAX_TABLETS_PARTNER; i++) o.tablet();
    expect((await o.anna.vraag('POST', `/kinderen/${o.kindId}/koppelcode`, {})).status).toBe(409);
    const koppel = (code: string) => o.app.request('/api/kind/koppel', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code }) }, { incoming: { socket: { remoteAddress: '10.9.9.9' } } });
    expect((await koppel(vroeg)).status).toBe(409);
    const een = o.g.apparaten.lijst()[0]!;
    expect(o.g.apparaten.trekIn(een.id)).toBeTruthy();
    expect((await koppel(vroeg)).status).toBe(200);
  });
});


describe('tien stemmen: vijf mannen en vijf vrouwen; Google-vrouwen vallen terug op Nathalie', () => {
  const nepPiper = () => {
    const map = tijdelijkeMap();
    mkdirSync(join(map, 'piper'));
    const log = join(map, 'regels.txt');
    const script = join(map, 'piper', 'piper');
    // Schrijft elke regel en het model (argument na --model) naar het logbestand, en een kleine WAV naar fd 3.
    writeFileSync(script, `#!/bin/sh\nwhile read -r regel; do echo "$2 $regel" >> '${log}'; printf 'RIFF\\044\\000\\000\\000WAVExxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx' >&3; done\n`);
    chmodSync(script, 0o755);
    for (const m of ['nl_NL-pim-medium', 'nl_BE-nathalie-medium']) {
      writeFileSync(join(map, `${m}.onnx`), '');
      writeFileSync(join(map, `${m}.onnx.json`), '{}');
    }
    return { map, log };
  };
  const wavB64 = Buffer.from('RIFF\x24\x00\x00\x00WAVE' + 'x'.repeat(32)).toString('base64');

  it('de lijst: 5 mannen en 5 vrouwen, elk één keer', async () => {
    const { STEMMEN_INFO } = await import('../src/spraak/piper.js');
    expect(STEMMEN_INFO).toHaveLength(10);
    expect(STEMMEN_INFO.filter((s) => s.uitleg.startsWith('Man'))).toHaveLength(5);
    expect(STEMMEN_INFO.filter((s) => s.uitleg.startsWith('Vrouw'))).toHaveLength(5);
    expect(new Set(STEMMEN_INFO.map((s) => s.stem)).size).toBe(10);
  });

  it('oude MLS-stemmen worden een Google-vrouw; onbekend wordt de standaardstem', async () => {
    const { bewaardeStem } = await import('../src/spraak/piper.js');
    expect(bewaardeStem('nl_NL-mls-medium-7432')).toBe('nl-NL-Chirp3-HD-Aoede');
    expect(bewaardeStem('nl_NL-mls-medium-4174')).toBe('nl-NL-Chirp3-HD-Zephyr');
    expect(bewaardeStem('nl_BE-rdh-medium')).toBe('nl_BE-rdh-medium');
    expect(bewaardeStem('x')).toBe('nl_NL-pim-medium');
    expect(bewaardeStem(undefined)).toBe('nl_NL-pim-medium');
  });

  it('met sleutel: Google krijgt alleen de tekst, de stemnaam en het tempo (EU-adres)', async () => {
    const { maakStemmen } = await import('../src/spraak/piper.js');
    const { maakGoogleStem, GOOGLE_STANDAARD_URL } = await import('../src/spraak/google.js');
    const verzoeken: { url: string; init: RequestInit }[] = [];
    const google = maakGoogleStem('sleutel-123', logger, {
      fetch: async (url, init) => {
        verzoeken.push({ url, init: init! });
        return new Response(JSON.stringify({ audioContent: wavB64 }), { status: 200 });
      },
    });
    const { map } = nepPiper();
    const s = maakStemmen(map, logger, google);
    open.push(s);
    expect(s.beschikbaar('nl-NL-Chirp3-HD-Kore')).toBe(true);
    const wav = await s.zin('nl-NL-Chirp3-HD-Kore', 'De lucht is blauw.', { langzaam: true });
    expect(wav.toString('ascii', 0, 4)).toBe('RIFF');
    expect(verzoeken).toHaveLength(1);
    expect(verzoeken[0]!.url).toBe(GOOGLE_STANDAARD_URL);
    expect(GOOGLE_STANDAARD_URL.startsWith('https://eu-')).toBe(true);
    expect((verzoeken[0]!.init.headers as Record<string, string>)['x-goog-api-key']).toBe('sleutel-123');
    expect(JSON.parse(verzoeken[0]!.init.body as string)).toEqual({
      input: { text: 'De lucht is blauw.' },
      voice: { languageCode: 'nl-NL', name: 'nl-NL-Chirp3-HD-Kore' },
      audioConfig: { audioEncoding: 'LINEAR16', speakingRate: 0.75 },
    });
  });

  it('zonder sleutel of als Google faalt: Nathalie (Piper) leest voor', async () => {
    const { maakStemmen } = await import('../src/spraak/piper.js');
    const { maakGoogleStem } = await import('../src/spraak/google.js');
    const { readFileSync } = await import('node:fs');
    const { map, log } = nepPiper();
    const zonder = maakStemmen(map, logger);
    open.push(zonder);
    expect(zonder.beschikbaar('nl-NL-Chirp3-HD-Leda')).toBe(false);
    await zonder.zin('nl-NL-Chirp3-HD-Leda', 'Een.', { langzaam: false });
    const kapot = maakStemmen(map, logger, maakGoogleStem('s', logger, { fetch: async () => new Response('{"error":"nee"}', { status: 403 }) }));
    open.push(kapot);
    await kapot.zin('nl-NL-Chirp3-HD-Leda', 'Twee.', { langzaam: false });
    const regels = readFileSync(log, 'utf8').trim().split('\n');
    expect(regels).toHaveLength(2);
    for (const r of regels) expect(r).toContain('nl_BE-nathalie-medium.onnx');
  });
});

describe('stem kiezen: de ouder en het kind allebei (wie het laatst kiest, bepaalt)', () => {
  it('ouder zet de stem, het kind ziet hem in het profiel, kiest zelf een andere, de ouder ziet die', async () => {
    const { m4Omgeving } = await import('./m4-hulp.js');
    const nep: Stemmen = { zin: async () => Buffer.from('RIFF'), beschikbaar: (s) => s !== 'nl-NL-Chirp3-HD-Kore', sluit: () => {} };
    const env = m4Omgeving({ stemmen: nep });
    const kindId = env.kindId;
    expect((await env.anna.vraag('PUT', `/kinderen/${kindId}/stem`, { stem: 'nl_BE-rdh-medium' })).status).toBe(200);
    expect((await env.anna.vraag('PUT', `/kinderen/${kindId}/stem`, { stem: 'nl-NL-Chirp3-HD-Kore' })).status).toBe(400);
    expect((await env.anna.vraag('PUT', `/kinderen/${kindId}/stem`, { stem: 'x' })).status).toBe(400);
    const tablet = await env.tablet();
    const profiel = (await tablet.vraag('GET', '/profiel')).json;
    expect(profiel['stem']).toBe('nl_BE-rdh-medium');
    expect((profiel['stemmen'] as unknown[]).length).toBe(9);
    expect((await tablet.vraag('PUT', '/stem', { stem: 'nl-NL-Chirp3-HD-Aoede' })).status).toBe(204);
    expect((await tablet.vraag('PUT', '/stem', { stem: 'nl-NL-Chirp3-HD-Kore' })).status).toBe(400);
    expect((await env.anna.vraag('GET', `/kinderen/${kindId}/stem`)).json['stem']).toBe('nl-NL-Chirp3-HD-Aoede');
  });
});
