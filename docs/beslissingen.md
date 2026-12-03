# Beslissingen

Keuzes die het bouwteam maakte waar `BOUWPLAN.md` ruimte liet of waar we afwijken. Per keuze: wat,
waarom en het alternatief. Open vragen voor de persoon staan onderaan onder **Voorleggen**.

## M0 Fundament (3 december 2026)

### Monorepo met npm workspaces
- **Wat:** npm workspaces (`server`, `web`); `prompts/`, `evals/`, `deploy/` en `docs/` zijn
  gewone mappen.
- **Waarom:** npm zit bij Node 24, dus geen extra gereedschap op de bouwmachine of in het image.
- **Alternatief:** pnpm (sneller, strengere afhankelijkheden). Kan later zonder codewijziging.

### SQLite via `node:sqlite` in plaats van `better-sqlite3`
- **Wat:** de ingebouwde SQLite-module van Node 24 (SQLite 3.53).
- **Waarom:** geen native module, dus het image bouwt voor arm64 zonder compiler of emulatie, en er
  is één afhankelijkheid minder. Node 24.21 geeft er geen waarschuwing meer bij.
- **Alternatief:** `better-sqlite3` (bekender, iets sneller). Alle SQL zit achter de
  opslaginterface (`server/src/opslag/`), dus wisselen raakt alleen die map.

### TypeScript 6.0 in plaats van 7
- **Wat:** TypeScript 6.0.3.
- **Waarom:** typescript-eslint ondersteunt nog geen TypeScript 7 (`<6.1.0`).
- **Alternatief:** TypeScript 7 zodra typescript-eslint het ondersteunt.

### Twee modi vanaf dag één
- **Wat:** `WAAROM_MODUS=thuis|partner` is verplicht; zonder of met een andere waarde start de
  server niet. Er is bewust **geen standaardmodus**, ook niet in het image.
- **Opslag achter een interface** (`Opslag` → `voorGezin(gezinId)` → `kinderen`, `gesprekken`).
  Gezinsgegevens zijn alleen bereikbaar via één gezin; elke query filtert op `gezin_id`.
- **Database dwingt de scheiding ook af:** verwijzingen lopen via samengestelde sleutels
  `(id, gezin_id)`, zodat bijvoorbeeld een melding van gezin A niet naar een kind van gezin B kan
  wijzen. Getest in `server/test/opslag.test.ts`.
- **Partner heeft geen gesprekstabellen:** migraties staan in `gemeen/`, `thuis/` en `partner/`.
  De tabellen `gesprek` en `bericht` bestaan alleen in Thuis. Een partnerdatabase kan dus
  technisch geen gespreksinhoud bevatten (voorbereiding op de DB-scan van M7).
- **Modus vastgelegd in de database:** bij de eerste start komt de modus in de tabel `meta`.
  Start dezelfde data later in de andere modus, dan weigert de server, vóór er iets gemigreerd
  wordt.
- **Thuis = precies één gezin per server** (strengere keuze). Het datamodel kan meer aan; een
  tweede gezin aanmaken in Thuis wordt geweigerd.

### Serversleutel `/data/secret`
- **Wat:** 32 willekeurige bytes, aangemaakt met `O_EXCL` en rechten 600; nooit overschreven.
- **Strengere keuze:** is het bestand te ruim leesbaar, een symbolische link of de verkeerde
  lengte, dan **start de server niet** en legt uit wat te doen. We zetten de rechten niet stilletjes
  goed: een sleutel die voor anderen leesbaar was, moet de beheerder zelf beoordelen.
- **umask 077** voor het hele serverproces: database, WAL-bestanden en later back-ups zijn alleen
  leesbaar voor de servergebruiker.
- **Lezen zonder verwisselrisico** (nawerk na review): de sleutel wordt geopend met
  `O_RDONLY | O_NOFOLLOW`, en controle (`fstat`) en lezen gebeuren op dezelfde bestandsdescriptor.
  Na aanmaken volgt `fsync`, zodat een stroomstoring geen leeg sleutelbestand achterlaat.
- **Datamap en database ook controleren:** heeft de datamap meer dan 700 of hebben
  `waarom.db`, `-wal` of `-shm` meer dan 600 (bijvoorbeeld na het terugzetten van een back-up),
  dan start de server niet en noemt hij het `chmod`-commando.

### Logger zonder inhoud
- **Wat:** eigen JSON-logger (`server/src/logger.ts`). Velden mogen alleen korte primitieve
  waarden zijn (geen objecten), en worden afgekapt op 200 tekens. Het request-log bevat methode,
  het **routepatroon** (bijvoorbeeld `/ouder/login/:token`, nooit het ruwe pad), status en duur;
  nooit body, headers, cookies of querystring. Foutmeldingen worden alleen met hun type gelogd,
  niet met de tekst.
- **Fouten buiten een verzoek** (`uncaughtException`, `unhandledRejection`): alleen het soort
  fout wordt gelogd, daarna stopt de server (fail-closed; Docker start hem opnieuw). Zonder dit
  vangnet zou Node de volledige melding en stack naar `docker logs` schrijven. Bij een mislukte
  start tonen we alleen onze eigen meldingen volledig (configuratie, sleutel, database).
- **AI- en HTTP-clients** zetten nooit de response-body of het verzoek in een foutmelding: een
  aanbieder kan daarin delen van de vraag terugsturen. Dat geldt ook voor de spikescripts, omdat
  dat patroon anders wordt overgenomen.
- **ESLint** verbiedt `console` in `server/src`, zodat alles via de logger loopt.
- De Docker-healthcheck wordt alleen op debugniveau gelogd.
- **Waarom:** voorbereiding op de log-scan-test van M7; de AI-sleutel en gesprekken mogen nooit in
  logs komen (BOUWPLAN §1.2).

### HTTP-beveiliging
- Strikte Content-Security-Policy (`default-src 'self'`, geen externe scripts), `no-referrer`,
  `frame-ancestors 'none'`; Permissions-Policy staat microfoon (kind-app) en camera (QR-code
  scannen bij koppelen, M2/M7) alleen voor de eigen site toe. API-antwoorden krijgen
  `Cache-Control: no-store`.
- `/api/gezondheid` geeft alleen status en modus, **geen versienummer** zonder login (geen
  fingerprinting). Het versienummer komt in de ouderomgeving.
- `/` stuurt door naar `/ouder/` tot de installatiewizard er is (M5).
- `/beheer/` (partnerbeheer, M7) bestaat alleen in partnermodus; in Thuis geeft het 404.

### Docker
- **Basisimage `node:24-slim`** (Debian, glibc): Piper-binaries vragen glibc, dus geen Alpine.
- Draait als gebruiker `node` (uid 1000), niet als root. `/data` heeft rechten 700.
- Compose (Thuis) draait de container **read-only**, met `cap_drop: ALL` en
  `no-new-privileges`. Getest: de server werkt zo (zie `voortgang.md`).
- Projectnaam staat vast op `waarom` (`name: waarom` in `docker-compose.yml`), image
  `waarom-server:dev`.
- Geen telemetrie: de npm-updatecheck staat uit in het image; de server belt nergens heen.
- **arm64 nog niet gebouwd:** op de bouwmachine ontbreekt `docker buildx` (zie Wacht op ouder in
  `voortgang.md`). Het image heeft geen native modules, dus arm64 hoort zonder aanpassing te bouwen.

### Piper nog niet in het image
- **Wat:** `/opt/piper` staat klaar (leeg, met README), en `WAAROM_PIPER_MAP` wijst ernaar.
  Piper en de stemmen downloadt spike (d).
- **Waarom:** het image is nu 336 MB; Piper met twee stemmen voegt ± 150 MB toe, terwijl de server
  in M0 nog geen spraak maakt. Bovendien moet eerst de Piper-variant gekozen worden (zie
  Voorleggen).
- **Wanneer wel:** in M3 (spraak heen en terug), met de stem die uit de luistertest komt.

### Playwright in Chromium met iPad-viewport
- **Wat:** de rooktest draait in Chromium met de afmetingen en aanraking van een iPad (gen 7).
- **Waarom:** WebKit (dichter bij Safari) heeft op de bouwmachine de systeembibliotheek
  `libavif16` nodig, en die vraagt `sudo`. Zie Wacht op ouder.
- **Alternatief:** WebKit zodra `libavif16` er is: in `playwright.config.ts` `browserName`
  weghalen, dan gebruikt het iPad-profiel WebKit.

### Kind-app en ouder-app in M0 alleen als skelet
- Aparte entrypoints `web/kind/`, `web/ouder/` en `web/beheer/`, elk een eigen pagina. De kind-app
  heeft al het vaste label "computer". Vormgeving en thema komen van dev-design (`web/thema/`) en
  worden in M3/M4 gebouwd.

## Regels voor later (uit de review van M0, 3 december 2026)

Vastgelegd na de security-review (review-r2) en QA van M0. Ze gelden vanaf de genoemde mijlpaal.

| Regel | Waarom | Vanaf |
|---|---|---|
| Een `GezinId` ontstaat **alleen in de auth-middleware** (uit de sessie van de ouder of het apparaattoken), nooit uit een request-parameter. `voorGezin` (of de auth-laag) weigert een **geblokkeerd gezin**, met een test. Overweeg een lintregel op `as GezinId` buiten `opslag/` en `auth/`. | `voorGezin` geeft scheiding, geen autorisatie: elke string kan als `GezinId` worden gecast, en een geblokkeerd gezin heeft nu nog gewoon toegang. Anders is "gezin blokkeren" in het beheerscherm alleen cosmetisch. | M2, M7 |
| **Tokens nooit in het pad** van een URL (QR-koppeling, uitnodiging, magic link): alleen in de POST-body of het `#fragment`. | Paden komen in logs, proxy-logs en browsergeschiedenis. Het request-log logt al alleen het routepatroon, maar een reverse proxy doet dat niet. Neem dit op in de log-scan-test van M7. | M2, M7 |
| Compose publiceert op **`127.0.0.1:8080`** zodra HTTPS via Tailscale loopt. | `"8080:8080"` bindt op alle interfaces, en Docker omzeilt ufw. Met ouder-login en gesprekken gaat dat anders onversleuteld over het LAN. | M5 |
| Registratie en magic-link-aanvraag geven **altijd hetzelfde antwoord** ("Als dit adres bekend is, ontvang je een link"). | `ouder.email` is uniek over alle gezinnen. Een andere foutmelding verraadt dat een adres bij een gezin op die partnerserver hoort. | M7 |
| De **categorie van een melding** is gevoelig (bijv. "zelfbeschadiging" bij een kind). Opnemen als **[jurist]**-punt in de model-DPIA, en overwegen de categorie mee in de sealed box te zetten (alleen de ernst leesbaar). | De opdracht staat "meldingsmetadata zonder inhoud" toe, maar de categorie zegt veel. | M7 |
| Na wissen (bewaartermijnen, verwijderknop kind, gezin verwijderen) **`PRAGMA wal_checkpoint(TRUNCATE)`** draaien. | Met `secure_delete` worden gewiste pagina's overschreven, maar kopieën kunnen tot de volgende checkpoint in `waarom.db-wal` blijven staan. | M4, M7 |
| Overweeg het basisimage bij releases **op digest vast te zetten**. | Supply chain: `node:24-slim` verandert onder dezelfde tag. | M6 |
| De beheer-bundle staat ook in het Thuis-image (via `/assets/`). Zo houden: **geen geheimen of beheerlogica in clientcode**; alle controles in de server. | `/beheer/` geeft in Thuis 404, maar de JavaScript ervan is bereikbaar. | altijd |

## Voorleggen

Open beslissingen die de persoon neemt. Tot dan geldt de strengere of standaardkeuze.

| # | Vraag | Nu gekozen (voorlopig) |
|---|---|---|
| V1 | BOUWPLAN §11.1: mogen kinderen onder 13 zelfstandig, of 9–12 alleen "in de woonkamer"? | 3–6 alleen samen, rest zelfstandig binnen tijden |
| V2 | BOUWPLAN §11.2: vrije velden in de gezinslaag voor iedereen of alleen onder "Geavanceerd"? | nog niet gebouwd (M4) |
| V3 | BOUWPLAN §11.3: zorgmeldingsregels voorleggen aan Kindertelefoon/113 | categorieën worden configureerbaar (M4) |
| V4 | BOUWPLAN §11.4 **[jurist]**: huishoudelijke uitzondering Thuis, updatecheck, standaardinstructies, gescheiden ouders | updatecheck nog niet gebouwd |
| V5 | BOUWPLAN §11.5: welke betaalde TTS-optie | alleen Piper |
| V6 | BOUWPLAN §11.6: hosting van de Git-repo en naam van de organisatie | geen remote, alleen lokale commits |
| V7 | **Welke Piper-variant?** `rhasspy/piper` (MIT, losse binary, gearchiveerd sinds 2025, laatste release 2023) of opvolger `OHF-Voice/piper1-gpl` (onderhouden, maar **GPL-3** en Python). GPL staat op de compatibiliteitslijst van de EUPL, maar meeleveren in hetzelfde image vraagt een korte toets **[jurist]**. | spike (d) gebruikt `rhasspy/piper` 2023.11.14-2; nog niets in het image |
| V8 | **Thuis: één gezin per server.** Akkoord, of moeten bijvoorbeeld twee gescheiden ouders met elk een eigen huishouden één Thuis-server kunnen delen? | één gezin; meerdere ouders binnen dat gezin kan (M2) |
