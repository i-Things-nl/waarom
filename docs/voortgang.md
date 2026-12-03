# Voortgang

Per mijlpaal een korte demo-notitie. Onderaan: wat wacht op een mens of hardware
(**Wacht op ouder**) en welke beslissingen open staan (**Voorleggen**).

## M0 Fundament (3 december 2026, branch `m0-fundament`)

**Wat er staat**
- Monorepo met npm workspaces: `server/` (Hono, Node 24, SQLite via `node:sqlite`), `web/`
  (Vite + Preact met aparte pagina's `/kind/`, `/ouder/` en `/beheer/`), `prompts/`, `evals/`,
  `deploy/`, `docs/`.
- Twee modi via `WAAROM_MODUS=thuis|partner`; zonder geldige modus start de server niet.
  Opslag achter een interface, gescheiden per gezin; in partnermodus bestaan de gesprekstabellen
  niet. Zie `beslissingen.md`.
- Serversleutel `/data/secret` (600), logger zonder inhoud, strikte beveiligingsheaders.
- `npm run ci`: lint, typecheck, 33 unittests (Vitest), build, rooktest op iPad-viewport
  (Playwright).
- Docker-image `waarom-server:dev` (336 MB, amd64) en `docker-compose.yml` voor Thuis.
- Spikes (a)–(e) met scripts en instructies in `docs/spikes/`.

**Zelf proberen**
```bash
npm ci
npm run ci                      # alles groen = klaar

docker compose up -d --build    # Thuis op http://localhost:8080
curl localhost:8080/api/gezondheid
# {"status":"ok","modus":"thuis"}
docker compose down
```

**Wat er is gecontroleerd (3 december 2026)**
- `npm ci && npm run ci`: groen (lint, typecheck, 33 unit, build, 2 e2e).
- Image zonder modus: stopt met "WAAROM_MODUS ontbreekt", exitcode 1.
- `docker compose up` (Thuis): healthcheck `healthy`; `/kind/` 200, `/beheer/` 404, `/` → `/ouder/`;
  draait als gebruiker `node` met read-only bestandssysteem en zonder capabilities.
  Op een nieuw volume hebben `secret`, `waarom.db` en de WAL-bestanden rechten 600.
  Een POST met een geheime tekst in body en querystring: niets daarvan in `docker compose logs`.
  Na een herstart blijft dezelfde sleutel staan.
- Spike (d): Piper op deze pc gemeten, ± 0,3 s per zin (zie `spikes/d-piper.md`).
- Spikes (c) en (e): werken met `--nep`; zonder sleutel stoppen ze met "wacht op ouder".
- Spikes (a) en (b): testpagina's laden zonder fouten in Chromium.

**Nawerk na review en QA (3 december 2026, branch `m0-nawerk`)**
- Fouten buiten een verzoek: alleen het soort wordt gelogd, daarna stopt de server.
- Request-log met routepatroon in plaats van ruw pad (test: token in pad komt niet in de log).
- Serversleutel via `O_NOFOLLOW` en één bestandsdescriptor, `fsync` na aanmaken; datamap en
  database met te ruime rechten → niet starten.
- `/api/gezondheid` zonder versienummer. Regels voor M2–M7 in `beslissingen.md`.

**Nog niet in M0** (komt later): AI-laag (M1), login en koppelen (M2), echte kind-app (M3),
ouderomgeving (M4), installatiewizard (M5), partnerfuncties (M7).

## Wacht op ouder

| # | Wat | Waarom een mens nodig is | Instructie |
|---|---|---|---|
| W1 | Spike (a): microfoon en afspelen op iPad-PWA | iPad nodig | `spikes/a-microfoon.md` |
| W2 | Spike (b): passkeys in geïnstalleerde PWA | iPhone en Android nodig | `spikes/b-passkeys.md` |
| W3 | Spike (c): Whisper op Nederlandse zinnen | `OPENROUTER_API_KEY` en opnames nodig | `spikes/c-whisper.md` |
| W4 | Spike (d): Piper op Raspberry Pi 5 + luistertest | Pi 5 en oren nodig | `spikes/d-piper.md` |
| W5 | Spike (e): latentie keten < 3 s | `OPENROUTER_API_KEY` nodig (liefst op de Pi 5) | `spikes/e-latentie.md` |
| W6 | Playwright in WebKit (dichter bij Safari op iPad) | `sudo apt-get install libavif16` op de bouwmachine | daarna `browserName` weghalen in `playwright.config.ts` |
| W7 | arm64-image bouwen | `docker buildx` ontbreekt op de bouwmachine (bijv. `sudo apt-get install docker-buildx-plugin`) | `docker buildx build --platform linux/amd64,linux/arm64 -f deploy/Dockerfile -t waarom-server:dev .` |

## Voorleggen

Zie de tabel **Voorleggen** in `beslissingen.md` (V1–V8): de zes open punten uit BOUWPLAN §11,
de keuze van de Piper-variant (licentie) en "één gezin per Thuis-server".
