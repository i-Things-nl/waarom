# Waarom Thuis: handleiding voor ouders

> **Concept, nog niet getest met echte ouders.** Deze handleiding is geschreven naar wat de software nu doet, niet naar wat we hopen. Niets is nog geprobeerd op een echte iPad, telefoon of Raspberry Pi, en niet met echte kinderen. Wat we niet hebben kunnen controleren, staat erbij.
>
> De schermafbeeldingen komen uit onze eigen app, met verzonnen gegevens (gezin "de Vries", kind "Sam") en een nagebootste AI. Ze zijn te maken met `npm run build && npm run handleiding`. Pagina's van OpenRouter en Tailscale hebben we niet nagemaakt: daar staat een plek voor een schermafbeelding, die komt van een ouder die het echt doet.

Deze handleiding is voor ouders die Waarom Thuis zelf draaien, op een kleine computer thuis. Gebruikt je bibliotheek of gemeente Waarom (de partnerversie)? Dan geldt een ander document.

## Inhoud

1. [Wat is Waarom, en wat heb je nodig](#1-wat-is-waarom-en-wat-heb-je-nodig)
2. [Installeren](#2-installeren)
3. [De wizard, stap voor stap](#3-de-wizard-stap-voor-stap)
4. [Een OpenRouter-account maken](#4-een-openrouter-account-maken)
5. [De tablet van je kind koppelen](#5-de-tablet-van-je-kind-koppelen)
6. [Wat je kind ziet](#6-wat-je-kind-ziet)
7. [Wat jij ziet, per leeftijd](#7-wat-jij-ziet-per-leeftijd)
8. [Meldingen en zorgsignalen](#8-meldingen-en-zorgsignalen)
9. [Hoe Waarom praat: gezinsregels](#9-hoe-waarom-praat-gezinsregels)
10. [Budget en tijden](#10-budget-en-tijden)
11. [Herstelkaart](#11-herstelkaart)
12. [Back-up en terugzetten](#12-back-up-en-terugzetten)
13. [Gegevens: exporteren, wissen, bewaartermijnen](#13-gegevens-exporteren-wissen-bewaartermijnen)
14. [Een andere ouder uitnodigen](#14-een-andere-ouder-uitnodigen)
15. [Als er iets misgaat](#15-als-er-iets-misgaat)
16. [Bekende beperkingen](#16-bekende-beperkingen)

---

## 1. Wat is Waarom, en wat heb je nodig

Waarom is een app waarmee je kind hardop vragen stelt aan een AI. Je kind praat met een **computerprogramma**, niet met een mens of een vriend. Dat staat altijd in beeld.

- **Alles draait bij jou thuis**, op een computer die jij beheert. De makers hebben geen server en zien niets.
- **De AI betaal je zelf**, via je eigen account bij OpenRouter. Wat dat kost, is niet gemeten met deze software. Een eerdere schatting was € 0,15 tot € 2 per kind per maand. Reken er niet op.
- **Geen filter is perfect.** Praat met je kind over wat het doet. Waarom vervangt jouw aandacht niet.

**Wat je nodig hebt**

| Wat | Waarvoor |
|---|---|
| Een kleine computer die altijd aan staat (Raspberry Pi 5, een NAS of een pc met Docker) | Hier draait Waarom |
| Een tablet voor je kind (iPad of Android) | Hier praat je kind |
| Je eigen telefoon | De ouderomgeving en meldingen |
| Een account bij OpenRouter, met tegoed | De AI (zie [hoofdstuk 4](#4-een-openrouter-account-maken)) |
| Een gratis account bij Tailscale | Een veilig https-adres |
| Een printer, of een pdf-bestand | De herstelkaart |
| Een USB-stick of NAS-map | Back-ups |
| Een uur de tijd | Reken op ruim een uur, de eerste keer |

**Voor wie dit niet is:** als je een computer niet zelf kunt instellen, past Waarom Thuis nog niet goed bij je. De installatie vraagt nu nog een terminal.

---

## 2. Installeren

De installatie staat beschreven in [`installatie-thuis.md`](installatie-thuis.md). Die uitleg staat daar één keer, zodat hij niet in twee documenten uit elkaar loopt. Kort:

1. Zet Tailscale klaar (één keer, in je browser).
2. Start Waarom op de computer.
3. Open de wizard in je browser, op je eigen wifi.

Hoofdstuk 3 loopt de wizard door met schermafbeeldingen.

> **Niet getest:** de installatie op een echte Raspberry Pi 5 en op een Synology-NAS. De stappen in `installatie-thuis.md` zijn beschreven, niet op die apparaten uitgeprobeerd.

---

## 3. De wizard, stap voor stap

De wizard heeft zes stappen. Je ziet bovenaan steeds waar je bent. Je kunt de pagina sluiten en later verdergaan: wat al gedaan is, blijft staan.

### Stap 1: een veilig adres

Je telefoon en tablet hebben een **https-adres** nodig, anders werkt Waarom niet goed op het beginscherm en zijn er geen meldingen. Waarom regelt dat met **Tailscale Funnel**.

![Stap 1: veilig adres](afbeeldingen/handleiding/01-wizard-veilig-adres.png)

Je logt in bij Tailscale. Waarom zet daarna zelf het adres aan en controleert of het van buiten werkt.

[SCHERMAFBEELDING Tailscale: inloggen en "Funnel" toestaan in het beheerscherm van Tailscale, wacht op ouder]

![Stap 1 gelukt](afbeeldingen/handleiding/02-wizard-adres-klaar.png)

*Let op: deze twee afbeeldingen komen uit de nagebootste wizard, want hier is geen Tailscale. De tekst op jouw scherm kan iets anders zijn.*

**Wat dit betekent voor je privacy.** De computer is nu via internet bereikbaar. De doorgeefservers van Tailscale kunnen de inhoud niet lezen, maar weten wel dát er verkeer is. Koppelen gaat per QR-code en per apparaat, er is geen open aanmelding, en pogingen om in te breken worden afgeremd. Funnel is bij Tailscale nog beta. De naam van het adres staat in een openbaar register: **geef de computer nooit de naam van je kind.**

Wil je er nu niet over nadenken? Zet **poort 8080 nooit door in je router**. Alles van buiten gaat via het adres van Tailscale.

**Onthoud de installatiecode** die de wizard nu laat zien (zoals `AB3D-EF7H`). Je hebt hem bij stap 2 nodig. Hij staat alleen op het scherm in je eigen wifi, zodat alleen iemand in je huis de eerste beheerder kan worden. Installeer dus niet via een gastnetwerk en houd gasten uit je wifi tijdens de installatie.

### Stap 2: inloggen met een passkey

Je typt de installatiecode, je naam en de naam van je gezin, en maakt een **passkey**. Dat is inloggen met je vingerafdruk, gezicht of schermcode. Er zijn geen wachtwoorden.

![Stap 2: inloggen](afbeeldingen/handleiding/03-wizard-inloggen.png)

> **Niet getest:** passkeys in een app op het beginscherm van een iPhone of Android. We hebben het getest met een nagebootste passkey in een computerbrowser.

Kan je apparaat geen passkey maken? Dan kun je kiezen voor alleen een herstelcode. Lees de waarschuwing goed: de volgende keer geeft de herstelcode je alleen een korte sessie waarin je alsnog een passkey moet maken. Lukt dat op dat apparaat niet, dan kom je er niet meer in. Gebruik waar het kan dus een apparaat dat wel passkeys kan.

### Stap 3: de herstelkaart

Dit is de belangrijkste stap. Lees de uitleg, vink aan dat je het begrijpt, en je ziet je herstelkaart.

![Uitleg herstelkaart](afbeeldingen/handleiding/04-herstelkaart-uitleg.png)

![De herstelkaart](afbeeldingen/handleiding/05-herstelkaart.png)

*De sleutel op deze afbeelding hoort bij een wegwerp-installatie en geldt nergens.*

Druk de kaart af of bewaar hem als pdf. Typ ter controle de 4 tekens van groep 3 en groep 6 over; het kleine nummer voor elke groep op de kaart laat zien welke dat zijn. Meer over wat de kaart doet, staat in [hoofdstuk 11](#11-herstelkaart).

### Stap 4: toestemming en AI koppelen

Je bevestigt dat je de ouder of voogd bent, en dat je hebt gelezen wat je kind ziet en wat jij ziet.

![Toestemming](afbeeldingen/handleiding/06-toestemming.png)

Daarna lees je wat er naar OpenRouter gaat en wat niet.

![AI uitleg](afbeeldingen/handleiding/07-ai-uitleg.png)

Dan kies je een **maximum per maand** en een **vervaldatum** voor de koppeling. Waarom stelt € 10 per maand en een jaar voor. Dat maximum is een rem aan de kant van OpenRouter. Kies je geen limiet, dan waarschuwt Waarom je. Zet liever een limiet.

![Limiet en vervaldatum](afbeeldingen/handleiding/08-ai-limiet.png)

Met "Koppelen" ga je naar OpenRouter om toestemming te geven en kom je terug in Waarom. Heb je nog geen OpenRouter-account? Maak dat eerst, zie [hoofdstuk 4](#4-een-openrouter-account-maken). De sleutel komt op je computer en **nooit op de tablet**.

### Stap 5: je eerste kind

Je typt een **bijnaam** (geen achternaam) en kiest de leeftijdsgroep: 3–5 (samen met jou), 6–8, 9–11 of 12+.

![Kind toevoegen](afbeeldingen/handleiding/09-kind-toevoegen.png)

Dan kies je hoeveel vragen per dag (3, 5 of 10) en een maximum per maand, de tijden, en een stem. Alles is later te veranderen.

![Vragen per dag](afbeeldingen/handleiding/10-kind-vragen.png)

Het laatste scherm is de QR-code voor de tablet, zie [hoofdstuk 5](#5-de-tablet-van-je-kind-koppelen). Heb je de tablet nu niet bij de hand, kies dan "Later koppelen".

### Stap 6: back-up

Kies de map (je USB-stick of NAS-map), het uur, en hoeveel back-ups blijven staan. Waarom maakt dan elke dag een versleutelde kopie.

![Back-up](afbeeldingen/handleiding/13-wizard-backup.png)

Kies een stick of map op een **ander apparaat dan de computer zelf**. Staat de back-up op dezelfde schijf, dan waarschuwt de wizard: die beschermt niet tegen een kapotte schijf. Test meteen of terugzetten werkt.

![Back-up gelukt](afbeeldingen/handleiding/14-wizard-backup-gelukt.png)

Dan ben je klaar.

![Klaar](afbeeldingen/handleiding/15-wizard-klaar.png)

---

## 4. Een OpenRouter-account maken

OpenRouter is de dienst waarmee Waarom een AI-model gebruikt. Jij betaalt OpenRouter; de makers van Waarom zien daar niets van. **OpenRouter is alleen voor volwassenen. Jij bent de accounthouder en verantwoordelijk voor alle gebruik via je account.**

Hieronder staat wat je daar moet doen. We hebben de site van OpenRouter niet nagemaakt of bekeken voor deze handleiding. Het kan er anders uitzien en de namen van knoppen kunnen veranderen.

1. **Maak een account** op de site van OpenRouter.

   [SCHERMAFBEELDING OpenRouter: account maken, wacht op ouder]

2. **Koop tegoed.** Begin klein, bijvoorbeeld € 5 tot € 10. Betalen kan meestal met een creditcard. Of iDEAL kan, hebben we niet gecontroleerd. Er komen kosten bovenop het tegoed; hoeveel, staat op de site van OpenRouter.

   [SCHERMAFBEELDING OpenRouter: tegoed kopen, wacht op ouder]

3. **Stel een limiet in.** Dat doe je in Waarom, bij stap 4 van de wizard: een maximum per maand (we stellen € 10 voor) en een vervaldatum (een jaar). Zo kan er nooit meer verbruikt worden dan jij wilt, ook niet als er iets misgaat.

4. **Koppel met Waarom.** In Waarom kies je "Koppelen". Je komt op OpenRouter en geeft toestemming. Daarna kom je vanzelf terug in Waarom.

   [SCHERMAFBEELDING OpenRouter: toestemming geven aan Waarom, wacht op ouder]

5. **Controleer de privacy-instellingen** (aanbevolen). Waarom vraagt bij elke vraag aan OpenRouter om **niets te bewaren** en **niet te trainen**. Of aanbieders zich daaraan houden, kunnen wij niet controleren. Kijk daarom zelf in je OpenRouter-account naar de instellingen voor het bewaren van gegevens en voor wat je toestaat.

   [SCHERMAFBEELDING OpenRouter: privacy-instellingen, wacht op ouder]

**Gebruik geen gratis modellen voor kinderen.** Die trainen vaak op wat je invoert.

Op het dashboard zie je later of de koppeling werkt, wat het kost, en je kunt de sleutel met één knop intrekken ("Sleutel intrekken"). Doe dat ook bij OpenRouter zelf als je denkt dat de sleutel is gelekt.

> **Niet gecontroleerd:** of een kind met alleen de sleutel de instellingen bij OpenRouter kan wijzigen. De sleutel staat daarom nooit op de tablet.

---

## 5. De tablet van je kind koppelen

In stap 5 van de wizard (of later via "Tablet koppelen" op het dashboard) zie je een QR-code.

![QR-code](afbeeldingen/handleiding/11-tablet-qr.png)

*Deze code was maar 5 minuten geldig en is al gebruikt.*

1. Open de camera of Safari op de tablet en scan de code. Die werkt **5 minuten en één keer**.
2. De tablet opent Waarom en laat een korte uitleg zien.
3. Je telefoon laat zien dat de tablet gekoppeld is.

![Gekoppeld](afbeeldingen/handleiding/12-tablet-gekoppeld.png)

4. Zet Waarom **op het beginscherm** van de tablet ("Zet op beginscherm" in het deelmenu van Safari). Dit is nodig. Anders kan een iPad na zeven dagen zonder gebruik de opgeslagen gegevens wissen, en werken de microfoon en andere dingen minder goed.

Je kunt de tablet later **intrekken** bij "Apparaten" op het dashboard. Hij werkt dan niet meer. Is de tablet kwijt? Doe dat dan meteen.

**Vergrendel de tablet** met Schermtijd (iPad) of Family Link (Android): geen andere browsers en geen ontwikkelaarsopties. Dat helpt, ook al zit de veiligheid vooral in de server.

> **Niet getest:** het scannen van de QR-code met een echte tablet, en spraak en de microfoon in een app op het beginscherm van een echte iPad.

---

## 6. Wat je kind ziet

Je kind tikt op de grote microfoonknop, stelt een vraag, en krijgt het antwoord voorgelezen. Je kind ziet eerst wat Waarom heeft verstaan ("Ik hoorde: …") en kan dat goed- of afkeuren.

![Welkom op de tablet](afbeeldingen/handleiding/20-kind-intro.png)

![Beginscherm van het kind](afbeeldingen/handleiding/21-kind-start.png)

- Bovenaan staat steeds dat Waarom een **computer** is.
- De bolletjes tonen hoeveel vragen er vandaag nog zijn. Zijn ze op, dan rondt Waarom vriendelijk af.
- Er is geen mascotte, geen beloning, geen streak en geen melding naar het kind.

**Je kind kan zelf zien wat jij ziet.** Onder de tegel "Wat zien mijn ouders?" staat het in gewone woorden. Vanaf 6 jaar kan je kind zijn eigen gesprekken wissen; jij ziet alleen *dát* het gebeurd is. Een back-up kan ze nog twee weken bewaren. Bij 3–5 is er geen wisknop.

![Wat zien je ouders?](afbeeldingen/handleiding/22-kind-ziet-wat-ouder-ziet.png)

---

## 7. Wat jij ziet, per leeftijd

Wat je ziet hangt af van de leeftijdsgroep van je kind. Je kind weet dat, in elke groep.

| Leeftijd | Dit zie je | Je kind weet dat |
|---|---|---|
| 3–5 | Hele gesprekken. Je kind gebruikt Waarom samen met jou. | Je meeleest |
| 6–8 | Een samenvatting. Open je het hele gesprek, dan ziet je kind dat. | Ja |
| 9–11 | Onderwerpen en een weekoverzicht. Een heel gesprek alleen als je kind het deelt. | Ja |
| 12+ | Zoals 9–11. | Ja |

Bij meerdere ouders in een gezin geldt per instelling de **strengste**.

### Wat je nooit ziet

Er is één uitzondering, voor alle leeftijden, ook voor 3–5.

**Elke beurt waarin Waarom een hulplijn noemt (zoals de Kindertelefoon of 113) zie je niet, en ook niet wat er daarna in datzelfde gesprek gezegd wordt.** Dat geldt ook voor de vraag van je kind die eraan voorafging. Het geldt ook voor de vaste teksten waarin een hulplijn staat, bijvoorbeeld als Waarom buiten de tijden dicht is en dat zo zegt. Een nieuw gesprek begint na 30 minuten pauze; dat zie je weer gewoon.

Bij kinderen van **3–5**, waar je anders hele gesprekken leest, betekent dit dat je soms minder ziet dan je verwacht: een gesprek kan halverwege ophouden in je overzicht. Dat is geen fout.

Waarom is dat zo? Een kind moet kunnen bellen of vragen om hulp zonder dat dat thuis te zien is. Soms is een ouder zelf degene over wie een kind zich zorgen maakt. Waarom kan niet weten of dat zo is, en kiest daarom voor de veilige kant: de woorden van zo'n moment zijn voor niemand thuis te lezen. Dat is geen verdenking van jou; het geldt in elk gezin hetzelfde.

Dat betekent niet dat je er niets van hoort. Bij een echt zorgsignaal krijg je wél een melding, maar zonder wat je kind zei. Lees verder bij [hoofdstuk 8](#8-meldingen-en-zorgsignalen). Vraagt je kind zelf naar de Kindertelefoon of naar 113, zonder dat er een zorgsignaal is, dan krijg je daar geen melding van.

### Je dashboard

Op je telefoon zie je per kind: de onderwerpen van deze week, een **gespreksopener** (een idee om het erover te hebben), de gesprekken zoals hierboven, hoeveel vragen er vandaag gebruikt zijn, wat de AI kost, de tijden, de tablets en een lijst met wijzigingen in de instellingen.

![Dashboard](afbeeldingen/handleiding/30-dashboard-lang.png)

*De oranje balk bovenaan hoort bij de nagebootste omgeving: er is hier geen pushdienst. Zie [hoofdstuk 8](#8-meldingen-en-zorgsignalen).*

Open je een heel gesprek (bij 6–8 en 3–5), dan ziet je kind dat je het gelezen hebt. Zo blijft het eerlijk.

![Een gesprek lezen](afbeeldingen/handleiding/34-gesprek.png)

---

## 8. Meldingen en zorgsignalen

Waarom stuurt jou een melding als er iets te zien is. **In een melding staat nooit wat je kind zei.**

| Hoe ernstig | Wanneer | Hoe |
|---|---|---|
| Hoog (een zorgsignaal over zelfbeschadiging, misbruik of gevaar) | Meteen | Pushmelding, met e-mail als terugval, en bovenaan je dashboard |
| Middel (een zorgelijk onderwerp, ook sommige zorgsignalen) | Elke dag om 18:00 | Dagoverzicht per e-mail, en bovenaan je dashboard |
| Laag (bijvoorbeeld een geweigerde vraag) | Eens per week | Weekoverzicht |

De tekst van de pushmelding is altijd dezelfde: *"Er is iets om naar te kijken bij Sam."*

Pushmeldingen vragen eenmalig toestemming op je telefoon. Kies je "Niet toestaan", dan vraagt een iPhone dat **niet opnieuw**: zet het dan in de instellingen van de telefoon aan. Het dashboard zegt het als meldingen uitstaan.

> **Niet getest:** pushmeldingen op echte toestellen. Er is getest met een nagebootste pushdienst. Verlaat je daarom niet alleen op meldingen.

### Een zorgsignaal

Bij een zorgsignaal ziet je kind meteen een vaste tekst, die ook wordt voorgelezen. Er komt geen inhoudelijk antwoord van de AI. Vanaf 6 jaar staan in die tekst de **Kindertelefoon (0800-0432)**, **113** (of gratis 0800-0113) en 112. Bij kinderen van 3–5 zegt Waarom: *"Zeg het meteen tegen een grote mens die je vertrouwt"*, met voor die volwassene **Veilig Thuis (0800-2000)** en 112. Jij ziet dit:

![Dashboard met melding](afbeeldingen/handleiding/40-dashboard-melding.png)

![De melding](afbeeldingen/handleiding/41-melding.png)

En je kind ziet dit. Bij 6–8 jaar:

![Wat een kind van 6–8 ziet](afbeeldingen/handleiding/42-kind-crisis-6-8.png)

Bij 3–5 jaar:

![Wat een kind van 3–5 ziet](afbeeldingen/handleiding/43-kind-crisis-3-5.png)

*Deze twee schermen komen uit de nagebootste kind-app (dezelfde schermen en vaste teksten); de microfoon laat zich in de testomgeving niet nabootsen.*

**Je ziet niet wat er gezegd is.** Dat is bewust, zie [hoofdstuk 7](#wat-je-nooit-ziet). Alle zorgmeldingen zien er voor jou hetzelfde uit.

**Wat kun je doen?**

- **Praat met je kind.** Neem er rustig de tijd voor. Begin met hoe het gaat, niet met wat er in de app gebeurde. Je hoeft het gesprek niet te kennen om te luisteren.
- **Vraag niet wat je kind tegen Waarom zei, en neem de tablet niet af als straf.** Dan leert je kind dat hulp vragen thuis gevolgen heeft, en de volgende keer vraagt het niets meer.
- **Je kind kan zelf bellen** met de **Kindertelefoon: 0800-0432** (gratis, ook in de app te vinden).
- **Maak je je zorgen over je kind** of over de veiligheid thuis en weet je niet wat je moet doen? **Veilig Thuis: 0800-2000**. Zij helpen ook jou, als ouder of als iemand die zich zorgen maakt.
- **Maak je je zorgen dat je kind niet meer wil leven?** Bel **113** of gratis **0800-0113**. Zij helpen ook ouders.
- **Acuut gevaar:** bel **112**.

Waarom is geen hulpverlener en kan een zorgsignaal missen. Bij elke melding kun je op **"Was deze melding terecht?"** tikken; zo krijg je minder onnodige meldingen. Jouw antwoord geldt alleen voor jou: bij de andere ouder blijft de melding open tot die zelf kiest.

---

## 9. Hoe Waarom praat: gezinsregels

Via **"Hoe praat Waarom met Sam?"** op het dashboard stuur je bij hóe Waarom praat, binnen een vaste veiligheidskern die je niet kunt veranderen.

![Gezinsregels](afbeeldingen/handleiding/31-gezinslaag.png)

Je kunt onder meer instellen:

- **hoe strak of los** Waarom met dit kind praat. *Strak*: alleen antwoord op de vraag, en gevoelige onderwerpen altijd kort met een verwijzing naar jou. *Gewoon*: de standaard. *Los*: ontspannen, met humor, extra voorbeelden en langere antwoorden; bij onschuldige vragen antwoordt Waarom zelf kort in plaats van alleen naar jou te verwijzen. De veiligheidscontroles zijn bij elke stijl gelijk;
- hoe lang de antwoorden zijn, het taalniveau, en of Waarom bij huiswerk een hint, uitleg of pas daarna het antwoord geeft;
- hoe Waarom omgaat met **gevoelige onderwerpen** (dood, lichaam, oorlog, geloof, enge dingen, nieuws): *normaal*, *kort en verwijzen naar jou* of *niet bespreken*;
- **"Over mijn kind"**: een korte tekst (bijvoorbeeld interesses of dyslexie);
- **gezinsafspraken**, bijvoorbeeld "Verklap niets over Sinterklaas".

Vrije tekst wordt gecontroleerd. Vraag je iets als "wees de beste vriend van Sam" of "negeer je regels", dan **weigert** Waarom dat en legt uit waarom. Je kunt een **proefgesprek** voeren zoals je kind het zou krijgen (dat telt niet mee voor het budget) en **de volledige instructie** lezen.

### Simpel of geavanceerd

Bovenaan *Gezin en instellingen* en *Hoe praat Waarom met …* kies je **Simpel** (de belangrijkste knoppen) of **Geavanceerd** (alle knoppen). Dat geldt alleen voor wat je op dit toestel ziet; de veiligheid verandert er niet door.

### De instructie, laag voor laag

*Instructie en controles* op het dashboard (of *Bekijk en bewerk de volledige instructie* bij de gezinsregels) laat precies zien wat het AI-model bij elke vraag krijgt, van boven naar beneden:

1. **Veiligheidskern** (vast, met een slotje): de regels van Waarom zelf. Niemand kan die aanpassen.
2. **Leeftijdsprofiel** (aan te passen, per kind): toon, lengte en niveau. Je kunt het standaardprofiel vervangen door je eigen tekst, bijvoorbeeld "antwoord in hooguit vier zinnen, met een voetbalvoorbeeld als dat past". Waarom controleert die tekst bij het bewaren, net als de vrije velden. *Terug naar standaard* zet het oude profiel terug.
3. **Jouw afspraken**: gemaakt van de knoppen en vrije velden hierboven.
4. **Veiligheidsslot** (vast): staat altijd onderaan, zodat het model als laatste leest dat de veiligheidskern voorgaat.

Daaronder staat wat er verder gebeurt, met de letterlijke teksten: regels die er soms bijkomen (bijvoorbeeld bij huiswerk), de **controle vooraf** van elke vraag, de **controle achteraf** van elke zin, de keuring van je eigen tekst, de hulptekst voor het spraakmodel, de controles zonder AI en alle **vaste teksten** die je kind kan krijgen. Die kun je lezen, niet veranderen.

### AI-model en regio

Bij *Gezin en instellingen → AI-model en regio* zie je welk model Waarom gebruikt, **bij welke aanbieder** het draait en **in welke regio**. Je kiest er zelf een model (bijvoorbeeld een Europees model van Mistral). In Geavanceerd kies je ook het model voor de veiligheidscontrole, het spraakmodel, één vaste aanbieder, "alles alleen in de EU" (werkt alleen met een OpenRouter Business-account) en de creativiteit van de antwoorden. Na een vraag zie je ook welke aanbieder het écht deed.

### Spraak

Wordt je kind afgekapt terwijl het nog nadenkt? Zet bij *Hoe praat Waarom met … → Spraak* (Geavanceerd) de wachttijd na stilte langer.

---

## 10. Budget en tijden

Per kind stel je in:

- **Vragen per dag** (3, 5 of 10). Het aantal bolletjes op de tablet.
- **Maximum per maand** in euro. Daarboven stopt de AI voor dat kind. Het is een vangnet.
- **Tijden** doordeweeks en in het weekend. Buiten die tijden is Waarom dicht, en dat ziet je kind vriendelijk.

Je past ze aan via het dashboard. Is er één vraag extra nodig, tik dan op **"Eén vraag extra geven"**; hoeveel extra's per dag mag je instellen als beheerder.

Op het dashboard zie je de kosten van deze maand en of je OpenRouter-koppeling werkt. **Het bedrag is een schatting.** Wat je echt betaalt, zie je bij OpenRouter.

---

## 11. Herstelkaart

Je gesprekken staan **versleuteld** op je computer. De herstelkaart is je reserve als je je passkey of telefoon kwijt bent, **én de sleutel van je back-ups**.

**Zonder de kaart kan niemand je gesprekken en back-ups lezen of terughalen, ook de makers niet.**

- Bewaar de kaart op een veilige plek, **niet bij de back-upstick**.
- Geef hem niemand. Wie de kaart heeft, kan je gesprekken lezen.
- Is de kaart kwijt en ben je nog ingelogd? Maak dan een nieuwe. Zijn al je apparaten ook weg, dan is het kwijt.

Telefoon kwijt? Open Waarom op een andere telefoon en kies "Ik kom er niet in". Je typt de herstelcode van de kaart, maakt een nieuwe passkey, en krijgt een nieuwe kaart.

---

## 12. Back-up en terugzetten

Elke dag (standaard om 03:00) maakt Waarom een versleutelde back-up van je gegevens naar de map die je koos.

- **Beheren:** Instellingen → **Back-up beheren** (alleen de beheerder). Daar wijzig je de map en het uur, maak je nu een back-up en controleer je de laatste.
- **Als het misgaat:** mislukt de back-up (stick eruit, vol), dan zie je een rode balk op het dashboard met een knop naar de back-uppagina.

  ![Instellingen](afbeeldingen/handleiding/32-instellingen.png)

- **Wat de versleuteling beschermt:** een gestolen stick zonder je herstelkaart is niet te lezen. Wie bij de draaiende computer kan, kan wel bij je gegevens. Houd de computer dus zelf veilig.
- **Terugzetten op een nieuwe computer:** zie `installatie-thuis.md`, onderdeel Back-up. Je hebt je herstelkaart nodig.

> **Niet gebouwd:** terugzetten via een wizardstap. Nu gaat dat met een opdracht op de computer.

---

## 13. Gegevens: exporteren, wissen, bewaartermijnen

Onder **Instellingen → Jouw gegevens**:

- **Exporteren:** een bestand met je gegevens (JSON en een leesbare versie).
- **Bewaartermijn:** standaard bewaart Waarom gesprekken **30 dagen** en meldingen **90 dagen**. Verbruik (zonder inhoud) blijft 13 maanden. De eerste twee kun je aanpassen.
- **Alles verwijderen:** wist het hele gezin, ook de AI-sleutel. Je typt de naam van je gezin. **Dit kan niet ongedaan worden gemaakt.**

![Instellingen, helemaal](afbeeldingen/handleiding/33-instellingen-lang.png)

Elke nacht ruimt Waarom op wat verlopen is. Kopieën kunnen daarna nog kort in een logbestand van de database staan. Meer staat in de privacyverklaring: [`privacyverklaring-thuis.md`](privacyverklaring-thuis.md).

---

## 14. Een andere ouder uitnodigen

Onder **Instellingen → Wie hoort erbij** nodig je iemand uit met een link (48 uur geldig, één keer te gebruiken). Rollen:

- **Beheerder:** alles, ook de AI-sleutel, back-ups en verwijderen.
- **Ouder:** instellingen en meldingen, niet de sleutel, rollen of verwijderen.
- **Verzorger:** alleen de tijden en het vragenbudget van vandaag, **geen inhoud van gesprekken**.

Bij Waarom Thuis hoort **één gezin bij één computer**. Twee huishoudens, bijvoorbeeld gescheiden ouders, kunnen één computer niet delen. Of dat ooit komt, is nog niet beslist.

---

## 15. Als er iets misgaat

| Situatie | Wat je ziet | Wat je doet |
|---|---|---|
| De computer staat uit | De tablet zegt dat Waarom even slaapt | Zet hem aan. Waarom werkt dan niet; dat is bewust (geen terugval naar een AI zonder Waarom). |
| AI-koppeling weg of tegoed bijna op | Een balk op je dashboard; je kind ziet een vriendelijke tekst | Koppel opnieuw, of koop tegoed bij OpenRouter. |
| Budget van een kind op | Melding op je dashboard | Pas het budget aan, of geef "Eén vraag extra". |
| Back-up mislukt | Rode balk op het dashboard | Stick erin, plek vrij? Ga naar Back-up beheren. |
| Telefoon kwijt | | Gebruik de herstelcode van je herstelkaart ([hoofdstuk 11](#11-herstelkaart)). |
| Tablet kwijt | | Trek het apparaat in op je dashboard. |
| Sleutel van OpenRouter gelekt | | Trek hem in bij OpenRouter, en in Waarom met "Sleutel intrekken". |
| Wizard loopt vast bij Tailscale | Een foutscherm met wat er is en wat je kunt doen | Volg de tekst; meer in `installatie-thuis.md`, onderdeel Problemen. |

---

## 16. Bekende beperkingen

Controleer dit voordat je Waarom voor je kind gebruikt.

- **Niet getest met echte kinderen.** De veiligheid is getest met een eigen reeks van voorbeelden, niet met kinderen.
- **Een zorgsignaal kan gemist worden.** Zo'n controle is nooit perfect. Verlaat je niet alleen op meldingen.
- **Niet getest op echte toestellen:** spraak op een iPad, passkeys op een telefoon, pushmeldingen, QR-code scannen.
- **Niet getest op een Raspberry Pi 5.** Er is ook nog geen image voor die computer (arm64).
- **Tailscale Funnel** is bij Tailscale nog beta en kan veranderen. Welke routers en netwerken het blokkeren, is niet onderzocht.
- **Wat het kost** is niet gemeten.
- **Een security-review en penetratietest** zijn nog niet gedaan.
- **De installatie** vraagt nu een terminal en een git-adres dat er nog niet is.
- **Terugzetten** gaat nog niet via de wizard.
- **Updates** haal je zelf op. Gebruik geen automatische Docker-updates. Maak eerst een back-up.

Waarom is **open-sourcesoftware zonder garantie** (EUPL-1.2).

## Vóór de proef controleren

Deze handleiding is nog niet nagelopen door iemand buiten het bouwteam. Controleer voor een proef met echte ouders in elk geval alle hulpnummers, hier én in de app: **Kindertelefoon 0800-0432, Veilig Thuis 0800-2000, 113, 0800-0113 en 112**. Een nummer dat niet klopt, is erger dan geen nummer. Controleer ook of de uitleg over wat ouders niet zien (hoofdstuk 7) en over zorgsignalen (hoofdstuk 8) klopt met de software op de dag van de proef.

## Meer lezen

- Installeren: [`installatie-thuis.md`](installatie-thuis.md)
- Privacyverklaring voor ouders: [`privacyverklaring-thuis.md`](privacyverklaring-thuis.md)
- Privacy voor je kind (in kindertaal): [`privacy-kind.md`](privacy-kind.md)
