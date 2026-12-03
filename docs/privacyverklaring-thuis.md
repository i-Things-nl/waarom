# Privacyverklaring Waarom Thuis: sjabloon

*Sjabloon, versie 0.1, 3 december 2026. **Niet juridisch getoetst.** Bij Waarom Thuis draait de ouder de server zelf, voor het eigen gezin. Dit sjabloon is bedoeld voor de ouder (de beheerder) die het wil aanpassen en aan andere ouders in het gezin, of aan de kinderen, wil geven. Punten met **[jurist]** moeten getoetst worden: zie "Voor de jurist" onderaan. Velden `[ … ]` zijn in te vullen. Deze tekst belooft niets wat de software nog niet doet; per onderdeel staat de stand.*

---

# Deel A: voor ouders en verzorgers

## 1. Wie is verantwoordelijk

U draait Waarom Thuis zelf, op uw eigen computer, voor uw eigen gezin. **U bent zelf de beheerder** van de gegevens. De makers van Waarom (`[naam stichting]`) hebben **geen server, geen domein voor Waarom Thuis, geen toegang tot uw computer en ontvangen geen gegevens**. Zij zijn alleen de leverancier van de software.

Waarschijnlijk valt het gebruik door een ouder voor het eigen gezin onder de **huishoudelijke uitzondering** van de AVG **[jurist]**. Dan is de AVG niet op u van toepassing. Het geldt niet voor de partijen die u inschakelt, zoals OpenRouter, de AI-aanbieder en Tailscale: voor hun eigen verwerking blijven zij onder de AVG vallen. Ook het kind heeft eigen rechten en belangen, ook ten opzichte van u.

## 2. Wat staat waar

| Gegeven | Waar | Hoe beveiligd | Stand |
|---|---|---|---|
| Uw inloggegevens (passkey, herstelcode) | Op uw computer | Passkey; herstelcode op de herstelkaart | ontwerp (M2) |
| Bijnaam en leeftijdsgroep van uw kind | Op uw computer | Bestandsrechten 600 | ontwerp |
| Gesprekken van uw kind | **Op uw computer**, versleuteld in de database | Gezinssleutel, te herstellen met de herstelkaart | ontwerp (M2, M4) |
| AI-sleutel (OpenRouter of een andere) | Op uw computer, versleuteld met een serversleutel | Bestandsrechten 600; nooit in logs of op de tablet | ontwerp |
| Meldingen aan u (zonder gespreksinhoud) | Op uw computer | | ontwerp |
| Verbruik in euro's en aantal vragen | Op uw computer | | ontwerp |
| Instellingen (tijden, budget, onderwerpen, afspraken) | Op uw computer | | ontwerp |
| Pushabonnementen | Op uw computer | | ontwerp |
| Herstelkaart | **Alleen bij u** (papier of pdf) | Door u bewaard | ontwerp |
| Back-up | Op de USB-stick of NAS-map die u kiest | Versleuteld | ontwerp (M5) |

Op de **tablet** van uw kind staat een apparaattoken en wat de browser nodig heeft voor de app. **De AI-sleutel staat nooit op de tablet.**

Wat **gebouwd** is: de basis van de server (bestandsrechten, sleutelbeheer, een logger die geen inhoud bewaart, beveiligingsheaders). De rest is nog **ontwerp** of in aanbouw. Zie de ouderhandleiding, hoofdstuk 14.

## 3. Wat er naar buiten gaat

| Naar wie | Wat | Waarom | Contract |
|---|---|---|---|
| **OpenRouter** (uw eigen account) | De vraag van uw kind, **gefilterd** (namen uit uw gezinsprofiel, adressen, telefoonnummers, e-mail en schoolnamen zijn vervangen door placeholders), de vaste instructies, en eventueel een opname voor spraak-naar-tekst | Het antwoord maken | **Uw eigen overeenkomst** met OpenRouter |
| **De modelaanbieder** (bijvoorbeeld Anthropic of OpenAI), via OpenRouter | Dezelfde inhoud | Het antwoord maken | Via OpenRouter |
| **Tailscale** (als u Funnel gebruikt) | Versleuteld verkeer; Tailscale kan de inhoud niet lezen. Het weet wel dat er verkeer is. | Veilige verbinding via https | Voorwaarden van Tailscale |
| De **pushdienst** van uw telefoon (Apple of Google) | Een melding zonder gespreksinhoud. De tekst bevat de bijnaam van uw kind: "Er is iets om naar te kijken bij Sam." | U waarschuwen | Voorwaarden van Apple of Google |
| Een **e-mailaanbieder** als u e-mailterugval aanzet | Uw e-mailadres en een inloglink | Terugval bij een melding | `[uw aanbieder]` |

**Waarom stuurt niets naar de makers.** Er is geen telemetrie, geen crashrapport en geen phone-home. De server kan het **openbare versienummer** opvragen om te melden dat er een nieuwe versie is. Dat geeft de makers wel een IP-adres; het is uit te zetten. **[jurist]** **[ontwerp]**: deze check bestaat nog niet.

**Wat uw kind aan OpenRouter vertelt, bepaalt u zelf mee:** u kunt kiezen voor een andere AI of een lokaal model. Kiest u zelf een andere aanbieder, dan is dat uw keuze en verantwoordelijkheid. Gratis modellen zijn voor kinderen af te raden: ze trainen vaak op de invoer.

**Waarom vragen wij OpenRouter om niets te bewaren:** bij elke aanroep geeft Waarom aan dat aanbieders de gegevens niet mogen bewaren en niet mogen trainen. Of ze dat doen, is hun zaak: wij kunnen dat niet controleren. **[ontwerp, niet getest]**

**Buiten de EU:** of OpenRouter en de modelaanbieders buiten de EU verwerken, is **niet vastgesteld** **[jurist]**.

## 4. Grondslag

Bij Waarom Thuis hoeft u geen toestemming aan iemand anders te vragen: u gebruikt de app voor uw eigen gezin. Wel vragen wij u in de app **te bevestigen** dat u de ouder of voogd bent, en wat uw kind ziet en wat u ziet. Het kind weet in elke leeftijdsgroep wat u ziet (zie hieronder).

## 5. Wat uw kind weet, en wat u ziet

| Leeftijd | U ziet | Het kind weet |
|---|---|---|
| 3–5 | Hele gesprekken | Dat u meeleest |
| 6–8 | Samenvatting; opent u het hele gesprek, dan ziet het kind dat | Ja |
| 9–11 | Onderwerpen en weekoverzicht; hele gesprek alleen als het kind het deelt | Ja |
| 12+ | Zoals 9–11 | Ja |

Het kind ziet in de app, in gewone woorden, wat u ziet.

## 6. Zorgsignalen

Bij een zorgsignaal krijgt het kind een vaste tekst met de **Kindertelefoon (0800-0432)** en **113**, en krijgt u een melding "zorgsignaal" **zonder inhoud**. Alle crisismeldingen zien er voor u hetzelfde uit. Vraagt uw kind zelf naar de Kindertelefoon of 113, dan krijgt u daar **nooit** een melding van. Waarom is geen hulpverlener en kan iets missen. De categorie van een melding is gevoelig **[jurist]**.

## 7. Hoe lang

| Wat | Standaard | U kunt het aanpassen |
|---|---|---|
| Gesprekken | 30 dagen | Ja |
| Meldingen | 90 dagen | Ja |
| Verbruik (zonder inhoud) | 13 maanden | |
| Inloglink | n.v.t. bij Thuis; passkey | |
| Back-ups | Zo lang als u ze bewaart | Ja |

Een nachtelijke opruimtaak wist wat verlopen is. Wissen betekent bij gesprekken: de sleutel weggooien waar dat kan. Kopieën kunnen nog tot de volgende opruiming in een logbestand van de database staan. **[ontwerp]** De opruimtaak bestaat nog niet.

## 8. Uw rechten

Omdat u zelf beheerder bent, kunt u alles zelf: **exporteren, wijzigen, wissen en intrekken** (Instellingen → Jouw gegevens). Uw kind kan zijn eigen gesprekken wissen **[ontwerp]**. Wilt u een klacht indienen over OpenRouter, Tailscale of Apple/Google, dan doet u dat bij hen en bij de Autoriteit Persoonsgegevens.

**Herstelkaart kwijt = gesprekken kwijt.** Zonder de herstelkaart kunnen de gesprekken niet worden teruggehaald, ook niet door de makers. Dat hebt u vooraf gelezen.

## 9. Beveiliging

De server logt **geen** inhoud, sleutels of tekst van gesprekken. De AI-sleutel is versleuteld. De server start niet als de sleutel of de database te ruim leesbaar is. De app gebruikt geen externe scripts, lettertypen of volgsystemen en toont geen reclame. **Geen enkel filter of beveiliging is perfect.** Een security-review en een penetratietest zijn **nog niet gedaan**. De computer is bij Funnel via internet bereikbaar; houd hem en Docker up-to-date.

## 10. Vragen

Waarom Thuis is open-sourcesoftware van `[naam stichting]` (EUPL-1.2), **zonder garantie**. Vragen over de software: `[contact stichting]`. Vragen over uw eigen gegevens: u bent zelf beheerder.

---

# Deel B: voor kinderen (eenvoudige taal)

*Doel: ± taalniveau groep 5 tot 8, korte zinnen. Test met echte kinderen, vóór gebruik. **[jurist]***

## Wat is Waarom?

Waarom is een **computerprogramma**. Je kunt het vragen stellen. Het is geen mens en geen vriend. Het kan fouten maken.

## Wie kan zien wat ik vraag?

- **Papa of mama** (of een andere ouder) kan zien waarover je vragen gaan. Soms kan een ouder ook je hele gesprek lezen. Dat hangt van je leeftijd af. Je kunt het zelf zien in "Wat ziet mijn ouder?".
- **De mensen die Waarom hebben gemaakt** zien niets. Ze hebben geen toegang.
- **De computer die het antwoord maakt** krijgt je vraag even. Je naam, adres en telefoonnummer haalt Waarom er zelf uit.

## Wat doet Waarom met mijn naam?

Waarom kent alleen je **bijnaam**. Zeg of typ liever geen echte naam, adres of telefoonnummer.

## Wat als ik iets heel naars vertel?

Soms vertel je iets waar je je niet fijn bij voelt. Dan zegt Waarom: **praat met een volwassene die je vertrouwt**. Je kunt ook de **Kindertelefoon** bellen: **0800-0432**. Dat is gratis en je hoeft je naam niet te zeggen. Is er nu gevaar? Bel **112**.

Als je zelf naar de Kindertelefoon vraagt, ziet je ouder dat **niet**.

Soms krijgt je ouder een bericht dat Waarom zich zorgen maakt. Er staat dan **niet** in wat je zei.

## Kan ik gesprekken weghalen?

Ja, dat kun je zelf. `[Alleen vermelden als de functie is gebouwd: nu ontwerp.]`

## Wat als ik het niet snap?

Vraag het aan een volwassene die je vertrouwt.

---

# Voor de jurist

Dit sjabloon is niet getoetst. Dit moet een jurist beoordelen:

| # | Vraag | Voorlopig in dit sjabloon |
|---|---|---|
| T1 | Valt een ouder die Waarom Thuis voor het eigen gezin draait onder de **huishoudelijke uitzondering**? Wat verandert er als Funnel de computer publiek bereikbaar maakt? | Ja, waarschijnlijk |
| T2 | Blijft de **stichting** "alleen software" als de server het **openbare versienummer** opvraagt of standaardinstructies en een filter meelevert? | Ja, zolang er geen telemetrie, geen domein en geen toegang is; check uit te zetten |
| T3 | Is de **categorie van een melding** gevoelig (bijvoorbeeld "zelfbeschadiging") en hoort ze versleuteld? | Bij een crisis staat geen categorie in de melding; bij lage en middelzware wel; open |
| T4 | Staat de **bijnaam van het kind** in de tekst van een pushmelding op het vergrendelscherm? | Ja, nu; open |
| T5 | **Doorgifte buiten de EU** door OpenRouter en de modelaanbieders; spraak (opname) van kinderen naar spraak-naar-tekst | Niet vastgesteld |
| T6 | De **voorwaarden van OpenRouter, Anthropic en OpenAI** voor het gebruik door of voor minderjarigen via het account van de ouder | Niet nagevraagd; schriftelijk navragen |
| T7 | **Gescheiden ouders** en rollen (beheerder, ouder, verzorger): wie mag wat? Eén gezin per server | Strengste instelling geldt; niet beslist |
| T8 | Is de **kindversie** begrijpelijk genoeg (art. 12 AVG) en volstaat dit voor een thuisgebruiker? | Open |
| T9 | **Productaansprakelijkheid** voor de stichting (gratis open source buiten commerciële activiteit) | Niet uitgewerkt |
| T10 | **AI Act art. 50** (melden dat het kind met AI praat) en **art. 5** (geen uitbuiting van kwetsbaarheid) voor de softwareaanbieder | Label "computer" en geen vriend-gedrag in het ontwerp |
