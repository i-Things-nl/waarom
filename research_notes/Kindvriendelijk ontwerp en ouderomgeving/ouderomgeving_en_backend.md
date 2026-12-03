# Ouderomgeving en backend: onderzoek voor "Waarom"

*Onderzoeksnotitie, 3 december 2026. Webonderzoek naar ouderdashboard, toezicht tegenover privacy, instellingen/onboarding en backendontwerp.*

**Legenda betrouwbaarheid**
- **[GOED]**: primaire bron (officiële documentatie, wettekst, RFC, peer-reviewed) of meerdere onafhankelijke bronnen.
- **[REDELIJK]**: secundaire bron (vakpers, betrouwbare reviewer) of één primaire bron die mogelijk verouderd is.
- **[ONZEKER]**: anekdotisch, marketing van een leverancier, derde-partij-samenvatting die ik niet kon controleren, of een eigen inschatting.

---

## Kernconclusies (TL;DR)

1. **De markt beweegt weg van volledige transcripties en naar signalen en samenvattingen.** OpenAI, Character.AI en Meta tonen ouders bewust *geen* gesprekken. Ze tonen instellingen, ernstige veiligheidsmeldingen (OpenAI), weekoverzichten (Character.AI) of onderwerpen (Meta). Alleen producten voor jonge kinderen en het onderwijs (Khanmigo, PinwheelAsk) tonen de volledige chatgeschiedenis.
2. **Richtlijnen eisen transparantie naar het kind en proportionaliteit naar leeftijd.** Volgens de ICO Children's Code (standaard 11) moet het kind een "obvious sign" zien wanneer er wordt meegekeken. De Nederlandse Code voor Kinderrechten (beginsel 6) zegt hetzelfde en stelt bovendien dat ook jonge kinderen recht hebben op privacy *tegenover hun ouders*. UN General Comment 25 §76 noemt monitoring door ouders: "proportionate and in accordance with the child's evolving capacities".
3. **Meldingen werken alleen als het er weinig zijn en als ze helpen bij de vervolgstap.** Inhoudsscanners zoals Bark scoren onder ouders slecht vanwege valse alarmen (48% positieve reviews tegenover 74–78% voor tijdslimieten en locatie). Onderzoek naar suïcide-alerts laat zien dat ouders vooral behoefte hebben aan handelingsperspectief ("hoe begin ik het gesprek?").
4. **Backend:** passkeys als primaire login met een magic-link als terugvaloptie. Gebruik een gezinssleutel (libsodium/Web Crypto) en de "sealed box" naar de publieke sleutels van de ouderapparaten. De partnerserver verwerkt de tekst alleen in het geheugen en bewaart alleen labels. Web Push werkt op iOS uitsluitend als PWA op het beginscherm (iOS 16.4+). Zet daarom nooit inhoud in een push en zorg voor een e-mail als terugvaloptie.

---

## A. Wat leren we van bestaande ouderfuncties?

### A1. Overzicht per product

| Product | Wat ziet de ouder? | Meldingen | Bron(nen) | Betrouwbaarheid |
|---|---|---|---|---|
| **OpenAI ChatGPT parental controls** (sept. 2025, uitgebreid in 2026) | **Geen gesprekken**, geen geschiedenis en geen realtime meekijken. Alleen instellingen. | Een "safety notification" bij ernstige zelfbeschadigingssignalen (na beoordeling door getrainde menselijke reviewers), bij eetstoornissignalen en bij een ban wegens geweld. De melding bevat alleen het type zorg, geen transcriptie. Kanaal: e-mail, sms of push. Staat standaard aan. "Not real-time monitoring." | https://help.openai.com/en/articles/12315553-parental-controls-on-chatgpt-faq ; https://openai.com/index/introducing-parental-controls/ | [GOED] |
| **Character.AI Parental Insights** (maart 2025) | Een wekelijkse e-mail met de gemiddelde tijd per dag, de meest gebruikte characters en de tijd per character. **Geen chatinhoud.** De tiener zet de functie zelf aan. | De ouder krijgt een e-mail als de tiener de functie uitzet. Sinds 25 november 2025 is open chat voor onder-18 helemaal gestopt. | https://techcrunch.com/2025/03/25/character-ai-is-adding-parental-supervision-tools ; https://www.axios.com/2025/03/25/characterai-teen-mental-health-parental-insights ; https://futurism.com/character-ai-parental-controls-bypass ; https://techcrunch.com/2025/10/29/character-ai-is-killing-the-chatbot-experience-for-minors/ | [GOED] |
| **Meta AI teen supervision** (april 2026) | **Onderwerpen** (maximaal 10, van de laatste 7 dagen, categorieën als School, Entertainment en Gezondheid). Geen prompts en geen antwoorden. **De tiener ziet dezelfde onderwerpen.** | Niet als kernfunctie beschreven. Eerder aangekondigd: ouders kunnen AI-characters uitzetten. Meta heeft de toegang van tieners tot characters inmiddels wereldwijd gepauzeerd. | https://www.meta.com/help/supervision/2435688513558104/ ; https://about.fb.com/news/2026/04/helping-parents-understand-conversations-their-teens-are-having-with-ai/ ; https://about.fb.com/news/2025/10/teen-ai-safety-approach/ | [GOED] |
| **Khanmigo** (Khan Academy) | **Volledige transcripties** in het Parent Dashboard. Geflagde berichten krijgen een rode disclaimer. Geflagde afbeeldingen worden als AI-beschrijving getoond, want het origineel wordt niet bewaard. | Een e-mail plus een melding in het platform aan de gekoppelde volwassene bij content die de moderatie flagt. Bij schoolaccounts gaat de melding naar de leraar. | https://support.khanacademy.org/hc/en-us/articles/15127248640525-How-do-I-view-my-students-Khanmigo-chat-history ; https://support.khanacademy.org/hc/bg/articles/21823169137037 | [REDELIJK] (helpcenter in meerdere versies die elkaar deels tegenspreken) |
| **PinwheelAsk** (voorheen PinwheelGPT) | **Volledige chats op afstand, ook verwijderde.** | Niet duidelijk. | https://blog.pinwheel.com/pinwheelgpt ; https://prnewswire.com/news-releases/pinwheel-announces-launch-of-first-kid-safe-parent-monitored-ai-chat-bot-powered-by-chatgpt-301890109.html | [ONZEKER] (marketing van de leverancier) |
| **Miko (Mini/3)**, AI-robot voor kinderen | Een dashboard "Miko Shield": AI-gesprek aan/uit (**standaard UIT voor nieuwe gebruikers**), onderwerpen blokkeren (zoals politiek en religie), schermtijd en bedtijd. Of er transcripties zijn, is niet bevestigd. | – | https://help.miko.ai/hc/en-us/articles/35422634339357 ; https://miko.ai/pages/safety | [REDELIJK] (bron is de leverancier). *Let op: "Mini Ai" uit de opdracht heb ik geïnterpreteerd als Miko Mini; een app met precies die naam vond ik niet.* |
| **Bark** | **Alleen meldingen met een fragment** van de geflagde inhoud, geen volledige logs. De gevoeligheid is per kind instelbaar. | Bark erkent zelf dat er valse positieven zijn en vraagt ouders die te melden. | https://apps.apple.com/app/id1477619146 ; https://support.bark.us/hc/en-us/articles/360050417411 ; https://allaboutcookies.org/bark-review | [GOED] voor het ontwerp, [REDELIJK] voor de details |
| **Qustodio** | Een uitgebreid dashboard met activiteit, tijd, apps en web. | – | https://www.techradar.com/reviews/qustodio-parental-control-software ; https://www.businessinsider.nl/qustodio-review/ | [REDELIJK] |
| **Google Family Link** | Activiteit en instellingen. Meerdere ouders kunnen "parental permissions" krijgen. De ouder kiest zelf welke meldingen hij wil, bijvoorbeeld als het kind *of de andere ouder* een instelling wijzigt. | Per meldingstype in te stellen (e-mail of app). | https://support.google.com/families/answer/7295768 ; https://support.google.com/families/answer/7184159 | [GOED] |
| **Apple Family Sharing / Schermtijd** | De organisator kan andere volwassenen aanwijzen als "Parent/Guardian". Die keuren Schermtijd- en Ask-to-Buy-verzoeken goed. | Een verzoek van het kind komt binnen als iMessage. | https://support.apple.com/119854 ; https://support.apple.com/105055 | [GOED] |

### A2. Patronen en lessen

- **Drie niveaus van inzicht** zijn herkenbaar: (1) volledige transcriptie (Khanmigo, Pinwheel), (2) samenvatting of onderwerpen (Meta, Character.AI), (3) alleen ernstige meldingen (OpenAI, Bark). Voor jongere kinderen en in de onderwijscontext komt niveau 1 vaker voor. Voor tieners kiezen de grote spelers voor niveau 2 of 3. [GOED, zie de tabel]
- **Symmetrie werkt.** Meta laat de tiener dezelfde onderwerpen zien als de ouder. Het onderzoeksprototype "Circle of Trust" (Wisniewski) laat tiener en ouder hetzelfde dashboard zien, en de meeste van de 17 geteste ouder-tienerparen vonden dat nuttiger en minder schadelijk voor het vertrouwen. [REDELIJK] https://www.technologyreview.com/2026/08/19/1141623/child-monitoring-apps-need-reboot/
- **Bij uitschakelen of ontkoppelen krijgt de ouder een melding** (OpenAI, Character.AI, Family Link). Zo blijft omzeilen zichtbaar zonder dat je inhoud hoeft te bekijken. [GOED] (bronnen in de tabel)
- **Menselijke review voor ernstige meldingen** (OpenAI) verlaagt het aantal valse alarmen. Voor een open-sourceproject is dat niet haalbaar, dus moeten drempels conservatief zijn en moet de formulering voorzichtig blijven. [GOED voor OpenAI; de rest is een eigen inschatting]

### A3. Alert fatigue en valse positieven

- **Inhoudsscanners worden door ouders het slechtst gewaardeerd.** Reviews van content-scanning-apps zijn voor 48% positief, tegenover 74–78% voor schermtijdbeperkers en locatietrackers. De grootste klacht is onbetrouwbaarheid. Een geciteerde vader zegt dat "99%" van de alerts "garbage" is (dat is een anekdote). In dezelfde bron zegt Bark dat over-flaggen veiliger is dan te weinig flaggen. [REDELIJK, journalistieke analyse] https://www.technologyreview.com/2026/08/19/1141623/child-monitoring-apps-need-reboot/
- **Een vals alarm kan echte schade doen.** Voorbeeld: een 11-jarige die over een hulphond voor haar driftbuien schreef, werd geflagd voor "self-harm", waarna een vriendschap stukliep. [ONZEKER, één casus] (zelfde bron)
- **Peer-reviewed onderzoek naar suïcide-alerts** (JMIR 2025, n=217 ouders, MMGuardian): ouders kregen gemiddeld ongeveer 15 alerts (spreiding 0–200). 70% bekeek de alert binnen 5 minuten. 32% hoorde zo voor het eerst van een risico. 72% zei dat de band met het kind erdoor verbeterde, maar ongeveer een kwart zag een negatief effect op het vertrouwen van het kind. Veel voorkomende emoties waren nervositeit en schuldgevoel. De auteurs adviseren om alerts te combineren met **gesprekshandvatten** en **transparantie naar het kind**. [GOED] https://pmc.ncbi.nlm.nih.gov/articles/PMC12629623/
- **Bark meldt "0–3 alerts per maand" per kind.** [ONZEKER, reviewsite] https://allaboutcookies.org/bark-review
- **Direct onderzoek naar alert fatigue bij ouders** (afnemende respons door veel meldingen) heb ik **niet** gevonden. Dat is een kennislacune.

**Ontwerpconsequentie:** een push alleen bij de hoogste ernstcategorie. Al het andere komt in een rustig weekoverzicht. Elke melding bevat een concrete gesprekstip en een knop "Was dit terecht?" om drempels te kunnen bijstellen.

---

## B. Privacy van het kind tegenover toezicht

### B1. Richtlijnen

- **ICO Children's Code, standaard 11 ("Parental controls")**: "If you provide parental controls, give the child age appropriate information about this. If your online service allows a parent or carer to monitor their child's online activity or track their location, provide an obvious sign to the child when they are being monitored." Het advies per leeftijd:
  - **0–5**: audio of video voor het kind die uitlegt dat de ouder te horen krijgt wat het kind online doet, plus informatie over privacyrechten voor de ouder en een duidelijk zichtbaar teken.
  - **6–9**: hetzelfde, plus hulpmiddelen voor de ouder om het gesprek over privacy aan te gaan.
  - **10–12**: hetzelfde, plus materiaal dat het kind *zelfstandig* kan gebruiken.
  De ICO noemt ook het risico dat "persistent monitoring" de identiteitsontwikkeling en het gevoel van een eigen ruimte aantast. [GOED] https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/age-appropriate-design-a-code-of-practice-for-online-services/11-parental-controls/ (Kanttekening: de ICO meldt dat deze guidance wordt herzien na de Data (Use and Access) Act 2025.)
  - De ICO-uitwerking van "best interests" zegt dat het kind deze informatie bij het aanmelden én bij elk gebruik moet krijgen. [GOED] https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/how-to-use-our-guidance-for-standard-one-best-interests-of-the-child/best-interests-framework/use-of-parental-controls/
- **Code voor Kinderrechten (NL, Leiden/Waag, beginsel 6 "kindvriendelijk privacyontwerp")**, letterlijk:
  - "Zorg ervoor dat het kind een duidelijk, opvallend signaal krijgt wanneer ze gemonitord of gevolgd worden (ook als bijvoorbeeld een ouder meekijkt)."
  - "Kinderen hebben een recht op privacy, ook ten opzichte van hun ouders."
  - "Ook jongere kinderen kunnen behoefte aan privacy hebben. Als een omgeving voor hen veilig is vormgegeven of ouders vooraf op hun leeftijd afgestemde keuzes kunnen maken […] dan zouden zij daar verder zonder toezicht moeten kunnen 'rondhangen' en spelen. Overweeg binnen de applicatie een deel te ontwerpen dat niet toegankelijk is voor ouders."
  - "Maak het mogelijk om bij gebruik van een ouderaccount de ouder inzicht te geven in de maatregelen, waaronder standaardinstellingen."
  - Een "verwijder al mijn gegevens"-knop die kinderen altijd kunnen gebruiken.
  [GOED] https://codevoorkinderrechten.waag.org/wp-content/uploads/2021/10/Code-voor-kinderrechten-NL.pdf (pagina 44–45)
- **UN General Comment No. 25 (2021)**:
  - §19: evolving capacities als "enabling principle"; risico's veranderen met leeftijd en ontwikkelingsfase.
  - §75: digitale surveillance niet "routinely, indiscriminately or without the child's knowledge"; altijd het minst privacy-ingrijpende middel kiezen.
  - §76: monitoringtechnologie kan "prevent a child from accessing a helpline or searching for sensitive information"; "Parents' and caregivers' monitoring of a child's digital activity should be proportionate and in accordance with the child's evolving capacities."
  - §85: kinderen willen meer steun als ouders "punitive, overly restrictive or not adjusted to their evolving capacities" zijn.
  - §86: een balans tussen bescherming en "emerging autonomy, based on mutual empathy".
  [GOED] https://digitallibrary.un.org/record/3906061/files/CRC_C_GC_25-EN.pdf (tekst gecontroleerd via de UNICEF-kopie https://www.unicef.org/bulgaria/en/media/10596/file)

### B2. Onderzoek naar surveillance en vertrouwen

- **Wisniewski en Ghosh** (736 reviews van 37 apps): kinderen en tieners vinden controle-apps te beperkend en ervaren ze als een inbreuk op hun autonomie en privacy. Ze willen liever dat ouders met ze **praten**. Autoritaire ouders gebruiken zulke apps het vaakst. Van de functies in deze apps richt 89% zich op ouderlijke controle en 11% op zelfregulatie door de tiener. [REDELIJK, persbericht en secundaire bron] https://www.ucf.edu/news/apps-keep-children-safe-online-may-counterproductive/ ; https://www.psu.edu/news/research/story/online-security-apps-focus-parental-control-not-teen-self-regulation
- **Wang et al. (Oxford, CSCW 2021)**: een analyse van 58 parental-control-apps en de reviews ervan, met ontwerpvoorstellen voor apps die autonomie ondersteunen. [GOED] https://arxiv.org/pdf/2109.05347
- **EU Kids Online (Livingstone, 25.142 kinderen van 9–16 jaar)**: restrictieve mediatie verlaagt risico's maar ook kansen en vaardigheden. Actieve en stimulerende mediatie hangt samen met meer kansen. Technische filters hangen niet samen met minder risicovolle ervaringen. Het gaat om correlaties, niet om causaliteit. [GOED] https://researchonline.lse.ac.uk/id/eprint/68612/7/Livingstone_Parental%20mediation%20of%20children_Author_2016%20LSERO.pdf ; https://eprints.lse.ac.uk/42872
- **ICO-onderzoek 2026**: 91% van de ouders gebruikt controle- of monitoringtools en 41% van de kinderen heeft geprobeerd ze te omzeilen. [ONZEKER, alleen een zoeksnippet] https://www.lexisnexis.co.uk/legal/news/ico-publishes-childrens-online-privacy-research-alongside-childrens-code-strategy-update?page=2
- **Hoe dit verschuift tussen 3 en 12 jaar:** de meeste empirie gaat over tieners (13+). Voor 3–8 jaar is er weinig onderzoek naar privacy tegenover ouders. De richtlijnen (ICO, de Code, GC25) gaan wel uit van een geleidelijke opbouw. [Eigen inschatting op basis van het bovenstaande]

### B3. Concreet voorstel: wat ziet de ouder per leeftijdsgroep?

*Ontwerpvoorstel, afgeleid uit B1/B2; niet empirisch getoetst.*

| | **3–5 (kleuter)** | **6–8** | **9–12** |
|---|---|---|---|
| Hoe het kind gebruikt | Meestal samen met een ouder, vaak via spraak | Deels zelfstandig | Grotendeels zelfstandig |
| Standaard zichtbaar voor de ouder | **Volledige gesprekken** (het kind is meestal toch niet alleen; dient om samen terug te kijken en het gesprek op gang te brengen) | **Samenvatting per gesprek + onderwerpen**. Een volledig gesprek kan de ouder openen, en het kind ziet dan een teken ("Papa/mama heeft dit gesprek bekeken") | **Onderwerpen + weekoverzicht** (zoals Meta). Een volledig gesprek alleen bij een zorgsignaal, of als het kind het zelf deelt |
| Push-meldingen | Alleen bij zorgsignalen van de hoogste ernst | Idem | Idem. Bij ernstige signalen (zelfbeschadiging, misbruik) wel een melding, zonder de inhoud als dat kan (model van OpenAI) |
| Signaal naar het kind | Een vast icoontje (bijvoorbeeld een oog of een ouderfiguur) plus een gesproken uitleg bij de start | Het icoontje plus een korte tekst: "Je ouder kan zien waar je over praat" | Het icoontje plus een scherm "Wat ziet mijn ouder?" met precies dezelfde weergave als de ouder (symmetrie) |
| "Privéhoekje" (Code beginsel 6) | Nee | Optioneel: bijvoorbeeld een "verhalen verzinnen"-modus waarvan de ouder alleen ziet *dát* het gebruikt is | Ja, standaard aan: bijvoorbeeld een "dagboek/creatief"-modus zonder inzage, mét veiligheidsfilter en zorgmelding (zonder inhoud) |
| Ouder kan het meer zichtbaar maken | – | Ja, en het kind ziet die wijziging | Ja, maar het kind krijgt hierover altijd een zichtbaar bericht |

Belangrijke uitgangspunten:
1. **Het kind weet altijd wat de ouder kan zien** (ICO 11, Code 6, GC25 §75).
2. **Zichtbaarheid is een instelling die de ouder kan wijzigen**, met leeftijdsafhankelijke standaarden. Het kind krijgt een melding bij elke wijziging.
3. **Hulplijnen** (Kindertelefoon 0800-0432, 113) worden nooit geblokkeerd. Als het kind zoekt naar hulp, gaat over die zoekvraag geen inhoud naar de ouder (GC25 §76). *Op dit punt moet je een afweging maken tussen het melden van ernstig gevaar en de vertrouwelijkheid van hulp zoeken. Mijn voorstel: wel een melding van het type zorg, geen inhoud, en het kind krijgt te horen dat de ouder dit bericht ontvangt.*

---

## C. Instellingen en onboarding

### C1. Welke instellingen gebruiken bestaande producten?

- **OpenAI**: gevoelige inhoud beperken (standaard aan), geheugen, spraak, afbeeldingen maken, studiemodus, "study hours", "quiet hours" (meerdere tijdsblokken) en of gesprekken voor training gebruikt worden. Het kind ziet welke instellingen aan staan maar kan ze niet wijzigen. [GOED] https://help.openai.com/en/articles/12315553-parental-controls-on-chatgpt-faq
- **Miko**: AI-gesprek standaard uit, onderwerpen blokkeren (politiek, religie), schermtijd, bedtijd en "verwijder alle data" met één tik. [REDELIJK] https://help.miko.ai/hc/en-us/articles/35422634339357 ; https://miko.ai/pages/safety
- **Qustodio**: wordt vaak geprezen om de interface, maar per apparaat is aparte installatie nodig en de setup vraagt "some technical knowledge". [REDELIJK] https://www.security.org/parental-controls/qustodio/ ; https://www.businessinsider.nl/qustodio-review/
- **Bark**: de gevoeligheid van meldingen is per kind instelbaar. [GOED] https://support.bark.us/hc/en-us/articles/360050417411

### C2. Voorstel voor de instellingen van Waarom (gegroepeerd voor progressive disclosure)

**Niveau 1: in de onboarding (maximaal 5 vragen)**
1. Naam of bijnaam van het kind en de **leeftijdsgroep** (3–5 / 6–8 / 9–12). Dit zet alle standaarden.
2. **Budget per maand** in euro's met een schuifje (bijvoorbeeld €2 / €5 / €10), met een vertaling naar "ongeveer X vragen".
3. **Tijden**: kies een voorstel ("Na school tot bedtijd") of pas het aan.
4. **Stem aan of uit** (standaard aan bij 3–5).
5. Koppel het apparaat van het kind via een QR-code.

**Niveau 2: "Meer instellingen" (inklapbaar)**
- Onderwerpen blokkeren via een lijst met vinkjes en eigen woorden (bijvoorbeeld "griezelverhalen").
- Leermodus: geeft hints in plaats van antwoorden, aan/uit of op schooltijden (zoals de "study hours" van OpenAI).
- Wat zie ik als ouder (zichtbaarheidsniveau, zie B3).
- Meldingen: welke kanalen (push/e-mail) en een weekoverzicht aan/uit.
- Dagelijkse tijdslimiet in minuten.

**Niveau 3: "Geavanceerd"**
- De keuze van het AI-model, de OpenRouter-sleutel, de exportfunctie en de logbewaartermijn.

### C3. Onboarding voor ouders zonder IT-kennis

- **Gebruik een checklist en beloof een tijd** ("klaar in 5 minuten"). Elke stap heeft één scherm en één vraag. [Eigen inschatting; het patroon "setup wizard" wordt positief beoordeeld bij Qustodio: https://comparitech.com/parental-control/reviews/qustodio-review]
- **Kies veilige standaarden die je niet hoeft te begrijpen**: de leeftijdsgroep bepaalt de filter, de zichtbaarheid en de tijden. Miko zet AI-gesprekken standaard uit, OpenAI zet "Reduce sensitive content" standaard aan. De Code voor Kinderrechten vraagt privacyvriendelijke standaarden die bij updates behouden blijven. [GOED] (bronnen hierboven; Code p. 43–44)
- **Geef de OpenRouter-sleutel niet als ruwe tekst door, maar met een begeleide stap**: link naar OpenRouter, laat de sleutel plakken en controleer direct met `GET /api/v1/key`, dat `limit` en `limit_remaining` teruggeeft. OpenRouter raadt aan op elke sleutel een kredietlimiet te zetten. Via de Management API (`POST /api/v1/keys` met `limit`) kan de server **per kind een eigen subsleutel met een limiet** aanmaken. Daarmee wordt het budget door OpenRouter zelf afgedwongen, als tweede vangnet naast de eigen budgetregistratie. [GOED] https://openrouter.ai/docs/api/reference/limits ; https://openrouter.ai/docs/guides/overview/auth/management-api-keys.md
- **Onboarding van het kind**: een gesproken uitleg (ICO 0–5/6–9) van ongeveer 30 seconden, waarin het "ouder-kijkt-mee"-icoontje wordt uitgelegd.
- **Uitleg voor ouders over de privacy van het kind** (ICO 11 en GC25 §21 vragen hierom): een kort kaartje "Waarom zie je niet alles?" met een gesprekstip.

---

## D. Backendontwerp

### D1. Authenticatie voor de ouder

- **Passkeys/WebAuthn** werken in Safari vanaf iOS 16 en Chrome op Android. Conditional UI (passkey via autofill) wordt ondersteund op Safari iOS/iPadOS 16+ en Chrome Android. [GOED] https://web.dev/articles/passkey-form-autofill
  - *Gedrag binnen een geïnstalleerde PWA heb ik niet specifiek bevestigd gezien.* [ONZEKER] Test dit op iOS en Android.
- **Bibliotheken**:
  - Node: **SimpleWebAuthn** (wordt genoemd door Google). Go: **go-webauthn/webauthn**. [GOED] https://developer.chrome.com/docs/modern-web-guidance/guides/security/passkey-authentication ; https://simplewebauthn.dev/docs/advanced/passkeys
  - **Better Auth** (TypeScript) heeft een passkey-plugin op basis van SimpleWebAuthn. [GOED] https://www.better-auth.com/docs/plugins/passkey (Of er een magic-link- en organisatieplugin en SQLite-ondersteuning zijn, heb ik niet op deze pagina geverifieerd, maar ze staan wel in de docs-navigatie. [ONZEKER])
  - **Lucia** is uitgefaseerd (maart 2025) en is nu alleen nog een leerbron. Gebruik het als voorbeeld voor sessiecode, niet als dependency. [GOED] https://github.com/lucia-auth/lucia ; https://lucia-auth.com
- **Aanbeveling**:
  - *Thuis*: de eerste ouder maakt een passkey aan via een eenmalige setupcode die in de containerlog of op het Pi-scherm staat.
  - *Partner*: passkey met een **magic link per e-mail** als herstel- en terugvaloptie. Geen wachtwoorden. Een magic link moet kort geldig zijn (bijvoorbeeld 15 minuten) en eenmalig bruikbaar.

### D2. Meerdere ouders en verzorgers (gescheiden ouders)

- **Wat bestaande producten doen**:
  - Family Link: een "family manager" die een tweede ouder "parental permissions" kan geven. Er gaat een e-mail uit bij een wijziging van rechten, en er is een melding als *de andere ouder* een instelling wijzigt. [GOED] https://support.google.com/families/answer/7295768
  - Volgens één forumbericht zijn er maximaal twee ouders. [ONZEKER] https://community.fitbit.com/t5/Fitbit-Ace-LTE/Add-parents-that-aren-t-in-family-link/td-p/5647916
  - Apple: de organisator wijst "Parent/Guardian" aan, en meerdere ouders kunnen goedkeuren. [GOED] https://support.apple.com/105055
  - OpenAI: **één ouder per tiener**. [GOED] https://help.openai.com/en/articles/12315553-parental-controls-on-chatgpt-faq
- **Nederlands recht**: de ouder met gezag moet de ouder zonder gezag informeren over "gewichtige aangelegenheden" (art. 1:377b BW). De rechter kan dat uitsluiten in het belang van het kind. [REDELIJK, secundaire juridische bronnen] https://lawyrup.nl/burgerlijk_wetboek/burgerlijk-wetboek-inleiding/personen-en-familierecht/omgang-en-informatie-minderjarige-kinderen/ ; https://omgevingsweb.nl/jurisprudentie/eclinlgharl20262452-gerechtshof-arnhem-leeuwarden-23-04-2026-200-366-318/
- **GC25 §77** (via een LSE-samenvatting) noemt privacy als bijzonder belangrijk wanneer ouders "are in conflict over the child's care". [REDELIJK] https://researchonline.lse.ac.uk/id/eprint/111370/1/parenting4digitalfuture_2021_05_05.pdf
- **Ontwerpvoorstel**:
  - Rollen per gezin: `beheerder` (minimaal 1), `ouder` (kan instellen en meldingen zien) en `verzorger` (bijvoorbeeld oma of oppas: alleen kind-apparaat ontgrendelen of tijd verlengen, geen inzage).
  - **Instellingen zijn per kind, niet per ouder.** Elke wijziging krijgt een auditregel ("Mama zette leermodus aan") die alle ouders zien. Zo voorkom je stille conflicten, naar het Family Link-patroon.
  - Bij conflicterende instellingen geldt **de strengste** (eigen voorstel).
  - Optie voor **twee gescheiden huishoudens**: één kind kan in twee "gezinnen" zitten, elk met eigen apparaten en budget. Zorgmeldingen gaan altijd naar alle ouders met gezag. *Juridisch advies nodig.* [Eigen voorstel]
  - Een ouder kan niet in zijn eentje een andere ouder verwijderen zonder melding aan die ouder. Overweeg bij twee beheerders een bevestiging door beiden of een wachttijd van 7 dagen. [Eigen voorstel]

### D3. Apparaatbeheer en koppelen van het kind

- Bij het koppelen via QR geeft de server een **apparaattoken** (een willekeurige waarde van 256 bits; de server bewaart alleen de hash) plus een eigen sleutelpaar per apparaat (zie D5).
- In het dashboard staat per apparaat: naam, kind, laatst gezien en een knop **"Intrekken"**. Intrekken maakt het token ongeldig, verwijdert pushabonnementen en (bij E2E) zet een nieuwe sleutel in werking. [Eigen ontwerp, gangbare praktijk]
- Geef de QR-code een korte geldigheid (bijvoorbeeld 10 minuten) en maak hem eenmalig.

### D4. Datamodel (schets, SQLite)

```
gezin(id, naam, spoor['thuis'|'partner'], aangemaakt, bewaartermijn_dagen, gezin_pubkey)
ouder(id, gezin_id, naam, email, rol['beheerder'|'ouder'|'verzorger'], aangemaakt)
passkey(id, ouder_id, credential_id, public_key, sign_count, transports, aangemaakt, laatst_gebruikt)
ouder_apparaat(id, ouder_id, enc_pubkey, label, aangemaakt)        -- voor E2E: sleutel per ouderapparaat
kind(id, gezin_id, weergavenaam, leeftijdsgroep, avatar, aangemaakt)  -- geen geboortedatum nodig
kind_instellingen(kind_id, json, gewijzigd_door, gewijzigd_op)     -- of genormaliseerd
apparaat(id, kind_id, token_hash, enc_pubkey, label, laatst_gezien, ingetrokken_op)
push_abonnement(id, ouder_id, endpoint, p256dh, auth, aangemaakt, laatst_ok)
budget(kind_id, periode, limiet_cent, verbruikt_cent, openrouter_key_hash)
gebruik(id, kind_id, tijdstip, model, tokens_in, tokens_uit, kosten_cent)   -- geen inhoud
gesprek(id, kind_id, gestart, laatste_bericht, ciphertext_blob NULL)       -- Thuis: versleuteld; Partner: niet aanwezig
melding(id, kind_id, tijdstip, categorie, ernst, model_versie, status['nieuw'|'gezien'|'onterecht'], gesprek_ref NULL)
audit(id, gezin_id, actor, actie, details, tijdstip)
```

- **Melding** bevat in het Partner-spoor alleen `categorie`, `ernst` en `tijdstip`, plus eventueel een *versleutelde* verwijzing of samenvatting voor de ouderapparaten.
- **Gebruik** bevat alleen metadata voor het budget, geen inhoud.

### D5. Samenvattingen en zorgsignalen terwijl de partnerserver niets mag lezen

**Het probleem**: de server moet de AI-sleutel gebruiken en dus de vraag van het kind naar OpenRouter sturen. Dat betekent dat de server de tekst *in het geheugen* ziet. "Server leest niets" is dus technisch niet waar. Haalbaar is wel: **de server bewaart niets leesbaars en logt geen inhoud**. Dit moet eerlijk in de privacyverklaring staan. [Eigen analyse; zie ook Open WebUI: "treat every admin as able to read every chat", https://docs.openwebui.com/security/chat-data-privacy-and-encryption]

**Voorgestelde aanpak (Partner)**:
1. **Verwerking in het geheugen**: de server ontvangt de vraag (via TLS), draait het veiligheidsfilter, stuurt de vraag naar OpenRouter en streamt het antwoord terug. Daarna verdwijnt de tekst uit het geheugen. Er komt geen inhoud in logs (logging alleen op metadataniveau, vergelijkbaar met de `AUDIT_LOG_LEVEL=METADATA`-aanpak van Open WebUI).
2. **Zorgsignaal**: het controlemodel geeft een label terug (categorie en ernst). De server bewaart **alleen het label** en stuurt een push zonder inhoud ("Er is een zorgsignaal over Sam – open de app").
3. **Samenvatting en context voor de ouder**: de server laat het controlemodel in hetzelfde verzoek een korte samenvatting maken. Die wordt direct **versleuteld met een sealed box naar de publieke sleutel(s) van de ouderapparaten** en daarna weggegooid. Alleen de ouder kan hem openen. Een sealed box (X25519 + XSalsa20-Poly1305) maakt het mogelijk te versleutelen met alleen de publieke sleutel, zodat de afzender (de server) het daarna zelf niet meer kan lezen. [GOED voor het mechanisme] https://doc.libsodium.org/public-key_cryptography/sealed_boxes
   - Nadeel: de afzender is niet geauthenticeerd. Laat de server daarom een signatuur meesturen (zie dezelfde bron en https://www.php.net/manual/en/function.sodium-crypto-box-seal.php).
4. **Gespreksgeschiedenis**: het kindapparaat bewaart de gesprekken lokaal (IndexedDB) en versleutelt ze met een **gezinssleutel**. Voor synchronisatie naar de ouder wordt een versleuteld blob via de server doorgestuurd (opslaan en doorsturen, met een korte TTL) of rechtstreeks gesynchroniseerd. De ouder ontsleutelt het op zijn eigen apparaat, en een eventuele samenvatting maakt de ouder-app zelf (dat kost weer AI-tokens via de server, of een lokale samenvatting).
   - *Alternatief*: de samenvatting op het ouderapparaat genereren. Dat betekent dat de inhoud alsnog langs de server naar het model gaat. Dat is niet beter dan stap 3 en kost meer.
5. **Sleutelbeheer**:
   - *Gezinssleutel* (symmetrisch, 256 bits) wordt bij het aanmaken van het gezin op het ouderapparaat gegenereerd en **gewrapt** (sealed box) naar elke `ouder_apparaat.enc_pubkey` en `apparaat.enc_pubkey`.
   - *Herstelkaart*: de gezinssleutel, afgeleid van of gewrapt met een herstelcode (bijvoorbeeld 24 woorden of een QR-code op papier, met Argon2id als KDF). Bij verlies van alle apparaten en de kaart is de geschiedenis weg. Zeg dat expliciet tegen de ouder.
   - *Passkey-PRF* als extra optie: met de WebAuthn PRF-extensie kun je een stabiele symmetrische sleutel uit een passkey afleiden (Apple-documentatie). Op iOS is dit betrouwbaar vanaf ongeveer 18.4, en er zijn nog bugs in cross-device-flows. Gebruik het daarom niet als enige sleutel. [REDELIJK] https://developer.apple.com/documentation/authenticationservices/asauthorizationpublickeycredentialprfassertioninput-swift.struct.md ; https://www.corbado.com/blog/passkeys-prf-webauthn ; https://developer.apple.com/forums/thread/774112
   - *Bij intrekken van een apparaat*: maak een nieuwe gezinssleutel en wrap die opnieuw voor de resterende apparaten. Oude blobs blijven met de oude sleutel versleuteld, wat acceptabel is.
6. **Bibliotheken**: libsodium.js / libsodium-wrappers (browser), `golang.org/x/crypto/nacl/box` (Go, heeft `SealAnonymous`) of Node `sodium-native`. Web Crypto ondersteunt X25519, Ed25519, AES-GCM en HKDF in moderne browsers. [REDELIJK] https://positive-intentions.com/blog/mls-group-messaging
7. **MLS (RFC 9420)?** MLS is gemaakt voor groepen met veel leden en vaak wisselende samenstelling, met forward secrecy en post-compromise security. [GOED] https://rfc-editor.org/rfc/rfc9420 ; https://rfc-editor.org/rfc/rfc9750
   - Er is een TypeScript-implementatie, **ts-mls** (Node 20+, één dependency). [REDELIJK] https://cdn.jsdelivr.net/npm/ts-mls@1.6.2/README.md
   - **Mijn advies: niet in v1.** Een gezin heeft 2 tot 6 apparaten en weinig wijzigingen. Een gezinssleutel met sealed-box-wrapping en rotatie bij intrekken is veel eenvoudiger en goed te auditen. MLS is hooguit een latere optie. [Eigen inschatting]

**Thuis-spoor**: de server is van het gezin, dus samenvattingen kunnen op de server worden gemaakt en (versleuteld at rest) bewaard. Open WebUI versleutelt chats in SQLite zelf *niet* en adviseert een versleuteld bestandssysteem (SQLCipher wordt daar niet ondersteund). [GOED] https://docs.openwebui.com/security/chat-data-privacy-and-encryption
- Voor Waarom: versleutel op applicatieniveau (bijvoorbeeld per gesprek met XChaCha20-Poly1305, waarbij de sleutel van een server-masterkey komt, of nog beter de gezinssleutel), zodat een gestolen SD-kaart of NAS-back-up niet leesbaar is.

### D6. Web Push (VAPID) en iOS

- **iOS/iPadOS 16.4+**: push werkt **alleen voor een web-app op het beginscherm**, met een manifest met `display: standalone` of `fullscreen`. Toestemming kan alleen na een directe gebruikersactie (een tik). [GOED] https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/
- **"Niet toestaan" is definitief**: iOS toont de prompt daarna niet opnieuw. **Verwijdert de gebruiker het icoon, dan verdwijnt het pushabonnement.** [REDELIJK, vendordocs] https://documentation.onesignal.com/docs/web-push-for-ios
- **De Badging API** wordt ondersteund, dus een badge met het aantal onbekeken meldingen is mogelijk. [REDELIJK] (zelfde bronnen)
- **Declarative Web Push** (iOS 18.4+): notificaties zonder service worker, robuuster. [GOED] https://webkit.org/blog/16535/meet-declarative-web-push/
- **EU/DMA**: Apple wilde PWA's op het beginscherm in de EU uitschakelen in iOS 17.4, maar draaide dat op 1 maart 2024 terug. [GOED] https://www.macrumors.com/2024/03/01/apple-walks-back-decision-to-disable-eu-web-apps/ — *een politiek risico dat kan terugkomen.*
- **Encryptie**: Web Push-payloads zijn end-to-end versleuteld tussen de server en de browser (RFC 8291). De pushdienst (Apple, Google, Mozilla) kan ze niet lezen. VAPID (RFC 8292) identificeert de server. De maximale payload is ongeveer 4 KB. [GOED] https://rfc-editor.org/rfc/rfc8291 ; https://datatracker.ietf.org/doc/rfc8292
  - Toch: **geen inhoud in de push**. Hij verschijnt op het vergrendelscherm, waar anderen kunnen meelezen.
- **Bibliotheken**: `web-push` (Node) en `SherClockHolmes/webpush-go` en forks (zoals `ergochat/webpush-go/v2`). [GOED] https://beta.pkg.go.dev/github.com/ergochat/webpush-go/v2
- **Advies**:
  - (1) De onboarding met stappen "Zet op beginscherm" met schermafbeeldingen per platform.
  - (2) Vraag pas om pushtoestemming na een uitleg en een tik.
  - (3) Een **e-mail als terugvaloptie** voor zorgsignalen (in het Partner-spoor via de partner-SMTP; in het Thuis-spoor optioneel).
  - (4) Een periodieke "testmelding" plus de status in het dashboard ("Meldingen werken op: iPhone van Anne ✓").
  - (5) Laat de push in iOS alleen verwijzen naar de app.

### D7. Bewaartermijnen, export en verwijderen (AVG)

- **Toestemming onder 16 jaar**: online diensten mogen gegevens van kinderen onder 16 alleen met toestemming van een ouder verwerken (art. 8 AVG, art. 5 UAVG). [GOED] https://www.rijksoverheid.nl/onderwerpen/veilige-online-leefomgeving/online-veiligheid-van-kinderen
  - De Code voor Kinderrechten adviseert verificatie van ouderlijke toestemming, bijvoorbeeld via een e-mail- of sms-link, en het minimaliseren van gegevens. [GOED] Code voor Kinderrechten p. 29–31 (zelfde PDF-URL)
- **Grondslag**: in het Thuis-spoor is waarschijnlijk de huishoudelijke exceptie van toepassing. In het Partner-spoor is de bibliotheek of gemeente verwerkingsverantwoordelijke en is er een DPIA (de Code: "kinderrechten-PIA", beginsel 5) en een verwerkersovereenkomst nodig. [REDELIJK, juridische duiding; laat dit toetsen]
- **Voorstel voor standaarden**:
  - Gesprekken: 30 dagen in het Thuis-spoor (instelbaar 7/30/90/onbeperkt). Op de apparaten in het Partner-spoor hetzelfde.
  - Meldingslabels: 90 dagen.
  - Gebruiksregels voor het budget: 13 maanden.
  - Auditlog: 12 maanden.
  - Pushabonnementen: verwijderen bij een 404/410 van de pushdienst.
  [Eigen voorstel; de AVG schrijft geen vaste termijnen voor, wel opslagbeperking (art. 5(1)(e))]
- **Export**: een knop "Download alles" (JSON plus een leesbare HTML). In het Partner-spoor gebeurt de export op het ouderapparaat, want daar staat de sleutel.
- **Verwijderen**:
  - Per gesprek, per kind en het hele gezin.
  - Een "verwijder al mijn gegevens"-knop ook voor het kind (Code beginsel 6, zie het citaat in B1).
  - Verwijderen in het Partner-spoor = de serverrecords wissen *en* de sleutels op de apparaten weggooien (crypto-shredding).
  - Bij de partner-OpenRouter: let op de dataretentie- en "training"-instellingen van de providers. OpenAI noemt bijvoorbeeld bij teens de instelling "Improve the model for everyone".
  - Kies via de OpenRouter-instellingen providers zonder training op data. [REDELIJK; controleer de OpenRouter privacy-instellingen]

### D8. Herbruikbare open-sourcebouwstenen

| Bouwsteen | Waarvoor | Kanttekening | Bron |
|---|---|---|---|
| **Open WebUI** | Voorbeeld voor RBAC (groepen, union van rechten), "temporary chat" afdwingen, instellingen om admin-toegang te beperken, metadata-only audit | Beheerders kunnen technisch alles lezen; geen versleuteling at rest. Te zwaar als basis voor de kind-UI. | https://docs.openwebui.com/features/authentication-access/rbac/permissions ; https://docs.openwebui.com/security/chat-data-privacy-and-encryption |
| **LibreChat** | Voorbeeld van een **tokenbudget per gebruiker** (balance, automatisch bijvullen, een transactions-collectie) | MongoDB-gebaseerd; dient vooral als ontwerpvoorbeeld | https://www.librechat.ai/docs/configuration/token_usage |
| **OpenRouter Management API** | Een subsleutel per kind met limiet en reset (dagelijks/wekelijks/maandelijks) | Een management-key is krachtig, dus zeer goed beveiligen | https://openrouter.ai/docs/api/reference/limits |
| **SimpleWebAuthn / go-webauthn** | Passkeys | – | https://simplewebauthn.dev/docs/advanced/passkeys |
| **Better Auth** | Complete auth in TypeScript (passkey-plugin) | Controleer of een SQLite-adapter en magic link aanwezig zijn | https://www.better-auth.com/docs/plugins/passkey |
| **Lucia (leerbron)** | Een eenvoudige sessie-implementatie in één bestand | De package is uitgefaseerd | https://lucia-auth.com |
| **libsodium(.js) / x/crypto/nacl** | Sealed boxes, secretbox, Argon2id | – | https://doc.libsodium.org/public-key_cryptography/sealed_boxes |
| **web-push / webpush-go** | VAPID plus RFC 8291 | Let op de auth-scheme-verschillen tussen forks | https://pkg.go.dev/github.com/marknefedov/go-webpush |
| **ts-mls** | Eventueel later: MLS | Overkill voor v1 | https://cdn.jsdelivr.net/npm/ts-mls@1.6.2/README.md |

---

## Open vragen en kennislacunes

1. Er is geen direct onderzoek naar **alert fatigue** bij ouders gevonden (wel naar valse positieven).
2. Er is weinig empirie over privacy tegenover ouders bij **3–8-jarigen**. Het voorstel in B3 is afgeleid uit richtlijnen, niet getest. Een kleine gebruikersstudie met gezinnen wordt aangeraden (Code beginsel 2: betrek kinderen).
3. **Passkeys in een geïnstalleerde PWA** op iOS en Android: zelf testen.
4. **Juridisch**: wie is verwerkingsverantwoordelijke in het Partner-spoor, de huishoudelijke exceptie in het Thuis-spoor, en informatieplichten bij gescheiden ouders (art. 1:377b/c BW).
5. **Zorgmelding tegenover hulp zoeken** (Kindertelefoon): de ethische afweging moet worden voorgelegd aan experts (bijvoorbeeld de Kindertelefoon of 113).
6. Het verschil tussen de "Partner-server ziet de tekst in het geheugen" en de belofte "niet leesbaar" moet helder worden gecommuniceerd. Een eventueel alternatief, waarbij het kindapparaat de AI rechtstreeks aanroept met een kortlevende subsleutel, heeft weer andere nadelen: de filter zou dan op het apparaat moeten draaien en is daardoor te omzeilen.
