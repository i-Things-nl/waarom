# Waarom in twee sporen: zelf hosten en partnerserver

*Uitwerking, 3 december 2026. Geen juridisch advies: punten met **[jurist]** moeten getoetst worden.*

*Bouwt voort op* Waarom gratis aanbieden zonder verantwoordelijk te zijn voor data *en* Vijf simpele opties*. Aangevuld met online onderzoek door twee parallelle onderzoeksagents: zelf hosten (Raspberry Pi en Docker) en het partnermodel.*

## Samenvatting

**De keuze:** de stichting draait zelf géén server en biedt zelf geen AI aan. De AI loopt **altijd via een AI-account of model van de ouder zelf**, ook bij een partner. Standaard is dat OpenRouter (inloggen met één klik); een eigen sleutel van een andere aanbieder of een lokaal model kan ook. Waarom komt er in twee sporen:

| | **Waarom Thuis** (handige ouder) | **Waarom via een partner** (eenvoudige ouder) |
|---|---|---|
| Wie draait de server | De ouder: Raspberry Pi, NAS of pc met Docker | Een partner: bibliotheekorganisatie, gemeente/CJG, later Kennisnet, of een commerciële hoster |
| Wie betaalt de AI | De ouder: standaard OpenRouter, of een andere aanbieder of lokaal model | De ouder: standaard OpenRouter, of een andere aanbieder (lokaal model alleen als de partner dat toestaat). De partner betaalt geen AI |
| Verantwoordelijk voor de data (AVG) | De ouder, waarschijnlijk huishoudelijke uitzondering [jurist] | De partner |
| Rol van de stichting | Alleen software | Alleen software |
| Moeite voor de ouder | ± 30–60 minuten plus € 110–150 hardware (of een bestaande NAS), plus een OpenRouter-account met tegoed | ± 10 minuten: gezinsaccount, OpenRouter-account koppelen (met tegoed), toestemming geven, QR scannen |

**Beide sporen draaien precies dezelfde software:** één open-source Docker-image. De stichting publiceert het, de ouder of de partner draait het.

**Belangrijke winst ten opzichte van "zonder server":** in beide sporen staan de AI-sleutel en het veiligheidsfilter weer op een server, niet op de tablet van het kind. Het filter is dus niet te omzeilen, en de ouder kan wél pushmeldingen krijgen bij zorgsignalen. Het grote nadeel uit het vorige rapport ("zelfstandig alleen tot ± 10 jaar") vervalt daarmee grotendeels.

**Grootste technische hobbel bij Thuis:** een webapp op het beginscherm werkt alleen via HTTPS, en een Pi thuis heeft dat niet vanzelf. De beste oplossing is **Tailscale Funnel**: gratis, geen extra app op de kindertablet, werkt ook buiten huis, en Tailscale kan de inhoud niet lezen.

**Opslag bij de partner:** de partnerserver bewaart geen leesbare gesprekken, alleen login, AI-sleutel, budgetten en pushabonnementen. De gesprekken staan versleuteld op de apparaten van het gezin. Opslag via OneDrive of Google Drive op de server raden we af (zie §3).

**Grootste organisatorische hobbel bij de partner:** de partner wordt verantwoordelijke en moet een DPIA doen. Een AI-contract en AI-budget zijn níét nodig: dat maakt het voor een bibliotheek of gemeente veel makkelijker om ja te zeggen. Het lukt alleen als wij een kant-en-klaar pakket meeleveren.

**Prijs van deze keuze:** ook de "eenvoudige" ouder moet een OpenRouter-account aanmaken en tegoed kopen (€ 5–10, plus 5,5% kosten). Dat is de grootste drempel in het partnerspoor; een goed stappenplan met schermafbeeldingen is daarom onmisbaar.

---

## 1. Eén softwarepakket, drie verpakkingen

De stichting levert:

- **Eén Docker-image** (arm64 voor de Pi, amd64 voor NAS en pc) met:
  - de webapp (PWA) voor kind en ouder, **geserveerd door de server zelf**;
  - een lichte proxy naar OpenRouter (Node of Go met SQLite, geen lokaal taalmodel);
  - de vaste instructies per leeftijd, een controlemodel op vraag en antwoord, vaste crisisteksten (Kindertelefoon, 113);
  - chatgeschiedenis en ouder-overzicht: bij Thuis in SQLite op de Pi, versleuteld; bij een partner alleen op de apparaten van het gezin, de server kan ze niet lezen (zie §3, "Opslag");
  - pushmeldingen aan de ouder (Web Push met VAPID);
  - de AI-melding ("je praat met een computer") standaard aan.
- **Dunne verpakkingen eromheen** voor de ouder (zie §2).
- **Een partnerpakket** met documentatie en sjablonen (zie §3).

**Wat de stichting bewust níét doet**, om in beide sporen "alleen software" te blijven:

- de webapp vanaf een eigen domein serveren (dan zien wij IP-adressen en worden we medeverantwoordelijk [jurist]);
- telemetrie, crashrapporten of een "phone home";
- updates op afstand afdwingen of een centrale configuratie leveren die bepaalt wat wordt opgeslagen of gemeld;
- meekijken of support met toegang tot draaiende servers;
- data gebruiken om het filter te verbeteren.

Updates publiceren wij als nieuwe versie. De ouder of partner haalt ze zelf op. De server toont in het ouder-overzicht wel "er is een nieuwe versie" door alleen ons openbare versienummer op te vragen. Dat lekt geen kinderdata, maar geeft wel ons IP-contact; dit kan ook uit te zetten zijn [jurist].

---

## 2. Spoor 1: Waarom Thuis (zelf hosten)

### Hardware

| Optie | Kosten | Opmerking |
|---|---|---|
| **Raspberry Pi 5, 2 GB** met officiële voeding, behuizing, goede SD-kaart (A2) of kleine SSD | ± € 110–150 compleet | Ruim genoeg; de server is licht. Prijzen zijn in 2026 gestegen door geheugentekort. |
| Raspberry Pi 4, 2 GB | iets goedkoper | Volstaat ook. |
| Bestaande **Synology NAS** (DSM 7.2, Container Manager) | € 0 extra | Compose-bestand uploaden onder "Project". Beste route voor wie er al een heeft. |
| Bestaande Home Assistant-box | € 0 extra | Als Home Assistant-app (voorheen "add-on"). |
| Oude laptop/pc met Docker | € 0 extra | Moet altijd aan; meer stroom. |
| Pi Zero 2 W | | **Niet aanraden**: te weinig geheugen voor Docker. |

### Installatieroutes, van makkelijk naar technisch

1. **Umbrel (community app store)**: in Umbrel "Community App Stores" openen, onze URL plakken, Waarom installeren. De officiële Umbrel-store neemt alleen gevestigde, veelgebruikte apps op; daar kunnen we later naartoe.
2. **Home Assistant-repository met een "My"-knop**: één klik op onze website opent het toevoegscherm met de URL ingevuld. Alleen voor gezinnen met Home Assistant OS.
3. **Raspberry Pi Imager met eigen image**: Imager 2.0 kan een eigen lijst met images laden. Voor de ouder de eenvoudigste eerste installatie (SD-kaart schrijven, Pi aanzetten), maar dan moeten wij een besturingssysteem onderhouden. **Pas later**, als er capaciteit is.
4. **`docker-compose.yml`**: voor NAS en pc. Eén bestand, met Tailscale ingebouwd (zie hieronder).

CasaOS/ZimaOS en YunoHost zijn ook mogelijk, maar hebben geen voorrang.

**Advies voor de eerste versie:** compose-bestand + Umbrel community store + Home Assistant-repository. Alle drie zijn dunne lagen om hetzelfde image.

### Het kritieke punt: HTTPS

Een webapp op het beginscherm, pushmeldingen en offline werken vereisen HTTPS. `http://waarom.local` werkt daarvoor **niet**. Ook Umbrel en CasaOS leveren standaard geen HTTPS.

| Oplossing | Werkt het? | Nadeel |
|---|---|---|
| **Tailscale Funnel** | Ja, zonder app op de kindertablet, ook buiten huis | Server staat op het publieke internet; Funnel is nog beta; onbekende bandbreedtelimiet |
| Tailscale Serve | Ja, alleen binnen het eigen netwerk van Tailscale | De Tailscale-app moet op élk apparaat, ook de kindertablet; een kind kan de VPN misschien uitzetten |
| Cloudflare Tunnel | Ja | **Afgeraden**: Cloudflare kan de gesprekken van kinderen lezen; eigen domein nodig; snelle tunnels ondersteunen geen streaming |
| Eigen domein + Let's Encrypt (DNS-challenge) | Ja, alleen thuis | Domein en API-sleutel nodig; sommige routers blokkeren dit (DNS-rebind-bescherming) |
| Zelfondertekend certificaat | Nauwelijks | Profiel installeren op iPad, waarschuwingen; onzeker of pushmeldingen werken |

**Keuze: Tailscale Funnel als standaard, Serve als terugvaloptie.**

- De versleuteling eindigt **op de Pi**; de relay-servers van Tailscale kunnen de inhoud niet lezen.
- Gratis Personal-plan: niet-commercieel gebruik, past bij een gezin.
- Het adres wordt `naam.<tailnet>.ts.net`. Die naam komt in een openbaar certificaatlogboek, dus **noem het apparaat nooit naar het kind**. De installatiewizard kiest zelf een neutrale naam.
- Omdat de server dan publiek bereikbaar is, zijn **verplicht**: koppelen per apparaat via QR-code en apparaattoken, geen open registratie, rate-limiting, de OpenRouter-sleutel versleuteld opgeslagen.

### Stappen voor de handige ouder (± 30–60 minuten)

1. Installeer Waarom via Umbrel, Home Assistant of het compose-bestand.
2. Open de installatiewizard op de laptop. Log in bij Tailscale (gratis account) en laat de wizard Funnel aanzetten.
3. Koppel AI: log in bij OpenRouter (inloggen met één klik). De sleutel komt op de server, nooit op de tablet. Stel ook de vaste grenzen (Guardrail) in: alleen Claude/GPT, nul-opslag, dagbudget.
4. Voeg kinderen toe (bijnaam, leeftijd).
5. Scan de QR-code met de **iPhone van de ouder**, zet de app op het beginscherm via Safari en zet meldingen aan.
6. Scan de QR-code per kind met de **tablet**, zet de app op het beginscherm.
7. Stel een USB-stick of NAS-map in voor de dagelijkse back-up en print de herstelkaart.
8. Optioneel: vergrendel de tablet met Schermtijd of Family Link (minder noodzakelijk dan zonder server).

### Onderhoud en uitval

- **Updates:** via de Umbrel- of Home Assistant-store, of een melding in het ouder-overzicht. **Watchtower** (automatische Docker-updates) is sinds december 2025 niet meer onderhouden; niet als standaard gebruiken.
- **Back-up:** dagelijks de database en de sleutels (OpenRouter, VAPID) versleuteld naar USB of NAS, met een herstelknop. Nieuwe VAPID-sleutels maken alle pushabonnementen ongeldig.
- **SD-kaarten slijten:** SSD of USB-opslag aanraden, of weinig schrijven.
- **Pi uit = Waarom uit (fail-closed).** Dat is gewenst: zonder server geen filter. De tablet toont een vriendelijke pagina ("de Waarom-machine slaapt even") en valt **nooit** terug op rechtstreekse AI-aanroepen.

### Juridisch bij Thuis

- De ouder draait de server zelf, voor het eigen gezin: waarschijnlijk **huishoudelijke uitzondering**, de AVG is dan niet van toepassing [jurist].
- De stichting levert alleen software (CNIL-aanbeveling 2025): **geen verantwoordelijke, geen verwerker**, zolang de webapp van de Pi komt en niet van ons domein.
- Blijft voor ons: AI-melding (AI Act art. 50), geen manipulatief ontwerp (art. 5), en de voorwaarden van Anthropic voor diensten aan minderjarigen goed inbouwen.
- OpenRouter is 18+ en de ouder is accounthouder: dat klopt hier, want de ouder is de gebruiker van de sleutel.

---

## 3. Spoor 2: Waarom via een partner

### Rolverdeling

| | Stichting | Partner | Ouder |
|---|---|---|---|
| AVG | Alleen software | **Verwerkingsverantwoordelijke** | Betrokkene, geeft toestemming voor het kind |
| AI Act | Mogelijk aanbieder van de software [jurist] | Aanbieder onder eigen naam en gebruiksverantwoordelijke | |
| Doet | Code, image, documentatie, sjablonen | Host server én webapp op eigen domein, DPIA, beheer, support | Account, OpenRouter koppelen en betalen, toestemming, QR scannen, meldingen ontvangen |
| Doet níét | Hosten, meekijken, telemetrie, updates afdwingen, AI aanbieden | AI inkopen of betalen | |

### AI: altijd via een account of model van de ouder

**Besluit:** de partner (en de stichting) biedt zelf geen AI aan en betaalt geen AI. Elk gezin koppelt een eigen AI, net als bij Waarom Thuis. **Standaard is dat OpenRouter**, omdat inloggen met één klik werkt. Andere aanbieders en lokale modellen kunnen ook; zie "Andere AI-aanbieders en lokale modellen" hieronder. De punten hieronder gaan over OpenRouter, maar gelden grotendeels voor elke koppeling.

**Waarom dit goed uitpakt:**
- **De drempel voor partners zakt flink.** Een bibliotheek of gemeente hoeft geen AI-budget vrij te maken, geen AI-contract af te sluiten en loopt geen kostenrisico. Alleen hosting en beheer blijven over.
- **De ouder houdt de kosten zelf in de hand** en ziet bij OpenRouter precies wat er wordt uitgegeven.
- **Eén koppeling voor beide sporen.** Een gezin kan zonder nieuw AI-account overstappen van partner naar eigen Pi, of andersom. Voor de software is er maar één manier om de AI aan te roepen.

**De risico's:**
- **De AVG-keten is minder helder dan bij een eigen contract van de partner.** De partner verwerkt kinderdata en stuurt die door via het account van de ouder. De ouder is klant van OpenRouter, niet de partner. Wie OpenRouter dan als verwerker heeft, moet een jurist beoordelen [jurist]. **Dit is nu de belangrijkste juridische vraag van het partnerspoor.**
  Uitgewerkt in *Juridische voorbeelden - partner, account van de ouder en kinderen*: de partner is vrijwel zeker verantwoordelijke voor het ontvangen, filteren en doorsturen (lijn Fashion ID/NVSC). De verwerkersovereenkomst van OpenRouter loopt met de ouder, niet met de partner. Er is geen precedent gevonden dat dit toelaat of verbiedt. Aanbevolen: per fase redeneren (zoals Zapier: "voor de AI geldt uw eigen contract"), vastleggen in de DPIA en laten toetsen.
- **De eisen van Anthropic en OpenAI voor minderjarigen** gelden formeel voor de accounthouder (de ouder), maar de partner bouwt de dienst. De software moet ze dus altijd afdwingen.
- **De partner bewaart sleutels waarmee op kosten van ouders kan worden betaald.** Bij een lek kan iemand het tegoed van ouders opmaken.
- **OpenRouter is 18+** en de accounthouder is aansprakelijk voor al het gebruik. De ouder moet dat vooraf weten.
- **Drempel voor de ouder:** een OpenRouter-account aanmaken en tegoed kopen is voor een niet-technische ouder lastiger dan alleen een gezinsaccount.

**Zo bouwen we het veilig:**
1. **Inloggen via OpenRouter met één klik** (OAuth PKCE) op de webapp van de partner, vanaf de telefoon van de ouder. De sleutel gaat rechtstreeks naar de partnerserver, nooit naar de tablet.
2. **De app stelt een laag maximum voor** op de sleutel, bijvoorbeeld €10 per maand, en een vervaldatum van een jaar. De ouder kan die aanpassen, maar krijgt een waarschuwing bij "geen limiet".
3. **Stappenplan met schermafbeeldingen** voor account aanmaken, tegoed kopen en vaste grenzen (Guardrail): alleen Claude/GPT, nul-opslag afgedwongen, dagbudget.
4. **De server dwingt bij elke aanroep zelf af:** alleen toegestane modellen, `zdr: true`, `data_collection: "deny"`, geen terugval naar andere aanbieders. Dit hangt dus niet af van wat de ouder op het account instelt.
5. **De sleutel staat versleuteld op de server**, apart van de rest, en komt nooit in logs. De ouder kan hem op elk moment intrekken bij OpenRouter of met één knop in het ouder-overzicht.
6. **Budget per kind** houdt de server bij, net als bij Thuis.
7. **Duidelijke uitleg vooraf:** "Je betaalt via je eigen OpenRouter-account. OpenRouter is alleen voor volwassenen; jij bent accounthouder. De partner bewaart je sleutel versleuteld en gebruikt hem alleen voor de vragen van je kinderen."
8. **Melding bij laag tegoed** aan de ouder, zodat het kind niet ineens zonder Waarom zit.
9. **Gesprekken worden niet leesbaar op de server bewaard** (zie "Opslag" hieronder).

Dit betekent: **de server heeft één AI-laag voor beide sporen.** Altijd de AI van de ouder, altijd budget per kind, altijd dezelfde veiligheidsregels.

### Andere AI-aanbieders en lokale modellen

De ouder is niet aan OpenRouter gebonden. De server kent drie soorten koppelingen:

| Koppeling | Hoe | Geschikt voor | Let op |
|---|---|---|---|
| **OpenRouter** (standaard) | Inloggen met één klik | Iedereen | 18+; nul-opslag af te dwingen per aanroep |
| **Eigen API-sleutel** bij bijvoorbeeld Anthropic (Claude), OpenAI (GPT) of Mistral (EU) | Sleutel plakken, met stappenplan | Ouders die al een account hebben, of die een Europese aanbieder willen | Geen inloggen met één klik; de ouder zet zelf een uitgavelimiet en checkt zelf de voorwaarden. |
| **Lokaal model** (Ollama, vLLM, LM Studio of een andere OpenAI-compatibele server) | Adres van de eigen server invullen | Handige ouders met een pc of server met een flinke videokaart | Kosteloos en de gesprekken verlaten het huis niet. Kwaliteit en veiligheid hangen af van het gekozen model. Een Raspberry Pi is hier **te traag** voor. |

**Eigen keuze, eigen verantwoordelijkheid.** Wij adviseren OpenRouter met Claude of GPT, en dat is de standaard. Kiest de ouder een andere aanbieder of een lokaal model, dan is dat de keuze en verantwoordelijkheid van de ouder. De stichting test of keurt die modellen niet en houdt geen lijst met goedgekeurde modellen bij.

De app laat bij het koppelen eenmalig zien waar de ouder op moet letten:
- **Bewaart de aanbieder de gesprekken?** Bij directe sleutels van Anthropic en OpenAI is "niets bewaren" niet altijd standaard.
- **Mag de aanbieder op de invoer trainen?** Bij gratis modellen vaak wel.
- **Staan de voorwaarden gebruik voor kinderen toe?** Google Gemini verbiedt diensten die waarschijnlijk door kinderen onder de 18 worden gebruikt.
- **Spreekt het model goed Nederlands en is het veilig genoeg?** Kleine lokale modellen zijn daarin vaak zwakker.

De ouder bevestigt dat hij dit gelezen heeft. Daarna blokkeert de app niets.

**Wat de software wel altijd doet, ongeacht de koppeling:**
1. **Eén AI-laag in de server** die twee protocollen spreekt: het OpenAI-compatibele formaat (OpenRouter, OpenAI, Mistral, Ollama, vLLM) en de Messages API van Anthropic. Zo hoeven we niet per aanbieder iets nieuws te bouwen.
2. **De veiligheid zit altijd in de server**, nooit in het model: vaste instructies per leeftijd, het controlemodel op vraag en antwoord, vaste crisisteksten, filter op persoonsgegevens, budget en tijden. Dat geldt dus ook voor een lokaal model.
3. **Het controlemodel moet altijd draaien.** De ouder kiest zelf welk model dat is (standaard hetzelfde account). Valt het controlemodel weg, dan stopt Waarom (fail-closed).
4. **Bij OpenRouter** stuurt de server standaard mee dat aanbieders niets mogen bewaren en niet mogen trainen (`zdr: true`, `data_collection: "deny"`).
5. **Een partner mag beperken** welke koppelingen hij toestaat, bijvoorbeeld alleen OpenRouter (zie checklist).
6. **Lokaal model bij een partner:** een partner mag ook zelf een model hosten. Dan biedt de partner wél AI aan en moet hij dat in zijn DPIA en zijn AI Act-rol meenemen. Dat valt buiten het standaardpakket [jurist].


**Hulp voor ouders die vastlopen:** de partner kan, bijvoorbeeld in een bibliotheek of Digicafé, een inloopmoment aanbieden om samen het OpenRouter-account aan te maken. De partner koopt dan niets in; de ouder betaalt zelf.

### Opslag: een server die de gesprekken niet kan lezen

**De vraag:** kan de partnerserver de gesprekken opslaan in de eigen OneDrive of Google Drive van de ouder, zodat op de server alleen de login en de OpenRouter-sleutel staan?

**Advies: nee, niet via de server. Wel het doel: de server bewaart geen leesbare gesprekken.**

**Wat OneDrive/Google Drive via de server wél oplevert:**
- Er staan geen gesprekken op de server, dus bij een lek of hack valt weinig te halen.
- Geen bewaartermijnen of verwijderprocedure voor gesprekken; een kleinere DPIA.
- De ouder beheert de gegevens zelf.

**Wat het níét oplevert:**
- **De partner blijft verantwoordelijke.** Elk bericht gaat door de server: filteren, naar het model sturen, wegschrijven naar de Drive. Doorgeven is volgens de AVG ook verwerken. DPIA, toestemming van de ouder en privacyverklaring blijven nodig.
- **Er komt een gevaarlijker geheim op de server.** Om naar de Drive van de ouder te schrijven, moet de server per gezin een refresh token bewaren: een sleutel tot de cloudopslag van de ouder. Ook met de kleinste rechten (Google `drive.appdata` of `drive.file`, Microsoft `Files.ReadWrite.AppFolder`) is een gelekte database dan erger dan een lek van alleen gesprekken.

**Praktische nadelen:**
- Elke ouder heeft een Google- of Microsoft-account nodig en moet nog een keer inloggen.
- Google en Microsoft vereisen dat de app geverifieerd wordt. Bij Google verlopen tokens na 7 dagen zolang de app in testmodus staat. Of Google de Drive-rechten als "gevoelig" ziet (met een duurdere beveiligingskeuring) is niet gecontroleerd.
- Elk bericht wordt trager door een extra lees- en schrijfactie naar de cloud. Twee kinderen of apparaten tegelijk kunnen elkaars bestanden overschrijven.
- De gesprekken van kinderen komen bij Google of Microsoft terecht. Versleutelen kan, maar dan moet de sleutel ergens staan; op de server heeft dat weinig zin.

**Aanbevolen opzet voor het partnerspoor:**

1. **Op de server staat alleen:** de login, de OpenRouter-sleutel van de ouder (versleuteld), budgetten en pushabonnementen.
2. **De gesprekken staan op de tablet**, versleuteld met een sleutel die alleen op de apparaten van het gezin staat. De ouder zet die sleutel via een QR-code over naar de eigen telefoon.
3. **Bij elke vraag stuurt de tablet de recente geschiedenis mee.** De server filtert, geeft het door aan het model en vergeet het meteen. Er wordt niets weggeschreven en er komen geen gesprekken in de logs.
4. **Zorgsignalen** ziet de server op het moment zelf. Hij stuurt direct een pushmelding naar de ouder, zonder iets op te slaan.
5. **Back-up en ouder-overzicht:** de server bewaart alleen een versleuteld pakketje dat hij zelf niet kan openen. Wie dat wil, zet het in plaats daarvan in de eigen OneDrive of Google Drive, vanaf de telefoon van de ouder en niet via de server.
6. **Herstel:** een geprinte herstelkaart met de sleutel. Kwijt is kwijt: de partner kan de gesprekken niet terughalen. Dat moet de ouder vooraf weten.

Zo bereik je hetzelfde als met OneDrive/Google Drive, zonder toegang tot de cloud van de ouder, zonder extra login en zonder app-verificatie bij Google en Microsoft. De partner blijft verantwoordelijk voor wat er door de server gaat, maar heeft niets leesbaars op te slaan en dus minder te beveiligen.

**Bij Waarom Thuis speelt dit niet:** de gegevens staan al bij de ouder thuis op de Pi. Dat is privacyvriendelijker dan de cloud van Google of Microsoft. Het image heeft dus twee opslagmodi: *Thuis* (gewone opslag op de Pi, versleuteld) en *Partner* (geen leesbare gesprekken op de server).

### Kosten voor een partner (ruwe orde)

- Hosting: een kleine VPS in de EU, enkele tientallen euro's per maand voor duizenden gezinnen [niet doorgerekend].
- **AI-kosten: geen.** Die betalen de ouders zelf via OpenRouter (per kind ruwweg € 0,15–2 per maand bij normaal gebruik, zie eerdere kostenraming).
- Beheer en support: de grootste post; afhankelijk van de partner.

### Checklist voor de partner

1. DPIA vóór de start. Kinderen + nieuwe technologie + monitoring van communicatie: volgens de AP-lijst in de praktijk verplicht.
2. Grondslag vaststellen; bij kinderen onder 16 toestemming van de ouder, met een redelijke verificatie [jurist].
3. Privacyverklaring voor ouders én een versie die een kind begrijpt.
4. Juridisch laten vastleggen hoe de keten partner → OpenRouter-account van de ouder → model werkt, en dit beschrijven in DPIA en privacyverklaring [jurist]. De partner sluit zelf geen AI-contract af.
5. Verwerkersovereenkomst met de hoster.
6. Voldoen aan de minderjarigenregels van Anthropic (o.a. leeftijdscontrole, moderatie, monitoring, publieke verklaring) en OpenAI.
7. AI-melding (art. 50) en AI-geletterdheid van eigen personeel (art. 4).
8. Bewaartermijnen voor gesprekken en een verwijderprocedure.
9. Incidentbeleid en een protocol voor zorgsignalen: wanneer alleen de ouder, wanneer hulpverlening.
10. Eigen proces voor updates en beveiliging.
11. Schriftelijk vastleggen dat de stichting geen toegang heeft en niets verwerkt.
12. Budgetbewaking per kind en melding bij laag tegoed.
13. De AI-sleutels van ouders (OpenRouter of andere aanbieder) apart versleuteld bewaren, en een procedure bij een lek: ouders direct waarschuwen en laten intrekken.
14. Bepalen welke koppelingen de partner toestaat: alleen OpenRouter, of ook andere aanbieders en lokale modellen naar keuze van de ouder.

### Wat de stichting meelevert (het partnerpakket)

- Model-DPIA (zoals SURF en Privacy Company deden voor SURFdrive/Nextcloud).
- Model-privacyverklaring (ouder en kind).
- Beschrijving van de verwerkersketen.
- Kostenraming per 1.000 kinderen.
- Pilotvoorstel: bijvoorbeeld één bibliotheekregio, 100 gezinnen, 3 maanden.
- Protocol zorgsignalen, opgesteld met een kinderrechten- of jeugdzorgorganisatie.

### Realistische partners

1. **Provinciale bibliotheekorganisaties** (Probiblio, Rijnbrink e.a.). Bibliotheken zien zichzelf als "gids" bij AI, hebben al AI-cafés en Digicafés, en werken aan AI-beleid. Waarom past bij hun mediawijsheid-rol. **Eerste kandidaat.**
2. **Gemeente of GGD/CJG**, vanuit mediaopvoeding.
3. **Kennisnet**, op langere termijn: de publieke AI-voorziening voor het funderend onderwijs (met SURF, NOLAI, SIVON) krijgt € 10,7 mln in 2027 en is in gebruik vanaf 2028. Dat gaat over school, niet gezin, maar is een kans om de software in te brengen.
4. **Commerciële hoster** met een betaald gezinsabonnement. Mag, want de software is open source; de stichting verdient er niet aan.

SURF valt af: alleen onderwijs (mbo, hbo, wo).

**Voorbeeld uit het buitenland:** SkoleGPT (Denemarken) is open source, gemaakt door een hogeschool, gehost door een publieke partij, gratis en zonder logs. Het komt het dichtst bij dit model.

---

## 4. Wat dit verandert aan eerdere rapporten

- **"Zonder server" wordt geen hoofdroute meer.** Hooguit een demo- of proefversie. De beperkingen daarvan (sleutel op de tablet, geen meldingen, alleen tot ± 10 jaar) vervallen in beide nieuwe sporen.
- **De AI loopt in beide sporen via een account of model van de ouder**: standaard OpenRouter, maar ook een eigen sleutel bij Anthropic, OpenAI of Mistral, of een lokaal model. Stichting en partner bieden zelf geen AI aan.
- **Eén sleutel per kind** is in beide sporen niet meer nodig: de server houdt het budget per kind bij.
- Het eerdere ontwerprapport is gecorrigeerd: OpenRouter-inloggen geeft geen sub-sleutels per kind, en OpenRouter is 18+.

---

## 5. Volgorde van bouwen

1. **Docker-image** met proxy, AI-laag (OpenRouter eerst, daarna eigen sleutels en lokale modellen naar keuze van de ouder), filter, opslag, ouder-overzicht en Web Push. Testen op een Pi 5 en een Synology.
2. **Thuis-installatiewizard** met Tailscale Funnel en QR-koppeling.
3. **Verpakkingen:** compose-bestand, Umbrel community store, Home Assistant-repository.
4. **Proef met 5–10 handige gezinnen** (Thuis).
5. **Partnermodus:** gezinsaccounts, koppeling met het OpenRouter-account van de ouder, toestemmingsflow, budget per kind, melding bij laag tegoed, beheerscherm.
6. **Partnerpakket** (DPIA, privacyverklaring, kostenraming, protocol).
7. **Pilot met één bibliotheekorganisatie.**

### Financiering

- **NLnet Open Internet Stack**: deadline 3 januari 2027, daarna elke twee maanden. Past bij open-source, zelf te hosten software. **Let op:** NLnet voert nieuw beleid in voor generatieve AI. Werk dat grotendeels door een taalmodel is geschreven, komt niet in aanmerking. Dat raakt dit project als code en documenten met AI worden gemaakt; navragen en eerlijk vermelden.
- Bibliotheek-, gemeentelijke en KB-subsidies: niet gevonden of niet geverifieerd.

---

## 6. Voorleggen aan een jurist

*De vragen over het partnerspoor zijn uitgewerkt, met rechtspraak en voorbeelden, in* Juridische voorbeelden - partner, account van de ouder en kinderen*, §8.*

1. Valt een ouder die een Pi met Waarom voor het eigen gezin draait onder de huishoudelijke uitzondering?
2. Blijft de stichting "alleen softwareleverancier" als de server ons openbare versienummer opvraagt, of als wij standaardinstructies in de software leveren?
3. Wie is "aanbieder" onder AI Act art. 50 als een partner onze software onder eigen naam aanbiedt?
4. Welke grondslag en welke verificatie van de ouder past bij kinderen onder 16 in het partnerspoor?
5. Hoe verhouden de minderjarigeneisen van Anthropic en OpenAI zich tot toegang via OpenRouter? (Ook schriftelijk navragen bij Anthropic en OpenRouter.)
6. Wie is, als de partner de OpenRouter-sleutel van de ouder gebruikt, verantwoordelijke en verwerker in de keten partner → OpenRouter → model, en mag een partner kinderdata via een consumentenaccount van de ouder laten lopen?
7. Productaansprakelijkheid voor de stichting als een commerciële hoster de software betaald aanbiedt.

## 7. Niet geverifieerd

- Actuele Nederlandse winkelprijzen van Pi 5-sets in december 2026; bronnen spreken elkaar tegen.
- Bandbreedtelimieten en de toekomst van Tailscale Funnel (nog beta).
- Of een kind de Tailscale-VPN kan uitzetten en of Schermtijd/Family Link dat kan vergrendelen (alleen relevant bij Serve).
- Of Umbrel inmiddels HTTPS ondersteunt.
- Welke Nederlandse routers (Fritz!Box, Ziggo, KPN) DNS-rebind-bescherming standaard aan hebben.
- Of OpenRouter een dienst voor minderjarigen toestaat (de voorwaarden zwijgen erover) en of een getekende DPA alleen voor enterprise-klanten is.
- Of de Digital Omnibus (uitstel van delen van de AI Act) definitief is aangenomen.
- Hostingkosten per 1.000 gezinnen: ruwe orde, niet doorgerekend.
- Of Google `drive.appdata`/`drive.file` als gevoelige scope behandelt, en welke verificatie Microsoft vraagt voor `Files.ReadWrite.AppFolder`.
- Of een iPad versleutelde gesprekken op de tablet betrouwbaar bewaart als de app op het beginscherm staat (eerder gevonden: ja, maar niet zelf getest).
- Subsidies van KB, gemeenten en SIDN fonds.

## Bronnen

**Zelf hosten**
- Raspberry Pi prijsverhogingen 2026: https://raspberrypi.com/news/more-memory-driven-price-rises
- Pi-prijzen oktober 2026: https://www.omgubuntu.co.uk/2026/10/raspberry-pi-2gb-costs-how-much-now
- RS NL Pi 5 4 GB: https://nl.rs-online.com/web/p/raspberry-pi/0286335
- Synology Container Manager: https://www.synology.com/releaseNote/ContainerManager
- Umbrel apps (eisen officiële store): https://github.com/getumbrel/umbrel-apps
- Umbrel community app store: https://github.com/getumbrel/umbrel-community-app-store
- Umbrel HTTPS-discussie: https://community.umbrel.com/t/how-can-i-turn-on-https/7561
- CasaOS app store: https://github.com/IceWhaleTech/CasaOS-AppStore/blob/main/CONTRIBUTING.md
- YunoHost apps: https://github.com/yunohost/apps
- Home Assistant app-repository: https://contributors.home-assistant.io/apps/guides/repository/
- Raspberry Pi Imager eigen images: https://www.raspberrypi.com/news/how-to-add-your-own-images-to-imager/
- Tailscale HTTPS: https://tailscale.com/docs/how-to/set-up-https-certificates
- Tailscale Serve: https://tailscale.com/kb/1312/serve
- Tailscale Funnel: https://tailscale.com/kb/1223/funnel
- Tailscale prijzen: https://tailscale.com/pricing
- Cloudflare quick tunnels: https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/
- Plex HTTPS: https://support.plex.tv/articles/206225077-how-to-use-secure-server-connections/
- Apple Web Push: https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers
- Watchtower einde onderhoud: https://linuxiac.com/docker-update-tool-watchtower-reaches-end-of-maintenance/
- Nextcloud AIO: https://github.com/nextcloud/all-in-one

**Partnermodel**
- CNIL-aanbeveling mobiele apps (2025): https://cnil.fr/sites/cnil/files/2025-05/recommendation-mobiles-app.pdf
- EDPB-richtsnoeren 07/2020: https://www.edpb.europa.eu/system/files/2023-10/EDPB_guidelines_202007_controllerprocessor_final_en.pdf
- HvJ C-683/21: https://eur-lex.europa.eu/eli/C/2024/914/oj/eng
- AP-lijst DPIA-plichtige verwerkingen: https://zoek.officielebekendmakingen.nl/stcrt-2019-64418.pdf
- OpenRouter voorwaarden: https://openrouter.ai/terms
- OpenRouter DPA: https://openrouter.ai/data-processing-agreement
- OpenRouter ZDR: https://openrouter.ai/docs/guides/features/zdr
- OpenRouter OAuth PKCE: https://openrouter.ai/docs/use-cases/oauth-pkce
- Anthropic, organisaties die minderjarigen bedienen: https://support.claude.com/en/articles/9307344
- OpenAI under-18 API guidance: https://developers.openai.com/api/docs/guides/safety-checks/under-18-api-guidance
- AI Act art. 25: https://artificialintelligenceact.eu/nl/article/25/
- RTR over open source en AI Act: https://www.rtr.at/rtr/service/ki-servicestelle/chat/legal.en.html
- Digital Omnibus: https://cms.law/en/gbr/publication/The-EU-s-Digital-Omnibus-on-AI-What-the-Provisional-Agreement-Really-Changes
- SkoleGPT: https://www.altinget.dk/digital/artikel/skolegpt-svarer-igen-vi-er-ikke-et-opslagsvaerk-og-boer-heller-ikke-vaere-det
- SURF EduGenAI: https://www.uu.nl/organisatie/ai-beleid/docenten/edugenai/faq
- Publieke AI-voorziening funderend onderwijs: https://www.tweedekamer.nl/downloads/document?id=2026D50763
- Probiblio factsheet AI: https://www.probiblio.nl/wp-content/uploads/2026/01/25_046-Factsheet-AI-Biebprofessionals-A5-drukwerk-V2.pdf
- NLnet call: https://nlnet.nl/news/2026/20260903-call.html
