# Waarom: partnerpakket

*Versie 0.1, 3 december 2026. Concept-sjablonen voor een bibliotheek, gemeente of andere partner die Waarom wil aanbieden. **Geen juridisch advies.***

Dit pakket helpt een partner beslissen of Waarom past, en daarna een pilot te starten. Het is geschreven voor iemand met een bestuurs-, privacy- of ICT-rol, niet voor een programmeur.

## Lees dit eerst

1. **Dit pakket is niet juridisch getoetst.** Het is opgesteld met hulp van AI (zie `docs/ai-gebruik.md`) uit de onderzoeksrapporten in `reports/`. Overal waar een jurist moet beslissen staat **[jurist]**, met een nummer (J1 t/m J16). De lijst staat in [`jurist-lijst.md`](jurist-lijst.md). Een jurist en uw functionaris gegevensbescherming (FG) moeten het pakket toetsen vóór u iets doet met echte gezinnen.
2. **De software is nog niet af.** Wat er nu werkt en wat nog een ontwerp is, staat hieronder in de bouwstand. Een beschrijving in dit pakket is geen belofte dat de software het al doet. Per onderdeel staat wat de status is.
3. **De partner wordt verwerkingsverantwoordelijke.** De stichting hostet niets, ziet niets en biedt geen AI aan (zie [`verwerkersketen.md`](verwerkersketen.md)). U beslist, u hostet, u bent aanspreekpunt voor ouders en toezichthouder.

## Wat zit erin

| Document | Waarvoor | Wie leest het |
|---|---|---|
| [`dpia-model.md`](dpia-model.md) | Model-DPIA: risico's, maatregelen, open punten | FG, privacyjurist, bestuurder |
| [`privacyverklaring.md`](privacyverklaring.md) | Deel A voor ouders, deel B voor kinderen (eenvoudige taal) | Jurist, communicatie |
| [`verwerkersketen.md`](verwerkersketen.md) | Wie doet wat met welke gegevens: partner, hoster, e-mail, OpenRouter, modelaanbieder | Jurist, FG, inkoop |
| [`kostenraming.md`](kostenraming.md) | Kosten per 1.000 kinderen, met expliciete aannames | Bestuurder, financiën |
| [`pilotvoorstel.md`](pilotvoorstel.md) | 1 regio, 100 gezinnen, 3 maanden: doelen, meetpunten, stopcriteria, exit | Bestuurder, projectleider |
| [`protocol-zorgsignalen.md`](protocol-zorgsignalen.md) | Wat de software doet bij een zorgsignaal en wat uw medewerkers doen (concept) | Zorgcoördinator, FG |
| [`beheerhandleiding.md`](beheerhandleiding.md) | Installeren, HTTPS, back-ups, updates, incidenten | Beheerder (ICT) |
| [`jurist-lijst.md`](jurist-lijst.md) | Alle **[jurist]**-vragen op één plek | Jurist |

## Voorgestelde route

1. Lees [`verwerkersketen.md`](verwerkersketen.md) en [`jurist-lijst.md`](jurist-lijst.md) en leg J1 t/m J4 aan een jurist voor. Daar hangt de rest van af.
2. Laat uw FG de DPIA invullen en de risico's beoordelen.
3. Reken met [`kostenraming.md`](kostenraming.md) uw eigen cijfers door.
4. Pas de privacyverklaring aan en laat hem toetsen.
5. Spreek met uw zorgcoördinator af wat uw medewerkers doen als een ouder zich meldt ([`protocol-zorgsignalen.md`](protocol-zorgsignalen.md)).
6. Besluit over de pilot ([`pilotvoorstel.md`](pilotvoorstel.md)).

## Statuslabels

In dit pakket staat bij beweringen over de software een label:

| Label | Betekent |
|---|---|
| **[gebouwd]** | Bestaat in de hoofdlijn van de software en heeft een test of controle. |
| **[in review]** | Bestaat op een ontwikkelbranch, is nog niet gemerged. |
| **[ontwerp]** | Beschreven in het bouwplan of de opdracht, nog niet gebouwd. |
| **[UI klaar]** | Het scherm bestaat tegen een nep-API; de server erachter bestaat nog niet. |
| **[niet getest]** | Niet getest, of de test vraagt een mens of hardware (iPad, iPhone, Raspberry Pi, belasting). |

## Bouwstand per 3 december 2026

*Deze tabel veroudert snel. `docs/voortgang.md` en `docs/beslissingen.md` in de softwarerepository zijn leidend. Controleer de stand voordat u dit pakket gebruikt.*

| Onderdeel | Status |
|---|---|
| Twee modi (`thuis` en `partner`), gescheiden per gezin, in partnermodus geen tabellen voor gesprekken | **[gebouwd]** (M0, unit-tests) |
| Serversleutel met strenge bestandsrechten; server start niet bij te ruime rechten | **[gebouwd]** (M0) |
| Logger zonder inhoud (alleen routepatroon, status, duur); geen telemetrie, geen phone-home | **[gebouwd]** (M0, test: een geheim in body en querystring komt niet in de logs) |
| Beveiligingsheaders (strikte CSP, geen externe scripts), `/beheer/` alleen in partnermodus | **[gebouwd]** (M0) |
| Docker-image voor amd64 | **[gebouwd]** (M0); arm64 **[niet getest]** (buildx ontbreekt op de bouwmachine) |
| Veiligheidspijplijn: PII-filter, invoer- en uitvoercontrole, vaste crisisteksten, generieke melding | **[in review]** (M1) |
| Gezinsaccounts, passkey en magic link, apparaattokens, budget en tijden in de server | **[ontwerp]** (M2 in aanbouw; M7 voor partner) |
| Scherm: kind-app, ouderomgeving, partner-registratie, beheerscherm | **[UI klaar]** tegen een nep-API |
| Gesprekken versleuteld alleen op de tablet; sleutel via QR naar de ouder; herstelkaart; versleutelde back-up | **[ontwerp]**; alleen de schermen **[UI klaar]** |
| Pushmeldingen en e-mailterugval bij zorgsignalen | **[ontwerp]** |
| OpenRouter-koppeling via OAuth PKCE, afdwingen van `zdr` en `data_collection: "deny"` | **[ontwerp]** (M1 heeft de adapter; koppeling vanaf de telefoon is M2/M7) |
| Beheerscherm in de server: gezinnen blokkeren en verwijderen, incident-e-mail | **[ontwerp]**; scherm **[UI klaar]** |
| `deploy/docker-compose.partner.yml` (met reverse proxy en HTTPS) | bestaat **nog niet**; in de handleiding staan placeholders |
| Test dat de server na een gesprek niets leesbaars bewaart (log- en databasescan) | **[ontwerp]** (acceptatiecriterium M7 4) |
| Belastingtest, penetratietest, security-review | **[niet getest]** (security-review staat gepland in M6) |
| Spraak op een echte iPad en iPhone, passkeys op echte toestellen, Piper op Raspberry Pi 5 | **[niet getest]** (wacht op mens of hardware) |

## Wat de stichting wel en niet doet

De stichting levert **alleen software** (EUPL-1.2): code, een Docker-image, documentatie en dit pakket. De stichting:

- hostet niets en serveert de webapp niet vanaf een eigen domein;
- ontvangt geen telemetrie, crashrapporten of gebruiksgegevens;
- heeft geen toegang tot uw server en biedt geen support met toegang tot draaiende systemen;
- biedt geen AI aan en betaalt geen AI. Elke ouder koppelt het eigen AI-account (standaard OpenRouter).

Of de stichting daarmee juridisch "alleen softwareleverancier" blijft, is een open vraag: zie J4.

## Wat dit pakket niet is

- Geen juridisch advies en geen garantie dat uw toezichthouder het voldoende vindt.
- Geen keurmerk. Waarom is niet getoetst door de Autoriteit Persoonsgegevens, Kindertelefoon of een kinderrechtenorganisatie.
- Geen vervanging voor uw eigen beleid, uw eigen DPIA en uw eigen FG.

## Licentie en herkomst

Sjablonen mogen worden gekopieerd en aangepast. De bronnen staan in `reports/`: *Waarom in twee sporen*, *Juridische voorbeelden*, *Waarom gratis aanbieden zonder verantwoordelijk te zijn voor data*. Die rapporten zijn zelf ook niet juridisch getoetst, en een deel van de rechtspraak en de voorwaarden is alleen uit samenvattingen gelezen (zie "Niet geverifieerd" in die rapporten).
