// Gedeelde hulpfuncties voor spike (c) en (e). Geen afhankelijkheden: alleen Node 24.
// Stuurt bij elke aanroep de privacyinstellingen mee (BOUWPLAN §1.10).
import { createServer } from 'node:http';

export const PRIVACY = Object.freeze({ zdr: true, data_collection: 'deny' });

/** Basis-URL en sleutel. Zonder sleutel en zonder --nep: stoppen met "wacht op ouder". */
export function leesToegang({ nep, basisUrl }) {
  if (nep) return { basisUrl, sleutel: 'nep-sleutel' };
  const sleutel = process.env.OPENROUTER_API_KEY;
  if (!sleutel) {
    process.stderr.write(
      'OPENROUTER_API_KEY ontbreekt. Deze spike wacht op de ouder (zie docs/voortgang.md).\n' +
        'Proberen zonder sleutel: voeg --nep toe (lokale nepserver, geen echte AI).\n',
    );
    process.exit(2);
  }
  return { basisUrl: 'https://openrouter.ai/api/v1', sleutel };
}

export async function transcribeer({ basisUrl, sleutel }, { audio, formaat, model, taal = 'nl' }) {
  const start = performance.now();
  const res = await fetch(`${basisUrl}/audio/transcriptions`, {
    method: 'POST',
    headers: { authorization: `Bearer ${sleutel}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      model,
      language: taal,
      input_audio: { data: Buffer.from(audio).toString('base64'), format: formaat },
      provider: PRIVACY,
    }),
  });
  const ms = performance.now() - start;
  // Nooit de response-body in een foutmelding: aanbieders kunnen daarin delen van het verzoek terugsturen.
  if (!res.ok) throw new Error(`Transcriptie mislukt: HTTP ${res.status}`);
  const json = await res.json();
  return { tekst: json.text ?? '', kostenUsd: json.usage?.cost ?? null, ms };
}

/**
 * Streamt een chatantwoord. Roept `opZin` aan zodra er een hele zin binnen is, en geeft de
 * tijden terug (ms vanaf de start van de aanroep).
 */
export async function streamAntwoord({ basisUrl, sleutel }, { model, berichten, opZin }) {
  const start = performance.now();
  const res = await fetch(`${basisUrl}/chat/completions`, {
    method: 'POST',
    headers: { authorization: `Bearer ${sleutel}`, 'content-type': 'application/json' },
    body: JSON.stringify({ model, messages: berichten, stream: true, max_tokens: 300, provider: PRIVACY }),
  });
  if (!res.ok || !res.body) throw new Error(`Antwoord mislukt: HTTP ${res.status}`);

  let eersteToken = null;
  let eersteZin = null;
  let buffer = '';
  let tekst = '';
  let zinStart = 0;
  const decoder = new TextDecoder();
  for await (const stuk of res.body) {
    buffer += decoder.decode(stuk, { stream: true });
    let regelEinde;
    while ((regelEinde = buffer.indexOf('\n')) >= 0) {
      const regel = buffer.slice(0, regelEinde).trim();
      buffer = buffer.slice(regelEinde + 1);
      if (!regel.startsWith('data:')) continue;
      const data = regel.slice(5).trim();
      if (data === '[DONE]') continue;
      const delta = JSON.parse(data).choices?.[0]?.delta?.content ?? '';
      if (!delta) continue;
      eersteToken ??= performance.now() - start;
      tekst += delta;
      const zinnen = zinsgrenzen(tekst, zinStart);
      for (const zin of zinnen.zinnen) {
        eersteZin ??= performance.now() - start;
        await opZin?.(zin);
      }
      zinStart = zinnen.volgende;
    }
  }
  const rest = tekst.slice(zinStart).trim();
  if (rest) {
    eersteZin ??= performance.now() - start;
    await opZin?.(rest);
  }
  return { tekst, eersteToken, eersteZin, totaal: performance.now() - start };
}

/** Hele zinnen vanaf `vanaf`: eindigend op . ! of ? gevolgd door witruimte. */
export function zinsgrenzen(tekst, vanaf) {
  const zinnen = [];
  const patroon = /[.!?](\s)/g;
  patroon.lastIndex = vanaf;
  let begin = vanaf;
  let m;
  while ((m = patroon.exec(tekst)) !== null) {
    const zin = tekst.slice(begin, m.index + 1).trim();
    if (zin) zinnen.push(zin);
    begin = m.index + 1;
  }
  return { zinnen, volgende: begin };
}

/** Woordfoutpercentage (WER) na normalisatie: kleine letters, zonder leestekens. */
export function wer(verwacht, gehoord) {
  const norm = (t) =>
    t.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
  const a = norm(verwacht);
  const b = norm(gehoord);
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return a.length === 0 ? 0 : d[a.length][b.length] / a.length;
}

/**
 * Lokale nepserver die OpenRouter nabootst (voor --nep). Controleert dat de privacyinstellingen
 * worden meegestuurd en weigert anders, zodat de spike ook dat afdwingt.
 */
export async function startNepServer({ transcriptie = () => 'nep', vertragingMs = { stt: 300, token: 400 } } = {}) {
  const server = createServer(async (req, res) => {
    let body = '';
    for await (const stuk of req) body += stuk;
    const json = JSON.parse(body || '{}');
    if (json.provider?.zdr !== true || json.provider?.data_collection !== 'deny') {
      res.writeHead(400).end('provider.zdr/data_collection ontbreekt');
      return;
    }
    await new Promise((r) => setTimeout(r, req.url.includes('audio') ? vertragingMs.stt : vertragingMs.token));
    if (req.url.endsWith('/audio/transcriptions')) {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ text: transcriptie(json), usage: { cost: 0 } }));
      return;
    }
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const woorden = 'De lucht is blauw door licht van de zon. Blauw licht verspreidt zich het meest. Wat denk jij?'.split(' ');
    for (const woord of woorden) {
      res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: `${woord} ` } }] })}\n\n`);
      await new Promise((r) => setTimeout(r, 30));
    }
    res.end('data: [DONE]\n\n');
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { basisUrl: `http://127.0.0.1:${server.address().port}`, stop: () => server.close() };
}
