#!/usr/bin/env node
// Kleine statische server voor de spikepagina's (a) en (b). Geen afhankelijkheden.
// Gebruik: node docs/spikes/serveer.mjs <map> [poort]
// Luistert alleen op 127.0.0.1; HTTPS komt van `tailscale serve` (zie de spike-instructies),
// want microfoon en passkeys werken op een tablet alleen via HTTPS.
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';

const [mapArg, poortArg = '8090'] = process.argv.slice(2);
if (!mapArg) {
  console.error('Gebruik: node docs/spikes/serveer.mjs <map> [poort]');
  process.exit(1);
}
const wortel = resolve(mapArg);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

createServer((req, res) => {
  const pad = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let bestand = normalize(join(wortel, pad));
  if (bestand !== wortel && !bestand.startsWith(wortel + sep)) {
    res.writeHead(403).end();
    return;
  }
  if (existsSync(bestand) && statSync(bestand).isDirectory()) bestand = join(bestand, 'index.html');
  if (!existsSync(bestand)) {
    res.writeHead(404).end('Niet gevonden');
    return;
  }
  res.writeHead(200, { 'content-type': types[extname(bestand)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
  createReadStream(bestand).pipe(res);
}).listen(Number(poortArg), '127.0.0.1', () => {
  console.log(`Spikepagina op http://127.0.0.1:${poortArg}/ (map ${wortel})`);
  console.log(`HTTPS voor de tablet: tailscale serve --bg ${poortArg}`);
});
