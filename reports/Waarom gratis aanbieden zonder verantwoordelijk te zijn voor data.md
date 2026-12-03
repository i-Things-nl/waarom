# Waarom gratis aanbieden zonder verantwoordelijk te zijn voor data

*Verkenning, 3 december 2026. Geen juridisch advies: de punten onder "Voorleggen aan een jurist" moeten getoetst worden.*

*Gebaseerd op onze eerdere rapporten (vooral* Veilige AI via het account van de ouder *en* Vijf simpele opties*), aangevuld met online onderzoek door vier parallelle onderzoeksagents: juridisch, opslag, veiligheid zonder server, en voorbeelden/organisatie/financiering.*

## Samenvatting

**De vraag:** kunnen we de Waarom-app gratis aanbieden, terwijl wij niet verantwoordelijk zijn voor de data, bijvoorbeeld doordat ouders hun eigen opslag koppelen voor geheugen en controle?

**Het antwoord: ja, dat kan, maar alleen als Waarom echt "alleen software" is.** Eigen opslag van de ouder is daarbij een onderdeel, maar niet de doorslag. Wat telt is dat:

1. **er geen enkele data via ons loopt**: geen server, geen proxy, geen meldingendienst, geen analytics;
2. **wij geen eigen doel met de data hebben**;
3. **wij achteraf niet kunnen ingrijpen** in wat er op het apparaat gebeurt.

Dan levert Waarom volgens de Franse toezichthouder CNIL "alleen software" en is de uitgever geen verwerkingsverantwoordelijke. De ouder valt voor het eigen gezin onder de huishoudelijke uitzondering van de AVG.

**De prijs daarvan is veiligheid.** Zonder eigen server staan de AI-sleutel, de instructies en het veiligheidsfilter op de tablet van het kind. Een handig kind van 11 of 12, of een oudere broer of zus, kan die omzeilen. Wat écht vastligt, moet daarom bij de **eigen AI-account van de ouder** worden ingesteld (toegestane modellen, nul-opslag, dagbudget). Daar kan het kind niet bij.

**Wat we hoe dan ook houden**, ook zonder data:

- **AI Act**: wij zijn "aanbieder", ook gratis en open source. Melden dat het kind met AI praat (art. 50) en geen uitbuiting van kwetsbaarheid door leeftijd (art. 5).
- **Productaansprakelijkheid** (nieuwe richtlijn, voor producten op de markt na 8 december 2026), tenzij we **gratis open source buiten een commerciële activiteit** leveren. Een **stichting** zonder inkomsten maakt die uitzondering goed verdedigbaar.
- **De voorwaarden van Anthropic en OpenAI** voor apps voor minderjarigen. Die zijn gericht aan de maker van de app (wij), terwijl een overtreding op het account van de ouder terechtkomt. Dus toch volledig inbouwen.

**Advies:** bouw een gratis **"Waarom Thuis"**: een open-source webapp zonder server, uitgegeven door een stichting, met:
- de eigen AI-sleutel van de ouder per kind en vaste grenzen op het account van de ouder;
- opslag op de tablet, met optioneel de eigen Dropbox-, Google Drive- of OneDrive-map van de ouder, versleuteld;
- duidelijke communicatie: **zelfstandig gebruik tot ongeveer 10 jaar, daarboven alleen met Schermtijd of Family Link vergrendeld.**

---

## 1. Wanneer zijn wij niet verantwoordelijk? (juridisch)

### Het kernpunt: software leveren of een dienst verlenen

| | "Alleen software" (wij niet verantwoordelijk) | "Een dienst" (wij wel verantwoordelijk) |
|---|---|---|
| Waar loopt de data? | Alleen tussen apparaat, AI-aanbieder van de ouder en opslag van de ouder | Via een server, proxy of dienst van ons |
| Eigen doel met de data? | Nee | Ja (statistiek, verbetering, toezicht, business) |
| Kunnen wij achteraf ingrijpen? | Nee | Ja |
| Steun | CNIL-aanbeveling mobiele apps (2025, §3.3) | HvJEU *Wirtschaftsakademie* (C-210/16), *Jehovan todistajat* (C-25/17), C-683/21 |

**Let op:** geen toegang tot de data is géén vrijbrief. Het Hof van Justitie oordeelde dat wie voor eigen doeleinden de verwerking organiseert, verantwoordelijk kan zijn zonder de data ooit te zien. Hoe meer wij vastleggen (welk model, welk doel, hoe lang bewaard), hoe sterker het argument dat wij toch mede bepalen. Precedent: bij de corona-apps stonden de gegevens op de telefoon, en toch noemde de EDPB de gezondheidsautoriteit als mogelijke verantwoordelijke.

### De ouder

De ouder gebruikt de app voor het eigen gezin en valt daarmee waarschijnlijk onder de **huishoudelijke uitzondering** (art. 2(2)(c) AVG). Het kind blijft wel beschermd:

- OpenRouter, de AI-aanbieder en de cloudopslag vallen voor hun eigen verwerking gewoon onder de AVG.
- Het kind heeft eigen rechten. Het Kinderrechtenverdrag en de Code voor Kinderrechten gaan uit van het belang van het kind, ook tegenover de ouder.

### Wat we hoe dan ook houden

| Regel | Wat blijft | Helpt open source / een stichting? |
|---|---|---|
| **AI Act art. 50** | Melden dat het kind met AI praat | nee |
| **AI Act art. 5(1)(b)** | Geen ontwerp dat de kwetsbaarheid van kinderen uitbuit | nee |
| **Productaansprakelijkheid** (2024/2853) | Aansprakelijk voor schade, ook psychische schade en dataverlies | **ja**, als gratis open source buiten commerciële activiteit |
| **Cyber Resilience Act** | Alleen bij commercieel aangeboden software | ja |
| **Voorwaarden Anthropic/OpenAI** | Veiligheidsmaatregelen voor minderjarigen inbouwen | nee |
| **Code voor Kinderrechten** | Niet bindend, wel de maatstaf van de AP | nee |
| **Hosting van de webapp** | Serverlogs (IP-adressen) zijn wél onze verwerking | minimaliseren |

**Gevolg voor het verdienmodel:** geen betaalde premiumversie, geen advertenties en geen data als tegenprestatie. Anders vervalt de uitzondering voor productaansprakelijkheid en wordt het argument "alleen software" zwakker.

### Het zwakste punt: updates

Een webapp laadt bij elke start code van onze server. Technisch kunnen wij dus "downstream ingrijpen", precies wat de CNIL uitsluit. Beperk dat met:

- vaste versies en Subresource Integrity;
- gepubliceerde broncode, bij voorkeur reproduceerbare builds;
- updates alleen na een melding aan de ouder.

---

## 2. Opslag: waar staan geheugen en ouder-overzicht?

**Advies: standaard alles lokaal op de tablet, met optioneel één cloudmap van de ouder, versleuteld.**

| Optie | Klikken ouder | Kosten voor ons | Werkt zonder server? | Geschikt? |
|---|---|---|---|---|
| **Lokaal op de tablet** | 0 | geen | ja | **standaard**; app moet op het beginscherm staan |
| **Dropbox, App-map** | ±3 | gratis | ja; koppelen via QR-code | **beste cloudoptie** |
| Google Drive, app-map | ±3 | lichte verificatie bij Google | ja, maar toegang verloopt na ± 1 uur | matig: ouder moet steeds opnieuw inloggen |
| OneDrive, app-map | ±3 | gratis registratie | ja, maar opnieuw inloggen na 24 uur | matig |
| iCloud | ±4 | Apple Developer + iOS-app nodig | nauwelijks | nee |
| Solid / remoteStorage | veel | geen | ja | nee: bijna geen ouder heeft dit |

### Hoe het werkt

1. **Lokaal:** de app bewaart alles in de browseropslag van de tablet. Op de iPad moet de app **op het beginscherm** staan. Anders wist Safari de gegevens na 7 dagen zonder gebruik. Bied altijd een export of back-up aan.
2. **Koppelen met een cloudmap:** de ouder koppelt op de eigen telefoon een Dropbox-app-map. De toegang plus een versleutelingssleutel gaan via een eenmalige QR-code naar de tablet. Het kind logt nergens in en de app kan alleen bij die ene map.
3. **Synchroniseren:** elk apparaat schrijft eigen bestanden. De tablet schrijft gesprekslogs, de ouder schrijft instellingen. Zo zijn er geen schrijfconflicten. Het ouder-overzicht leest de logs van het kind.
4. **Versleuteling:** de gegevens worden in de browser versleuteld (AES-GCM) met een sleutel die op het apparaat van de ouder wordt gemaakt. Dropbox ziet alleen onleesbare blokken. **Herstel:** bij het instellen print de ouder een herstelkaart. Is die kwijt, dan kan niemand de gegevens terughalen, ook wij niet.

---

## 3. Veiligheid zonder eigen server

### Wat technisch werkt

- De browser kan **rechtstreeks** met OpenRouter en Anthropic praten (CORS getest op 3 december). Inloggen bij OpenRouter (OAuth met PKCE) werkt zonder server.
- De **Moderation API van OpenAI** werkt vanuit de browser waarschijnlijk niet (geblokkeerd).
- Een **tweede, goedkoop AI-model als controleur** van vraag en antwoord kan wel, met dezelfde sleutel.

### Wat we verliezen

| In het gehoste ontwerp | Zonder server |
|---|---|
| Sleutel nooit op de tablet | Sleutel staat op de tablet; uit te lezen via Web Inspector (iPad + Mac) of USB-foutopsporing (Android) |
| Instructies en filter worden afgedwongen | Instructies en filter zijn "goede wil": wie de sleutel heeft, praat zonder filter met het model |
| Directe melding aan de ouder bij zorgsignalen | **Geen pushmeldingen of e-mail mogelijk zonder server**; de ouder ziet het pas bij openen van het overzicht |

### Hoe we dat zo goed mogelijk opvangen

1. **Grenzen op het account van de ouder, niet in de app.** Een stappenplan laat de ouder bij OpenRouter een **Guardrail** instellen:
   - alleen 1–2 kindgeschikte modellen (Claude, GPT);
   - **nul-opslag (ZDR) afgedwongen**;
   - een laag dagbudget, bijvoorbeeld €0,50;
   - filters op persoonsgegevens.

   Het kind kan die grenzen niet wijzigen, want daarvoor is het account van de ouder nodig (nog niet geverifieerd). Een afgedwongen systeeminstructie of AI-moderatie kan OpenRouter níet instellen.
2. **Eén sleutel per kind**, zodat een uitgelezen sleutel alleen dat kleine budget raakt.
3. **In de app:** vaste instructie, een controlemodel op vraag en antwoord, korte sessies en **vaste crisisteksten** (Kindertelefoon, 113) die direct aan het kind worden getoond, omdat de ouder niet direct een melding krijgt.
4. **Apparaat vergrendelen** met Schermtijd of Family Link: geen andere browsers, geen ontwikkelaarsopties.
5. **Eerlijk communiceren:** "zelfstandig te gebruiken tot ongeveer 10 jaar; daarboven alleen met een vergrendeld apparaat".

### Het alternatief: een minimale server

Een **doorgeefserver die niets opslaat en niets logt** maakt de veiligheid weer afdwingbaar: de sleutel blijft van de tablet, filter en controlemodel zijn verplicht, en meldingen aan de ouder worden mogelijk. **Maar** doorgeven is volgens de AVG ook verwerken. Dan zijn wij weer (mede)verantwoordelijk, wel met een kleine DPIA en zonder opslag.

**Een tussenvorm voor later:** een partner neemt die verantwoordelijkheid op zich, bijvoorbeeld een bibliotheek, Kennisnet of een school. Zij draaien de doorgeefserver; wij leveren de software.

---

## 4. Bestaande voorbeelden

| App | Hoe het werkt | Hoe ze het formuleren |
|---|---|---|
| TypingMind | Sleutel en gesprekken in de browser, rechtstreeks naar de AI-aanbieder | Cloud-sync valt buiten de belofte |
| Chatbox | Geschiedenis lokaal | "Niet naar onze servers geüpload" |
| Joplin | Sync naar eigen Dropbox/OneDrive, versleuteld | Geen data naar een dienst zonder toestemming |
| Actual Budget | Lokaal, geen tracking, MIT-licentie | Verzamelt niets automatisch |
| Excalidraw | Sleutel in het deel van de link dat nooit naar de server gaat | "Onze servers zien de inhoud niet" |

**Patroon in hun privacyverklaringen:** beschrijf precies welke dataroute er is en welke niet, zet optionele diensten apart, en verwijs voor de AI-verwerking naar de aanbieder.

**Voor kinderen of gezinnen** bestaat zo'n open-source app nog niet. Waarom Thuis zou een gat vullen.

---

## 5. Organisatie en financiering

- **Organisatievorm:** een **stichting**, eventueel met ANBI-status. Dat beschermt de bestuurders persoonlijk en past bij subsidiegevers.
- **Licentie:** **EUPL-1.2**, een Europese open-sourcelicentie met een officiële Nederlandse tekst. Een uitsluiting van aansprakelijkheid in de licentie beschermt tegenover consumenten niet volledig.
- **Financiering** (stand december 2026):

  | Fonds | Status | Past het? |
  |---|---|---|
  | **NLnet Restack** | volgende deadline **3 januari 2027**, daarna 3 maart | mogelijk; eerst per mail vragen of het past |
  | NLnet CodeSupply | 3 januari 2027 | slecht (gaat over beveiliging van softwareketens) |
  | SIDN fonds | huidige calls gesloten | volgende call afwachten |
  | Stimuleringsfonds Digitale Cultuur | tijdvak 2026 gesloten | tijdvak 2027 afwachten |
  | Kennisnet | bouwt een publieke AI-voorziening voor scholen | geen subsidie, wel een mogelijke partner |

## 6. Kosten voor ouders: gratis moet niet "gratis model" betekenen

- De app is gratis; de ouder betaalt alleen het eigen AI-gebruik, ongeveer **€0,15–2 per kind per maand**.
- **Gebruik geen gratis modellen voor kinderen.** Bij OpenRouter draaien veel gratis modellen bij aanbieders die op de invoer mogen trainen. Ook het gratis plan van Mistral gebruikt invoer voor training.
- **Drempel blijft betalen:** OpenRouter werkt met een creditcard (minimaal $5, plus ± 5,5%). iDEAL is niet bevestigd.

---

## 7. Aanbevolen opzet: "Waarom Thuis"

| Onderdeel | Keuze |
|---|---|
| Uitgever | Stichting, geen inkomsten uit de app |
| Code | Open source (EUPL-1.2), reproduceerbare builds |
| App | Statische webapp op het beginscherm, gehost in de EU zonder logs |
| AI | Eigen OpenRouter-sleutel van de ouder, één per kind, via inloggen met één klik |
| Vaste grenzen | Guardrail op het account van de ouder: Claude/GPT, nul-opslag, dagbudget |
| Veiligheid in de app | Vaste instructie, controlemodel, korte sessies, vaste crisisteksten |
| Opslag | Lokaal; optioneel Dropbox-app-map, versleuteld, koppelen via QR |
| Ouder-overzicht | Op de tablet achter een pincode, of op de telefoon via de cloudmap |
| Geen | Server, analytics, crashlogs, externe lettertypen, gratis modellen, betaalde versie |
| Leeftijd | Zelfstandig tot ± 10 jaar; daarboven alleen met vergrendeld apparaat |
| Vrijwillig | DPIA en Kinderrechten-impacttoets, als bewijs als een toezichthouder het anders ziet |

**Stappen voor de ouder (± 10 minuten):**

1. Open waarom-app op de tablet en zet hem op het beginscherm.
2. Tik op "Koppel AI" en log in bij OpenRouter (of maak een account en zet €5–10 tegoed).
3. Volg het stappenplan om de vaste grenzen (Guardrail) in te stellen.
4. Voeg je kind toe met bijnaam en leeftijd.
5. Optioneel: koppel je Dropbox op je eigen telefoon en scan de QR-code met de tablet.
6. Print de herstelkaart en stel een pincode in voor het ouder-overzicht.
7. Vergrendel de tablet met Schermtijd of Family Link.

## 8. Voorleggen aan een jurist

1. Rolbepaling: CNIL §3.3 tegenover *Wirtschaftsakademie* en C-683/21. Zijn wij echt geen verantwoordelijke?
2. Het update-mechanisme van de webapp: is dat "downstream ingrijpen"?
3. Stichting en "commerciële activiteit" onder de productaansprakelijkheidsrichtlijn.
4. Positie onder de voorwaarden van OpenRouter (18+, ouder aansprakelijk voor gebruikers) en Anthropic (eisen voor minderjarigen bij een sleutel van een consument). **Beide schriftelijk navragen.**
5. Invulling van AI Act art. 50 en art. 5.

## 9. Niet geverifieerd

- Of het kind de Guardrails van OpenRouter echt niet kan wijzigen met alleen de eigen sleutel.
- Of CORS ook werkt bij echte, geslaagde verzoeken (alleen voorcontroles getest).
- Of Schermtijd Web Inspector blokkeert en Family Link de ontwikkelaarsopties.
- Of de opslag van beginscherm-apps op iOS in de praktijk nooit wordt gewist.
- Gebruikerslimiet van Dropbox voor apps in ontwikkeling.
- iDEAL bij OpenRouter.
- Een standpunt van de AP, EDPB of ICO specifiek over apps die alleen op het apparaat draaien; alleen de CNIL gevonden.
- Of NLnet Restack een kinder-app financiert.
- De Nederlandse omzetting van de productaansprakelijkheidsrichtlijn en de exacte ingangsdatum (8 of 9 december).

## Bronnen

**Juridisch**
- CNIL, aanbeveling mobiele apps (2025), §3.3: https://cnil.fr/sites/cnil/files/2025-05/recommendation-mobiles-app.pdf
- EDPB Guidelines 07/2020: https://edpb.europa.eu/our-work-tools/our-documents/guidelines/guidelines-072020-concepts-controller-and-processor-gdpr_en
- EDPB Guidelines 04/2020 (corona-apps): https://www.edpb.europa.eu/sites/edpb/files/files/file1/edpb_guidelines_20200420_contact_tracing_covid_with_annex_en.pdf
- AVG: https://eur-lex.europa.eu/eli/reg/2016/679/oj
- HvJEU C-25/17: https://curia.europa.eu/juris/liste.jsf?num=C-25/17
- HvJEU C-210/16: https://curia.europa.eu/juris/liste.jsf?num=C-210/16
- HvJEU C-40/17: https://curia.europa.eu/juris/liste.jsf?num=C-40/17
- HvJEU C-683/21: https://curia.europa.eu/juris/liste.jsf?num=C-683/21
- AI Act: https://eur-lex.europa.eu/eli/reg/2024/1689/oj
- Art. 50 en de Omnibus: https://www.gibsondunn.com/eu-ai-act-omnibus-agreement
- Productaansprakelijkheidsrichtlijn 2024/2853: https://eur-lex.europa.eu/eli/dir/2024/2853/oj
- Cyber Resilience Act en open source: https://digital-strategy.ec.europa.eu/en/policies/cra-open-source
- Anthropic, organisaties met minderjarige gebruikers: https://support.claude.com/en/articles/9307344-responsible-use-of-anthropic-s-models-guidelines-for-organizations-serving-minors
- OpenRouter, voorwaarden: https://openrouter.ai/terms
- Code voor Kinderrechten: https://codevoorkinderrechten.nl
- EUPL: https://interoperable-europe.ec.europa.eu/collection/eupl/faqs

**Opslag**
- WebKit, opslagbeleid: https://webkit.org/tracking-prevention/
- Google Drive, scopes: https://developers.google.com/workspace/drive/api/guides/api-specific-auth
- Google, tokenmodel in de browser: https://developers.google.com/identity/oauth2/web/guides/use-token-model
- OneDrive, app-map: https://learn.microsoft.com/en-us/graph/onedrive-sharepoint-appfolder
- Microsoft, refresh tokens: https://learn.microsoft.com/en-us/entra/identity-platform/refresh-tokens
- Dropbox, OAuth: https://docs.dropboxapi.com/dropbox-api/docs/oauth
- Joplin, versleuteling: https://joplinapp.org/help/apps/sync/e2ee
- Excalidraw, versleuteling: https://plus.excalidraw.com/blog/end-to-end-encryption

**Veiligheid zonder server**
- Anthropic, rechtstreeks vanuit de browser: https://simonwillison.net/2024/Aug/23/anthropic-dangerous-direct-browser-access
- OpenRouter, inloggen (OAuth): https://openrouter.ai/docs/guides/overview/auth/oauth
- OpenRouter, Guardrails: https://openrouter.ai/docs/guides/features/guardrails
- OpenRouter, nul-opslag: https://openrouter.ai/docs/guides/privacy/zero-data-retention
- Apple, Web Push: https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers
- Apple, Web Inspector op iOS: https://developer.apple.com/documentation/safari-developer-tools/inspecting-ios

**Voorbeelden en financiering**
- TypingMind: https://docs.typingmind.com/security-and-compliance/privacy-policy
- Chatbox: https://chatboxai.app/en/guide/faq/data-storage
- Joplin: https://joplinapp.org/privacy/
- Actual Budget: https://actualbudget.org/docs/privacy-policy
- NLnet: https://nlnet.nl/news/2026/20260803-phaseshift.html en https://nlnet.nl/restack/
- SIDN fonds: https://www.sidnfonds.nl/themed-call-the-transition-to-digital-autonomy
- Kennisnet, jaarplan 2026: https://www.kennisnet.nl/app/uploads/Kennisnet-Jaarplan-2026.pdf
- OpenRouter, logging bij aanbieders: https://openrouter.ai/docs/guides/privacy/provider-logging
- Gratis modellen bij OpenRouter (derde partij): https://www.truefoundry.com/blog/openrouter-free-models-whats-actually-free-and-what-it-costs-you
