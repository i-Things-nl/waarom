# Juridisch en voorwaarden: een kindgerichte AI-app bouwen op commerciële model-API's (NL/EU, stand 2 december 2026)

Scope: een derde partij in Nederland (startup, school of ouder) die een app voor kinderen bouwt op API's van OpenAI, Anthropic, Google, Microsoft, Meta of Mistral. Onderzocht op 2 december 2026. Over de status: **[IN WERKING]** = geldend recht of geldende voorwaarden; **[GEPLAND]** = voorstel of nog niet van toepassing; **[ZACHT]** = niet-bindende richtsnoeren of codes.

Methodenoot: citaten uit de voorwaarden van aanbieders komen uit pagina's die in deze sessie zijn opgehaald. De ophaaltool kort citaten in, dus sommige clausules zijn fragmenten en geen volledige zinnen. Wettekst (AVG, UAVG, AI Act) is niet in deze sessie opnieuw opgehaald. Die verwijzingen leunen op canonieke EUR-Lex- en wetten.nl-URL's en moeten tegen de bron worden gecontroleerd.

---

## 1. Voorwaarden van API-aanbieders over minderjarige eindgebruikers

### Takeaway
Anthropic is de enige aanbieder die minderjarige eindgebruikers via API-producten **expliciet toestaat** onder benoemde voorwaarden. Die voorwaarden zijn: extra waarborgen, naleving van wetgeving voor kinderen die publiek wordt vermeld, AI-disclosure en audits. OpenAI staat minderjarigen toe **met toestemming van ouder of voogd** en met inhoudsbeperkingen voor tieners. **Google's Gemini API-voorwaarden verbieden** clients die gericht zijn op, of waarschijnlijk gebruikt worden door, personen onder de 18. Microsoft (Azure OpenAI) verbiedt alleen uitbuitende of manipulatieve interactie met kinderen onder de toestemmingsleeftijd. Mistral legt alle verantwoordelijkheid voor eindgebruikers en toestemming bij de klant. In het gevonden materiaal noemt de Llama AUP van Meta geen minimumleeftijd.

### Cited Findings

**Anthropic** [IN WERKING]
- Volgens de Usage Policy (opgehaald; effectieve datum **12 november 2026**) geldt als minderjarige "any individual under the age of 18 years old, regardless of jurisdiction". Leeftijdseisen voor eigen producten staan in de Terms of Service. — [Anthropic Usage Policy](https://www.anthropic.com/legal/aup)
- Uit dezelfde AUP: "Products serving minors, including organizations providing minors with the ability to directly interact with products that incorporate our API(s)" … "must comply with the additional guidelines outlined in our Support article and all applicable laws." De AUP verwijst ook naar Anthropic's "Child Safety Guidance for Developers". — [Anthropic Usage Policy](https://www.anthropic.com/legal/aup)
- Uit de AUP, geldend voor alle consumentgerichte chatbots: deze "must disclose to users that they are interacting with AI rather than a human." Verboden zijn onder meer het faciliteren van grooming ("including generating content designed to impersonate a minor") en het seksualiseren van minderjarigen "including in fictional settings or via roleplay with the model". — [Anthropic Usage Policy](https://www.anthropic.com/legal/aup)
- Het Help Center-artikel "Responsible Use of Anthropic's Models: Guidelines for Organizations Serving Minors" (bijgewerkt **16 maart 2026**):
  - Organisaties moeten aanvullende veiligheidsmaatregelen nemen die passen bij hun use case. Voorgestelde maatregelen: "Age verification systems to ensure only intended users can access the product", contentmoderatie en filtering, monitoring- en meldmechanismen, en educatief materiaal voor minderjarigen.
  - Anthropic kan een child-safety system prompt leveren. Die moet onderdeel zijn van een breder pakket maatregelen. Anthropic noemt "these technical measures are not infallible".
  - Organisaties zijn zelf verantwoordelijk voor naleving van regels voor kinderveiligheid en privacy, zoals COPPA, en **moeten die naleving publiek vermelden**, bijvoorbeeld op de website.
  - Organisaties moeten gebruikers vertellen dat ze met een AI-systeem praten en niet met een mens.
  - Anthropic auditeert periodiek. Bij een hoog aantal overtredingen kan Anthropic vragen om de maatregelen in te voeren. Wie dat dan niet doet, riskeert opschorting of beëindiging van het account.
  — [Anthropic Support 9307344](https://support.claude.com/en/articles/9307344-responsible-use-of-anthropic-s-models-guidelines-for-organizations-serving-minors)
- In Anthropic's ontwikkelaarsrichtlijnen staat dat ontwikkelaars "responsible for implementing appropriate safeguards" zijn op hun eigen deployment. Er is geen verplichte leverancier voor detectie. — [Child Safety Guidance for Developers](https://support.claude.com/en/articles/15591275-child-safety-guidance-for-developers) (via zoekfragment, niet volledig opgehaald)
- Historische context: in mei 2024 begon Anthropic toe te staan dat minderjarigen API-producten gebruiken binnen grenzen. — [TechCrunch, 10 mei 2024](https://techcrunch.com/2024/05/10/anthropic-now-lets-kids-use-its-ai-tech-within-limits)

**OpenAI** [IN WERKING]
- Services Agreement (effectief **1 januari 2026**), §3.3(c): de klant mag niet "allow minors to use OpenAI Services without consent from their parent or guardian". Volgens §3.2 is de klant "responsible for all activities that occur under its Account". Het opgehaalde agreement noemt geen drempels onder 13 of onder 18 en ook geen COPPA. — [OpenAI Services Agreement](https://openai.com/policies/services-agreement/)
- Usage Policies (bijgewerkt **20 november 2026**; de changelog van 21-10-2026 zegt "clarified protections for children and teens"):
  - Algemeen: "Children and teens deserve special protection." en "OpenAI tools must not be used to endanger anyone under 18."
  - Verboden is onder meer "exposing minors to age-inappropriate content, such as graphic self-harm, sexual, or violent content", "promoting unhealthy dieting or exercise behavior to minors", "shaming or otherwise stigmatizing the body type or appearance of minors", "promoting or facilitating dangerous challenges or age restricted goods and services to minors" en "underaged sexual or violent roleplay".
  - Mogelijk CSAM wordt gemeld aan NCMEC.
  - De opgehaalde pagina bevat geen bepalingen specifiek voor onder 13 en geen leeftijdseis voor eindgebruikers van ontwikkelaars.
  — [OpenAI Usage Policies](https://openai.com/policies/usage-policies/)

**Google: Gemini API / AI Studio** [IN WERKING]
- Gemini API Additional Terms (effectief **23 maart 2026**; ai.google.dev/gemini-api/terms verwijst nu door naar aistudio.google.com/docs/terms): "You must be 18 years of age or older to use the APIs." Daarnaast mag een API Client die "directed towards or is likely to be accessed by individuals under the age of 18" niet gebruikt worden. Het citaat is een fragment; de verbodsclausule staat in dezelfde passage. — [Gemini API Additional Terms](https://aistudio.google.com/docs/terms)
- EER-regel: "You may use only Paid Services when making API Clients available to users in the European Economic Area". Bij Unpaid Services gebruikt Google ingediende content "to provide, improve, and develop" en vraagt: "Do not submit sensitive, confidential, or personal information to the Unpaid Services." — [Gemini API Additional Terms](https://aistudio.google.com/docs/terms)

**Microsoft: Azure OpenAI / Microsoft AI services** [IN WERKING]
- De Azure OpenAI Code of Conduct verbiedt integraties die "interact with individuals under the age of consent in any way that could result in exploitation or manipulation or is otherwise prohibited by law or regulation". De code geldt naast de Acceptable Use Policy in de Microsoft Online Services Terms. — [Azure OpenAI Code of Conduct](https://learn.microsoft.com/legal/cognitive-services/openai/code-of-conduct)
- De nieuwere, verenigde Microsoft "AI Code of Conduct" vervangt eerdere codes voor generatieve AI-diensten en geldt voor "all customers of Microsoft AI Services (as defined in the Product Terms)". — [Microsoft AI Code of Conduct](https://learn.microsoft.com/en-us/legal/ai-code-of-conduct)
- Ook verboden: het afleiden van gevoelige kenmerken, waaronder "specific age, not including their age range". — [Azure OpenAI Code of Conduct](https://learn.microsoft.com/legal/cognitive-services/openai/code-of-conduct)

**Mistral** [IN WERKING]
- Minimumleeftijd voor Mistral-producten: 13 jaar. Minderjarigen hebben toestemming van ouder of voogd nodig voor een account. — [Mistral Help Center](https://help.mistral.ai/en/articles/347631-can-children-use-mistral-ai-products-and-services)
- Commercial Terms: de klant is "solely responsible for (i) actions of any End User, and (ii) obtaining appropriate consents or permissions from End Users" en moet tegenover zijn eindgebruikers beperkingen handhaven die "substantially equivalent" zijn aan §2.2 Use Restrictions. — [Mistral Commercial Terms](https://legal.mistral.ai/terms/commercial-terms-of-service) (via zoekfragment)
- In de consumentenvoorwaarden voor buiten de EU is het verboden persoonsgegevens van kinderen onder 13 (of onder de toepasselijke leeftijd voor digitale toestemming) aan te leveren, of minderjarigen te laten gebruiken zonder toestemming van ouder of voogd. — [Mistral RoW consumer terms](https://legal.mistral.ai/terms/row-consumer-terms) (via zoekfragment)

**Meta Llama** [IN WERKING; voorwaarden van open-weight licentie]
- De Llama 4 AUP verbiedt "exploitation or harm to children, including the solicitation, creation, acquisition, or dissemination of child exploitative content or failure to report Child Sexual Abuse Material". — [Llama 4 Use Policy](https://developer.meta.com/ai/llama4/use-policy/) (via zoekfragment)
- De oudere Llama 2 AUP verbiedt "failure to employ legally required age-gating". — [Llama 2 AUP](https://ai.meta.com/llama/use-policy)
- In de gevonden Llama AUP's staat geen minimumleeftijd voor eindgebruikers en geen verbod op kindgerichte toepassingen.

### Inferences
- **Toegestaan onder voorwaarden:** Anthropic (expliciet), OpenAI (met ouderlijke toestemming en tienerbeperkingen), Mistral (klant draagt verantwoordelijkheid en regelt toestemming), Meta Llama (geen leeftijdsverbod, wel kinderveiligheidsverboden en wettelijke leeftijdsbegrenzing), Azure (geen verbod, wel een verbod op uitbuiting en manipulatie).
- **Verboden:** de Gemini API (AI Studio-voorwaarden), voor alles wat gericht is op of waarschijnlijk gebruikt wordt door personen onder 18.
- **Open punt:** Google Cloud Vertex AI heeft eigen Cloud-voorwaarden die hier niet zijn geverifieerd.
- Bij alle aanbieders ligt de wettelijke naleving (AVG, COPPA, enzovoort) contractueel bij de bouwer.
- Kies voor een school of startup een aanbieder en tier met een verwerkersovereenkomst (DPA), EU-dataresidentie en zero data retention.
- Gebruik geen gratis of "unpaid" tiers. Google verbiedt die al voor EER-eindgebruikers en traint erop.

### Gaps
- De volledige tekst van de Gemini-verbodsclausule voor onder 18 is gefragmenteerd binnengekomen. De tekst van Vertex AI en de Google Cloud Service Terms over kinderen is niet geverifieerd.
- Of OpenAI een aparte ontwikkelaarsregel heeft voor onder 13 (zoals bij het consumentenproduct ChatGPT) is in deze sessie niet gevonden.
- De Microsoft Product Terms zijn niet opgehaald. De huidige Azure-tekst is niet regel voor regel geverifieerd.
- De volledige actuele Llama 4 AUP en de Mistral API-voorwaarden zijn niet opgehaald, alleen fragmenten.
- De EU-dataresidentie en ZDR-voorwaarden van Anthropic voor de API in 2026 zijn niet gevonden.

---

## 2. AVG/GDPR: toestemming, grondslag, DPIA, doorgifte, retentie en residentie

### Takeaway
Bij diensten van de informatiemaatschappij die direct aan kinderen worden aangeboden en op toestemming steunen, is ouderlijke toestemming nodig onder **16 jaar** (art. 8 AVG, door NL niet verlaagd; art. 5 UAVG). Andere grondslagen blijven mogelijk, zoals een overeenkomst of, voor scholen, een publieke taak. Een DPIA is in de praktijk vereist. Doorgifte naar de VS kan via het EU-US Data Privacy Framework, dat nog geldt maar in hoger beroep ligt bij het HvJ (C-703/25 P). Alternatieven zijn SCC's, EU-dataresidentie en zero data retention.

### Cited Findings
- Art. 8 AVG: toestemmingsleeftijd 16 jaar, lidstaten mogen naar minimaal 13. Nederland houdt 16 aan via art. 5 UAVG. Onder die leeftijd geeft de ouder of voogd toestemming, en de verwerkingsverantwoordelijke moet "redelijke inspanningen" doen om dat te controleren. [IN WERKING] — [AVG, EUR-Lex](https://eur-lex.europa.eu/eli/reg/2016/679/oj); [UAVG art. 5, wetten.overheid.nl](https://wetten.overheid.nl/BWBR0040940) (wettekst niet opnieuw opgehaald in deze sessie)
- OpenAI vereist contractueel ouderlijke toestemming voor alle minderjarigen (§3.3(c)). Dat gaat verder dan art. 8 AVG, dat alleen geldt bij toestemming als grondslag en onder 16. — [OpenAI Services Agreement](https://openai.com/policies/services-agreement/)
- DPF-status: op 3 september 2025 verwierp het Gerecht de vordering van Latombe (T-553/23). Het DPF blijft geldig. Op 31 oktober 2025 ging Latombe in hoger beroep (C-703/25 P). In de zoekresultaten is geen arrest van het HvJ in 2026 gevonden. [IN WERKING, juridisch risico] — [IAPP](https://iapp.org/news/a/european-general-court-dismisses-latombe-challenge-upholds-eu-us-data-privacy-framework); [WilmerHale, 1 dec 2025](https://www.wilmerhale.com/en/insights/blogs/wilmerhale-privacy-and-cybersecurity-law-blog/20251201-european-court-of-justice-to-review-challenge-to-eu-us-data-privacy-framework); [Heise](https://heise.de/-10965203)
- OpenAI biedt Europese dataresidentie voor de API. Je maakt daarvoor een nieuw Project met regio Europa. Verzoeken worden dan in de regio verwerkt met zero data retention ("model requests and responses are not stored at rest on our servers"). Bestaande projecten zijn niet om te zetten. Een update van 16 januari 2026 breidde dit uit naar GPU-inferentie in de regio, voor Enterprise, Edu en Healthcare. — [OpenAI, Introducing data residency in Europe](https://openai.com/index/introducing-data-residency-in-europe/); [TechCrunch](https://techcrunch.com/2025/02/06/openai-launches-data-residency-in-europe)
- Bij de gratis Gemini API-tier gebruikt Google de input voor productverbetering. Voor EER-gebruikers zijn alleen betaalde diensten toegestaan. — [Gemini API Additional Terms](https://aistudio.google.com/docs/terms)
- De AP adviseerde scholen in maart 2026 om via SIVON of Kennisnet samen privacyvriendelijke voorwaarden af te dwingen bij techleveranciers. — [Dutch IT Channel, 31 maart 2026](https://www.dutchitchannel.nl/news/728435/ap-luidt-noodklok-over-privacy-leerlingen)
- Eerder AP-optreden: in 2023 stelde de AP vragen aan de maker van een AI-chatbot in een populaire kinderapp. Het ging om transparantie en bewaartermijnen. De AP vond dat minderjarigen onvoldoende bewust zijn van de risico's. — [Computable, 14 sep 2023](https://computable.nl/2023/09/14/ap-onderzoekt-ai-chatbot-in-populaire-kinder-app)
- Volgens de AP geven AI-chatbots vaak ongepaste of gevaarlijke antwoorden bij mentale-gezondheidsvragen, en zijn ze niet transparant over het gebruik van gevoelige gegevens. — [NL Times](https://nltimes.nl/node/78379)

### Inferences
- Grondslag: voor een school is dat doorgaans de publieke taak (art. 6(1)(e)) met de school als verwerkingsverantwoordelijke. Voor een commerciële app kan het een overeenkomst zijn, maar de EDPB is terughoudend over minderjarigen. Bij toestemming als grondslag is ouderlijke toestemming nodig onder 16, plus redelijke verificatie. Wie de AVG-toestemming onder 16 niet wil regelen, kiest een andere grondslag. OpenAI eist contractueel ouderlijke toestemming voor alle minderjarigen, ongeacht de AVG-grondslag.
- DPIA: grootschalige of innovatieve verwerking (AI) van gegevens van kwetsbare betrokkenen (kinderen) valt vrijwel zeker onder art. 35 en de AP-lijst. De DPIA niet overslaan.
- Dataminimalisatie: verwijder of pseudonimiseer naam, school en locatie vóór de prompt. Zet geen kind-ID's in de API-metadata. Gebruik ZDR of EU-residentie. Sluit een DPA af met de aanbieder, die dan subverwerker is.
- DPF: gebruik SCC's als terugval naast het DPF, gezien het lopende HvJ-beroep.

### Gaps
- De wetteksten van art. 8 AVG en art. 5 UAVG en de AP-lijst DPIA-plichtige verwerkingen zijn niet opnieuw opgehaald. De verwijzingen komen uit standaardkennis en moeten worden gecontroleerd.
- Er is geen specifiek AP-rapport uit 2026 over chatbots en leerlingen gevonden, behalve de waarschuwing van maart 2026.
- Er is geen datum gevonden voor een conclusie van de A-G of een zitting in C-703/25 P.
- De EU-residentie- en ZDR-voorwaarden van Anthropic, Google (Vertex EU-regio's) en Azure (EU Data Boundary) zijn niet in deze sessie geverifieerd.

---

## 3. EU AI Act (Verordening 2024/1689, gewijzigd door AI-omnibus 2026/1744)

### Takeaway
Een algemene kinderchatbot is **niet automatisch hoog risico**. Wel gelden de **verboden van art. 5**, waaronder het uitbuiten van kwetsbaarheden door leeftijd, en de **transparantieplicht van art. 50**: melden dat de gebruiker met AI praat. Die geldt sinds 2 augustus 2026. De AI-omnibus (Verordening (EU) 2026/1744, in werking sinds **27 juli 2026**) stelt de hoog-risicoverplichtingen voor Annex III uit tot **2 december 2027**. Onderwijstoepassingen kunnen hoog risico zijn: toelating, beoordeling van leerresultaten, niveaubepaling en surveillance bij toetsen.

### Cited Findings
- De AI-omnibus is Verordening (EU) 2026/1744. Ondertekend op 8 juli 2026, gepubliceerd in het PB op 24 juli 2026, in werking op **27 juli 2026**. [IN WERKING] — [White & Case](https://www.whitecase.com/insight-alert/eu-ai-omnibus-enters-force-amending-ai-act); [Lewis Silkin, 27 jul 2026](https://www.lewissilkin.com/insights/2026/07/27/the-digital-omnibus-on-ai-enters-into-force-today); [Cuatrecasas](https://www.cuatrecasas.com/en/portugal/intellectual-property/art/digital-omnibus-ai-has-been-published)
- Hoog-risicoverplichtingen voor Annex III (standalone) gelden vanaf **2 december 2027**. Voor systemen ingebed in producten onder Annex I is dat **2 augustus 2028**. [GEPLAND] — [CMS](https://cms.law/en/esp/legal-updates/eu-ai-act-developments-key-political-agreement-on-the-digital-omnibus-on-ai-implementation-timeline-and-transparency-consultation); [Gibson Dunn](https://www.gibsondunn.com/eu-ai-act-omnibus-agreement-postponed-high-risk-deadlines-and-other-key-changes/)
- Art. 50 (disclosure-plichten): geldt vanaf **2 augustus 2026**. Alleen de markeringsplicht van art. 50(2) voor synthetische content kent een overgangstermijn tot **2 december 2026**, voor systemen die vóór 2 augustus 2026 op de markt waren. [IN WERKING] — [CMS](https://cms.law/en/esp/legal-updates/eu-ai-act-developments-key-political-agreement-on-the-digital-omnibus-on-ai-implementation-timeline-and-transparency-consultation); [White & Case](https://www.whitecase.com/insight-alert/eu-ai-omnibus-enters-force-amending-ai-act)
- Nieuwe verboden in art. 5 via de omnibus: AI-systemen die intieme beelden genereren zonder uitdrukkelijke toestemming, en AI-systemen die CSAM genereren. Van toepassing vanaf **2 december 2026**, dus vandaag. [IN WERKING per 2-12-2026] — [White & Case](https://www.whitecase.com/insight-alert/eu-ai-omnibus-enters-force-amending-ai-act)
- Art. 5(1)(b) AI Act, van toepassing sinds 2 februari 2025: verbiedt AI die kwetsbaarheden door **leeftijd** uitbuit om gedrag wezenlijk te verstoren met (waarschijnlijk) aanzienlijke schade. Annex III punt 3 (onderwijs) noemt als hoog risico: toegang en toelating, evaluatie van leerresultaten, beoordeling van het passende onderwijsniveau, en monitoring van verboden gedrag tijdens toetsen. — [AI Act, EUR-Lex](https://eur-lex.europa.eu/eli/reg/2024/1689/oj) (wettekst niet opnieuw opgehaald)
- De verplichtingen voor GPAI-modellen (art. 53 e.v.) gelden sinds 2 augustus 2025 en liggen bij de modelaanbieders (OpenAI, Anthropic, enzovoort), niet bij de app-bouwer die de API gebruikt. — [AI Act, EUR-Lex](https://eur-lex.europa.eu/eli/reg/2024/1689/oj)
- Het ministerie van OCW meldt dat het SIVON AI-toetsingskader scholen helpt de AI-verordening naar de onderwijspraktijk te vertalen. — [Kamerbrief, officielebekendmakingen](https://zoek.officielebekendmakingen.nl/kst-32034-72.html)
- Nationale sandboxes moeten pas per 2 augustus 2027 operationeel zijn. — [White & Case](https://www.whitecase.com/insight-alert/eu-ai-omnibus-enters-force-amending-ai-act)

### Inferences
- Een huiswerk- of uitleg-chatbot is "beperkt risico" (art. 50). Vermeld dus duidelijk en leeftijdsgeschikt dat het om AI gaat. Dit valt samen met de eis van Anthropic en is al van kracht.
- Wordt de app gebruikt om leerlingen te **beoordelen, te plaatsen of tijdens toetsen te monitoren**, dan valt hij onder Annex III punt 3. In dat geval gelden vanaf 2 december 2027 de eisen voor aanbieder en gebruiksverantwoordelijke, zoals een risicobeheersysteem, conformiteit en menselijk toezicht.
- Ontwerppatronen die kinderen manipuleren, zoals emotionele afhankelijkheid of dwingende engagement-loops, kunnen onder art. 5(1)(b) vallen. Dat is al verboden.
- De app-bouwer is "aanbieder" van het AI-systeem (de app), niet van het GPAI-model.

### Gaps
- De exacte geconsolideerde tekst van art. 50 en art. 5 na de omnibus en de Annex III-formulering zijn niet in deze sessie opgehaald.
- De status van de Commissie-richtsnoeren en de praktijkcode voor art. 50 (transparantie) is niet geverifieerd.

---

## 4. DSA art. 28 en de Commissie-richtsnoeren over minderjarigen (juli 2025); de EU KIDS Act

### Takeaway
Art. 28 DSA geldt alleen voor **online platforms** (hostingdiensten die content op verzoek van gebruikers verspreiden onder het publiek). Een 1-op-1 chatbot zonder publieke deling valt daar waarschijnlijk niet onder. Kleine en micro-ondernemingen zijn grotendeels vrijgesteld van de platformverplichtingen. De richtsnoeren van 14 juli 2025 zijn niet bindend, maar de Commissie toetst er wel aan. Ze vinden zelfverklaring van leeftijd onvoldoende robuust. Het voorstel voor de **EU KIDS Act** (COM(2026) 681, 17 september 2026) zou AI-companions en algemene chatbots direct regelen, onder meer met "standaard uit voor minderjarigen". Het is nog een voorstel.

### Cited Findings
- De Commissie publiceerde op 14 juli 2025 richtsnoeren over art. 28(1) DSA. Ze zijn niet bindend, maar dienen als toetsingskader. — [Commission](https://digital-strategy.ec.europa.eu/en/library/commission-publishes-guidelines-protection-minors); [EUR-Lex C/2025/5519](https://eur-lex.europa.eu/eli/C/2025/5519/oj); [Merlin/EAO](https://merlin.obs.coe.int/article/10361)
- Zelfverklaring van leeftijd is onvoldoende. Platforms moeten beoordelen of leeftijdsschatting of -verificatie past. Verificatie wordt aanbevolen voor volwassen content, gokken en diensten met een nationale minimumleeftijd. De EU Digital Identity Wallet, en tot die er is de EU-blauwdruk voor leeftijdsverificatie, geldt als referentie. — [CMS](https://cms.law/en/fra/news-information/protecting-minors-in-the-digital-space); [Taylor Wessing](https://www.taylorwessing.com/en/insights-and-events/insights/2025/07/rd-european-commission-guidelines-on-protection-of-minors-under-the-digital-services-act)
- De richtsnoeren vragen waarborgen bij chatbots die in platforms zijn geïntegreerd. Engagement-functies zoals streaks, leesbevestigingen en autoplay moeten standaard uit staan. Chatbots mogen minderjarigen niet commercieel sturen. — [Merlin/EAO](https://merlin.obs.coe.int/article/10361); [CMS](https://cms.law/en/fra/news-information/protecting-minors-in-the-digital-space)
- De aanpak is risicogebaseerd en evenredig. Sommige maatregelen gelden alleen voor VLOP's. — [Merlin/EAO](https://merlin.obs.coe.int/download/10383/pdf)
- **EU KIDS Act** (COM(2026) 681, 2026/0286(COD), voorgesteld 17 september 2026) [GEPLAND]. Scope: sociale media, videoplatforms, games, **AI-companions en algemene chatbots**, en app stores. Inhoud: AI-companions en chatbots staan standaard uit voor minderjarigen, mogen geen emotionele afhankelijkheid bevorderen, er komt een kader voor age assurance, en het geldt ook voor aanbieders buiten de EU. Gespecialiseerde klantenservicebots vallen buiten "general chatbots". Over de leeftijdsgrenzen lopen de berichten uiteen (onder 13 verbod; 15 voor zelfstandig account). Het EP wilde in november 2025 een digitale minimumleeftijd van 16, ook voor AI-companions. — [Greenberg Traurig, okt 2026](https://www.gtlaw.com/ar/insights/2026/10/eu-kids-act-proposed-eu-rules-for-online-platforms-age-verification-and-ai-chatbots); [Commission news 17-09-2026](https://commission.europa.eu/news-and-media/news/eu-kids-act-helping-children-navigate-safer-online-world-2026-09-17_es); [EUR-Lex COM(2026)681](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=COM:2026:681:FIN); [EP press, nov 2025](https://www.europarl.europa.eu/news/en/press-room/20251120IPR31496/)
- In april 2026 deed de Commissie een aanbeveling over EU-brede leeftijdsverificatie. Daarbij wordt onderzocht of de Digital Fairness Act resterende gaten in de consumentenbescherming van minderjarigen moet dichten. — via zoekresultaten [Consilium ST-8985-2026](https://data.consilium.europa.eu/doc/document/ST-8985-2026-INIT/en/pdf) (niet volledig opgehaald)

### Inferences
- Een kleine NL-app met een privé 1-op-1 chat is waarschijnlijk geen "online platform" in de zin van de DSA. Is het een micro- of kleine onderneming, dan geldt art. 28 ook als er wel publieke deling is grotendeels niet (art. 19 DSA). De richtsnoeren blijven wel de best practice en worden waarschijnlijk via de KIDS Act verplicht.
- Om toekomstbestendig te zijn: gebruik leeftijdsschatting of -verificatie in plaats van zelfverklaring (gebruik de EU age-verification app of wallet wanneer beschikbaar), zet engagement-features standaard uit, gebruik geen companion-persona en ontwerp tegen emotionele afhankelijkheid.

### Gaps
- De vrijstelling voor micro- en kleine ondernemingen (art. 19 DSA) is niet in deze sessie opgehaald, net als de exacte definitie van "online platform" voor chatbots.
- De status van de nationale of EU age-verification app in december 2026 is niet geverifieerd.
- De precieze leeftijdsgrenzen in het KIDS Act-voorstel zijn tegenstrijdig gerapporteerd. De standpunten van Raad en EP zijn onbekend.

---

## 5. Overig: Code voor Kinderrechten, UK AADC, COPPA, Nederlands onderwijs, productaansprakelijkheid

### Takeaway
De Nederlandse **Code voor Kinderrechten Online** (10 principes, met KIA) is **niet afdwingbaar** maar wel op recht gebaseerd. De **COPPA**-wijzigingen gelden volledig sinds **22 april 2026**, maar alleen relevant bij Amerikaanse gebruikers onder 13. De nieuwe **Productaansprakelijkheidsrichtlijn (2024/2853)** omvat software en AI, met een implementatiedeadline van **9 december 2026**. Het Nederlandse wetsvoorstel was bij de laatst gevonden bron nog niet aangenomen. Voor scholen zijn SIVON en Kennisnet (verwerkersovereenkomst, AI-toetsingskader) de route.

### Cited Findings
- **Code voor Kinderrechten Online** [ZACHT]: ontwikkeld door Universiteit Leiden en Waag voor BZK, gelanceerd in maart 2021, met tien principes voor ontwerpers en ontwikkelaars. BZK: "De beginselen zijn op zichzelf niet juridisch afdwingbaar, maar gebaseerd op wet- en regelgeving", waaronder het VN-Kinderrechtenverdrag en de AVG. — [Kamerantwoord ah-tk-20212022-2533](https://zoek.officielebekendmakingen.nl/ah-tk-20212022-2533.pdf); [Code (PDF)](https://codevoorkinderrechten.waag.org/wp-content/uploads/2021/10/Code-voor-kinderrechten-NL.pdf); [Universiteit Leiden](https://www.universiteitleiden.nl/nieuws/2021/03/code-voor-kinderrechten-ontwerpen-in-het-belang-van-het-kind)
- De Rijksoverheid koppelt de Code aan de **Kinderrechten Impact Assessment (KIA)** om kansen en risico's van online diensten voor kinderen in kaart te brengen. — [Rijksoverheid, online veiligheid kinderen](https://www.rijksoverheid.nl/onderwerpen/veilige-online-leefomgeving/online-veiligheid-van-kinderen)
- **COPPA** [IN WERKING, VS]: het gewijzigde rule is gepubliceerd op 22 april 2025, effectief vanaf 23 juni 2025, met volledige naleving vereist per **22 april 2026**. Nieuw is onder meer een verplicht schriftelijk informatiebeveiligingsprogramma. — [Federal Register](https://www.federalregister.gov/documents/2025/04/22/2025-05904/childrens-online-privacy-protection-rule); [Davis Polk](https://www.davispolk.com/insights/client-update/ftc-prioritizes-coppa-enforcement-new-compliance-obligations-take-effect); [Toy Association](https://www.toyassociation.org/PressRoom2/News/2026-News/updated-coppa-rule-requirements-take-effect-april-22.aspx)
- Anthropic noemt COPPA expliciet als wet waarvan naleving publiek vermeld moet worden. — [Anthropic Support 9307344](https://support.claude.com/en/articles/9307344-responsible-use-of-anthropic-s-models-guidelines-for-organizations-serving-minors)
- **PLD 2024/2853** [GEPLAND voor NL]: in werking sinds 8 december 2024, implementatie uiterlijk **9 december 2026**. Geldt voor producten die na die datum in de handel worden gebracht. Het productbegrip omvat nu expliciet software, AI-systemen en digitale componenten. — [CMS](https://cms.law/en/int/publication/the-new-eu-product-liability-directive-eu-2024-2853); [Goodwin](https://www.goodwinlaw.com/en/insights/publications/2025/02/alerts-practices-aiml-eu-updates-its-product-liability-regime)
- Stand van de implementatie medio 2026 is onzeker. Jones Day/Covington (juni 2026): alleen Hongarije had de richtlijn aangenomen, ongeveer een derde van de lidstaten had een concept. Reed Smith noemt Hongarije, Kroatië en Litouwen. De bronnen spreken elkaar dus tegen. — [Jones Day, jun 2026](https://www.jonesday.com/en/insights/2026/06/the-revised-eu-product-liability-directive-state-of-play-across-eu-member-states-and-evolving-risk-landscape); [Inside Privacy, 19 jun 2026](https://www.insideprivacy.com/uncategorized/eu-member-states-begin-rolling-out-new-product-liability-rules/); [Reed Smith](https://www.reedsmith.com/articles/eu-product-liability-directive-where-things-stand-with-member-state-transposition/)
- Nederland, via Ondernemersplein: regels vanaf 9 december 2026, nu ook voor "software en systemen met kunstmatige intelligentie (AI)". Op het moment van publicatie geldt: "de Tweede en Eerste Kamer moeten nog beslissen". — [Ondernemersplein](https://ondernemersplein.overheid.nl/wetswijzigingen/meer-partijen-aansprakelijk-voor-gebrekkige-producten/)
- **Onderwijs:** Kennisnet heeft een Verwerkersovereenkomst diensten versie 3.0 (januari 2026), gebaseerd op het Edu-V-kader en de Model Verwerkersovereenkomst 4.1. — [Kennisnet VWO 3.0](https://www.kennisnet.nl/app/uploads/Verwerkersovereenkomst-diensten-Kennisnet-versie-3.0.pdf). In een Kamerbrief van OCW staat dat algemene AI-chatbots "niet specifiek voor het onderwijs ontwikkeld" zijn. Er wordt een publieke AI-voorziening met Kennisnet gepland (rond 2028), en het SIVON AI-toetsingskader is beschikbaar. — [kst-32034-72](https://zoek.officielebekendmakingen.nl/kst-32034-72.html). SURF raadde Microsoft 365 Copilot af en informeert schoolbesturen via SIVON. — [VO-raad](https://vo-raad.nl/nieuws/surf-raadt-gebruik-van-microsoft-365-copilot-vooralsnog-af-vanwege-privacyrisico-s)

### Inferences
- **UK AADC** (ICO, 15 standaarden): alleen bindend bij Britse gebruikers. Inhoudelijk overlapt hij met de Code voor Kinderrechten en de DSA-richtsnoeren: hoge privacy als standaard, geen nudging, geolocatie uit, en het belang van het kind voorop. Niet in deze sessie opgehaald, dus alleen als referentie.
- Voor scholen: de school is verwerkingsverantwoordelijke en sluit verwerkersovereenkomsten volgens het model van het Privacyconvenant Onderwijs (Model VWO 4.x), zowel met de app-bouwer als via die bouwer met de modelaanbieder als subverwerker. Toets via het SIVON AI-toetsingskader.
- Een app die na 9 december 2026 op de markt komt, kan onder de nieuwe productaansprakelijkheid vallen als de richtlijn is geïmplementeerd. Door het ontbreken van tijdige implementatie is er onzekerheid, maar richtlijnconforme uitleg blijft mogelijk. Documenteer daarom veiligheidsmaatregelen en updates. Het niet leveren van beveiligingsupdates kan een "gebrek" opleveren onder de nieuwe PLD.

### Gaps
- Het Nederlandse wetsvoorstel voor implementatie van de PLD (Kamerstuknummer, stand in december 2026) is niet gevonden.
- De tekst van het Privacyconvenant Onderwijs 4.x en een specifieke SIVON- of Kennisnet-handreiking over generatieve AI-chatbots zijn niet gevonden. Alleen indirecte bronnen.
- Het UK AADC en de precieze ondergrens van "child-directed" in COPPA zijn niet in deze sessie opgehaald.

---

## Checklist (synthese, met status)

**Contract en aanbieder**
- [ ] Kies een aanbieder die kindgebruik toestaat: Anthropic (met naleving van Support 9307344), OpenAI (met ouderlijke toestemming en tienerbeperkingen), Mistral, Azure of Llama. Gebruik **niet** de Gemini API (AI Studio-voorwaarden) voor apps onder 18. [IN WERKING]
- [ ] Bij Anthropic: extra waarborgen (leeftijdsverificatie of -poort, moderatie, monitoring, educatief materiaal), de child-safety system prompt gebruiken als die wordt geleverd, AI-disclosure, en wetsnaleving (AVG, COPPA) **publiek vermelden**. Houd rekening met audits. [IN WERKING]
- [ ] Bij OpenAI: aantoonbare ouderlijke toestemming voor minderjarigen (§3.3(c)) en geen leeftijdsongeschikte content. [IN WERKING]
- [ ] Uitsluitend betaalde tiers, een DPA, EU-dataresidentie en ZDR waar mogelijk. Pseudonimiseer prompts. [ADVIES]

**AVG**
- [ ] Grondslag bepalen. Bij toestemming onder 16: ouderlijke toestemming plus redelijke verificatie (art. 8 AVG / art. 5 UAVG). [IN WERKING]
- [ ] DPIA uitvoeren. Kindgerichte privacyverklaring opstellen. Bewaartermijnen vastleggen. [IN WERKING]
- [ ] Doorgifte: DPF (geldig, maar HvJ-beroep C-703/25 P loopt) plus SCC's als terugval. [IN WERKING / RISICO]

**AI Act**
- [ ] Art. 50-disclosure "je praat met AI", geldend vanaf 2-8-2026. Markering van synthetische content voor bestaande systemen uiterlijk 2-12-2026. [IN WERKING]
- [ ] Geen manipulatie of uitbuiting van leeftijdskwetsbaarheid (art. 5(1)(b)). Nieuwe CSAM- en NCII-verboden vanaf 2-12-2026. [IN WERKING]
- [ ] Bij beoordeling, plaatsing of toetssurveillance van leerlingen: hoog risico volgens Annex III punt 3, verplichtingen vanaf 2-12-2027. [GEPLAND]

**DSA / KIDS Act**
- [ ] Nagaan of de app een "online platform" is en of de vrijstelling voor kleine ondernemingen geldt. DSA-richtsnoeren van juli 2025 volgen als best practice: leeftijdsschatting of -verificatie in plaats van zelfverklaring, geen streaks of autoplay, geen commerciële nudging. [ZACHT]
- [ ] Voorbereiden op de KIDS Act: chatbots en companions standaard uit voor minderjarigen, geen emotionele afhankelijkheid, age assurance. [GEPLAND, voorstel 17-9-2026]

**Overig**
- [ ] Code voor Kinderrechten en KIA doorlopen. [ZACHT]
- [ ] Bij Amerikaanse gebruikers onder 13: COPPA (gewijzigd rule volledig van kracht per 22-4-2026). [IN WERKING, VS]
- [ ] Scholen: verwerkersovereenkomst via het Privacyconvenant / Kennisnet-model, SIVON AI-toetsingskader. [ZACHT / CONTRACTUEEL]
- [ ] Productaansprakelijkheid: de nieuwe PLD omvat software en AI vanaf 9-12-2026. NL-implementatie nog niet bevestigd. Updates en veiligheid documenteren. [GEPLAND]
