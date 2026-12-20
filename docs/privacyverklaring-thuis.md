# Privacyverklaring Waarom Thuis, voor ouders

Versie: 2026-12-20

*Bij Waarom Thuis draait de ouder de server zelf, voor het eigen gezin. Per onderdeel staat wat er nu echt is en wat nog niet. Punten met **[jurist]** moeten nog door een jurist worden getoetst. Velden `[ … ]` zijn in te vullen.*

---

## 1. Wie is verantwoordelijk

Jij draait Waarom Thuis zelf, op je eigen computer, voor je eigen gezin. **Jij bent zelf de beheerder** van de gegevens. De makers van Waarom (`[naam stichting]`) hebben **geen server, geen domein voor Waarom Thuis, geen toegang tot je computer en ontvangen geen gegevens**. Zij zijn alleen de leverancier van de software.

Waarschijnlijk valt het gebruik door een ouder voor het eigen gezin onder de **huishoudelijke uitzondering** van de AVG **[jurist]**. Dan is de AVG niet op jou van toepassing. Het geldt niet voor de partijen die je inschakelt, zoals OpenRouter, de AI-aanbieder en Tailscale: voor hun eigen verwerking blijven zij onder de AVG vallen. Ook je kind heeft eigen rechten en belangen, ook ten opzichte van jou.

## 2. Wat staat waar

| Gegeven | Waar | Hoe beveiligd | Stand |
|---|---|---|---|
| Je inloggegevens (passkey, herstelcode) | Op je computer | Passkey; de herstelcode staat alleen op je herstelkaart | gebouwd |
| Bijnaam en leeftijdsgroep van je kind | Op je computer | Bestandsrechten: alleen de server zelf kan erbij | gebouwd |
| Gesprekken van je kind | **Op je computer**, versleuteld in de database (AES-256) | Een gezinssleutel, die zelf versleuteld is met de serversleutel in de gegevensmap | gebouwd |
| AI-sleutel (OpenRouter) | Op je computer, versleuteld | Nooit in logs en nooit op de tablet | gebouwd |
| Meldingen aan jou (zonder gespreksinhoud) | Op je computer | | gebouwd |
| Verbruik in euro's en aantal vragen | Op je computer | | gebouwd |
| Instellingen (tijden, budget, onderwerpen, afspraken) | Op je computer, **niet versleuteld** in de database. Dat geldt ook voor de vrije tekst die je bij de afspraken schrijft | Bestandsrechten: alleen de server zelf kan erbij | gebouwd |
| Pushabonnementen en je e-mailadres (als je terugval aanzet) | Op je computer, **niet versleuteld** in de database | Bestandsrechten: alleen de server zelf kan erbij | gebouwd |
| Herstelkaart | **Alleen bij jou** (papier of pdf) | Door jou bewaard | gebouwd |
| Back-up | Op de USB-stick of NAS-map die je kiest | Versleuteld (AES-256-GCM); alleen te openen met een herstelkaart | Elke dag één, standaard 14 bewaard |

Op de **tablet** van je kind staat een apparaattoken en wat de browser nodig heeft voor de app. **De AI-sleutel staat nooit op de tablet.**

**Wat de versleuteling wel en niet beschermt.** Ze beschermt tegen iemand die alleen een kopie van het databasebestand heeft, bijvoorbeeld een gestolen schijf of een back-up zonder de gegevensmap. Ze beschermt **niet** tegen iemand die toegang heeft tot de draaiende server of tot de hele gegevensmap: daar staat de serversleutel naast. Houd je computer dus zelf veilig.

**Herstelkaart en back-up.** Met je herstelkaart kom je weer in je gezin als je je passkey kwijt bent, en dezelfde kaart opent je back-ups op een nieuwe computer. In elke back-up zit de sleutel van Waarom, ingepakt per herstelkaart van de beheerder en de ouders (**nooit** van een verzorger). Wie een back-up én zo'n kaart heeft, kan alles lezen, ook gesprekken die je kind niet deelde. Bewaar de kaart dus niet bij de USB-stick. De kaart van een ouder die later uit het gezin gaat, blijft de back-ups openen die gemaakt zijn toen hij nog ouder was; nieuwe back-ups niet meer. Een back-up zonder kaart is voor niemand te openen, ook niet voor de makers.

## 3. Wat er naar buiten gaat

| Naar wie | Wat | Waarom | Contract |
|---|---|---|---|
| **OpenRouter** (je eigen account) | De vraag van je kind, **gefilterd** (namen uit je gezinsprofiel, adressen, telefoonnummers, e-mailadressen en schoolnamen zijn vervangen door placeholders), de vaste instructies, en bij spraak een korte opname die in het geheugen blijft en niet wordt opgeslagen | Het antwoord maken | **Je eigen overeenkomst** met OpenRouter |
| **De modelaanbieder** (bijvoorbeeld Anthropic of OpenAI), via OpenRouter | Dezelfde inhoud | Het antwoord maken | Via OpenRouter |
| **Google Text-to-Speech**, alleen als je de Google-stemmen aanzet (sleutel in `.env`) | De tekst die wordt voorgelezen: het antwoord dat al door het filter kwam. Geen naam, geen kind-id, geen opname | Vier van de tien stemmen (vrouwen) maken. Zonder sleutel leest Nathalie (lokaal) voor | Voorwaarden van Google Cloud; Waarom gebruikt het EU-adres. **[jurist]** |
| **Tailscale** (als je Funnel gebruikt) | Versleuteld verkeer; Tailscale kan de inhoud niet lezen, maar weet wel dat er verkeer is | Veilige verbinding via https | Voorwaarden van Tailscale. **Nog niet gebouwd**: de installatiewizard volgt |
| De **pushdienst** van je telefoon (Apple of Google) | Een melding zonder gespreksinhoud: "Er is iets om naar te kijken bij Sam." (met de bijnaam van je kind) | Jou waarschuwen | Voorwaarden van Apple of Google |
| Een **e-mailaanbieder**, als je e-mailterugval aanzet | Je e-mailadres en een inloglink, zonder gespreksinhoud | Terugval bij een melding | `[jouw aanbieder]` |

**Waarom gaat er niets naar de makers.** Er is geen telemetrie, geen crashrapport en geen phone-home. Een controle op een nieuwe versie bestaat nog niet; komt die er, dan is hij uit te zetten.

**Wat je kind aan OpenRouter vertelt, bepaal je zelf mee:** je kunt later kiezen voor een andere AI of een lokaal model. Kies je zelf een andere aanbieder, dan is dat jouw keuze en verantwoordelijkheid. Gratis modellen zijn voor kinderen af te raden: ze trainen vaak op de invoer.

**Waarom vragen we OpenRouter om niets te bewaren.** Bij elke aanroep geeft Waarom aan dat aanbieders de gegevens niet mogen bewaren (zero data retention) en niet mogen gebruiken om te trainen, en er is geen terugval naar een aanbieder die dat niet toezegt. Of een aanbieder zich daaraan houdt, is hun zaak: wij kunnen dat niet controleren.

**Buiten de EU.** Of OpenRouter en de modelaanbieders buiten de EU verwerken, is **niet vastgesteld** **[jurist]**.

## 4. Grondslag

Bij Waarom Thuis hoef je geen toestemming aan iemand anders te vragen: je gebruikt de app voor je eigen gezin. Wel vragen wij je in de app **te bevestigen** dat je de ouder of voogd bent, en wat je kind ziet en wat jij ziet. Het kind weet in elke leeftijdsgroep wat jij ziet (zie hieronder). Je toestemming leggen we vast met de versie van deze tekst en het tijdstip; er staat geen gespreksinhoud in.

## 5. Wat je kind weet, en wat jij ziet

| Leeftijd | Jij ziet | Het kind weet |
|---|---|---|
| 3–5 | Hele gesprekken | Ja, dat je meeleest |
| 6–8 | Een samenvatting. Open je het hele gesprek, dan ziet het kind dat | Ja |
| 9–11 | Onderwerpen en een weekoverzicht. Een heel gesprek alleen als het kind het deelt | Ja |
| 12+ | Zoals 9–11 | Ja |

Het kind ziet in de app, in gewone woorden, wat jij ziet. Bij meerdere ouders in een gezin geldt de **strengste** instelling.

## 6. Zorgsignalen

Bij een zorgsignaal krijgt het kind een vaste tekst met de **Kindertelefoon (0800-0432)** en het nummer van **113**, en krijg jij een melding **zonder inhoud**. Alle zorgmeldingen zien er voor jou hetzelfde uit; bij een ernstig signaal is dat een push, met e-mail als terugval. Minder dringende meldingen komen gebundeld (dagelijks of wekelijks). Praat je kind zelf met Waarom over de Kindertelefoon, dan krijg jij daar **geen** melding van. Wat je kind bij een zorgsignaal of over een hulplijn vraagt, en wat Waarom dan antwoordt, zie je **niet** terug: niet in het gesprek, niet in de samenvatting en niet in de export. Dat geldt bij elke leeftijd, ook als je kind een gesprek met je deelt. Zo kan een kind altijd hulp zoeken. Waarom is geen hulpverlener en kan iets missen. Je kunt bij een melding aangeven of ze terecht was; zo leert Waarom minder onnodig te melden. De categorie van een melding is gevoelig **[jurist]**.

## 7. Hoe lang

| Wat | Standaard | Je kunt het aanpassen |
|---|---|---|
| Gesprekken | 30 dagen | Ja (Instellingen) |
| Meldingen | 90 dagen | Ja (Instellingen) |
| Verbruik (zonder inhoud) | 13 maanden | Nee |
| Inloglink en koppelcodes | Minuten tot dagen; verlopen rijen worden opgeruimd | Nee |
| Back-ups | Het aantal dat je kiest (standaard 14 dagen, hooguit 90) | Ja: bij "Gezin verwijderen" gaan ook de back-ups in de gekozen map weg |

Elke nacht wist een opruimtaak wat verlopen is. Wissen betekent dat de gegevens uit de database gaan. Kopieën kunnen daarna nog kort in een logbestand van de database staan tot de volgende opruiming. Je kind kan ook zelf alle eigen gesprekken wissen; jij ziet dan alleen *dat* dat gebeurd is.

**Wissen en back-ups.** Wat gewist is (door je kind, door jou of door de opruimtaak), is weg uit Waarom. In de back-ups van de dagen daarvoor staat het nog, tot die back-ups zijn opgeruimd: standaard na 14 dagen, of zoveel als je koos. Zet je een oudere back-up terug, dan komt wat daarna gewist is dus terug. Bij "Gezin verwijderen" wist Waarom ook de back-ups in de gekozen map; kopieën die je zelf ergens anders zette, ziet Waarom niet.

## 8. Je rechten

Omdat je zelf beheerder bent, kun je alles zelf: **exporteren** (Instellingen → Jouw gegevens), wijzigen, **wissen** en toestemming **intrekken**. Dat laatste doe je per kind; daarna stopt Waarom voor dat kind. Wil je een klacht indienen over OpenRouter, Tailscale of Apple/Google, dan doe je dat bij hen en bij de Autoriteit Persoonsgegevens.

**Herstelkaart kwijt = gesprekken mogelijk kwijt.** Zonder de herstelkaart kom je zonder passkey niet meer binnen, en een back-up gaat zonder herstelkaart niet open: dan kunnen de gesprekken niet worden teruggehaald, ook niet door de makers. Dat heb je vooraf gelezen.

## 9. Beveiliging

De server logt **geen** inhoud, sleutels of tekst van gesprekken. De AI-sleutel is versleuteld. De server start niet als de sleutel of de database te ruim leesbaar is. De app gebruikt geen externe scripts, lettertypen of volgsystemen en toont geen reclame. **Geen enkel filter of beveiliging is perfect.** Een security-review en een penetratietest zijn **nog niet gedaan**. Is je computer via internet bereikbaar (Funnel), houd hem en Docker dan up-to-date.

## 10. Vragen

Waarom Thuis is open-sourcesoftware van `[naam stichting]` (EUPL-1.2), **zonder garantie**. Vragen over de software: `[contact stichting]`. Vragen over je eigen gegevens: jij bent zelf beheerder.

---

# Voor de jurist

Deze tekst is niet getoetst. Dit moet een jurist beoordelen. (Deze sectie staat niet in de app.)

| # | Vraag | Voorlopig in deze tekst |
|---|---|---|
| T1 | Valt een ouder die Waarom Thuis voor het eigen gezin draait onder de **huishoudelijke uitzondering**? Wat verandert er als Funnel de computer publiek bereikbaar maakt? | Ja, waarschijnlijk |
| T2 | Blijft de **stichting** "alleen software" als de server het **openbare versienummer** opvraagt of standaardinstructies en een filter meelevert? | Ja, zolang er geen telemetrie, geen domein en geen toegang is; de check bestaat nog niet |
| T3 | Is de **categorie van een melding** gevoelig (bijvoorbeeld "zelfbeschadiging") en hoort ze versleuteld? | Bij een crisis staat geen categorie in de melding; bij lage en middelzware wel; open |
| T4 | Staat de **bijnaam van het kind** in de tekst van een pushmelding op het vergrendelscherm? | Ja, nu; open |
| T5 | **Doorgifte buiten de EU** door OpenRouter en de modelaanbieders; spraak (opname) van kinderen naar spraak-naar-tekst | Niet vastgesteld |
| T6 | De **voorwaarden van OpenRouter, Anthropic en OpenAI** voor het gebruik door of voor minderjarigen via het account van de ouder | Niet nagevraagd; schriftelijk navragen |
| T7 | **Gescheiden ouders** en rollen (beheerder, ouder, verzorger): wie mag wat? Eén gezin per server | Strengste instelling geldt; niet beslist |
| T8 | Is de **kindversie** (`docs/privacy-kind.md`) begrijpelijk genoeg (art. 12 AVG) en volstaat dit voor een thuisgebruiker? | Open; test met echte kinderen |
| T9 | **Productaansprakelijkheid** voor de stichting (gratis open source buiten commerciële activiteit) | Niet uitgewerkt |
| T10 | **AI Act art. 50** (melden dat het kind met AI praat) en **art. 5** (geen uitbuiting van kwetsbaarheid) voor de softwareaanbieder | Label "computer" en geen vriend-gedrag in het ontwerp |
