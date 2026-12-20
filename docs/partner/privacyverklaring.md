# Privacyverklaring: sjabloon voor een partner

Versie: 2026-12-20

*Sjabloon, versie 0.1, 3 december 2026. **Niet juridisch getoetst** [jurist J5, J14, J16]. Velden `[ … ]` vult de partner in. Pas de tekst aan aan wat uw server in werkelijkheid doet: **beloof niets wat de software of uw organisatie niet waarmaakt.** Statuslabels: zie [`README.md`](README.md).*

*Voordat u dit publiceert: controleer elke zin tegen de bouwstand in [`README.md`](README.md) en tegen de testresultaten van de versie die u draait. Staat er "wij bewaren geen gesprekken op onze server", dan moet u dat kunnen aantonen (scan-test M7 4).*

---

# Deel A: voor ouders

## 1. Wie zijn wij

`[Naam partner]` (`[adres]`) is verantwoordelijk voor de verwerking van gegevens in Waarom via onze server. Vragen of verzoeken: `[e-mailadres / telefoon]`. Onze functionaris gegevensbescherming: `[naam, contact]`.

Waarom is open-sourcesoftware van `[naam stichting]`. De stichting draait geen server en ziet uw gegevens niet.

## 2. Wat is Waarom

Een kind stelt gesproken vragen aan een AI. Het kind praat met een **computerprogramma**, niet met een mens, en dat staat in beeld. Voor het antwoord gebruikt Waarom **uw eigen AI-account** (standaard OpenRouter). Wij kopen geen AI voor u in.

## 3. Welke gegevens wij bewaren

Op onze server:

- uw **e-mailadres**, en uw passkey of inloglink;
- uw **naam** (als u die invult) en rol (beheerder, ouder, verzorger);
- de **bijnaam** en **leeftijdsgroep** van uw kind;
- uw **toestemming**, met de datum en de versie van deze verklaring, ook per kind;
- uw **AI-sleutel**, versleuteld. Wij gebruiken die alleen voor de vragen van uw kinderen;
- uw instellingen (tijden, budget, onderwerpen, afspraken voor Waarom);
- **hoeveel** vragen en hoeveel euro per kind (zonder inhoud);
- **meldingen** aan u: wanneer, hoe ernstig, en of het een zorgsignaal was. Zonder de gesprekstekst. `[Bewaartermijn: 90 dagen.]`

**Gesprekken van uw kind bewaren wij niet leesbaar op onze server.** Ze staan versleuteld op de tablet van uw kind. De sleutel staat alleen op de apparaten van uw gezin. Wij kunnen ze niet lezen en niet terughalen.

*[Schrijf deze alinea alleen zo als de test van de partnerserver (M7) is geslaagd.]*

## 4. Waarom mogen wij dit

Wij vragen **uw toestemming** [jurist J5]. U geeft die voor uzelf en voor elk kind. U kunt die op elk moment intrekken in de ouderomgeving (Instellingen). Dan stopt Waarom voor dat kind en wissen wij de gegevens. `[Een bibliotheek of gemeente kan een publieke taak als grondslag kiezen; pas dan deze alinea aan.]`

Voor kinderen onder 16 jaar is toestemming van een ouder of voogd nodig. Wij kunnen alleen controleren dat u een geldig e-mailadres hebt en dat u bevestigt dat u ouder of voogd bent. `[Beschrijf of er meer controle komt.]`

## 5. Hoe een vraag verloopt

1. Het kind praat. De tablet stuurt de vraag naar onze server.
2. Onze server haalt persoonsgegevens uit de tekst (namen uit uw gezinsprofiel, adressen, telefoonnummers), laat een controlemodel de vraag beoordelen, en vraagt daarna een antwoord aan uw AI-account. Het antwoord wordt zin voor zin gecontroleerd.
3. Het antwoord gaat terug naar de tablet. **Onze server vergeet de vraag en het antwoord.**

Bij een zorgsignaal sturen wij u een melding **zonder inhoud** en zonder naam: "Er is iets om naar te kijken in Waarom." Pas in de app ziet u om welk kind het gaat. Zie ook 8.

## 6. Wie krijgen de gegevens

| Wie | Wat | Waarom |
|---|---|---|
| Onze hoster `[naam, land]` | Onze versleutelde database | Server draaien |
| Onze e-mailaanbieder `[naam, land]` | Uw e-mailadres en de inloglink | Inloggen |
| **OpenRouter**, via uw eigen account | De vraag van uw kind (na filtering), eventueel een tekst van een opname | Het antwoord maken |
| De **modelaanbieder** (bijvoorbeeld Anthropic of OpenAI), via OpenRouter | Dezelfde inhoud | Idem |
| **Google Text-to-Speech** `[alleen als de server een sleutel heeft]` | De tekst die wordt voorgelezen (het antwoord, na het filter), zonder naam of kind-id | Vier van de tien stemmen (vrouwen) maken |
| De pushdienst van uw telefoon (Apple, Google of Mozilla) | Een melding zonder inhoud | U waarschuwen |

**Voor het AI-deel geldt uw eigen overeenkomst met OpenRouter**, niet de onze. OpenRouter is alleen voor volwassenen en u bent accounthouder. Wij vragen OpenRouter en de aanbieder om de gegevens niet te bewaren en er niet op te trainen. Wij sturen dat bij elke aanroep mee, maar we kunnen niet zelf controleren of ze zich daaraan houden. Lees hun voorwaarden: `[links]`. `[Doorgifte buiten de EU: vul in na onderzoek, J10.]`

## 7. Hoe lang

| Wat | Hoe lang |
|---|---|
| Gesprekken op de tablet | `[30 dagen]` (u stelt dit in) |
| Meldingen | `[90 dagen]` |
| Verbruik per kind | `[13 maanden]` |
| Uw account | Tot u het gezin verwijdert |
| Inloglink | 15 minuten, één keer te gebruiken |

## 8. Zorgsignalen

Als Waarom denkt dat uw kind in nood is (bijvoorbeeld bij zelfbeschadiging of misbruik), toont het kind een vaste tekst: vanaf 6 jaar met de **Kindertelefoon (0800-0432)**, **113** (of gratis 0800-0113) en 112; bij 3–5 jaar zegt de tekst dat het kind het meteen aan een grote mens moet vertellen, met voor die volwassene **Veilig Thuis (0800-2000)** en 112. U krijgt een melding "zorgsignaal". Die melding noemt **niet** wat er is gezegd. Als uw kind zelf naar de Kindertelefoon of 113 vraagt, **krijgt u daar nooit een melding van**, zodat een kind altijd kan bellen. **Crisis- en hulplijnbeurten ziet een ouder nooit:** ze staan nergens blijvend, niet op de tablet, niet in een back-up en niet in een melding. Dat geldt ook voor wat er daarna in datzelfde gesprek wordt gezegd. De grens: wie de programmacode van de server kan aanpassen (de partner of een indringer), of de ontgrendelde tablet tijdens het gesprek in handen heeft, kan meer zien. Waarom is **geen hulpverlener** en geen alarmsysteem: het kan iets missen. `[Beschrijf of en hoe medewerkers van de partner meekijken: voorlopig niet. Zie protocol zorgsignalen.]`

## 9. Uw rechten

U kunt vragen om inzage, correctie, wissen, beperking, overdracht en bezwaar, en uw toestemming intrekken: in de app (export, verwijderen) of bij `[contact]`. Klagen kan bij de Autoriteit Persoonsgegevens.

**Let op:** raakt u de **herstelkaart** met de gezinssleutel kwijt, dan kunnen wij de gesprekken niet terughalen. Kwijt is kwijt.

## 10. Beveiliging

Wij versleutelen uw AI-sleutel, loggen geen inhoud, en gebruiken geen volgsystemen of reclame. Wij zetten Waarom stil bij een storing in het veiligheidsfilter (het werkt dan niet), en nemen nooit een route die het filter omzeilt. **Geen enkel filter is perfect.** Praat met uw kind over wat het doet.

---

# Deel B: voor kinderen (eenvoudige taal)

*Doel: ± taalniveau groep 5 tot 8, korte zinnen. Test dit met echte kinderen in de pilot. [jurist J16]*

## Wat is Waarom?

Waarom is een **computerprogramma**. Je kunt het vragen stellen. Het is geen mens en geen vriend. Het kan fouten maken.

## Wie kan zien wat ik vraag?

- **Mama of papa** kan zien waarover je vragen gaat. Bij kinderen tot 9 jaar kan je ouder je hele gesprekken lezen. Vanaf 9 jaar alleen als jij het deelt.
- **Wij**, de bibliotheek (of gemeente), kunnen je gesprekken **niet** lezen. Ze staan op jouw tablet.
- **De computer die het antwoord maakt** krijgt je vraag even, zonder je naam.

## Wat doet Waarom met mijn naam?

Wij hebben alleen je **bijnaam**. Zeg of typ liever geen echte naam, adres of telefoonnummer. Waarom haalt die woorden er zelf uit.

## Wat als ik iets heel naars vertel?

Soms vertel je iets waar je je niet fijn bij voelt. Dan zegt Waarom: praat met een volwassene die je vertrouwt. Je kunt ook de **Kindertelefoon** bellen: **0800-0432**. Dat is gratis en je hoeft je naam niet te zeggen. Is er nu gevaar? Bel **112**.

Als je zelf naar de Kindertelefoon vraagt, ziet je ouder dat **niet**.

Soms krijgt je ouder een melding dat Waarom zich zorgen maakt. Er staat dan niet in wat je zei.

## Kan ik gesprekken weghalen?

Vanaf 6 jaar kun je je gesprekken zelf wissen, ook op de tablet. Je ouder ziet dan alleen dat je gewist hebt.

## Wat als ik het niet snap?

Vraag het aan mama, papa of een volwassene die je vertrouwt. Of aan `[contact bibliotheek]`.
