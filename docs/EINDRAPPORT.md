# Eindrapport Waarom v0.1.0

4 december 2026. Gebouwd door het OpenRig-team `waarom`:
- orch-lead (orchestrator);
- dev-build, dev-design en dev-qa;
- review-r1 (kindveiligheid) en review-r2 (security en privacy).

Alles staat lokaal op `main`, met de tag `v0.1.0`. Er is niets gepusht en er is geen remote.

## In het kort

Waarom is een spraakassistent voor kinderen van 3 tot 12 jaar op een tablet. Het kind stelt hardop een "waarom"-vraag en krijgt een kort, passend antwoord dat wordt voorgelezen. Er is een ouderomgeving op de telefoon. De software draait in twee sporen:

- **Thuis:** een gezin draait de server zelf (Raspberry Pi 5, NAS of computer), bereikbaar via Tailscale Funnel.
- **Partner:** een bibliotheek, school of gemeente host één server voor veel gezinnen. Gesprekken staan dan alleen versleuteld op de apparaten van het gezin.

Elke vraag gaat door een veiligheidspijplijn:
- het kind kan crisis- en hulplijnteksten niet omzeilen;
- de ouder ziet crisisgesprekken nooit, maar krijgt een generiek zorgsignaal;
- het systeem faalt dicht als de AI of de controle niet werkt.

De status van de mijlpalen:
- **M0–M7:** gebouwd, gereviewd door r1, r2, QA en ontwerp, en gemerged.
- **CI:** groen.
- **Docker-image:** bouwt voor amd64.

Wat nog niet kon, staat onder "Wat nog wacht". Het belangrijkste:
- een run met echte AI-modellen (wacht op een sleutel);
- tests op echte iPads, telefoons en een Pi 5.

## Wat gebouwd is

| Mijlpaal | Wat | Belangrijkste bestanden |
|---|---|---|
| M0 Fundament | Monorepo (server, web), CI (lint, typecheck, vitest, Playwright), multi-arch Dockerfile, config fail-closed, opslaglaag met twee modi, spike-protocollen | `deploy/Dockerfile`, `spikes/` |
| M1 AI-laag en veiligheidspijplijn | OpenRouter, OpenAI-compatibel en Anthropic-adapters; PII-filter; invoer- en uitvoercontrole; lokaal crisisvangnet; vaste crisis- en hulplijnteksten; evals (crisis, onschuldig, leeftijd, jailbreak) | `server/src/veiligheid/`, `prompts/`, `evals/` |
| M2 Gezin en auth | Passkeys, herstelcode, kind toevoegen, QR-koppeling, apparaattoken intrekken, budget en tijden | `server/src/auth/`, `server/src/routes/` |
| M3 Kind-app | Spraak heen en terug (Piper), "Ik hoorde", vier toestanden, budget-bolletjes, intro, crisisschermen, wissen vanaf 6 | `web/src/kind/` |
| M4 Ouderomgeving | Dashboard, onboarding, zichtbaarheid per leeftijd, meldingen in drie niveaus (Web Push en e-mail), ouder-controle, export | `web/src/ouder/`, `server/src/meldingen/` |
| M5 Installatie Thuis | Wizard op het LAN (installatiecode), Tailscale Funnel, herstelkaart, dagelijkse versleutelde back-up en terugzetten | `docker-compose.yml`, `docs/installatie-thuis.md` |
| M6 Proefklaar | Ouderhandleiding met schermafbeeldingen, privacyverklaring (ook kindversie), security-review, kindveiligheidsoverzicht, eval-rapport, release-checklist | `docs/` |
| M7 Partnermodus | Gezinsaccounts, passkey en magic link, OpenRouter PKCE met ZDR, end-to-end-versleuteling (herstelkaart S, sealed-box-meldingen), beheerscherm, Caddy-compose, partnerpakket | `server/src/partner/`, `deploy/docker-compose.partner.yml`, `docs/partner/` |

Details en demo's per mijlpaal staan in `docs/voortgang.md`. Keuzes staan in `docs/beslissingen.md`.

## Hoe te starten

**Thuis:**

```bash
docker compose -p waarom up -d
# telefoon in hetzelfde wifi: http://<deze-computer>:8080 → installatiewizard
```

Daarna volg je de wizard: Tailscale-login, installatiecode, passkey, herstelkaart, AI koppelen, eerste kind en tablet. Volledig: `docs/installatie-thuis.md`.

**Partner:**

```bash
cp deploy/.env.example deploy/.env        # minimaal WAAROM_BEHEER_EMAILS en het domein invullen
docker compose -p waarom-partner -f deploy/docker-compose.partner.yml up -d
```

- Caddy zorgt voor HTTPS: een lokale CA voor een proef, of Let's Encrypt met een echt domein.
- Het beheerscherm staat op `/beheer/`.
- Volledig: `docs/partner/beheerhandleiding.md`.

Zonder `WAAROM_BEHEER_EMAILS` stopt de compose met een duidelijke fout.

**Ontwikkelen:**
- `npm ci && npm run ci` draait lint, typecheck, build, vitest en Playwright.
- `npm run evals` draait de evals zonder sleutel.

## Wat getest is

- **CI op `main` (stand van de tag `v0.1.0`):** 849 vitest-tests geslaagd (5 overgeslagen) en 171 Playwright-tests (Chromium, iPad- en telefoon-viewports). `docker build` (amd64) is geslaagd.
- **Veiligheid:** de pijplijn is getest met nagebootste modellen.
  - Het lokale crisisvangnet vangt zonder model 76 van de 109 crisisgevallen; de rest hangt aan het controlemodel.
  - Een hulplijnvraag krijgt altijd de vaste hulplijntekst.
  - Crisis- en hulplijnbeurten zijn voor de ouder verborgen, ook alles daarna in hetzelfde gesprek.
  - Mutatieproeven (r1, QA) laten zien dat de tests bijten.
- **Partner:**
  - onafhankelijke QA-tests op gezinsscheiding over alle routes;
  - "beheerder ziet nooit inhoud";
  - een ruwe scan van DB, WAL en logs: geen gespreksinhoud, tokens of sleutels;
  - een Docker-run van de partnerinstallatie (beheerder, twee gezinnen, blokkeren, verwijderen, herstart);
  - een e2e-test van de hele partnerreis tegen een echte server, inclusief een crisis via de tablet-UI: de tablet bewaart niets, en de back-up bevat alleen de gewone beurten;
  - de cryptografie tegen onafhankelijk herberekende testvectoren (r2).
- **Thuis:**
  - de wizard e2e tegen een echte server, met de virtuele passkey-authenticator;
  - de containers op x86-64: LAN alleen de wizard, rootfs alleen-lezen;
  - de release-checklist is door QA doorlopen.
- **Reviews:**
  - security: `docs/security-review.md`, en r2 op M7;
  - kindveiligheid: `docs/kindveiligheid.md`, en r1 op M7.

## Wat nog wacht

**Wacht op ouder.** Deze punten hebben een mens, hardware of een sleutel nodig. De volledige lijst met instructies staat in `docs/voortgang.md`, onder "Wacht op ouder".

| # | Wat |
|---|---|
| W5/W8 | Eval-run met echte modellen en latentiemeting: `OPENROUTER_API_KEY` nodig. Poort: 0 crisislekken. |
| W1, W10 | Kind-app op een echte iPad (microfoon, afspelen, PWA) |
| W2, W9, W11 | Passkeys en ouder-app op echte telefoons (iPhone en Android), push |
| W3 | Whisper op Nederlandse kinderzinnen |
| W4 | Piper op een Pi 5 plus een luistertest |
| W12 | Thuis op een Pi 5 en een Synology met een echt Tailscale-account |
| W6 | Playwright in WebKit (`libavif16` installeren) |
| W7 | arm64-image (`docker buildx` ontbreekt op de bouwmachine) |
| W13 | Partner op een echte VPS met domein, Let's Encrypt en een echte SMTP-aanbieder |

**Voorleggen.** Open beslissingen V1–V37 staan in `docs/beslissingen.md`. Het team heeft voor elke beslissing een voorlopige keuze gebouwd. Het meest ingrijpend:
- **V23:** crisis- en hulplijnbeurten ook bij 3–5 verbergen.
- **V3/V10:** melding bij misbruik thuis. r1 raadt aan dit voor te leggen aan de Kindertelefoon of Veilig Thuis.
- **V33:** "je ouder las dit" werkt niet in Partner. Het kind krijgt daar een eerlijke tekst.
- **V36:** [jurist]-velden in het partnerpakket.
- **V37:** SMTP alleen via de hoster.

**Advies vóór een proef met kinderen (r1):**
- de echte eval-run met 0 crisislekken;
- V3/V10 voorleggen aan de Kindertelefoon of Veilig Thuis;
- een iPad-test met een kleuter en een kind van 6–8;
- een draaiboek voor zorgmeldingen, met een stopregel bij één crisislek.

## Bekende risico's

1. **De veiligheid is niet gemeten met echte modellen.** Alles is getest met nagebootste AI. Hoe goed het controlemodel echte crisis- en hulplijnvragen herkent, is pas bekend na W8. Tot die tijd hangt ongeveer een derde van de crisisgevallen alleen aan een niet-gemeten model.
2. **Ouders zien bewust minder (B2).** Na een crisis- of hulplijnbeurt is de rest van dat gesprek verborgen, ook voor 3–5. Een ouder kan daardoor minder gesprekken zien dan verwacht. Dat is uitgelegd in de handleiding, maar het blijft een keuze die wringt (V23).
3. **Hulplijnherkenning is smal.** Het lokale hulplijnvangnet herkent namen en nummers van hulplijnen. Andere formuleringen hangen af van het model.
4. **Partner: wie de mailserver beheert, kan inloglinks lezen.** Er zijn tegenmaatregelen:
   - push bij een login met een e-maillink;
   - een banner die een indringer niet kan wegklikken;
   - een passkey-ouder kan de e-maillink uitzetten.
   Toch hoort de SMTP-beheerder bij de vertrouwde partij (DPIA R19). V37 beschrijft de strengere variant.
5. **Partner: de stem is gedeeld.** Er is een plafond per gezin (4 tegelijk, hooguit 10 tablets). Toch kunnen vier gezinnen samen de 16 procesbrede plekken vullen. Eerlijk verdelen over gezinnen is nog niet gebouwd.
6. **Partner: kwijt is kwijt.** Zonder herstelkaart (S) zijn de back-ups niet te openen. S vernieuwen zit niet in v1 (V31).
7. **Partner: leesbare vlag.** De vlag "zorgsignaal" per melding staat leesbaar in de database van de partner. Die is nodig voor de crisistoestand na een herstart. Hij staat in de DPIA als gevoelig gegeven (R20).
8. **Onbewezen op Safari.** Persistentie van IndexedDB en het verwijderen na 7 dagen zijn niet getest op een echte iPad (W10).
9. **Een wankele test.** `server/test/qa-m4-server.test.ts` faalde drie keer los (twee keer in een volle run onder belasting, één keer los direct na een merge) en was daarna steeds groen; QA kreeg hem in 26 runs onder druk niet rood. De oorzaak is niet gevonden.
10. **Placeholders.** `git clone`-adres en image-registry in de handleidingen, en het back-upscript voor de partnerserver (V35).

## Branches en commits

- **`main`:** de tag `v0.1.0` wijst naar de laatste commit (dit rapport). Milestone-merges:
  - 83f671b M0;
  - 06b06cb M1;
  - 5976339 M2;
  - 0966605 M3;
  - 4c5148f M4;
  - d24ae0a M5;
  - 61f5f0f, 91d3b70, 9fc3bd5 en 57470d1 M6;
  - ac29a83 M7.
- **Werkbranches:** blijven lokaal staan als geschiedenis, bijvoorbeeld `m7-partner`, `m7-sleutel-a/b/c`, `qa-m7` en `m*-review-ontwerp`. `git log --first-parent main` geeft het overzicht.
