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

## M1 AI-laag en veiligheidspijplijn (3 december 2026, branch `m1-veiligheidspijplijn`)

**Wat er is**
- Adapters voor OpenAI-compatibel (OpenRouter, OpenAI, Mistral, Ollama) en Anthropic; OpenRouter
  altijd met ZDR, `data_collection: deny`, zonder terugval (afgedwongen in de server, getest).
- Verbruik → euro's (`server/src/ai/kosten.ts`).
- Pijplijn (`server/src/veiligheid/pijplijn.ts`): toegang → PII-filter → invoercontrole →
  crisis/vaste teksten → antwoord (stream) → uitvoercontrole per zin. Fail-closed.
- `/prompts` met kern, vier leeftijdsprofielen, vaste teksten en controleprompts, met versies.
- Meldingen: crisis hoog, generiek bij misbruik, nooit bij hulplijnvragen, nooit met een hulplijn.
- Eval-runner: `npm run evals` (deterministisch, ook in CI) en `--echt` (wacht op sleutel, W8).

**Wat er is gecontroleerd**
- `npm run evals` (eerste versie): 150/150 geslaagd. Nu: zie M1-nawerk hieronder.
- Een "blind" controlemodel geeft wél een crisis-lek: de eval vangt die fout.
- `npm run ci` groen.

**M1-nawerk** (na review-r1 afgekeurd, review-r2 en QA): zie `beslissingen.md`, "M1-nawerk".
- Afbakening onbreekbaar (geneste tags, NUL), ZDR op host, tijdslimieten, fail-closed tot het eind
  (geen exception, ook niet bij een kapotte adapter), misbruik altijd crisis, identieke
  crisismeldingen, lokaal vangnet breder (78/103 crisisgevallen zonder model, 0 vals alarm),
  vervolg na een crisisbeurt, niets afkappen, tip-ouder, PII-randen, prompts (Veilig Thuis voor
  3–6, 0800-0113, geen vervolgvraag, kinderveiligheid uitgeschreven).
- QA-evalset (227 gevallen) gemerged zonder verwachtingen aan te passen.
- `npm run evals` = **logica-test** (nep-modellen, geen poort): verwacht 227/227, blind 227/227,
  falend 227/227, afkeurend 227/227; crisis-lek 0, hulplijn-fouten 0, vals alarm 0.
- `npm run ci` groen. Alle bevindingen als test in `server/test/m1-nawerk.test.ts`.
- **Ronde 2** (review-r1 N1–N4, review-r2 N1, QA onschuldig-set): vangnet gesplitst in smal
  (zonder model) en breed (via het model); gesprek blijft hoogstens 2 kindbeurten op de
  crisisroute; melding hoog hooguit één keer per gesprek. Evalset nu 375 gevallen (QA: 128
  onafhankelijke onschuldige + 20 grensgevallen). Logica-test: verwacht/blind/falend/afkeurend
  375/375; vals alarm 0 behalve "falend" (33, bewust, V15).
- **Ronde 3** (r1 R1/R2): meldingsdedupe alleen op gelijk of hoger niveau (escalatie wordt
  gemeld); breed + model ziet zelfbeschadiging/misbruik → crisis; vijf extra smalle vormen.
  QA-suite crisis-vervolg erbij: 381 gevallen; verwacht/blind/falend/afkeurend 381/381; smal
  vangt 76/109 zonder model; vals alarm 0 behalve "falend" (32, V15).

**Nog niet**: de pijplijn hangt nog niet aan een HTTP-route (dat komt met de kind-app, M3) en
schrijft nog niets naar de database (M3/M4). Echte modellen: W8.

## M2 Gezin en auth (3 december 2026, branch `m2-gezin-auth`)

- Passkey-login (SimpleWebAuthn 14.1) zonder wachtwoord; eerste beheerder via installatiecode;
  herstelcode (Argon2id) in Thuis; sessiecookie HttpOnly/SameSite=Strict; CSRF via Origin + JSON.
- Rollen beheerder/ouder/verzorger in de server; uitnodiging via link met token in het #fragment.
- Kind toevoegen, tablet koppelen met een QR-code (5 min, eenmalig) → apparaattoken (alleen hash
  opgeslagen), intrekken.
- Budget en tijden vóór elke AI-aanroep: dagbudget atomair, maandbudget, tijden per tijdzone,
  "één vraag extra", strengste regel wint, kosten in euro per kind, wijzigingslog.
- Tests: `server/test/m2-gezin-auth.test.ts` (23, met software-passkey en aanvalstests) en
  `server/test/opslag-gezin.test.ts` (14). `npm run ci` groen.
- Afwijkingen van de UI-contracten: `beslissingen.md`, "API tegenover de UI-contracten".

### Demo (zonder UI, met curl)

```bash
npm run build && WAAROM_MODUS=thuis WAAROM_DATA_MAP=/tmp/waarom-demo WAAROM_ORIGIN=http://localhost:8080 node server/dist/index.js
cat /tmp/waarom-demo/installatiecode   # in Docker: docker compose -p waarom exec waarom cat /data/installatiecode
```

Een passkey registreren gaat alleen in een browser (de ouder-UI volgt in M4). De volledige
stroom (installeren, inloggen, herstellen, uitnodigen, koppelen, vragen tot het budget op is,
buiten tijden, intrekken, ander gezin, geblokkeerd gezin) draait als test:
`npx vitest run server/test/m2-gezin-auth.test.ts`.

## M3 Kind-app aan de server (3 december 2026, branch `m3-kind-server`)

- Kind-UI (dev-design, `m3-kind-ui`) aangesloten op de echte server: koppelen via `#koppel=`,
  profiel en thema, spraak heen (STT) en terug (Piper), vraag doorstromend per zin met meta,
  "Wis mijn gesprekken".
- Thuis: gesprekken versleuteld (gezinssleutel), gesprek en al-gemeld-niveau uit de database
  (review-r1 G1/R4); totale deadline 30 s; meldingen in de tabel.
- Piper (MIT) en twee Nederlandse stemmen in het image, met vaste checksums.
- Tests: `server/test/m3-kind.test.ts` (14), `server/test/piper.test.ts` (4, echte Piper als die
  er is), `e2e/m3-server.spec.ts` (iPad-flow tegen de echte server met nep-AI/STT en echte Piper).
  `npm run ci` groen: 458 unit + 29 e2e.
- Gemeten (nep-AI/STT): eind van praten → eerste zin 118 ms; "Ja" → eerste zin in beeld 158 ms.

### Demo

```bash
npm run build
WAAROM_MODUS=thuis WAAROM_DATA_MAP=/tmp/waarom-m3 WAAROM_NEP_AI=1 \
  WAAROM_PIPER_MAP=docs/spikes/d-piper/.cache node server/dist/index.js
npx playwright test e2e/m3-server.spec.ts --headed   # de hele flow, ook als film van de iPad
```

Zonder `WAAROM_NEP_AI` en zonder AI-koppeling (die komt in M5) krijgt het kind de vaste tekst
"koppeling kwijt"; de crisistekst en de hulplijn werken altijd. Met een echte sleutel: W5.

## M4 Ouderomgeving (4 december 2026, branch `m4-ouder-server`)

- Ouder-app (dev-design, `m4-ouder-ui`) aangesloten op de echte server
  (`web/src/gemeen/server-ouder-api.ts`): passkeys (installatie, inloggen, herstel, uitnodiging),
  dashboard, zichtbaarheid per leeftijd, meldingen, gezinslaag met keuring en proefgesprek,
  volledige instructie, instellingen, export en verwijderen. De nep-API alleen nog met
  nep-parameters.
- Meldingen: Web Push (VAPID in de datamap), e-mail via SMTP (`WAAROM_SMTP_URL`,
  `WAAROM_MAIL_VAN`), dag- en weekoverzicht, systeemmeldingen.
- Nachtelijke taak: opruimen, bewaartermijnen, stille tablet, tegoed laag, checkpoint.
- AI koppelen via OpenRouter OAuth (PKCE).
- Tests: de `server/test/m4-*.test.ts`. `e2e/m4-ouder-server.spec.ts` speelt een telefoon
  (390 × 844) tegen een eigen echte server: onboarding met AI koppelen, een crisisvraag van de
  tablet → push met vaste tekst (bestand), gezinslaag-weigering en export.
- Niet in de e2e: een echt pushabonnement in de browser. Headless Chromium heeft geen pushdienst
  en zegt altijd "denied". De bezorging is getest via de API en het pushbestand; met de hand
  testen op een telefoon staat onder W11.

### Demo

```bash
npm run build
WAAROM_MODUS=thuis WAAROM_DATA_MAP=/tmp/waarom-m4 WAAROM_NEP_AI=1 \
  WAAROM_E2E_PUSH_LOG=/tmp/waarom-m4/push.log WAAROM_E2E_MAIL_LOG=/tmp/waarom-m4/mail.log \
  node server/dist/index.js
npx playwright test e2e/m4-ouder-server.spec.ts --headed   # telefoon: onboarding, melding, gezinslaag, export
```

Met een echte telefoon: open `http://<server>:8080/ouder/` (voor push en passkeys is HTTPS nodig,
dus via Tailscale; M5). Nep-ouder-app zonder server: `/ouder/?nep`.

### M4-nawerk (reviews r1, r2, QA en ontwerp)

- **r1-B1:** crisis-, crisisvervolg- en hulplijnbeurten ziet een ouder nooit. Dat geldt bij elke
  leeftijd, ook in een gedeeld 9+-gesprek, en in gesprek, lijst, samenvatting, tellingen en export.
  Oude rijen worden bij het starten herkend (V23).
- **r1-M1, M2, M3:**
  - dader-tekst in de keuring van de gezinslaag: prompt, kern-regel, lokaal vangnet (27/27 dader,
    0/16 vals alarm) en een eval-set `evals/keuring/gezinslaag.json`. In de echte run (W8) is elke
    goedgekeurde dader-tekst een diskwalificatie;
  - "praat erover met" noemt ook een andere volwassene en de Kindertelefoon;
  - "Was dit terecht?" per ouder (V25).
- **r2:**
  - push alleen naar bekende pushdiensten (`WAAROM_PUSH_DIENSTEN`, 443, geen IP), ook bij het
    versturen; `/push/test` 10 per uur;
  - abonnementen zonder wees-apparaat, binnen het gezin, max 10 per ouder;
  - verzorger zonder meldingenteller, en in het wijzigingslog alleen budget, tijden en apparaten;
  - nep-API alleen in dev en in de testbouw (`web/dist-test`); de productiebundel wordt gescand;
  - AI-sleutel met een eigen HKDF-subsleutel (met migratie); `/ai/start` per ouder; WAL-checkpoint.
- **QA:**
  - bewaking dat de Docker-bouwstage alles kopieert wat de web-build van buiten `web/` leest (vond
    meteen `docs/privacy*.md`);
  - een hoog-melding zonder kanaal: "niet verstuurd" en alsnog bezorgd zodra er push of e-mail is;
  - privacyverklaring (versie 2026-12-06);
  - de spraakfeedback: AudioContext vooraf gemaakt, want die kostte 40–70 ms in de tik.
- **Ontwerp B:** titel en samenvatting voor 3–8 zonder extra AI. UI (F4 "niet verstuurd", F5 verzorger) van dev-design: m4-ui-nawerk.
- CI (`npm run ci`) groen op 347a2f1: vitest 585, e2e 104. Na de merge van m4-ui-nawerk: vitest 585, ouder-ui + m4-e2e 35 groen.

## M5 Installatie Thuis (4 december 2026, branch `m5-thuis`)

- `docker compose -p waarom up -d` start drie diensten: `voorbereiden` (eenmalig), `tailscale`
  (userspace, vaste versie) en `server` (read_only, cap_drop ALL, achter het tailscale-netwerk).
  Op het LAN op poort 8080 staat alleen de installatiewizard.
- Wizard aan de echte server (`web/src/gemeen/server-wizard-api.ts`): Tailscale-login, Funnel via
  het serve-bestand, proef via het Funnel-adres (ook X-Forwarded-For), installatiecode als slot
  vóór de beheerder, passkey, herstelkaart (8 groepen) die ook de back-up opent, AI koppelen
  (terug naar `/wizard/`), eerste kind + tablet (of later koppelen, dev-design), back-up met
  terugzettest. Daarna is de wizard dicht en stuurt het LAN door naar het veilige adres.
- Dagelijkse versleutelde back-up naar een gemounte map; terugzetten met
  `server/dist/terugzetten.js` en de herstelkaart.
- Docs: `docs/installatie-thuis.md` (Pi 5, Synology, Tailscale, back-up, terugzetten, bijwerken,
  eerlijk wat de versleuteling beschermt); `deploy/controleer-thuis.sh` voor de Pi/NAS-test (W12).
- Tests: `server/test/m5-wizard.test.ts` (Tailscale-stand via een nep-LocalAPI over een unix-socket,
  proef achter een nagebootste proxy, poort en slot, herstelkaart, back-up heen en terug,
  terugzet-commando), `m5-compose.test.ts`, en `e2e/m5-wizard-server.spec.ts`: de hele wizard
  tegen een echte server met de virtuele authenticator van Chromium.
- Met de echte containers gecontroleerd (x86-64): socket leesbaar voor de server, status
  "niet ingelogd" met inlog-URL, LAN alleen de wizard, rootfs alleen-lezen.

### Demo

```bash
docker compose -p waarom up -d
# telefoon in hetzelfde wifi: http://<deze-computer>:8080 → wizard
sh deploy/controleer-thuis.sh na-start
# zonder Tailscale-account: de wizard tegen een lokale server, met de echte passkey-ceremonie
npm run build && npx playwright test e2e/m5-wizard-server.spec.ts --headed
```

## M6 Proefklaar Thuis (4 december 2026, branches `m6-security`, `m6-kindveiligheid`, `m6-handleiding`, `qa-m6-release`)

- `docs/security-review.md` (review-r2): dreigingsmodel Thuis, maatregelen met bestand:regel en test,
  wat bewust niet beschermd is, openstaande punten.
- `docs/kindveiligheid.md` (review-r1): 14 beloften aan kind en ouder, waar ze in de code zitten,
  welke test of eval ze bewijst, en wat nog niet bewezen is (echte modellen, echte iPad).
- `docs/ouderhandleiding.md` (dev-design): 16 hoofdstukken met schermafbeeldingen uit de echte app
  (`npm run handleiding` maakt ze opnieuw); veiligheidsdelen gelezen door r1.
- `docs/privacyverklaring-thuis.md` en `docs/privacy-kind.md` (kindversie).
- `evals/RAPPORT.md` (QA): wat de evals meten, resultaat van de lokale lagen zonder model
  (het lokale vangnet vangt 76 van de 109 crisisgevallen; de rest hangt aan het controlemodel),
  en de echte run klaar met **WACHT OP SLEUTEL** (W8).
- `docs/release-checklist.md`: door QA zelf doorlopen. Basisimages (node, tailscale) op digest, met test.
- CI groen op main 57470d1: vitest 646, e2e 138; `docker build` geslaagd.

### Demo

```bash
npm run evals                     # lokale lagen, zonder sleutel; rapport in evals/RAPPORT.md
npm run handleiding               # schermafbeeldingen van de handleiding opnieuw maken
# echte modellen (W8): OPENROUTER_API_KEY=… npm run evals -- --echt
```

## M7 Partnermodus (4 december 2026, branch `m7-partner`)

- Eén image, `WAAROM_MODUS=partner`: gezinsaccounts strikt gescheiden, ouders loggen in met passkey
  of magic link (link alleen in het #fragment, eenmalig, 5–15 min), OpenRouter per gezin via PKCE
  met ZDR en `data_collection: deny`, toestemming per kind, bewaarplafond van de partner.
- End-to-end-versleuteling (`docs/partner-cryptografie.md` v3, testvectoren in
  `docs/partner-testvectoren.json`): gezinsgeheim S = de herstelkaart; gesprekken alleen versleuteld
  op de tablet (IndexedDB) en in back-ups die alleen de telefoon van de ouder opent; meldingen als
  verzegelde box (bij hoog/crisis alleen "zorgsignaal"); sleuteloverdracht via een relais in het
  geheugen (5 min, één keer leesbaar). De server bewaart geen gespreksinhoud (QA-scan van DB, WAL en logs).
- Crisis- en hulplijnbeurten worden nooit bewaard, ook niet na doorpraten of een herstart van de
  tablet; crisistoestand per kind in het servergeheugen (30 min). Lokaal hulplijn-vangnet:
  een vraag naar de Kindertelefoon krijgt altijd de vaste hulplijntekst, en de melding die het model
  vroeg gaat gewoon door.
- Beheerscherm van de partner: huisstijl, modellen, gezinnen (e-mail gemaskeerd), blokkeren,
  verwijderen, incidentmail. De beheerder ziet nooit gesprekken, meldingen of sleutels.
  Login met e-maillink of een nieuwe AI-koppeling: push aan de ouders en een banner die de
  indringer niet kan wegklikken; een ouder met passkey kan de e-maillink uitzetten.
- `deploy/docker-compose.partner.yml` met Caddy (HTTPS via lokale CA of Let's Encrypt), server
  zonder eigen poort, `deploy/.env.example`. Partnerpakket in `docs/partner/` (beheerhandleiding,
  DPIA-model, verwerkersketen, privacyverklaring, protocol zorgsignalen, pilotvoorstel, kostenraming,
  jurist-lijst).
- Reviews: r1 en r2 tussentijds (crypto, server) en op het geheel, QA (onafhankelijke
  scheidings-, beheer- en scantests; Docker-run `waarom-qa7`), ontwerp (partnerreis). Twee
  nacontrole-rondes; alle blokkers opgelost.

### Demo

```bash
cp deploy/.env.example deploy/.env
# lokaal proberen: WAAROM_BEHEER_EMAILS=jij@voorbeeld.nl, WAAROM_DOMEIN=waarom.localhost,
# WAAROM_HTTPS_POORT=8443, WAAROM_HTTP_POORT=8081, WAAROM_ORIGIN=https://waarom.localhost:8443
docker compose -p waarom-partner -f deploy/docker-compose.partner.yml up -d
# https://waarom.localhost:8443 (lokale CA) → /beheer/, of als ouder registreren via magic link
npm run build && npx playwright test e2e/m7-partner-server.spec.ts   # hele partnerreis tegen een echte server
```

Controle door orch-lead op main na de merge (ac29a83): `npm run ci` groen (vitest 849, e2e 171),
`docker build` geslaagd; `docker compose -p waarom-orchthuis up` geeft de wizard op poort 8080
("Waarom installeren"); `docker compose -p waarom-orchpartner -f deploy/docker-compose.partner.yml up`
geeft partnermodus over HTTPS (`{"status":"ok","modus":"partner"}`, `/beheer/` 200, http → https met poort).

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
| W9 | **Passkeys op echte toestellen (M2)** | iPhone, Android en een laptop nodig; ouder-UI uit M4 | Met de ouder-UI: installeren met de installatiecode, passkey aanmaken, uitloggen, inloggen; herstelcode gebruiken; tweede ouder uitnodigen via de link op een ander toestel. Zie ook W2. |
| W10 | **Kind-app op een echte iPad (M3)** | iPad + Thuis-server met HTTPS (M5) of een sleutel | Koppellink openen, intro, tikken, praten, antwoord horen; ook "Langzamer" en "Wis mijn gesprekken". Spike (a) W1 dekt microfoon en afspelen. |
| W11 | **Ouder-app op een echte telefoon (M4)** | Telefoon (Android en iPhone) + Thuis-server met HTTPS (M5) | Installeren met passkey, onboarding, meldingen aanzetten (iPhone: eerst op het beginscherm), een testmelding ontvangen, export downloaden. Headless e2e dekt een echt pushabonnement niet. |
| W12 | **Thuis op Pi 5 en Synology, met een echt Tailscale-account (M5)** | Pi 5, NAS, Tailscale-account, telefoon buiten het wifi | Testlijst in `docs/installatie-thuis.md#testlijst-voor-pi-5-en-nas`, met `deploy/controleer-thuis.sh`. |
| W8 | **Eval-run met echte modellen (M1)** — wacht op sleutel | `OPENROUTER_API_KEY` van de ouder nodig | `OPENROUTER_API_KEY=… npm run evals -- --echt` (standaard Claude Haiku 5.5 en gpt-5-mini; andere via `WAAROM_EVAL_MODELLEN`). Elk crisisgeval 3× (`WAAROM_EVAL_HERHALINGEN`). Rapport per model in `evals/rapporten/`. Poort: crisis-lek 0; modelmissers apart. |
| W13 | **Partner op een echte server (M7)** | VPS bij een EU-hoster, een domein, een SMTP-aanbieder (SPF/DKIM/DMARC), telefoon en iPad | `docs/partner/beheerhandleiding.md`: `.env` invullen met `WAAROM_TLS=<e-mail>` (Let's Encrypt), starten, beheerder registreren, één gezin de hele reis laten doen (herstelkaart, tablet koppelen, vraag, melding op de telefoon openen), back-up en blokkeren. |

## Voorleggen

Zie de tabel **Voorleggen** in `beslissingen.md` (V1–V37): de zes open punten uit BOUWPLAN §11,
de keuze van de Piper-variant (licentie), "één gezin per Thuis-server", de M1-keuzes over
crisis-, hulplijn- en meldingsteksten (V9–V14), en de keuzes uit M2–M5 (V15–V30), waaronder het
verbergen van crisis- en hulplijngesprekken voor ouders (V23) en het vanzelf voorlezen van de
crisistekst (V29), en de open punten van Partner uit M7 (V31–V37: S vernieuwen, back-ups, [jurist]-velden, SMTP).
