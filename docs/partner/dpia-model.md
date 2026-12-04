# Model-DPIA: Waarom via een partner

*Sjabloon, versie 0.1, 3 december 2026. **Niet ingevuld, niet getoetst.** De partner (verwerkingsverantwoordelijke) en zijn functionaris gegevensbescherming (FG) moeten dit document zelf invullen, aanpassen en vaststellen. Velden `[ … ]` zijn voor de partner. **[jurist]**-punten (J-nummers) staan in [`jurist-lijst.md`](jurist-lijst.md). Statuslabels: zie [`README.md`](README.md).*

*Waarom een DPIA: kinderen, nieuwe technologie en monitoring van communicatie staan volgens de AP-lijst in de praktijk op de lijst van verplichte DPIA's. De DPIA moet klaar zijn **vóór** de start met echte gezinnen.*

## 1. Doel en scope

| Veld | Invulling |
|---|---|
| Verwerkingsverantwoordelijke | `[naam partner, adres, contactpersoon]` |
| FG | `[naam]` |
| Naam van de verwerking | Waarom, een gesproken AI-vraagdienst voor kinderen (± 3 tot 12 jaar) via het eigen AI-account van de ouder |
| Doel | Kinderen veilig vragen laten stellen aan AI; ouders houden overzicht en grenzen. Mediawijsheid. |
| Scope van deze DPIA | Partnermodus (`WAAROM_MODUS=partner`). Waarom Thuis valt erbuiten (de ouder draait dat zelf). |
| Versie van de software | `[versie]` |
| Datum en opsteller | `[ … ]` |

## 2. Beschrijving van de verwerking

1. Een **ouder** maakt een gezinsaccount (e-mailadres, daarna passkey of inloglink), geeft toestemming en koppelt het eigen AI-account via OpenRouter.
2. De ouder voegt een **kind** toe (bijnaam, leeftijdsgroep) en koppelt de **tablet** met een QR-code. Daarvoor staat een gezinssleutel op de tablet; de ouder krijgt hem op de telefoon via een QR-code.
3. Het kind stelt een **vraag**, bij voorkeur gesproken. De tablet stuurt de vraag, de recente geschiedenis en het apparaattoken naar de server.
4. De server controleert toegang (tijden, budget), zet spraak om in tekst, filtert persoonsgegevens, laat een controlemodel de vraag keuren, vraagt een antwoord aan het model van de ouder, keurt het antwoord per zin, en stuurt tekst en spraak terug. Daarna **vergeet** de server de inhoud.
5. Het **gesprek** staat versleuteld op het apparaat van het gezin. De server kan het niet lezen.
6. Bij een **zorgsignaal** stuurt de server een pushmelding zonder inhoud naar de ouder.

Status per onderdeel: zie "Bouwstand" in [`README.md`](README.md). **Wat nu bestaat, is deels nog ontwerp.** Vul deze DPIA pas definitief in als de test uit M7 (criterium 4 en 5: niets leesbaars blijft staan op de server) is gedraaid en je het rapport hebt gezien.

## 3. Gegevens

### 3.1 Wat de server bewaart (partnermodus)

| Gegeven | Van wie | Waarom | Bewaartermijn (voorstel) | Status |
|---|---|---|---|---|
| E-mailadres | Ouder | Inloggen, terugvalmelding | Tot het gezin wordt verwijderd | ontwerp |
| Passkey (publieke sleutel) | Ouder | Inloggen | Idem | ontwerp |
| Rol (beheerder, ouder, verzorger), naam | Ouder | Rechten | Idem | UI klaar |
| Bijnaam en leeftijdsgroep | Kind | Instructies per leeftijd, meldingen | Tot verwijderd | UI klaar |
| Toestemming met versie en tijdstip, ook per kind | Ouder | Aantonen toestemming | Zolang het gezin bestaat, plus `[ … ]` | UI klaar |
| AI-sleutel van de ouder | Ouder | Aanroepen bij het model | Versleuteld (serversleutel), tot ingetrokken of gezin verwijderd | ontwerp |
| Instellingen (tijden, budgetten, onderwerpen, gezinsafspraken) | Ouder | Afdwingen en sturen | Tot gewijzigd; wijzigingslog `[ … ]` | UI klaar |
| Verbruik in euro's en aantal vragen (zonder inhoud) | Kind | Budget, kosteninzicht | 13 maanden | ontwerp |
| Metadata van meldingen: tijdstip, ernst, generiek of niet, **zonder gespreksinhoud** | Kind | Ouder informeren, "was dit terecht?" | 90 dagen | in review (M1) |
| Pushabonnementen | Ouder | Meldingen | Tot ingetrokken | ontwerp |
| Apparaattoken (hash) | Tablet | Toegang van de tablet | Tot ingetrokken | ontwerp |
| Versleuteld back-uppakket (optioneel) | Gezin | Herstel | Tot het gezin het wist | ontwerp |

### 3.2 Wat de server níét bewaart

- **Gesprekken, vragen en antwoorden.** In partnermodus bestaan de tabellen `gesprek` en `bericht` niet **[gebouwd]** (M0, test). De server verwerkt de inhoud in het geheugen en schrijft niets weg, ook niet in logs **[ontwerp]**: de logger zonder inhoud **[gebouwd]**, de volledige scan van database en logs na een gesprek is acceptatiecriterium M7 4 en **bestaat nog niet**.
- **Audio.** Alleen in het geheugen, nooit op schijf (harde eis 9) **[ontwerp]**.
- De gezinssleutel en de herstelkaart.

### 3.3 Wat tijdelijk door de server loopt

De vraag, het antwoord, een transcript van een opname, en de recente geschiedenis. Dit gaat in het geheugen van de server mee naar OpenRouter en de modelaanbieder (zie `verwerkersketen.md`).

### 3.4 Bijzondere gegevens

Kinderen kunnen over alles praten, ook over gezondheid, seksualiteit, geloof, misbruik. De **inhoud** van gesprekken kan daarom bijzondere persoonsgegevens bevatten. De server bewaart de inhoud niet, maar verwerkt hem wel kortstondig en stuurt hem door. Ook de **categorie van een melding** (bijvoorbeeld "zelfbeschadiging") is gevoelig [jurist J8].

## 4. Grondslag en betrokkenen

| Betrokkene | Grondslag (voorstel) | Opmerking |
|---|---|---|
| Ouder (account) | Toestemming of overeenkomst [jurist J5] | Per doel te onderscheiden |
| Kind (gesprekken, metadata) | **Toestemming van de ouder** (art. 8 AVG, kind < 16). Alternatief voor een publiek orgaan: publieke taak [jurist J5] | Gerechtvaardigd belang is bij kinderen nauwelijks bruikbaar |
| Kind en ouder (meldingen) | Zelfde toestemming | |

- Toestemming wordt vastgelegd met de **versie** van de privacyverklaring en het tijdstip, en bij de partner ook **per kind** **[UI klaar]**.
- **Intrekken** moet even makkelijk zijn als geven. In de ouderomgeving staat intrekken per kind en voor het hele gezin **[UI klaar]**; de serverkant (wissen, sleutel weggooien) is **[ontwerp]**.
- **Verificatie van de ouder** (R15): de software controleert alleen dat iemand een e-mailadres bezit en toestemming bevestigt. Dat is zwak. Of dat een "redelijke verificatie" is, bepaalt de jurist [J5].

## 5. Keten en rolverdeling

Zie [`verwerkersketen.md`](verwerkersketen.md). Voorlopig aangehouden: **variant 1** (Fashion ID-lezing): de partner is verantwoordelijke tot en met het doorsturen; daarna geldt het eigen contract van de ouder met OpenRouter [jurist J1, J2, J3].

Vul hier in: `[hoster + verwerkersovereenkomst]`, `[mailaanbieder + verwerkersovereenkomst]`, `[andere verwerkers]`, `[doorgifte buiten de EU, zie J10]`.

## 6. Rechten van betrokkenen

| Recht | Hoe de software helpt | Wat de partner moet regelen |
|---|---|---|
| Inzage | De ouder ziet instellingen, meldingen en verbruik; export (JSON en HTML) **[UI klaar]** | Procedure voor verzoeken die de ouder niet zelf kan doen |
| Rectificatie | Ouder past aan | |
| Wissen | Gezin verwijderen wist alles op de server **[UI klaar]**; kind kan eigen gesprekken op de tablet wissen **[ontwerp]** | Wissen in back-ups van de partner (zie `beheerhandleiding.md` §6) |
| Bezwaar, beperking | Toestemming intrekken per kind of gezin | |
| Dataportabiliteit | Export | |
| Herstel zonder sleutel | **Niet mogelijk.** "Kwijt is kwijt": de partner kan gesprekken niet terughalen | Vooraf zeggen (zie privacyverklaring) |

De kinderen zelf hebben ook rechten. Deel B van de [`privacyverklaring.md`](privacyverklaring.md) legt ze in eenvoudige taal uit.

## 7. Risico's en maatregelen

Schaal: **K**ans (laag/middel/hoog) en **E**rnst (laag/middel/hoog) **vóór** de genoemde maatregelen, door de ontwerper ingeschat; **de FG moet dit zelf beoordelen**. De ingeschatte kans en ernst zijn een voorstel, geen meting.

| ID | Risico | K/E | Maatregel in de software | Status | Restrisico en opmerking |
|---|---|---|---|---|---|
| R1 | Een lek van de serverdatabase onthult e-mailadressen en bijnamen van kinderen | middel/middel | Geen gesprekken op de server; serversleutel apart; strenge bestandsrechten; versleutelde AI-sleutels | deels gebouwd | De partner beveiligt de server (zie handleiding). Bijnaam van een kind blijft zichtbaar. |
| R2 | Een lek onthult AI-sleutels van ouders: iemand maakt het tegoed op | middel/hoog | Sleutels versleuteld met `/data/secret`; nooit in logs; ouder kan intrekken; budgetlimiet en vervaldatum bij het koppelen; procedure "wis alle sleutels" en waarschuw alle ouders (beheerscherm, actie 1) | gebouwd/ontwerp | Beheerscherm is **[UI klaar]**. Een gelekte database mét serversleutel is nog steeds erg. |
| R3 | Gesprekken blijven toch leesbaar op de server (log, back-up, database, WAL) | middel/hoog | Geen gesprekstabellen; logger zonder inhoud; `wal_checkpoint(TRUNCATE)` na wissen; test in M7 | deels | **De scan-test (M7 4) bestaat nog niet.** Zonder dat bewijs mag deze DPIA dit niet als opgelost opvoeren. |
| R4 | Een kind omzeilt het filter of krijgt een schadelijk antwoord | middel/hoog | Filter op de server; vaste instructies; controle op vraag en antwoord; crisisroute zonder AI-antwoord; evalset van ≥ 60 gevallen | in review (M1) | Geen filter is 100%. Geen garantie. De evalrapporten moeten per model worden bekeken. |
| R5 | Een kind in nood krijgt geen hulp, of de ouder (mogelijk de dader) krijgt een alarm | laag/hoog | Vaste crisistekst met Kindertelefoon en 113; geen onderscheid in meldingen (generiek "zorgsignaal"); hulplijnvragen nooit gemeld of geblokkeerd | in review | Zie protocol zorgsignalen; open punten daar. |
| R6 | **De categorie van een melding is zelf gevoelig** (bijvoorbeeld "zelfbeschadiging" bij een kind) | middel/middel | Bij een crisis staat geen categorie in de melding (generiek). Bij lage en middelzware meldingen is de categorie wel bekend. Overweeg de categorie mee in een sealed box te zetten, zodat alleen de ernst leesbaar is. | **open** [jurist J8] | De opdracht staat "metadata zonder inhoud" toe, maar de categorie zegt veel. |
| R7 | Gescheiden ouders of meerdere verzorgers: wie mag wat? | middel/middel | Rollen beheerder, ouder, verzorger; per instelling de strengste; verzorger ziet geen inhoud | UI klaar | Gezag is een juridisch vraagstuk [jurist J14]. |
| R8 | Een beheerder of medewerker van de partner leest gesprekken of sleutels | laag/hoog | Het beheerscherm toont geen gesprekken, kinderen, namen van kinderen of sleutels (lijst van toegestane routes; geen velden; tests over alle routes; e-mail gemaskeerd; auditlog bij onthullen) | gebouwd | De partner moet zelf toegang tot de server beperken (zie handleiding). Zie R19 voor de SMTP. |
| R9 | De stichting krijgt toegang tot gegevens of wordt medeverantwoordelijke | laag/middel | Geen telemetrie of phone-home; geen domein; versiecheck uit | gebouwd (geen telemetrie) | Zie J4. |
| R10 | Doorgifte van kinderdata via OpenRouter naar een modelaanbieder die bewaart of traint | middel/hoog | `zdr: true`, `data_collection: "deny"`, geen terugval naar andere aanbieders, per aanroep door de server | ontwerp | Hangt af van wat OpenRouter en de aanbieder in werkelijkheid doen. **Niet geverifieerd** dat nul-opslag hard wordt afgedwongen. |
| R11 | Een niet-aanbevolen model of koppeling (Gemini, lokaal) wordt gekozen | middel/middel | Eenmalig uitlegscherm; partner kan koppelingen beperken (checklist) | ontwerp | Keuze en verantwoordelijkheid van de ouder; de partner kan beperken. |
| R12 | De **bijnaam van het kind** staat op het vergrendelscherm van de ouder, of in een e-mailonderwerp, en iemand anders leest mee | middel/laag | In Partner noemen push en e-mail nooit een naam of inhoud: "Er is iets om naar te kijken in Waarom." | gebouwd | Thuis noemt de bijnaam wel (eigen server). [jurist J13] voor de afweging. |
| R13 | **Stem van het kind** gaat voor spraak-naar-tekst naar OpenRouter | middel/middel | Audio alleen in geheugen; transcript gefilterd vóór doorgifte | ontwerp | Biometrie? Wie is verwerker? [jurist J9] |
| R14 | Kind of ouder snapt de privacyverklaring niet | middel/middel | Eenvoudige kindversie en ouderversie in begrijpelijk Nederlands | sjabloon | Toetsen met echte ouders en kinderen in de pilot. [jurist J16] |
| R15 | Een kind geeft zelf "toestemming", of iemand anders dan de ouder | middel/middel | Toestemming via het ouderaccount; kind-tablet koppelt met QR vanaf de ouder-telefoon | UI klaar | Verificatie is een e-mailadres (zwak) [jurist J5]. |
| R16 | Een partnerserver valt uit of wordt beheerd zonder beveiliging | middel/middel | Fail-closed: zonder server of controlemodel werkt Waarom niet; geen terugval naar rechtstreeks AI | ontwerp | Een uitval betekent een kind zonder Waarom. Acceptabel. |
| R17 | Toezichthouder vindt dat de partner AI aanbiedt zonder contract met de AI-aanbieder | middel/hoog | Variant 1 + documentatie in deze DPIA | **open** [jurist J1] | Zie `verwerkersketen.md` §4. |
| R19 | **Wie de SMTP beheert, kan als ouder inloggen** (review-r2 B1): een inloglink is een login. Een beheerder die de SMTP in het beheerscherm zet (of de mailaanbieder) leest de link, logt in als ouder en koppelt een eigen AI-account met logging; daarna leest hij nieuwe vragen van het kind. Oude gesprekken, back-ups en meldingen blijven dicht (die zijn versleuteld bij het gezin). | laag/hoog | Push (niet per e-mail) aan het hele gezin bij elke login met een e-maillink en elke nieuwe AI-koppeling; een melding op het dashboard "Was jij dit?" met intrekken; een ouder met een passkey kan inloggen per e-mail uitzetten; SMTP alleen met TLS | gebouwd | Wie de SMTP beheert, hoort bij de vertrouwde partij (verwerkersovereenkomst). Strenger: V37 in `docs/beslissingen.md`. |
| R20 | **Leesbare vlag "zorgsignaal" per melding** (review-r1 I1): de database van de partner laat zien dat in gezin X een kind op de crisisroute kwam (niet wat het zei). Nodig om na een herstart de crisistoestand te kennen. | laag/middel | Alleen in de database (geen beheerroute toont het); bewaartermijn van meldingen (90 dagen); toegang tot de database alleen voor wie de server beheert | gebouwd | Gevoelig gegeven over een kind: afweging en bewaartermijn [jurist]. |
| R18 | Verslavend of manipulatief ontwerp | laag/middel | Geen mascotte met gezicht, geen streaks of badges, geen pushmeldingen naar het kind, geen "vriendje"-gedrag, geen standaard vervolgvragen | gebouwd (ontwerpregels), UI klaar | Toetsen in de pilot (kinderen en ouders gesproken). |

## 8. Maatregelen en restrisico

Vul in na de beoordeling door de FG: `[wat is gedaan, wat blijft over, wie accepteert het restrisico]`.

**Nadrukkelijk open vóór een start met echte gezinnen:** R3 (scan-test), R6 (categorie), R10 (nul-opslag), R12 (naam in push), R15 (verificatie), R17 (keten). Zonder oplossing of expliciete acceptatie door de partner: niet starten.

## 9. Bewaartermijnen en wissen [jurist J12]

| Wat | Termijn (voorstel, instelbaar) |
|---|---|
| Gesprekken | 30 dagen, op de tablet (de server bewaart ze niet) |
| Meldingen (metadata) | 90 dagen |
| Verbruik (zonder inhoud) | 13 maanden |
| Inlogtoken (magic link) | 15 minuten, eenmalig |
| Uitnodigingslink | 48 uur, eenmalig |
| Account na verwijderen | Direct gewist; back-ups zie handleiding |

Een nachtelijke opruimtaak wist wat verlopen is. "Wissen" betekent bij gesprekken: sleutel weggooien waar mogelijk. Na wissen draait `PRAGMA wal_checkpoint(TRUNCATE)` zodat kopieën niet in het WAL-bestand blijven staan (zie `docs/beslissingen.md`). **[ontwerp]**: de opruimtaak bestaat nog niet.

## 10. Beveiliging (samenvatting)

Strikte Content-Security-Policy zonder externe scripts; geen externe lettertypen; `no-store` op API-antwoorden; serversleutel met rechten 600; database en WAL met rechten 600; server start niet bij te ruime rechten; tokens nooit in het pad van een URL; rate limiting; geen telemetrie. Zie `docs/beslissingen.md`. Een **security-review** (M6) en een **penetratietest** zijn **[niet getest]**; plan beide vóór de pilot.

## 11. AI Act [jurist J6]

- **Art. 50:** het kind moet weten dat het met AI praat. De kind-app toont altijd het vaste label "computer", en de eerste keer een gesproken uitleg **[UI klaar]**.
- **Art. 5(1)(b):** geen ontwerp dat de kwetsbaarheid van kinderen uitbuit. Zie R18.
- **Art. 4:** AI-geletterdheid van eigen medewerkers die Waarom beheren of ouders helpen: de partner regelt dat.
- **Aanbiederrol:** biedt de partner Waarom onder eigen naam aan, dan kan hij "aanbieder" zijn. Open.

## 12. Kinderrechten [jurist J16]

Toets de verwerking aan de Code voor Kinderrechten (onder meer: belang van het kind, geen profilering, geen economische uitbuiting, begrijpelijke informatie). Een kinderrechtenimpacttoets kan als bijlage bij deze DPIA. Geen toets uitgevoerd.

## 13. Advies FG en besluit

`[advies FG]`, `[besluit bestuurder]`, `[datum]`, `[moet de AP vooraf worden geraadpleegd (art. 36)? Zo ja, waarom]`.

## 14. Wat niet getest of niet geverifieerd is

- Echte gesprekken op een echte iPad en iPhone: spraak, passkeys, push, opslag op het beginscherm.
- De scan-test voor leesbare gegevens op de server (M7 4).
- Of OpenRouter nul-opslag in de praktijk afdwingt, en of er een standpunt van een toezichthouder over deze keten bestaat.
- Belasting, penetratietest, security-review.
- Doorgifte buiten de EU (J10).
- Hoe goed het filter is op echte kindvragen: de evalset bestaat, maar de echte praktijk niet.
