# Opdracht voor OpenRig: bouw Waarom volledig (Thuis én Partner)

*3 december 2026. Deze opdracht vervangt de scope-regel in `BOUWPLAN.md` §0 en §10 ("Partnermodus pas na de proef", "M7 niet in deze opdracht"): **M7 Partnermodus hoort nu wél bij deze opdracht.** Verder geldt `BOUWPLAN.md` volledig.*

## Doel

Bouw in één doorlopende missie de complete Waarom-software in `/home/jsum/Waarom` (branch `main` als basis, per mijlpaal een eigen branch, merge na review door een tweede agent): **mijlpalen M0 t/m M7**. Eén codebase, één Docker-image, met twee opslagmodi:

- **Thuis** (`WAAROM_MODUS=thuis`): de lokale versie voor de ouder op een eigen Pi/NAS/pc (M0–M6).
- **Partner** (`WAAROM_MODUS=partner`): dezelfde server, gehost door een partner (bibliotheek, gemeente) voor veel gezinnen (M7).

De missie is pas klaar als **alle** acceptatiecriteria hieronder groen zijn. Stop niet na M6.

## Lees eerst

1. `BOUWPLAN.md` — het *wat*: eisen, architectuur, stack, mijlpalen. Dit wint bij twijfel.
2. `ontwerp/README.md` + `ontwerp/*.dc.html` + `ontwerp/thema-tokens.json` — exacte schermreferentie.
3. `reports/Waarom in twee sporen - zelf hosten en partnerserver.md` — vooral §3 (Partner) voor M7.
4. `reports/Juridische voorbeelden - partner, account van de ouder en kinderen.md` — voor het partnerpakket.
5. `reports/Kindvriendelijk ontwerp en ouderomgeving.md` §4 — datamodel.
6. Overige `reports/` en `research_notes/` alleen bij vragen over het *waarom*.

## Harde eisen

Alle eisen uit `BOUWPLAN.md` §1 gelden in **beide** modi (fail-closed, sleutel nooit op kindapparaat, vaste veiligheidskern, geen telemetrie, geen vriendje-gedrag, AI-disclosure, Kindertelefoon/113 nooit blokkeren of melden, geen inhoud in push, audio alleen in geheugen, `zdr: true` + `data_collection: "deny"` bij OpenRouter, EUPL-1.2, alle UI in het Nederlands).

## Volgorde en mijlpalen

Werk M0 → M7 af volgens `BOUWPLAN.md` §10. Ontwerp de code vanaf M0 al voor twee modi (opslaglaag achter een interface, modus uit config), zodat M7 een uitbreiding is en geen herbouw.

### M7 Partnermodus — acceptatiecriteria (nieuw in deze opdracht)

1. **Gezinsaccounts** op één server: meerdere gezinnen strikt gescheiden (tests die bewijzen dat gezin A niets van gezin B kan lezen of wijzigen).
2. **Ouder-login**: passkeys, terugval via **magic link** per e-mail (SMTP configureerbaar; in tests een nep-mailer). Geen wachtwoorden.
3. **AI-koppeling** via OpenRouter OAuth PKCE vanaf de telefoon van de ouder, voorstel limiet € 10/maand en vervaldatum 1 jaar, waarschuwing bij "geen limiet". Server dwingt per aanroep af: alleen toegestane modellen, `zdr: true`, `data_collection: "deny"`, geen fallback-aanbieders. Sleutel apart versleuteld; één knop "sleutel intrekken". Uitlegscherm vooraf (OpenRouter is 18+, ouder is accounthouder).
4. **Geen leesbare gesprekken op de server**: gesprekken staan versleuteld op de tablet (libsodium, gezinssleutel alleen op gezinsapparaten); sleutel via QR naar de telefoon van de ouder; tablet stuurt recente geschiedenis mee, server verwerkt en vergeet (niets weggeschreven, niets in logs — test dit met een log- en DB-scan na een gesprek). Zorgsignalen direct als push zonder opslag van inhoud. Optionele back-up als versleuteld pakketje (sealed box) dat de server niet kan openen. Herstelkaart met sleutel; "kwijt is kwijt" vooraf uitgelegd.
5. **Server bewaart alleen**: login, versleutelde AI-sleutel, budgetten/verbruik, tijden, instellingen, pushabonnementen, meldingsmetadata zonder inhoud.
6. **Beheerscherm voor de partner**: gezinnen tellen/blokkeren/verwijderen, toegestane koppelingen instellen (bijv. alleen OpenRouter), toegestane modellen, eigen naam/logo/domein, SMTP, bewaartermijnen, incident: "alle ouders waarschuwen om sleutel in te trekken". Beheerder ziet **nooit** gesprekken of sleutels.
7. **Toestemmingsflow** ouder (onder 16) met vastgelegde versie van privacyverklaring; budget per kind en melding bij laag tegoed zoals Thuis.
8. **Partnerpakket** in `/docs/partner/` (Nederlands, sjablonen, gemarkeerd **[jurist]** waar nodig): model-DPIA, privacyverklaring ouder + kindversie, beschrijving verwerkersketen, kostenraming per 1.000 kinderen, pilotvoorstel (1 bibliotheekregio, 100 gezinnen, 3 maanden), protocol zorgsignalen (concept), installatie-/beheerhandleiding partner (VPS in de EU, reverse proxy, back-ups, updates).
9. **Deploy**: `deploy/docker-compose.partner.yml` (met reverse proxy + HTTPS), zelfde image als Thuis.
10. Playwright-e2e voor de hele partnerflow: registreren → magic link → OpenRouter koppelen (gemockt) → kind → QR → vraag stellen → melding → export/verwijderen.

## Hoe werken

- **Mock alle externe diensten in tests** (OpenRouter, Anthropic, OpenAI, SMTP, Web Push). Geen echte sleutels in de repo; `.env.example` met placeholders.
- **Echte AI-aanroepen** (evals M1, Whisper-spike) alleen als er een sleutel in de omgeving staat (`OPENROUTER_API_KEY`); dan goedkoopste modellen en runs bewust. Zonder sleutel: script klaarzetten en markeren als **"wacht op ouder"** in `docs/voortgang.md`, en doorgaan.
- **Hardware- en mensenspikes** (iPad-PWA, passkeys op echte toestellen, Piper op Pi 5, Synology): script + instructie klaarzetten, markeren als "wacht op ouder", niet blijven wachten.
- **Open beslissingen** (`BOUWPLAN.md` §11): niet zelf invullen. Kies de strengere/standaard variant, maak het configureerbaar, noteer in `docs/beslissingen.md` onder "Voorleggen", en ga door. Partner-specifieke juridische vragen idem met **[jurist]**.
- Per mijlpaal: groene CI (lint, typecheck, unit, e2e), demo-notitie in `docs/voortgang.md`, review door een tweede agent vóór merge naar `main`.
- `docs/ai-gebruik.md`: eerlijk vermelden dat code met AI-hulp is geschreven.
- Niet pushen naar een remote (er is er nog geen; hosting is open beslissing §11.6). Alleen lokale commits.
- Bij twijfel over kind-UX of veiligheid: de strengere keuze, en noteren.

## Klaar als

- `main` bevat M0–M7 gemerged, CI groen, `docker build` slaagt voor amd64 (arm64 via buildx als beschikbaar).
- `docker compose up` (Thuis) start de installatiewizard op poort 8080; `docker compose -f deploy/docker-compose.partner.yml up` start partnermodus.
- Eval-rapport M1 aanwezig (of eval-script + "wacht op sleutel").
- `docs/voortgang.md` heeft per mijlpaal een demo-notitie, en een lijst **"Wacht op ouder"** (alles wat een mens of hardware nodig heeft) en **"Voorleggen"** (open beslissingen).
- Eindrapport `docs/EINDRAPPORT.md`: wat gebouwd is, hoe te starten (Thuis en Partner), wat getest is, wat nog wacht, bekende risico's. Release-tag `v0.1.0` lokaal.

Stuur bij afronding het eindrapport, de lijst commits/branches en de "Wacht op ouder"-lijst terug naar degene die deze opdracht gaf.
