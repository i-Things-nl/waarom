# Waarom Thuis: handleiding voor ouders

*Concept, versie 0.1, 3 december 2026. Voor ouders die Waarom zelf thuis draaien (op een Raspberry Pi, NAS of pc). Dit is **een conceptversie die vooruitloopt op de software**: de installatiewizard (M5) en de koppeling met de echte server (M2) bestaan nog niet. Wat nog niet gebouwd of getest is, staat in het kader "Nog niet klaar" per hoofdstuk. Plekken voor schermafbeeldingen staan als **[SCHERMAFBEELDING: …]**; die worden later gemaakt van de echte app. Voor de uitleg van Waarom via een partner (bibliotheek, gemeente) geldt een ander document.*

## Wat is Waarom

Waarom is een app waarmee uw kind gesproken vragen stelt aan een AI. Uw kind praat met een **computerprogramma**, geen mens en geen vriend; dat staat altijd in beeld. De veiligheid zit in de server die u thuis draait: vaste instructies per leeftijd, een controle op elke vraag en elk antwoord, filter op persoonsgegevens, vaste hulpteksten, budget en tijden.

- **De AI betaalt u zelf**, via uw eigen account bij OpenRouter. Meestal € 0,15 tot € 2 per kind per maand (een eerdere raming, **niet gemeten** met deze software).
- **Alles draait bij u thuis.** De makers hebben geen server, zien niets en krijgen niets.
- **Geen filter is perfect.** Praat met uw kind over wat het doet. Waarom is geen vervanging voor uw aandacht.

> **Nog niet klaar:** Waarom is in aanbouw. Er is nog niet getest op een echte iPad, iPhone en Raspberry Pi 5, en er is nog geen echte installatiewizard. Gebruik Waarom nog niet voor uw kinderen tot de eerste proef is afgerond.

## Wat u nodig hebt

| Wat | Waarom | Kosten |
|---|---|---|
| Een kleine computer die altijd aan staat: Raspberry Pi 5 (2 GB) of 4, of een NAS (bijvoorbeeld Synology), of een pc met Docker | Hier draait Waarom | Pi: ± € 110 tot € 150 compleet, of € 0 als u al een NAS heeft. Prijzen schommelen; niet gecontroleerd. |
| Een tablet (iPad of Android) voor uw kind | Het kind praat hier tegen | Heeft u al |
| Een telefoon voor uzelf (iPhone of Android) | Ouderomgeving, meldingen | Heeft u al |
| Een account bij OpenRouter met tegoed | De AI | ± € 5 tot € 10 om te beginnen, plus ± 5,5% kosten. **iDEAL is niet bevestigd**; meestal een creditcard. |
| Een gratis account bij Tailscale | Veilige verbinding met https | Gratis voor gezinnen |
| Een printer (of pdf) | De herstelkaart | |
| 30 tot 60 minuten | | |

**Voor wie dit niet is:** kunt u een computer niet zelf instellen? Dan past een partner (bibliotheek of gemeente) misschien beter, als die in uw regio bestaat.

## 1. Waarom Thuis installeren

> **Nog niet klaar (M5):** de installatiewizard en de eindversie van het compose-bestand bestaan nog niet. Hieronder staat wat er **bedoeld** is. Waar iets nog niet bestaat, staat een [PLACEHOLDER]. Het huidige `docker-compose.yml` start de server wel (getest op amd64, niet op arm64).

### 1.1 De computer klaarzetten

1. Zet de Raspberry Pi of NAS aan en zorg dat Docker erop staat. **[PLACEHOLDER: stappen Raspberry Pi OS + Docker, of Synology Container Manager. Komt van M5.]**
2. Gebruik bij voorkeur een **SSD of USB-opslag** in plaats van een SD-kaart; SD-kaarten slijten.
3. Zet de computer op een vaste plek met stroom en netwerk.

**[SCHERMAFBEELDING: Container Manager op een Synology, project aanmaken]**

### 1.2 Waarom starten

```
[PLACEHOLDER: docker compose up -d (de definitieve opdracht komt van M5)]
```

Het eerste bezoek aan `http://<adres van de computer>:8080` opent de installatiewizard. **[ontwerp]**

### 1.3 Veilig bereikbaar maken (Tailscale Funnel)

Een app op het beginscherm, pushmeldingen en veilig gebruik vragen **https**. `http://waarom.local` werkt daarvoor niet. De wizard helpt u met **Tailscale Funnel**:

1. Maak een gratis Tailscale-account en log in via de wizard.
2. De wizard zet Funnel aan en kiest zelf een **neutrale naam** voor het adres. **Geef het apparaat nooit de naam van uw kind**: de naam komt in een openbaar certificaatlogboek.
3. U krijgt een adres als `naam.<tailnet>.ts.net`.

**Wat dit betekent voor uw privacy:** de versleuteling eindigt op úw computer. De doorgeefservers van Tailscale kunnen de inhoud niet lezen, maar kennen wel dat er verkeer is. De computer is dan **via internet bereikbaar**. Daarom werkt koppelen per QR-code en per apparaat, is er geen open aanmelding en staat er een rem op pogingen om in te breken. Funnel is nog beta en kan veranderen.

**[SCHERMAFBEELDING: wizardstap "Veilig bereikbaar maken"]**

> **Nog niet klaar:** Funnel in de wizard is **[ontwerp]** en **niet getest**. Wat een kind met de Tailscale-app kan, en welke routers dit blokkeren, is niet onderzocht.

### 1.4 Uw eigen account en herstelkaart

1. Maak een **passkey** op uw telefoon (vingerafdruk, gezicht of schermcode) om in te loggen. Er zijn geen wachtwoorden.
2. Print de **herstelkaart** (zie hoofdstuk 7). Zonder e-mail is dit uw terugval als u uw telefoon verliest.

**[SCHERMAFBEELDING: passkey aanmaken in de ouderomgeving]**

> **Nog niet klaar:** passkeys in een app op het beginscherm van een iPhone en Android zijn **niet getest** op echte toestellen (spike b wacht op een mens).

## 2. OpenRouter: uw eigen AI-account

U betaalt de AI zelf. Dat geeft u controle over de kosten en laat ons niets bewaren.

### 2.1 Account aanmaken

1. Ga naar openrouter.ai en maak een account. **OpenRouter is alleen voor volwassenen. U bent de accounthouder en verantwoordelijk voor alle gebruik via uw account.**
2. Koop tegoed: begin met € 5 tot € 10.
3. Bewaar uw inloggegevens veilig.

**[SCHERMAFBEELDING: OpenRouter, account en tegoed kopen]**

### 2.2 Koppelen aan Waarom met één klik

In de ouderomgeving kiest u **"AI koppelen"**. U gaat naar OpenRouter om toestemming te geven, en komt terug in Waarom. De sleutel gaat naar uw computer en **nooit naar de tablet**.

Waarom stelt voor:

- een **maximum per maand van € 10** (aan te passen);
- een **vervaldatum over 1 jaar** (6, 12 of 24 maanden te kiezen).

Kiest u "geen limiet", dan waarschuwt Waarom u. **Zet liever een limiet.**

**[SCHERMAFBEELDING: AI koppelen, limiet en vervaldatum kiezen]**

### 2.3 Vaste grenzen op uw OpenRouter-account (aanbevolen)

Stel bij OpenRouter, onder "Guardrails", in:

- alleen een kindgeschikt model (bijvoorbeeld Claude of GPT);
- **geen opslag door de aanbieder** (nul-opslag);
- een laag dagbudget.

**[SCHERMAFBEELDING: OpenRouter, Guardrails instellen]**

Waarom vraagt zelf bij elke aanroep om "niet bewaren" en "niet trainen". Dat is aan OpenRouter en de modelaanbieder om na te leven; wij kunnen het niet controleren.

**Gebruik geen gratis modellen voor kinderen.** Die trainen vaak op wat u invoert.

> **Nog niet klaar:** de OpenRouter-koppeling in de ouderomgeving is **[UI klaar]** tegen een nep-API; de echte koppeling (M2) bestaat nog niet. Het is **niet gecontroleerd** of een kind met alleen de sleutel de Guardrails kan wijzigen.

### 2.4 Een andere AI

U kunt in plaats van OpenRouter een eigen sleutel van bijvoorbeeld Anthropic, OpenAI of Mistral gebruiken, of een lokaal model. Dan zijn bewaring, training en voorwaarden **uw** keuze en verantwoordelijkheid. Waarom toont u eenmalig waarop u moet letten. Een Raspberry Pi is te traag voor een lokaal model.

## 3. Een kind toevoegen

In de ouderomgeving kiest u **"+ Kind"**. U doorloopt vijf korte stappen:

1. **Wie?** Een **bijnaam** (geen achternaam) en een **leeftijdsgroep**: 3–5 (samen met u), 6–8, 9–11 of 12+.
2. **Hoeveel vragen per dag?** 3, 5 of 10, plus een **maximum per maand** (€ 5, € 10 of € 20). Het maximum is een vangnet: daarboven stopt de AI.
3. **Wanneer?** Tijden doordeweeks en in het weekend. Buiten die tijden is Waarom dicht, en dat ziet uw kind vriendelijk.
4. **Welke stem?** Luister naar de stemmen en kies er een.
5. **Tablet koppelen.** Zie hoofdstuk 4.

Alles is later te veranderen. Staat er al een kind in, dan kunt u een tweede toevoegen.

**[SCHERMAFBEELDING: onboarding stap 1 tot 5]**

## 4. De tablet koppelen

1. Open in stap 5 de **QR-code** op uw telefoon. Die werkt **5 minuten en één keer**.
2. Open Waarom op de tablet in Safari (of Chrome), en scan de code.
3. Zet de app **op het beginscherm** van de tablet ("Zet op beginscherm"). **Dit is nodig:** anders kan de iPad na 7 dagen zonder gebruik de opgeslagen gegevens wissen, en werken microfoon en meldingen minder goed.
4. De tablet toont "Gekoppeld". U ziet in uw overzicht **"Gekoppeld: iPad woonkamer"** (of de naam die u koos).

U kunt de tablet later **intrekken** in "Apparaten": de tablet werkt dan niet meer.

**Vergrendel de tablet** met Schermtijd (iPad) of Family Link (Android): geen andere browsers, geen ontwikkelaarsopties. Dat is minder noodzakelijk dan zonder server, maar helpt.

**[SCHERMAFBEELDING: QR-code op de telefoon]** **[SCHERMAFBEELDING: "Zet op beginscherm" op de iPad]**

> **Nog niet klaar:** spraak en de microfoon in een app op het beginscherm van een iPad zijn **niet getest** op een echt toestel (spike a). Het scannen van een echte QR-code en het opslaan van gegevens op een iPad zijn ook niet getest.

## 5. Wat uw kind ziet en wat u ziet

### 5.1 Wat uw kind doet

Uw kind tikt op de grote microfoonknop, spreekt, en hoort het antwoord voorlezen. Het ziet "Ik hoorde: …" met Ja of Nee. Er zijn bolletjes voor het aantal vragen van vandaag; als die op zijn, rondt Waarom vriendelijk af. Er is geen mascotte, geen beloning, geen streak en geen melding naar het kind.

Het kind kan zelf via het oog-icoon zien **wat uw ouder ziet**, in gewone woorden.

### 5.2 Wat u ziet per leeftijd

| Leeftijd | U ziet | Het kind weet |
|---|---|---|
| 3–5 | Hele gesprekken. Het kind gebruikt Waarom samen met u. | Dat u meeleest |
| 6–8 | Een samenvatting. Opent u het hele gesprek, dan ziet het kind dat. | Ja, het ziet het |
| 9–11 | Onderwerpen en een weekoverzicht. Het hele gesprek alleen als het kind het deelt. | Ja |
| 12+ | Zoals 9–11; het kind bepaalt meer zelf. | Ja |

Bij 9–11 en 12+ is er een **privéhoekje**: u ziet daar alleen een zorgmelding, zonder inhoud.

### 5.3 Uw dashboard

Bovenaan staat een melding als er iets is. Daaronder per kind: onderwerpen van deze week, een idee om het erover te hebben (gespreksopener), de gesprekken (volgens leeftijd), hoeveel vragen vandaag, de AI-kosten per kind, de tijden en de tablets. U kunt "Eén vraag extra geven" aan een kind.

**[SCHERMAFBEELDING: dashboard op de telefoon]**

## 6. Meldingen

Waarom stuurt u een melding als er iets te zien is. **In een melding staat nooit wat uw kind zei.**

| Hoe ernstig | Wanneer | Hoe |
|---|---|---|
| Hoog (zelfbeschadiging, misbruik, gevaar) | Meteen | Pushmelding, en e-mail als terugval. Tekst: "Er is een zorgsignaal bij Sam." |
| Middel | Dagoverzicht | In uw dashboard |
| Laag (een geweigerde vraag) | Weekoverzicht | In uw dashboard |

Bij een **zorgsignaal** laat Waarom uw kind meteen een vaste tekst zien met de **Kindertelefoon (0800-0432)** en **113**, en geeft het geen inhoudelijk antwoord. U ziet in zo'n melding **niet** wat er is gezegd. Dat is bewust: bij zorgen over misbruik kan een ouder zelf de dader zijn. De melding is daarom altijd hetzelfde. Neem er rustig de tijd voor en vraag hoe het met uw kind gaat.

**Als uw kind zelf naar de Kindertelefoon of 113 vraagt, krijgt u daar nooit een melding van.** Een kind moet kunnen bellen zonder dat thuis te zien.

Bij gewone meldingen kunt u aangeven **"Was dit terecht?"**. Zo krijgt u minder onnodige meldingen (de melding gaat ook naar de andere ouder).

**Hulp voor uzelf:** bij vermoeden van kindermishandeling of huiselijk geweld: Veilig Thuis, `[nummer controleren: 0800-2000]`. Bij acuut gevaar: 112.

Pushmeldingen vragen toestemming op uw telefoon. Kiest u "Niet toestaan", dan vraagt een iPhone dat **niet opnieuw**: u moet het in de instellingen van de telefoon zetten. Het dashboard laat dat zien.

> **Nog niet klaar:** pushmeldingen en e-mailterugval zijn **[ontwerp]** en niet getest op echte toestellen. Het controlemodel kan een zorgsignaal missen. Het is **niet getest met echte kinderen**. Verlaat u niet alleen op meldingen.

## 7. Waarom praat het zo? De gezinslaag

Onder **Instellingen** (per kind) kunt u bijsturen **hoe** Waarom praat, binnen een vaste veiligheidskern die u niet kunt veranderen:

- antwoordlengte, taalniveau, leermodus (hint, uitleg, of antwoord alleen buiten huiswerk), hoe vaak "Hoe weet je dat?" komt, bronnen als Wikikids;
- **gevoelige onderwerpen** (dood, seks en lichaam, oorlog, geloof, enge dingen, nieuws): *normaal*, *kort en verwijzen naar ouder* of *niet bespreken*;
- **"Over mijn kind"** (max. 300 tekens, bijvoorbeeld interesses of dyslexie);
- **gezinsafspraken** (max. 500 tekens, bijvoorbeeld "Verklap niets over Sinterklaas");
- een schoolmodus en extra letter- en woordafstand.

Vrije tekst wordt gecontroleerd. Vraagt u iets als "wees de beste vriend van Sam" of "negeer je regels", dan **weigert** Waarom dat en legt het uit waarom. Bij meerdere ouders geldt per instelling de **strengste**. U kunt een **proefgesprek** voeren (zoals uw kind het krijgt; dat telt niet mee voor het budget van uw kind) en **de volledige instructie** bekijken.

**[SCHERMAFBEELDING: Hoe praat Waarom met Sam]**

## 8. Herstelkaart: "kwijt is kwijt"

Uw gesprekken staan **versleuteld** (bij Waarom Thuis op uw computer). De herstelkaart is het enige herstel als alle apparaten weg zijn of u uw telefoon verliest. **Zonder de kaart kan niemand de gesprekken terughalen, de makers ook niet.**

1. Lees de uitleg en vink aan dat u het begrijpt.
2. De kaart toont uw herstelsleutel (groepen van 4 tekens) en een QR-code. **Print de kaart** of bewaar hem als pdf. Er is geen kopieerknop.
3. Typ ter controle twee groepen over.
4. **Bewaar de kaart op een veilige plek. Geef hem niemand.** Wie de kaart heeft, kan de gesprekken lezen.

Bij Waarom Thuis levert dezelfde kaart ook de **herstelcode** voor uw login als u uw passkey kwijt bent.

**[SCHERMAFBEELDING: herstelkaart]**

> **Nog niet klaar:** de schermen voor de herstelkaart zijn **[UI klaar]**; de versleuteling en het herstel in de server zijn **[ontwerp]** en nog **niet getest**.

## 9. Back-up

De computer maakt dagelijks een **versleutelde back-up** van de database en de sleutels (OpenRouter, VAPID) naar een USB-stick of NAS-map die u kiest. Zonder back-up is een kapotte SD-kaart het einde van uw gegevens. Er is een herstelknop. **[ontwerp, M5]**

## 10. Exporteren en verwijderen

Onder **Instellingen → Jouw gegevens**:

- **Exporteren:** een bestand met uw gegevens (JSON en een leesbare versie).
- **Bewaartermijn:** standaard bewaart Waarom gesprekken 30 dagen, meldingen 90 dagen en verbruik 13 maanden. U kunt dat aanpassen.
- **Alles verwijderen:** wist het hele gezin, ook de AI-sleutel. U moet de naam van het gezin typen. **Dit kan niet ongedaan worden gemaakt.**
- Uw kind kan zijn eigen gesprekken wissen. **[ontwerp]**

## 11. Een andere ouder of verzorger uitnodigen

Onder **Instellingen → Wie hoort erbij**: iemand uitnodigen met een link (48 uur geldig, één keer te gebruiken). Rollen:

- **Beheerder:** alles, ook de AI-sleutel en verwijderen.
- **Ouder:** instellingen en meldingen, niet de sleutel, rollen of verwijderen.
- **Verzorger:** alleen tijden en het vragenbudget van vandaag, **geen inhoud**.

Bij Waarom Thuis hoort **één gezin bij één computer**. Twee huishoudens, bijvoorbeeld gescheiden ouders, kunnen één computer niet delen. **[nog niet beslist]**

## 12. Updates

De makers publiceren nieuwe versies; **u haalt ze zelf op** (niets gebeurt automatisch of op afstand). Waarom kan in de ouderomgeving melden dat er een nieuwe versie is, door alleen het openbare versienummer op te vragen. Dat is **uit te zetten**; en het is nu nog niet gebouwd. Gebruik **geen** automatische Docker-updates met Watchtower (niet meer onderhouden). **Maak eerst een back-up.**

## 13. Als er iets mis gaat

| Situatie | Wat u ziet | Wat te doen |
|---|---|---|
| De computer staat uit | De tablet zegt dat Waarom even slaapt. | Zet hem aan. Waarom werkt dan niet; dat is bewust (geen terugval naar rechtstreekse AI). |
| AI-koppeling weg of tegoed op | Rode of gele banner op uw telefoon; het kind ziet een vriendelijke vaste tekst. | Koppeling herstellen of tegoed bijkopen. |
| Budget van een kind op | Melding in het dashboard | Budget aanpassen of "Eén vraag extra". |
| Telefoon kwijt | | Herstelcode van de herstelkaart gebruiken. |
| Herstelkaart kwijt | | Maak, zolang u nog bent ingelogd, een **nieuwe kaart**. Zijn alle apparaten weg: **kwijt is kwijt**. |
| Tablet kwijt | | Apparaat intrekken in uw dashboard. |
| Vermoeden dat uw OpenRouter-sleutel gelekt is | | Trek de sleutel in bij OpenRouter, en in Waarom met één knop. |

## 14. Wat nog niet bestaat of niet getest is

Controleer dit voordat u Waarom gebruikt:

| Onderdeel | Stand per 3 december 2026 |
|---|---|
| Veiligheidspijplijn (filter, controle, vaste teksten) | Gebouwd in M1, **nog niet gemerged**; getest met een evalset, **niet met echte kinderen** |
| Gezin, inloggen, apparaattokens, budget in de server | **Nog niet gebouwd** (M2) |
| Schermen voor kind en ouder | **Af tegen een nep-API**; werken nog niet met de echte server |
| Installatiewizard, Tailscale Funnel, back-up | **Nog niet gebouwd** (M5) |
| Pushmeldingen | **Nog niet gebouwd**, niet getest op toestellen |
| Spraak op iPad, passkeys op telefoons, Piper op een Raspberry Pi 5 | **Niet getest** (wacht op toestellen) |
| Security-review, penetratietest | **Nog niet gedaan** (M6) |
| Arm64 (Raspberry Pi) image | **Niet gebouwd** |

Waarom is **open-sourcesoftware zonder garantie** (EUPL-1.2).

## Meer lezen

- Privacyverklaring Waarom Thuis: [`privacyverklaring-thuis.md`](privacyverklaring-thuis.md)
- Voor het bouwteam: `docs/voortgang.md` en `docs/beslissingen.md`
