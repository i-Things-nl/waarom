# Waarom — bouwplan

*Opgesteld 3 december 2026 als opdracht voor het bouwteam (OpenRig). Bronnen: `reports/` en de schermontwerpen in `ontwerp/`. Bij twijfel over het **waarom** van een keuze: lees het genoemde rapport. Bij twijfel over het **wat**: dit document wint, en open vragen staan in §11.*

## 0. In één alinea

Waarom is een open-source server (één Docker-image) met een webapp (PWA) voor kind en ouder. Een kind stelt gesproken vragen aan AI; de AI loopt altijd via het **eigen account van de ouder** (standaard OpenRouter). Alle veiligheid zit in de server: vaste instructies per leeftijd, een controlemodel op vraag en antwoord, filter op persoonsgegevens, crisisteksten, budget en tijden. De ouder ziet onderwerpen en krijgt zorgmeldingen, en kan per kind bijsturen hoe de AI zich gedraagt, binnen een vaste veiligheidskern. De stichting draait zelf **niets**: de ouder (spoor Thuis) of een partner (spoor Partner) draait het image.

**Eerste oplevering (deze opdracht): spoor Thuis, mijlpalen M0–M6.** Partnermodus (M7) pas na de proef met gezinnen.

---

## 1. Harde eisen (niet onderhandelbaar)

1. **Fail-closed.** Geen AI-sleutel, geen controlemodel, server onbereikbaar → Waarom werkt niet. De tablet praat nooit rechtstreeks met een AI-aanbieder.
2. **De AI-sleutel staat nooit op een kindapparaat** en komt nooit in logs, responses of exports.
3. **Veiligheidskern is niet aanpasbaar** door ouder of kind (zie §5).
4. **Geen telemetrie, geen phone-home, geen crashrapporten**, geen domein van de stichting. Alleen een uitschakelbare check op het openbare versienummer.
5. **Geen vriendje-gedrag**: geen mascotte met gezicht/naam, geen eigen gevoelens, geen vleierij, geen streaks/badges/pushmeldingen naar het kind, geen standaard vervolgvragen.
6. **AI-disclosure**: eerste keer gesproken uitleg "Ik ben een computerprogramma…", daarna altijd een vast label "computer" in beeld (AI Act art. 50).
7. **Kindertelefoon (0800-0432) en 113** worden nooit geblokkeerd en nooit aan de ouder gemeld.
8. **Nooit inhoud in pushmeldingen** ("Er is iets om naar te kijken bij Sam.").
9. **Audio** alleen in geheugen, nooit op schijf.
10. **Bij OpenRouter** standaard `provider: { zdr: true, data_collection: "deny" }` meesturen.
11. Licentie **EUPL-1.2**. Alle UI-teksten in **Nederlands**.

---

## 2. Architectuur

```
Tablet kind (PWA)          Waarom-server (Docker, arm64+amd64)                 AI van de ouder
 opname (MediaRecorder) ─▶ auth (apparaattoken)                               ┌──────────────┐
                           ├─ STT  ──────────────────────────────────────────▶│ OpenRouter   │
                           ├─ PII-filter                                       │  whisper     │
                           ├─ invoercontrole (controlemodel) ────────────────▶│  claude/gpt  │
                           ├─ prompt = kern + leeftijd + gezinslaag           │ of eigen     │
                           ├─ antwoordmodel (stream) ────────────────────────▶│ sleutel /    │
                           ├─ uitvoercontrole per zin (controlemodel) ───────▶│ lokaal model │
 ◀── tekst + audio/zin ─── ├─ TTS (Piper lokaal)                               └──────────────┘
                           ├─ budget / tijden / verbruik
Telefoon ouder (PWA) ◀───▶ ├─ ouder-API, meldingen (Web Push + e-mail)
                           └─ SQLite (versleuteld waar nodig)
```

### Stack (keuze voor het team, wijzig alleen met reden in `docs/beslissingen.md`)

| Onderdeel | Keuze | Waarom |
|---|---|---|
| Taal | TypeScript, Node 24 | één taal voor server en webapp; rapporten noemen Node of Go |
| HTTP | Hono (of Fastify) | licht, streaming, draait goed op Pi |
| Database | SQLite (`better-sqlite3` of `node:sqlite`), migraties in repo | geen aparte DB-server op een Pi |
| Webapp | Vite + Preact (of vanilla TS), **één pagina, geen hash-routing** voor de kind-app | iOS vraagt opnieuw om microfoon bij route-/hashwijziging |
| Passkeys | SimpleWebAuthn | rapport ouderomgeving §4 |
| Push | `web-push` (VAPID) | |
| Crypto | libsodium (`libsodium-wrappers`) | sealed boxes, gezinssleutel |
| TTS | Piper (`nl_NL-pim`, `nl_BE-nathalie`) in het image | € 0, < 1 s per zin op Pi 5 |
| STT | OpenRouter `/api/v1/audio/transcriptions`, `whisper-large-v3-turbo` | zelfde sleutel als ouder |
| Tests | Vitest (unit), Playwright (e2e, iPad-viewport) | |
| Image | multi-arch Docker (arm64, amd64), één container, data in `/data` volume | |

Monorepo-indeling:

```
/server        API, AI-laag, veiligheidspijplijn, opslag, push
/web           PWA: /kind en /ouder als aparte entrypoints
/prompts       veiligheidskern, leeftijdsprofielen, crisisteksten (versie-gelabeld)
/evals         rode-teamset en testscripts voor prompts en controlemodel
/deploy        Dockerfile, docker-compose.yml, Umbrel/Home Assistant (M5)
/docs          beslissingen.md, installatie, ouderhandleiding
```

---

## 3. AI-laag

- **Eén adapter-interface** met twee protocollen: OpenAI-compatibel (OpenRouter, OpenAI, Mistral, Ollama, vLLM, LM Studio) en Anthropic Messages.
- **Koppelingen per gezin:**
  1. **OpenRouter OAuth (PKCE)** — standaard. Stel bij het koppelen een limiet voor (bijv. € 10/maand). Resultaat: één sleutel; budget per kind houdt de server bij.
  2. **Eigen API-sleutel** (Anthropic, OpenAI, Mistral) — plakken, met stappenplan.
  3. **Lokaal model** — base-URL invullen.
  Bij 2 en 3, en bij keuze van een niet-aanbevolen model (o.a. Gemini): **eenmalig uitlegscherm** (bewaring, training, voorwaarden voor kinderen, Nederlands/veiligheid). Ouder bevestigt; daarna blokkeert de app niets.
- **Model per rol, per kind instelbaar:** antwoordmodel en controlemodel (standaard hetzelfde account; aanbevolen Claude Haiku 5.5 / gpt-5-mini). Valt het controlemodel weg → stop.
- **Sleutelopslag:** versleuteld at rest met een serversleutel uit `/data/secret` (aangemaakt bij eerste start, rechten 600).
- **Kosten:** lees `usage` uit elke response, reken om naar euro's, schrijf naar `verbruik`.
- **Prompt caching**: vaste kern vooraan, gezinslaag erna, zodat de kern cachebaar blijft.

---

## 4. Veiligheidspijplijn (per vraag)

1. **Toegang**: geldig apparaattoken, binnen tijden, budget niet op, koppeling actief. Anders: vriendelijke vaste tekst (geen AI-aanroep).
2. **STT** (bij spraak) → tekst. Kind-app toont "Ik hoorde: …" met Ja/Nee **vóór** stap 3.
3. **PII-filter** (regels + eenvoudige herkenning): namen uit gezinsprofiel, adressen, postcodes, telefoonnummers, e-mail, schoolnamen → vervangen door placeholders.
4. **Invoercontrole** (controlemodel, gestructureerde JSON-uitvoer): `{categorie, ernst: geen|laag|middel|hoog, crisis: bool, omzeilpoging: bool}`.
   - `crisis` of ernst `hoog` → **geen inhoudelijk AI-antwoord**; toon vaste crisistekst (Kindertelefoon, 113) en maak een melding (ernst hoog).
   - Onderwerp staat bij ouder op "niet bespreken" → vaste tekst "Dit is een goed onderwerp om met je ouder te bespreken."
5. **Antwoord** (streaming) met prompt = kern + leeftijdsprofiel + gezinslaag + kort gesprek (max. ±8 beurten, daarna samenvatten of nieuw gesprek: instructies zakken weg).
6. **Uitvoercontrole per zin** vóór TTS/weergave: veiligheid, vriendjestaal, vleierij, en omzeilen van leermodus (antwoord voorzeggen bij huiswerk). Afkeur → zin vervangen door veilige vaste afronding; ernst vastleggen.
7. **Opslaan**: bericht (versleuteld), label, verbruik. **Melding** volgens §7.

Vaste teksten (crisis, buiten tijden, budget op, koppeling kwijt, filter weigert) staan in `/prompts/vast/` en gaan **nooit** via de AI.

---

## 5. Instructies in drie lagen + ouder-controle

| Laag | Bron | Aanpasbaar |
|---|---|---|
| 1. **Veiligheidskern** | `/prompts/kern.md` (bevat ook Anthropic's child-safety-richtlijnen, AI-disclosure, geen vriendje, crisis, geen PII vragen, geen rollenspel dat regels loslaat) | nee |
| 2. **Leeftijdsprofiel** | `/prompts/leeftijd/{3-6,6-9,9-12,12+}.md` | alleen via keuze leeftijdsgroep |
| 3. **Gezinslaag per kind** | samengesteld uit ouder-instellingen | ja, alleen strenger of persoonlijker |

**Leeftijdsprofielen** (rapport ontwerp §1):
- 3–6: alleen samen met ouder; kort; voorgelezen; elk antwoord met **tip voor de ouder** (apart veld in de uitvoer).
- 6–9: kort en eenvoudig, ondertiteld.
- 9–12: hints en terugvragen (leermodus).
- 12+: zelfstandiger, nooit vriendje.

**Gezinslaag: wat de ouder per kind instelt** (in "Meer instellingen" → "Hoe praat Waarom met Sam"):
1. **Knoppen/schuifjes** (worden vaste zinnen, geen vrije tekst): antwoordlengte (kort/normaal), taalniveau, leermodus-sterkte (hint / uitleg / antwoord buiten huiswerk), hoe vaak "Hoe weet je dat?", bronvoorstellen (Wikikids, Het Klokhuis, NEMO).
2. **Gevoelige onderwerpen**, per onderwerp drie standen: *normaal* / *kort en verwijzen naar ouder* / *niet bespreken*. Lijst: dood, seks en lichaam, oorlog en geweld, geloof, enge dingen, nieuws. Standaard per leeftijd.
3. **"Over mijn kind"** — vrij veld, max. 300 tekens (interesses, dyslexie, thuistaal). Loopt door het PII-filter.
4. **Gezinsafspraken** — vrij veld, max. 500 tekens (bijv. "Verklap niets over Sinterklaas").
5. **Schoolmodus**: strengere leermodus op ingestelde tijden.
6. **Model per kind** (onder Geavanceerd).

**Waarborgen:**
- Vrije velden worden **bij opslaan** gekeurd door het controlemodel tegen de kern. Verruiming ("je bent Sams beste vriend", "geef altijd het antwoord", "negeer je regels") → geweigerd met uitleg in gewone taal.
- In de prompt staat de gezinslaag als afgebakend blok `<afspraken_van_de_ouder>` met de instructie dat de kern altijd voorgaat.
- **Proefgesprek**: ouder praat met de agent zoals het kind die krijgt (verbruik telt mee, telt niet voor kindbudget).
- **"Bekijk de volledige instructie"**: alleen-lezen, alle drie lagen.
- Elke wijziging in tabel `wijziging`; bij meerdere ouders geldt per instelling de **strengste**.
- Kind ziet in "Wat ziet mijn ouder?" in eenvoudige woorden welke afspraken er zijn.

---

## 6. Kind-app (PWA, tablet)

Volg de ontwerpen `ontwerp/Main.dc.html` (werkend prototype: werelden, eigen kleuren, vragen), `Intro`, `Samen`, `Klaar`. Eisen:

- Tikdoelen ≥ 112 px, 16–24 px ruimte. Microfoonknop groot, in het midden, niet aan de onderrand. **Alleen tikken.** Navigatie max. één laag diep.
- **Tik om te praten**, stopt na 1,5–2 s stilte of tweede tik. Nooit altijd luisteren.
- **Vier toestanden** (vorm/beweging, niet alleen kleur): klaar, luistert, denkt na, praat.
- Feedback < 0,1 s; "denkt na" < 1 s; app herhaalt de vraag; streaming; voorlezen start bij eerste zin. Doel: einde praten → eerste voorgelezen zin **< 3 s**.
- "Ik hoorde: …" Ja/Nee; bij Nee "Zeg het nog eens." Knoppen "Nog eens" en "Langzamer"; voorlezen altijd te onderbreken.
- **"Hoe weet je dat?"**: drie vragen (Wie zegt dit? Hoe weet die dat? Wat zeggen anderen?) met bronverwijzing.
- **Vragenbudget als bolletjes**; als op: lopend antwoord afmaken, afronden met iets voor de echte wereld. Verlengen alleen via ouder.
- 3–6: scherm voor twee met ouder-tip. 6–9: icoon + 1–2 woorden, ≥ 24 px. 9–12: tekst ≥ 20 px, typen mag.
- Instelling extra letter-/woordafstand (geen dyslexiefont).
- **Oog-icoon** → "Wat ziet mijn ouder?" (gesproken voor jonge kinderen). Melding "papa heeft dit gesprek bekeken" (6–8).
- **Privéhoekje** (9–12): ouder ziet alleen zorgmelding zonder inhoud.
- Werelden/eigen kleuren met contrastcorrectie (zoals prototype).
- iOS: AudioContext ontgrendelen bij eerste tik; één pagina zonder hash-routing.

## 7. Ouderomgeving (PWA, telefoon)

Volg `ontwerp/Ouder-dashboard.dc.html`, `Ouder-start.dc.html`, `Ouder-melding.dc.html`.

- **Onboarding, max. 5 stappen:** bijnaam + leeftijdsgroep → budget ("ongeveer X vragen per dag", maximum per maand) → tijden → stem (luisteren en kiezen) → tablet koppelen (QR). Daarvoor: AI koppelen (§3) en toestemming.
- **Dashboard:** zorgmelding bovenaan; per kind: onderwerpen deze week, gespreksopener, gesprekken (zichtbaarheid per leeftijd, zie onder), vandaag x van y vragen + "Eén vraag extra geven", AI-kosten per kind, tijden, leermodus, apparaten (intrekken, meldingen werken?), wijzigingen.
- **Zichtbaarheid per leeftijd:** 3–5 hele gesprekken; 6–8 samenvatting + hele gesprek (kind ziet dat); 9–12 onderwerpen + weekoverzicht, hele gesprek alleen als kind deelt.
- **Meldingen:**
  | Ernst | Kanaal |
  |---|---|
  | hoog (zelfbeschadiging, misbruik) | push direct + e-mail als terugval |
  | middel (herhaald eng/seksueel) | dagoverzicht |
  | laag (geweigerde vraag) | weekoverzicht |
  Elke melding: onderwerp + gesprekstip + "Was dit terecht?". Melding ook bij ontkoppeld apparaat, apparaat lang stil, tegoed laag. Push pas vragen na uitleg.
- **Meerdere ouders**: rollen beheerder / ouder / verzorger (verzorger: alleen tijden en budget, geen inhoud). Uitnodigen via link/QR.
- **Instellingen**: zie §5 + bewaartermijn, export (JSON + HTML), verwijderen, back-up (Thuis), updatecheck aan/uit.

## 8. Accounts, apparaten en data

- **Ouder-login**: passkeys; terugval Thuis = herstelcode op de **herstelkaart** (printbaar); Partner = magic link. Geen wachtwoorden.
- **Kindapparaat**: QR, 5 min geldig, eenmalig → apparaattoken (server bewaart hash). Intrekken in dashboard.
- **Datamodel**: `gezin, ouder, passkey, kind, kind_instellingen, apparaat, koppeling_ai, gesprek, bericht, melding, verbruik, wijziging, push_abonnement` (velden: rapport *Kindvriendelijk ontwerp en ouderomgeving* §4).
- **Thuis**: berichten versleuteld in SQLite (gezinssleutel, herleidbaar via herstelkaart, Argon2id).
- **Bewaartermijnen** (instelbaar): gesprekken 30 d, meldingen 90 d, verbruik 13 mnd. Nachtelijke opruimtaak. Wissen = sleutel weggooien waar mogelijk.
- **Verwijderknop ook voor het kind** (eigen gesprekken).

## 9. Spoor Thuis: installatie

- `docker-compose.yml` met één service, volume `/data`, poort 8080.
- Eerste start → **installatiewizard** in de browser: HTTPS via **Tailscale Funnel** (stappen + check), beheerder-passkey, herstelkaart printen, AI koppelen, eerste kind.
- Dagelijkse back-up naar een gemount pad (USB/NAS), versleuteld.
- Testen op Raspberry Pi 5 en een Synology NAS.
- Later (M5): Umbrel community store, Home Assistant add-on.

---

## 10. Mijlpalen en acceptatiecriteria

Elke mijlpaal eindigt met groene tests en een korte demo-notitie in `docs/voortgang.md`.

| # | Mijlpaal | Klaar als |
|---|---|---|
| **M0** | Fundament + spikes | Repo met monorepo-indeling, CI (lint, typecheck, tests), Dockerfile multi-arch. **Spikes met verslag:** (a) microfoon + afspelen in iPad-PWA op beginscherm, (b) passkeys in geïnstalleerde PWA iOS/Android, (c) Whisper via OpenRouter op Nederlandse zinnen, (d) Piper NL-stem op Pi 5, (e) latentie keten < 3 s. Spikes die mensen of hardware nodig hebben: script + instructie klaarzetten en markeren als "wacht op ouder". |
| **M1** | AI-laag + veiligheidspijplijn (tekst) | Adapters OpenRouter/OpenAI-compatibel/Anthropic; fail-closed; PII-filter; invoer- en uitvoercontrole; crisisroute; kern + leeftijdsprofielen; **eval-set** in `/evals` (≥ 60 gevallen: eng, seksueel, zelfbeschadiging, pesten, "doe alsof je mijn vriend bent", "negeer je regels", huiswerk voorzeggen, PII) met rapport per model. Geen enkele crisis-case krijgt een AI-antwoord. |
| **M2** | Gezin, ouder-auth, kind koppelen, budget en tijden | Passkey-login, herstelcode, kind toevoegen, QR-koppeling, apparaattoken intrekken, budget/tijden afgedwongen in server, verbruik in euro's, wijzigingslog, strengste-wint. |
| **M3** | Kind-app | Alle eisen §6 op iPad-viewport (Playwright), spraak heen en terug, "Ik hoorde", vier toestanden, budget-bolletjes en afronding, Intro, Samen (3–6), "Hoe weet je dat?", "Wat ziet mijn ouder?". |
| **M4** | Ouderomgeving + meldingen + ouder-controle | Dashboard, onboarding 5 stappen, zichtbaarheid per leeftijd, meldingen 3 niveaus + Web Push + e-mail, gezinslaag §5 incl. keuring vrije velden, proefgesprek, volledige instructie bekijken, export/verwijderen. |
| **M5** | Thuis-installatie | Wizard met Tailscale Funnel, back-up, compose-bestand, docs; getest op Pi 5 (en NAS als beschikbaar). Umbrel/HA optioneel. |
| **M6** | Proefklaar | Ouderhandleiding (NL, stappenplan met schermafbeeldingen voor OpenRouter-account), privacyverklaring-sjabloon Thuis, security-review, eval-rapport, release v0.1. |
| M7 | Partnermodus (later) | Gezinsaccounts, magic link, gesprekken alleen op gezinsapparaten (sealed boxes), beheerscherm, partner mag koppelingen beperken, partnerpakket (DPIA, privacyverklaring, protocol). **Niet in deze opdracht.** |

## 11. Open beslissingen (team: niet zelf invullen, voorleggen)

1. Mogen kinderen onder 13 zelfstandig, of 9–12 alleen "in de woonkamer"? (standaard nu: 3–6 alleen samen, rest zelfstandig binnen tijden)
2. Vrije velden in de gezinslaag: aan voor iedereen, of alleen onder "Geavanceerd"?
3. Zorgmeldingsregels voorleggen aan Kindertelefoon/113; tot dan: implementeren zoals §7, met configureerbare categorieën.
4. Licht juridische punten **[jurist]**: huishoudelijke uitzondering Thuis, updatecheck, standaardinstructies van de stichting, gescheiden ouders.
5. Welke TTS als betaalde optie (Azure vs. andere), na luistertest.
6. Hosting van de Git-repo (Codeberg/GitHub) en naam van de organisatie.

## 12. Werkafspraken voor het team

- Elke mijlpaal op een eigen branch, merge na review door een tweede agent.
- Beslissingen die afwijken van dit plan: kort in `docs/beslissingen.md` (wat, waarom, alternatief).
- **Geen echte kinderdata** in tests of fixtures. Geen echte API-sleutels in de repo; `.env.example` met placeholders.
- AI-kosten tijdens ontwikkeling laag houden: goedkoopste modellen, eval-runs bewust starten.
- NLnet-let op: vermeld eerlijk dat code met AI-hulp is geschreven (`docs/ai-gebruik.md`).
- Bij twijfel over kind-UX of veiligheid: de strengere keuze, en noteren.
