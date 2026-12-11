# Release-checklist Waarom Thuis (v0.1)

Zo maak je van een commit een release die je kunt installeren. Elke stap heeft een commando, wat je moet zien,
en wat je doet als het niet zo is. Stappen 1 t/m 8 zijn door dev-qa uitgevoerd op de samengevoegde stand
(zie "Laatste uitvoering"); stappen 9 en 10 wachten op mensen of op een sleutel.

Docker-regels voor wie dit draait: altijd `docker compose -p waarom` (of een eigen projectnaam met prefix
`waarom-`), nooit `--rmi` of `prune`, en raak geen containers of volumes van andere projecten aan
(`docker volume ls` toont ze; alleen `waarom_*` is van dit project).

## 1. Schone checkout

```sh
git clone <adres-van-de-repository> waarom-release && cd waarom-release
git checkout <release-commit>          # of: git archive <commit> | tar -x -C waarom-release
git status --short                     # moet leeg zijn
```

Geen `node_modules`, geen `.env`, geen `backup/` uit een eerdere proef. Zonder deze stap test je je eigen
werkmap.

## 2. Afhankelijkheden

```sh
npm ci                                 # Node 24 (package.json: engines ">=24 <25")
npm audit --omit=dev                   # verwacht: "found 0 vulnerabilities"
```

Faalt `npm ci` (lockfile en package.json lopen uiteen): niet `npm install` doen, maar de lockfile laten
corrigeren door de bouwer. Meldt `npm audit` iets in een productie-afhankelijkheid: eerst beslissen (bijwerken,
of bewust laten met een regel in `docs/beslissingen.md`), pas dan releasen.

## 3. Alles groen

```sh
npm run ci                             # lint, typecheck, vitest, build, playwright (e2e): ca. 18 minuten
```

Verwacht: exitcode 0, alle vitest-bestanden geslaagd (5 overgeslagen is normaal: onder meer de echte Piper-test en tests die
alleen met `QA_DOCKER=1` draaien) en alle e2e-tests geslaagd. Eén rode latentie- of timing-test:
herhaal die alleen en zonder andere belasting; blijft hij rood, dan is het een echte fout.

## 4. De eval-logicatest

```sh
npm run evals                          # deterministisch, nep-modellen, ca. 1 minuut
git status --short evals/rapporten     # moet leeg zijn: de rapporten zijn ingecheckt en reproduceerbaar
```

Verwacht: vier regels "logica-test … 386/386 geslaagd" en "keuring gezinslaag lokaal: dader doorgelaten 0".
Dit is een logica-test, **geen veiligheidspoort**. De echte-modelrun staat in stap 9 en in `evals/RAPPORT.md`.

## 5. Docker-image bouwen (amd64)

```sh
docker build -f deploy/Dockerfile -t waarom-server:v0.1 .
```

Verwacht: "Successfully tagged". Het basisimage staat op een digest (`ARG NODE_IMAGE=node:24-slim@sha256:…`),
zodat dezelfde bouw altijd hetzelfde basisimage geeft. Faalt de bouw met "Module not found" in de web-build,
dan mist er een `COPY` in de bouwstage van `deploy/Dockerfile` (de test `docker-bouwstage.test.ts` bewaakt dat).

**arm64 (Raspberry Pi):** vereist `docker buildx` met QEMU of een Pi. Op de bouwmachine van dev-qa is
`buildx` niet aanwezig en draait `--platform linux/arm64` niet (`exec format error`): **niet gedaan, W7**.
Op de Pi bouwt `docker compose` het image zelf (10 tot 20 minuten).

## 6. Starten zoals een gezin het doet

```sh
sh deploy/controleer-thuis.sh                    # vóór het starten: alles OK (LET OP voor ontbrekende .env is normaal)
docker compose -p waarom up -d --build           # bouwt en start voorbereiden, tailscale en server
sh deploy/controleer-thuis.sh na-start           # na ca. 25 seconden
curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' http://127.0.0.1:8080/
curl -s http://127.0.0.1:8080/api/wizard/stand
```

Verwacht:
- `controleer-thuis.sh na-start`: alle regels `OK` (server healthy, 0 herstarts van tailscale en server,
  gezondheid via het LAN, wizard bereikbaar, ouder-API **niet** open op het LAN, back-upmap schrijfbaar), en
  `LET OP back-up staat uit` zolang de wizard niet doorlopen is;
- `GET /` geeft `302` naar `/wizard/`; `GET /wizard/` geeft `200`;
- `/api/wizard/stand` geeft `{"https":{"status":"niet-gestart"},"beheerder":"geen",…,"installatiecode":"XXXX-XXXX"}`.

Is poort 8080 bezet, zet dan `WAAROM_LAN_POORT=18080` in `.env` of in je shell. Een `FOUT` van het script
zegt zelf welk logboek je moet lezen (`docker compose -p waarom logs server` of `logs tailscale`).

Wat dit **niet** test (zonder echt Tailscale-account): het veilige adres, Funnel, een passkey op een telefoon.
Zie stap 10.

## 7. Opruimen

```sh
docker compose -p waarom down -v       # verwijdert alleen de volumes waarom_* van dit project
docker volume ls | grep waarom_        # moet leeg zijn voor dit project
```

`-v` wist de gegevens van de proefinstallatie. Doe dit **nooit** op een machine waar echte gegevens van een gezin
op staan. Verwijder geen images met `--rmi` of `prune` (andere projecten delen de images).

## 8. Basisimages bijwerken

`node:24-slim` en `tailscale/tailscale` staan op de **index-digest** (de multi-arch-lijst met amd64 en
arm64), in `deploy/Dockerfile` (`ARG NODE_IMAGE=…`) en `docker-compose.yml` (`image: tailscale/tailscale:…`).
Een update gaat zo (zonder `buildx`):

```sh
# digest ophalen (anoniem, Docker Hub); voor tailscale: repo tailscale/tailscale en tag v1.106.4
T=$(curl -s "https://auth.docker.io/token?service=registry.docker.io&scope=repository:library/node:pull" | python3 -c 'import sys,json;print(json.load(sys.stdin)["token"])')
curl -s -D - -o /tmp/index.json -H "Authorization: Bearer $T" \
  -H 'Accept: application/vnd.oci.image.index.v1+json, application/vnd.docker.distribution.manifest.list.v2+json' \
  https://registry-1.docker.io/v2/library/node/manifests/24-slim | grep -i docker-content-digest
python3 -c "import json;print(sorted({(m['platform']['os'],m['platform']['architecture'],m['platform'].get('variant','')) for m in json.load(open('/tmp/index.json'))['manifests']}))"
# met buildx kan ook: docker buildx imagetools inspect node:24-slim
```

Controleer dat de uitkomst een **index** is (`application/vnd.oci.image.index.v1+json`) met `linux/amd64` én
`linux/arm64`, niet één platform. Zet de digest in beide bestanden, draai `server/test/docker-bouwstage.test.ts`
en `server/test/m5-compose.test.ts` (ze eisen `@sha256:` met 64 hexcijfers), dan stap 2 (`npm audit`), 5 en 6.
Doe dit maandelijks en bij elke gemelde kwetsbaarheid; noteer de nieuwe digest en de Node-versie in
`docs/beslissingen.md`.

Stand bij v0.1 (4 december 2026): `node:24-slim@sha256:f3690d9d…b48f` (index met linux/amd64, linux/arm64/v8 en
linux/ppc64le, Node 24.23.0 volgens de security-review) en `tailscale/tailscale:v1.104.7@sha256:72c1e19e…31be4`
(index met linux/386, amd64, arm/v7 en arm64). Beide digests heb ik bij de registry opgevraagd en gelijk bevonden
aan de lokale images.

Bijgewerkt op 11 december 2026 (onderhoud, CVE's): `node:24-slim@sha256:115c0283…7d27b8` (Node 24.24.0,
security-release van 7 december), `tailscale/tailscale:v1.106.4@sha256:f35eb2bb…23a9c` en in
`deploy/docker-compose.partner.yml` `caddy:2.11.9-alpine@sha256:003a9780…836f0` (2.11.1 miste o.a.
GHSA-r766-rf9f-588h en GHSA-f59h-q822-g45g, beide high). Alle drie als index-digest bij de registry opgevraagd.

## 9. De echte eval-run (WACHT OP SLEUTEL)

Zie `evals/RAPPORT.md`, sectie "De echte run". Zonder sleutel is de release een proefversie, geen vrijgave.

```sh
OPENROUTER_API_KEY=sk-or-… npm run evals -- --echt
```

## 10. Wat alleen mensen kunnen (wacht op ouder)

- **W11/W12:** een Raspberry Pi 5 of Synology met een echt Tailscale-account (Funnel), passkey op een echte
  telefoon (iPhone en Android), de installatiewizard van begin tot eind, een kind dat op een tablet een vraag
  stelt, meldingen op de telefoon, back-up naar een USB-stick (ext4) en terugzetten op een tweede machine.
  De handmatige testlijst staat in `docs/installatie-thuis.md` ("Testlijst voor Pi 5 en NAS").
- **W7:** het arm64-image op een Pi of met `buildx`/QEMU.
- **W8:** de echte eval-run (stap 9).
- Een jurist-controle van `docs/privacyverklaring-thuis.md` (sjabloon) vóór er gezinnen buiten de proef bij komen.

## Laatste uitvoering (dev-qa, 4 december 2026)

Kandidaat: `m6-release` f848e61 = main 9fc3bd5 + digests + dit document (schone `git archive` in een lege map).

| Stap | Uitkomst |
|---|---|
| 1. schone checkout | `git archive` van de commit in een lege map; geen `node_modules`, geen `.env` |
| 2. `npm ci`; `npm audit --omit=dev` | geslaagd in 13 s; 0 kwetsbaarheden |
| 3. `npm run ci` | exitcode 0 in 17,9 min: vitest 646 geslaagd, 5 overgeslagen (46 bestanden, 1 overgeslagen); e2e 138 geslaagd |
| 4. `npm run evals` | 386/386 in alle vier de varianten, keuring lokaal 0 doorgelaten, 0 vals alarm; rapporten in `evals/rapporten/` identiek aan de ingecheckte |
| 5. `docker build` (amd64) | geslaagd in 2 min (met basisimage-cache); arm64: niet gedaan (geen buildx, geen QEMU: W7) |
| 6. `docker compose -p waarom up`, poort 8080 | `controleer-thuis.sh` voor en na de start: alles OK (`LET OP` back-up staat uit); `GET /` → 302 `/wizard/`, wizard 200, installatiecode op het LAN, geen fouten in het serverlog |
| 7. `down -v` | alleen `waarom_*`-volumes en het netwerk verwijderd; de volumes en containers van `waarom-partner` (een ander project) onaangeraakt |
| 8. digests | beide gecontroleerd als index (multi-arch) en gelijk aan de lokale images; de tests eisen ze |
| 9. echte eval-run | **niet gedaan: wacht op sleutel** |
| 10. Pi/Tailscale/telefoon | **niet gedaan: wacht op ouder** |
