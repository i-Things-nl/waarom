# Security-review Waarom Thuis (v0.1, M6)

Basis: `main` d24ae0a (M0–M5). Geschreven door review-r2, op basis van de reviews van elke mijlpaal (eigen
probes tegen de echte app, een echte Docker-proef in M5) en een nieuwe controle voor dit document. Dit is
een eerlijk overzicht, geen keurmerk: het zegt wat beschermd is, hoe, of het getest is, en wat bewust niet.

## 1. Wat we beschermen

1. **Wat een kind vraagt en hoort.** Gesprekken, en vooral crisis- en hulplijnbeurten (die ziet een ouder nooit).
2. **De toegang tot het gezin.** Wie beheerder is, wie wat mag zien (beheerder, ouder, verzorger).
3. **De AI-sleutel en het geld van de ouder** (OpenRouter-tegoed, budgetten).
4. **De installatie zelf.** Niemand anders mag de eerste beheerder worden.

## 2. Dreigingen en maatregelen

Legenda: **T** = er is een automatische test; **P** = met een eigen probe bewezen in een review;
**–** = alleen ontwerp/code gelezen.

### 2.1 Buitenstaander via internet (het Funnel-adres)

Het ts.net-adres staat in het openbare certificatenregister (CT-log): iedereen kan het vinden.

| Maatregel | Waar | Bewijs |
|---|---|---|
| Elk verzoek dat niet via tailscaled met het vastgestelde adres binnenkomt, is `extern` en wordt geweigerd | `server/src/thuis/herkomst.ts:63-70`, poort in `server/src/app.ts:134` | T (`m5-wizard.test.ts`), P |
| De eerste beheerder maken kan alleen met de installatiecode (40 bits, 10 pogingen per kwartier per client); de code vervalt bij de eerste beheerder | `server/src/routes/auth.ts:72`, `server/src/auth/tokens.ts` | T, P |
| Na terugzetten bestaat die route niet meer (409); binnenkomen kan alleen met de herstelkaart (160 bits, Argon2id) | `server/src/routes/wizard.ts` (`naTerugzetten`), `auth.ts:224` | T, P |
| Body-limiet vóór de auth (64 KB; spraak 1,5 MB), ook bij chunked | `server/src/app.ts:154-155` | T, P |
| Rate limits per client, met het echte clientadres uit X-Forwarded-For alleen van een vertrouwde proxy (IPv6 per /64) | `server/src/auth/client.ts:31-50` | T, P |
| Strenge CSP (`script-src 'self'`, `frame-ancestors 'none'`, geen inline scripts), HSTS, `referrer-policy: no-referrer`; cookies `HttpOnly`, `SameSite=Strict`, `Secure` en `__Host-` op https | `server/src/app.ts:99-118`, `server/src/auth/sessie.ts:58` | T, – |
| Passkeys (WebAuthn) voor ouders; apparaattokens van 256 bits voor tablets, alleen als hash bewaard | `server/src/auth/tokens.ts:8` | T |
| De productiebundel bevat geen nep-API (geen nep-dashboard via een link) en `WAAROM_NEP_AI` weigert in productie | `web/vite.config.ts:14`, `server/src/config.ts:148` | T (`productiebundel.test.ts`, `config.test.ts`) |

### 2.2 Iemand op het thuisnetwerk (LAN)

Het LAN is het slot tijdens de installatie: wie daar zit, ziet de installatiecode. Daarna krijgt het LAN alleen
een doorverwijzing.

| Maatregel | Waar | Bewijs |
|---|---|---|
| `lan` = privé-socketadres **én** een Host die alleen thuis bestaat (IP, één label, `.local`/`.lan`/`.home.arpa`/`.internal`): geen DNS-rebinding | `server/src/thuis/herkomst.ts:70` | T, P |
| Van tailscaled (127.0.0.1) is een verzoek nooit `lan` | `herkomst.ts:63` | T, P |
| Poort alleen op IPv4 (voor IPv6 zou de docker-proxy elke client als 172.x laten lijken) | `docker-compose.yml:67` | T (`m5-compose.test.ts`), P (echte Docker) |
| Na "klaar": alleen een doorverwijzing; ook na een herstart (de stand staat in `installatie.json`) | `server/src/app.ts:134-150` | T, P |
| CSRF voor de wizard: Origin moet gelijk zijn aan het adres, alleen JSON | `server/src/routes/wizard.ts` (middleware) | T |

### 2.3 Huisgenoot of ouder als dader

| Maatregel | Waar | Bewijs |
|---|---|---|
| Crisis- en hulplijnbeurten (en wat erna komt in dat gesprek) zijn voor ouders onzichtbaar: in elke ouderweergave en in de export | `server/src/opslag/m4-sqlite.ts:39` e.v. (`verborgen = 0`), `server/src/routes/kind.ts:461` | T (`m4-verborgen.test.ts`), P |
| Een zorgmelding bij crisis zegt alleen "zorgsignaal", nooit de categorie; push en mail hebben een vaste tekst zonder inhoud, nooit naar de verzorger | `server/src/meldingen/bezorging.ts:3` | T |
| Rollen: verzorger nooit inhoud, geen meldingen, gefilterd logboek | `server/src/routes/ouder.ts:114-115` (`vereisRol`) | T, P |
| 9–12: het hele gesprek alleen als het kind het deelde (de server is bron van waarheid) | `server/src/routes/ouder-dashboard.ts` (`magHeelGesprek`) | T, P |
| De back-up opent alleen met de kaart van een beheerder of ouder, nooit van een verzorger | `server/src/opslag/herstelkaart-sqlite.ts:46` | T, P |

**Grens:** een huisgenoot met fysieke toegang tot de computer (de SD-kaart of de schijf) heeft `/data/secret`
en de database, en kan dus alles lezen (zie 3).

### 2.4 Gestolen tablet of telefoon

- **Tablet:** de ouder trekt hem in; het token werkt meteen niet meer (403, en de app wist het token).
  Gesprekken staan in Thuis op de server, niet op de tablet. **Niet:** het apparaattoken heeft geen maximale
  levensduur (zie 4).
- **Telefoon:** passkey plus het toestelslot. Sessies zijn in te trekken vanaf een ander apparaat. Gesprekken
  staan niet op de telefoon.

### 2.5 Een databaselek of een gestolen back-up

| Maatregel | Waar | Bewijs |
|---|---|---|
| Gesprekken versleuteld (AES-256-GCM, willekeurige IV, AAD gezin/gesprek/rol) met een gezinssleutel, die is ingepakt met een HKDF-subsleutel van de serversleutel | `server/src/kluis.ts:20`, `server/src/opslag/gezinssleutel.ts` | T, P (platte tekst niet in DB of WAL) |
| Wissen is echt weg: `secure_delete` + `wal_checkpoint(TRUNCATE)` | `server/src/opslag/sqlite.ts:91,132,216` | T, P |
| Back-up: versleuteld met een subsleutel; de serversleutel alleen in wikkels per herstelkaart; tijdstip in de AAD (geen rollback); gecontroleerd vóór de rename; "gezin verwijderen" wist de back-ups | `server/src/backup/backup.ts:152`, `server/src/routes/ouder-instellingen.ts` | T (`m5-backup-schrijven.test.ts`), P |
| AI-sleutel versleuteld met een eigen HKDF-subsleutel | `server/src/ai/koppeling.ts` | T |
| Geen inhoud in logs: de logger kan by design geen inhoud loggen | `server/src/logger.ts` | T (`logger.test.ts`, `pii.test.ts`), P |

### 2.6 AI-aanbieder

`provider: { zdr: true, data_collection: "deny", allow_fallbacks: false }` op elke aanroep, ook spraak
(`server/src/ai/openai-adapter.ts:6`, `server/src/ai/stt.ts:58`). De ouder koppelt een eigen OpenRouter-account
(OAuth PKCE), dus het tegoed en het contract zijn van de ouder. **Niet te controleren door ons:** of een aanbieder
zich aan "zero data retention" houdt. Dat staat in de privacyverklaring.

### 2.7 Push en e-mail

Alleen naar bekende pushdiensten (https, poort 443, geen IP-adressen): geen SSRF
(`server/src/routes/ouder-meldingen.ts:42`, T `m4-push-ssrf.test.ts`). De "test meldingen"-knop is begrensd. Er
staat geen inhoud en geen token in een URL.

### 2.8 Kwaadwillende afhankelijkheid (supply chain)

- **npm:** `npm audit --omit=dev` op d24ae0a: **0 kwetsbaarheden** (4 december 2026). De runtime heeft vijf
  directe afhankelijkheden met **exacte** versies (`hono` 4.13.23, `@hono/node-server` 2.1.11,
  `@simplewebauthn/server` 14.1.0, `nodemailer` 10.6.3, `web-push` 4.0.0), plus een lockfile en
  `npm ci --ignore-scripts` (geen install-scripts) in de image.
- **Piper:** een vaste release met een sha256 per bestand per architectuur, gecontroleerd vóór het schrijven
  (`deploy/piper/haal.mjs:30`). T (`docker-bouwstage.test.ts`).
- **Tailscale:** `tailscale/tailscale:v1.104.7`, een vaste tag (geen `stable`), maar **niet** op digest.
- **Basisimage:** `node:24-slim`, een **zwevende tag** (`deploy/Dockerfile:5`). Zie het advies in 5.

### 2.9 De container zelf

De server draait als `node` (geen root), `read_only`, `cap_drop: ALL`, `no-new-privileges`, zonder eigen poort.
`/data` heeft rechten 700 en `secret` 600. Tailscale draait in userspace (geen tun, geen NET_ADMIN), de
serve-map alleen-lezen. De server leest de LocalAPI alleen (uid 1000).
(`docker-compose.yml:42-110`, `deploy/Dockerfile:63-64`; T `m5-compose.test.ts`.)

## 3. Bewust niet beschermd

- **De serversleutel staat naast de database** (`/data/secret`). De versleuteling helpt tegen een gelekte
  database of back-up zonder `/data`, niet tegen wie de draaiende computer of de hele datamap heeft.
- **Fysieke toegang** tot de computer (SD-kaart, schijf) geeft alles.
- **Vertrouwen in de JavaScript:** de server levert de app. Wie de server of de image kan aanpassen, kan de app
  laten doen wat hij wil. De CSP beschermt tegen injectie van buitenaf, niet tegen de eigenaar.
- **Wie de herstelkaart én een back-up heeft**, kan alles lezen, ook wat het kind niet deelde. Dat staat in de
  privacyverklaring.
- **Wat de server op het moment zelf ziet:** elke vraag en het antwoord (om te kunnen filteren) en de
  verkeersgegevens (wanneer en hoe vaak).
- **Een gewiste regel in een oudere back-up** blijft tot die back-up is opgeruimd (standaard 14 dagen).

## 4. Openstaande punten (uit eerdere reviews, nog niet gedaan)

| # | Punt | Waar | Risico in Thuis | Wanneer |
|---|---|---|---|---|
| O1 | Basisimage en Tailscale niet op digest | `deploy/Dockerfile:5`, `docker-compose.yml:42` | Supply chain: de tag kan veranderen | **Vóór de proef** (klein; QA, zie 5) |
| O2 | Herstel-rem houdt een globaal plafond (100 per kwartier). Via Funnel kan iedereen dat vullen, zodat een ouder die zijn passkey kwijt is zolang niet kan herstellen. Zonder plafond kost elke poging een synchrone Argon2 (CPU op een Pi). | `server/src/routes/auth.ts:68` | Laag (gerichte aanval, tijdelijk) | Later. Advies: de herstelcode is 160 bits willekeur, dus een SHA-256-vergelijking volstaat (zoals de installatiecode). Oude Argon2-hashes blijven geldig, het globale plafond kan weg. |
| O3 | Apparaattoken zonder maximale levensduur: een vergeten oude tablet houdt toegang tot hij wordt ingetrokken | `server/src/auth/tokens.ts`, apparaat-tabel | Laag | Later (M7): bijvoorbeeld 1 jaar met stille vernieuwing |
| O4 | Piper: één proces per stem, een wachtrij zonder grens, de time-out telt vanaf het in de rij zetten | `server/src/spraak/piper.ts:59,117-128` | Laag in Thuis (één gezin); in Partner wel | Vóór Partner (M7): max. 1–2 lopende zinnen per tablet, een globale rijgrens (503), de timer pas bij de beurt |
| O5 | Zonder login lekt een beetje stand: `/api/gezondheid` zegt `backup: ok/uit/probleem`; de wizardstand op het veilige adres zegt hoe de beheerder inlogt | `server/src/app.ts` (gezondheid), `routes/wizard.ts` (`/stand`) | Heel laag | Later |
| O6 | Geen updateroutine: niets meldt een kwetsbaarheid in een vastgezette versie | – | Laag nu, groeit met de tijd | Later: maandelijks `npm audit --omit=dev` en een nieuwe digest, als vaste stap in de release |

## 5. Advies: basisimages op digest (O1, voor QA)

1. Haal de **index-digest** (multi-arch: amd64 en arm64) op:
   `docker buildx imagetools inspect node:24-slim` of `crane digest node:24-slim`.
   Kandidaat (lokaal binnengehaald op 1 december 2026, Node 24.23.0):
   `sha256:f3690d9da7fcdea20facb2f14f08cbd0f6e442164d8b4bae44f11e850597b48f`. **Controleer** dat dit de
   index is (met `linux/arm64/v8` erin) en niet één platform.
2. `deploy/Dockerfile:5`: `ARG NODE_IMAGE=node:24-slim@sha256:<index-digest>` (de tag blijft leesbaar staan; de
   digest wint).
3. `docker-compose.yml:42`: `image: tailscale/tailscale:v1.104.7@sha256:<index-digest>`, op dezelfde manier.
4. Breid `server/test/m5-compose.test.ts` (Tailscale) en `server/test/docker-bouwstage.test.ts` (Dockerfile)
   uit: het image moet `@sha256:` met 64 hex-tekens hebben.
5. Bouw de image opnieuw op amd64 en, als dat lukt, op een Pi (arm64). Draai `deploy/controleer-thuis.sh na-start`.
6. Zet in `docs/beslissingen.md` bij "Regels voor later" dat het gedaan is, en dat een update = nieuwe digest
   + `npm audit` + de testlijst.

## 6. Conclusie

Voor een proef met Thuis-gezinnen is de beveiliging in orde. Alle blokkers uit de reviews van M0–M5 zijn opgelost
en getest. Vóór de proef moet alleen **O1** (de digests) nog. O2–O6 zijn laag in Thuis en staan voor later; O4
moet vóór Partner.
