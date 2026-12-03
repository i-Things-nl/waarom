# Licenties en bruikbaarheid van kindvriendelijke bronnen (Wikikids, omroepen, musea) als RAG-kennisbank voor een Nederlandse kinder-AI-app (stand 3 december 2026)

Scope: juridische (NL/EU) en technische voorwaarden om content van derden als retrieval-corpus te gebruiken in een app voor kinderen van 6–12 jaar. Status-labels: **[VASTSTAAND]** = wettekst of brede consensus; **[OMSTREDEN]** = lopende procedures, niet-bindende adviezen of tegenstrijdige uitspraken; **[OPEN]** = geen bron gevonden.

## 1. Auteursrecht en databankenrecht in NL/EU: TDM-uitzonderingen, opt-out, RAG vs. training, citaatrecht, rechtspraak 2024–2026, AI Act

### Takeaway
De TDM-uitzonderingen (art. 15n/15o Aw, art. 4a Databankenwet) dekken het *kopiëren voor analyse* maar niet zonder meer het *tonen of nauw parafraseren* van content aan eindgebruikers; voor RAG is het risicopunt de output, niet de indexering. Het niet-bindende AG-advies in *Like Company v Google* (C-250/25, 3 nov. 2026) geeft de meest bruikbare maatstaf: feiten doorgeven, korte samenvattingen in eigen woorden en combineren van bronnen is in beginsel toegestaan; een antwoord dat het origineel zo dicht volgt dat het dit vervangt is een reproductie. Een machineleesbare opt-out (robots.txt, TDMRep, en in NL volgens de rechtbank Amsterdam ook algemene voorwaarden) moet gerespecteerd worden bij commerciële TDM; voor een commerciële app die niet onder 15n (wetenschap) valt is licentie of toestemming de veilige route.

### Cited Findings
**Wettelijk kader TDM (NL)**
- Art. 15o Aw (omzetting art. 4 DSM-richtlijn) is voor generatieve AI het meest relevante artikel omdat het niet beperkt is tot een doelgroep; 15n is gericht op wetenschappelijk onderzoek door onderzoeksorganisaties/erfgoedinstellingen. [VASTSTAAND] — [KVAN Kennisdocument TDM in de Auteurswet (apr. 2026)](https://www.kvan.nl/wp-content/uploads/2026/04/Kennisdocument-KVAN-Tekst-en-Datamining-in-de-Auteurswet.pdf); [Universiteit Leiden, scholarly publication](https://scholarlypublications.universiteitleiden.nl/access/item%3A4196516/view)
- Volgens KVAN mogen commerciële partijen TDM toepassen "alleen als de rechthebbende geen voorbehoud heeft gemaakt"; dat voorbehoud moet op "passende, machinaal leesbare manier" worden gecommuniceerd, "bijvoorbeeld via de algemene voorwaarden van een website of een machinaal leesbaar formaat". Erfgoedinstellingen mogen voor wetenschappelijk onderzoek TDM doen zelfs bij voorbehoud (dwingend recht), maar brondata zelf niet delen, alleen resultaten. — [KVAN (2026)](https://www.kvan.nl/wp-content/uploads/2026/04/Kennisdocument-KVAN-Tekst-en-Datamining-in-de-Auteurswet.pdf)
- Het voorbehoud kan ook onder art. 4a sub b Databankenwet worden gemaakt (KVAN citeert een KB-voorbehoud dat zowel naar art. 15o Aw als art. 4a sub b Databankenwet en art. 4 DSM-richtlijn verwijst). — [KVAN (2026)](https://www.kvan.nl/wp-content/uploads/2026/04/Kennisdocument-KVAN-Tekst-en-Datamining-in-de-Auteurswet.pdf)
- KVAN onderscheidt een *materieel* (contractueel, via AV, op de specifieke kopie; juridische houdbaarheid "niet getest") en een *immaterieel* voorbehoud (door de rechthebbende, op het werk zelf; "sterker wettelijk verankerd"). Een archief/aanbieder die geen rechthebbende is kan strikt genomen geen IE-gebaseerd TDM-voorbehoud maken. — [KVAN (2026)](https://www.kvan.nl/wp-content/uploads/2026/04/Kennisdocument-KVAN-Tekst-en-Datamining-in-de-Auteurswet.pdf)
- De betekenis/rechtskracht van algemene voorbehouden op websites wordt in de Leidse literatuur als onduidelijk beschouwd. [OMSTREDEN] — [Universiteit Leiden](https://scholarlypublications.universiteitleiden.nl/access/item%3A4196516/view)

**Opt-out standaarden**
- KVAN adviseert, "omdat één perfecte standaard nog ontbreekt", een hybride aanpak: robots.txt voor grofmazige toegangscontrole op siteniveau, TDMRep (W3C Community Group-specificatie, 2024) voor fijnmazige rechten op objectniveau, plus vermelding in AV. Robots.txt is "geen firewall" en "ongeschikt voor de nieuwe, genuanceerde juridische realiteit"; TDMRep is "nog in ontwikkeling". — [KVAN (2026)](https://www.kvan.nl/wp-content/uploads/2026/04/Kennisdocument-KVAN-Tekst-en-Datamining-in-de-Auteurswet.pdf); [W3C TDMRep final CG report](https://www.w3.org/community/reports/tdmrep/CG-FINAL-tdmrep-20240510/)
- IETF AI Preferences (aipref): bij IETF 125 (maart 2026) zeiden de chairs dat veel omstreden termen uit de vocabulaire zijn gehaald; de term "search" bleef omstreden (zorg dat opt-out van training uitsluiting uit zoekresultaten betekent). Draft -07 definieert Search als gebruik waarbij de presentatie in zoekoutput een directe verwijzing/link naar de oorspronkelijke locatie bevat; de draft vermeldt dat de inhoud "DO NOT REFLECT CONSENSUS". AI Model Training wordt versmald (exclusief niet-generatieve modellen). Geen RFC per dec. 2026 gevonden. [OMSTREDEN/IN ONTWIKKELING] — [IETF 125 minutes aipref](https://datatracker.ietf.org/doc/minutes-125-aipref/); [draft-ietf-aipref-vocab-07](https://www.ietf.org/archive/id/draft-ietf-aipref-vocab-07.html); [draft-08](https://www.ietf.org/archive/id/draft-ietf-aipref-vocab-08.html); [IETF blog](https://www.ietf.org/blog/ai-pref-update/)
- GPAI Code of Practice (copyright-hoofdstuk, gebaseerd op 3e draft maart 2025): crawlers van ondertekenaars moeten robots.txt identificeren en naleven; andere machineleesbare protocollen alleen "best efforts", mits ontstaan uit cross-industry standaardisatie of breed geadopteerd; geen werk-voor-werk toets vereist. — [Taylor Wessing](https://www.taylorwessing.com/en/insights-and-events/insights/2025/03/gpai-code-of-practice); [Morgan Lewis](https://www.morganlewis.com/pubs/2025/04/eu-ai-office-publishes-third-draft-of-eu-ai-act-related-general-purpose-ai-code-of-practice-key-copyright-issues); [EPRS-analyse Code of Practice (aug. 2025)](https://site.unibo.it/hypermodelex/en/publications/2025-08-eprs-eu-ai-code-of-practice.pdf/@@download/file/2025-08-EPRS-EU-AI-CODE-OF-PRACTICE.pdf); [IAPP](https://iapp.org/news/a/the-eu-ai-act-and-copyrights-compliance)
- ai.txt: geen gezaghebbende bron gevonden die ai.txt als erkende standaard behandelt; KVAN noemt alleen robots.txt en TDMRep. — [KVAN (2026)](https://www.kvan.nl/wp-content/uploads/2026/04/Kennisdocument-KVAN-Tekst-en-Datamining-in-de-Auteurswet.pdf)

**Nederlandse rechtspraak**
- *DPG Media v. HowardsHome* (Rb. Amsterdam 2024, ECLI:NL:RBAMS:2024:6563): opt-out moet machinaal leesbaar zijn, maar de rechter zag de algemene voorwaarden van een website ook als machinaal leesbaar; opt-outs moeten precies zijn ("een opt-out voor ChatGPT is geen opt-out voor Anthropic", aldus KVAN-samenvatting). Deense parallel *Boligportal v. Redata*: AV volstond zonder robots.txt. [Eerste aanleg; let op: dit wijkt af van OLG Hamburg] — [KVAN (2026)](https://www.kvan.nl/wp-content/uploads/2026/04/Kennisdocument-KVAN-Tekst-en-Datamining-in-de-Auteurswet.pdf); [uitspraak rechtspraak.nl](https://uitspraken.rechtspraak.nl/details?id=ECLI:NL:RBAMS:2024:6563)
- *Pictoright v. Meta* (Amsterdam, dagvaarding 30 okt. 2023): Pictoright stelt dat Meta zonder toestemming/licentie werken gebruikte; CMS-tracker kopt "Meta must obtain a license for AI-organised copyrighted content" (20 nov. 2024). Volledige motivering niet geverifieerd. [OMSTREDEN/onzeker] — [CMS AI case tracker](https://cms.law/en/nld/publication/artificial-intelligence-and-copyright-case-tracker/the-netherlands-meta-must-obtain-a-license-for-ai-organised-copyrighted-content-20-november-2024)
- Geen Nederlandse uitspraak gevonden die specifiek RAG behandelt. [OPEN]

**Duitse rechtspraak**
- *Kneschke v. LAION*: LG Hamburg 27 sep. 2024 (310 O 227/23) en OLG Hamburg 10 dec. 2025 (5 U 104/24) wezen claim af; datasetcreatie viel onder TDM (§ 44b en/of § 60d UrhG, wetenschappelijk onderzoek door non-profit). OLG: een voorbehoud in gewone taal in AV was (in 2021) niet voldoende machineleesbaar. Revisie bij BGH toegelaten/aanhangig volgens trackers. [OMSTREDEN — strijdig met Rb. Amsterdam over AV als machineleesbaar] — [heise](https://heise.de/-11111575); [Bird & Bird](https://cm.twobirds.com/en/insights/2025/germany/higher-regional-court-hamburg-confirms-ai-training-was-permitted-(kneschke-v,-d-,-laion)); [Wolters Kluwer Copyright Blog](https://legalblogs.wolterskluwer.com/copyright-blog/laion-round-2-machine-readable-but-still-not-actionable-the-lack-of-progress-on-tdm-opt-outs-part-1/); [Hogan Lovells tracker](https://digital-client-solutions.hoganlovells.com/resources/ai-litigation-case-law-tracker/case/robert-kneschke-vs-laion-e-v)
- Wolters Kluwer-commentaar: de OLG-uitspraak zegt alleen dat gewone-taal-voorbehouden in AV in 2021 niet machineleesbaar waren, maar "comparatively little" over wat in 2025 machineleesbaar is. — [Wolters Kluwer](https://legalblogs.wolterskluwer.com/copyright-blog/laion-round-2-machine-readable-but-still-not-actionable-the-lack-of-progress-on-tdm-opt-outs-part-1/)
- *GEMA v. OpenAI* (LG München I, 11 nov. 2025, 42 O 14139/24): memorisatie van 9 liedteksten in het model = reproductie (§ 16 UrhG), ook als verspreid over parameters; outputs die teksten reproduceren = openbaarmaking, verantwoordelijkheid bij OpenAI en niet bij gebruikers; § 44b TDM rechtvaardigt dit niet; geen toestemming aangenomen; persoonlijkheidsrechtclaim afgewezen. Niet onherroepelijk, OpenAI kondigde beroep aan. [OMSTREDEN] — [LTO](https://www.lto.de/recht/nachrichten/n/42o1413924-lg-muenchen-i-gema-openai-chatgpt-songtexte-ki); [CMS](https://cms.law/en/deu/legal-updates/gema-vs.-openai-urheberrechtliche-grundsatzentscheidung-des-landgerichts-muenchen-i-ergangen); [Verfassungsblog](https://verfassungsblog.de/lg-munchen-gema-open-ai/)

**EU: RAG specifiek — Like Company v Google (C-250/25)**
- Hongaarse verwijzing (april 2025): eerste prejudiciële vraag of chatbotantwoorden die deels overeenkomen met perspagina's een mededeling aan het publiek zijn onder persuitgeversrecht/InfoSoc. — [Bonadio et al. 2026 (Essex)](https://repository.essex.ac.uk/43535/1/World%20Intellectual%20Property%20-%202026%20-%20Bonadio%20-%20Preserving%20balance%20in%20the%20EU%20digital%20single%20market%20How%20Like%20Company%20could.pdf)
- AG Szpunar, conclusie 3 nov. 2026 (niet bindend): zaak gaat over RAG-antwoorden, niet over training; een antwoord dat een artikel zo dicht volgt dat de lezer het origineel kan overslaan is een kopie, ook als geherformuleerd; mededeling aan het publiek alleen als het artikel herkenbaar is "to the point of direct substitution"; primaire verantwoordelijkheid meestal bij de gebruiker, maar aanbieder aansprakelijk als kopiëren in het businessmodel zit of bij gebrek aan redelijke voorzorg (toegangsbeperkingen respecteren, outputfilters). Persuitgeversrecht beschermt formulering en structuur, niet feiten: chatbot mag feiten doorgeven, kort in eigen woorden samenvatten, bronnen combineren. Training valt onder TDM-exceptie mits rechtmatige toegang en geen machineleesbare opt-out, en ontwikkelaar moet maatregelen tegen output die trainingsmateriaal nauw kopieert kunnen tonen. CJEU-arrest nog niet gewezen. [OMSTREDEN] — [CMS](https://cms.law/en/hun/legal-updates/eu-advocate-general-issues-first-detailed-framework-opinion-on-ai-and-copyright); [Pinsent Masons](https://www.pinsentmasons.com/en-gb/out-law/news/in-depth-eu-copyright-law-applies-gen-ai-offered-cjeu-adviser)
- Pinsent Masons meldt dat de AG zei dat RAG technische reproducties van perspublicaties kan inhouden die onder de exceptie voor tijdelijke reproductie kunnen vallen. — [Pinsent Masons](https://www.pinsentmasons.com/en-gb/out-law/news/in-depth-eu-copyright-law-applies-gen-ai-offered-cjeu-adviser)
- EUIPO-rapport (mei 2025): RAG compliceert compliance omdat onduidelijk is of retrieval onder auteursrecht of databankenrecht valt. — [CMS over EUIPO](https://cms.law/en/bih/legal-updates/euipo-unpacks-copyright-risks-in-the-age-of-genai)
- Europees Parlement resolutie (maart 2026) vraagt dat rechthebbenden volledige controle houden over content die voor RAG wordt gebruikt (beleid, geen wet). — [EP OEIL samenvatting](https://oeil.europarl.europa.eu/oeil/en/document-summary?id=1891581)
- Academische analyse onderscheidt training, RAG en door gebruiker gestuurde output als aparte handelingen. — [IIC/Springer 2025](https://link.springer.com/10.1007/s40319-025-01649-7)

### Inferences
- Voor een gecureerde RAG-kennisbank zijn er twee handelingen: (a) crawlen/kopiëren/chunken/embedden in de index = reproductie, mogelijk gedekt door 15o Aw/4a Dbw *mits geen opt-out* — maar een permanente, doorzoekbare kopie die bedoeld is om inhoud aan eindgebruikers terug te geven gaat waarschijnlijk verder dan "analyse" en het is betwistbaar of 15o dit dekt; (b) antwoorden genereren = mogelijk reproductie/openbaarmaking als het antwoord het origineel substitueert. Een kinder-app die korte, eigen-woorden-uitleg geeft met link naar de bron, zit aan de veilige kant van de AG-maatstaf; letterlijke weergave van hele alinea's niet.
- Citaatrecht (art. 15a Aw) is weinig bruikbaar als grondslag voor systematisch hergebruik: het vereist een citaat ter ondersteuning van een eigen werk, beperkte omvang en bronvermelding (achtergrondkennis; niet in deze ronde met primaire bron geverifieerd). Gebruik het hooguit voor korte letterlijke stukjes met bronvermelding.
- Wegens tegenstrijdigheid Rb. Amsterdam (AV = machineleesbaar) en OLG Hamburg (gewone taal in AV onvoldoende): praktisch voorzichtig zijn en **zowel** robots.txt, TDMRep-headers **als** AV/gebruiksvoorwaarden van elke bron controleren en elk voorbehoud honoreren.
- De AI Act GPAI-verplichtingen (copyrightbeleid, opt-outs respecteren, trainingsdatasamenvatting) rusten op aanbieders van GPAI-modellen; een app-bouwer die een bestaand model met RAG gebruikt is doorgaans "deployer"/downstream provider en geen GPAI-aanbieder, tenzij hij het model zelf substantieel fine-tunet. De Code of Practice is dan niet direct verplichtend, maar robots.txt-naleving door de eigen crawler is de de-facto norm.
- Omroep- (NOS Jeugdjournaal, Schooltv) en museumcontent is doorgaans "alle rechten voorbehouden" en vaak met AV die scraping/AI uitsluiten: zonder licentie niet in de index opnemen; hoogstens linken.

### Gaps
- Geen Nederlandse rechtspraak specifiek over RAG gevonden; volledige tekst van AG-conclusie C-250/25 niet zelf gelezen (secundaire bronnen).
- Volledige tekst van ECLI:NL:RBAMS:2024:6563 niet zelf gelezen (samenvatting via KVAN); status hoger beroep onbekend.
- Uitkomst Pictoright v. Meta niet geverifieerd.
- Definitieve tekst Code of Practice (juli 2025) en eventuele 2026-herzieningen niet direct geverifieerd; status BGH-revisie Kneschke onduidelijk (CMS: toegelaten; Hogan Lovells: aanhangig).
- Geen gezaghebbende bron over status van ai.txt.
- Gebruiksvoorwaarden van NOS Jeugdjournaal, Schooltv, NTR, Naturalis, NEMO etc. niet gecontroleerd.

## 2. CC BY-SA-verplichtingen bij AI-antwoorden op basis van Wikikids/Wikipedia; Wikimedia-richtlijnen en Wikimedia Enterprise

### Takeaway
Wikikids-tekst valt onder CC BY-SA 3.0 (afbeeldingen per bestand verschillend). Commercieel hergebruik is daarmee toegestaan mits naamsvermelding en share-alike voor bewerkingen; of een kort AI-antwoord een "bewerking" is die share-alike triggert, is juridisch niet beslecht — een gefactualiseerde, kort geherformuleerde uitleg is waarschijnlijk geen bewerking, een nauwe parafrase wel. Wikimedia vraagt (ethisch, niet juridisch afdwingbaar) om attributie in AI-output en verwijst grootgebruikers naar het betaalde Wikimedia Enterprise.

### Cited Findings
- Wikikids-teksten staan onder "dezelfde licentie als op Wikipedia, namelijk de CC-BY-SA-3.0 licentie"; afbeeldingen kunnen een andere licentie hebben (per afbeelding controleren). De pagina zegt niets over AI. — [Wikikids:Auteursrechten](https://wikikids.nl/Wikikids:Auteursrechten)
- Meta-Wikimedia (2020) beschrijft Wikikids.nl als Nederlandstalige encyclopedie voor 8–13-jarigen onder GFDL en CC BY-SA 3.0. — [Meta-Wiki: List of wikis for children](https://meta.wikimedia.org/wiki/List_of_wikis_for_children)
- CC BY-SA 4.0 NL legal code: hergebruik mag mits bronvermelding en verspreiding van bewerkingen onder dezelfde licentie. — [CC BY-SA 4.0 legalcode.nl](https://creativecommons.org/licenses/by-sa/4.0/legalcode.nl); 3.0 NL: [CC BY-SA 3.0 NL](https://creativecommons.org/licenses/by-sa/3.0/nl/legalcode)
- Wikimedia Foundation (nov. 2025): generatieve AI-ontwikkelaars moeten attributie geven aan de menselijke bijdragers en Wikipedia als bron vermelden; grootgebruikers worden gevraagd Wikimedia Enterprise (opt-in, betaald, voor high-volume reuse) te gebruiken in plaats van scrapen; gepresenteerd als ethische richtlijn, niet als juridische dreiging. — [TechCrunch 10 nov. 2025](https://techcrunch.com/2025/11/10/wikipedia-urges-ai-companies-to-use-its-paid-api-and-stop-scraping/); [Wikimedia Enterprise FAQ](https://meta.wikimedia.org/wiki/Wikimedia_Enterprise/FAQ)
- Wikimedia Attribution Framework (mediawiki.org): flexibele best practices voor attributie in scenario's als zoeken, AI-assistenten en sociale media, met configureerbare voorbeelden. — [Wikimedia Attribution Framework](https://www.mediawiki.org/wiki/Wikimedia_Attribution_Framework); [Responsible Reuse](https://www.mediawiki.org/wiki/MediaWiki_Product_Insights/Content_Reuse)
- Praktijkadvies (secundaire bron, geen Wikimedia-richtlijn): bewaar bron-URL's en licentiemetadata bij embeddings/chunks. — [completeaitraining.com](https://completeaitraining.com/news/wikimedias-ai-strategy-balancing-access-attribution-and/)

### Inferences
- Wikikids is een zelfstandige wiki (niet van de Wikimedia Foundation); Wikimedia Enterprise dekt Wikikids dus niet. Voor Wikikids volstaat de CC-licentie; contact opnemen met de Wikikids-beheerders is aan te raden voor bulk-download (dumps) in plaats van scrapen.
- Praktische CC BY-SA-naleving in de app: per antwoord bron-titel + link naar het artikel + "Wikikids-bijdragers" + licentienaam/-link (TASL: Title, Author, Source, License). Voor de index zelf (interne kopie) geldt geen verspreiding, dus geen share-alike-plicht zolang die niet gepubliceerd wordt.
- Share-alike-risico beperken: niet letterlijk of nauw parafraserend kopiëren; als er toch langere letterlijke passages getoond worden, die passage markeren en onder CC BY-SA 3.0 labelen. Een eigen-woorden-uitleg die alleen feiten bevat raakt de expressie niet (feiten zijn niet beschermd; zie AG-redenering in vraag 1).
- Wikipedia NL (CC BY-SA 4.0) is te moeilijk voor 6–12 jaar, maar bruikbaar als achtergrond-/fact-checkbron; Wikimedia Enterprise alleen nodig bij high-volume/real-time gebruik.

### Gaps
- Geen officiële Wikimedia- of Creative Commons-richtlijn gevonden die expliciet zegt of een AI-samenvatting een "Adapted Material" is onder BY-SA (CC heeft wel algemene AI-FAQ's, niet in deze ronde gelezen).
- Kosten/voorwaarden Wikimedia Enterprise niet gecontroleerd.
- Commerciële voorwaarden/beheerorganisatie Wikikids (stichting?) niet gecontroleerd.

## 3. Licentieroutes in Nederland: collectief beheer, uitgeversdeals, edtech/AI-deals 2025–2026

### Takeaway
Er is per december 2026 geen gevonden collectieve standaardlicentie (Lira, Pictoright, Stichting Reprorecht) voor AI/RAG-gebruik van tekst in een consumentenapp; licenties lopen via bilaterale deals. Het meest concrete Nederlandse voorbeeld is opt-in-dataverstrekking aan GPT-NL (TNO) door nieuwsuitgevers en erfgoedinstellingen via een Content Contributor Agreement.

### Cited Findings
- GPT-NL (TNO) werkt met een contractueel opt-in-model: bijdragers tekenen een Content Contributor Agreement; licentie, geen overdracht, instelling blijft rechthebbende. — [KVAN (2026)](https://www.kvan.nl/wp-content/uploads/2026/04/Kennisdocument-KVAN-Tekst-en-Datamining-in-de-Auteurswet.pdf)
- Juli 2025: leden van NDP Nieuwsmedia stellen archieven van >30 landelijke en regionale titels beschikbaar voor training van GPT-NL; verwacht wordt dat dit de hoeveelheid hoogwaardige Nederlandse data verdubbelt. — [TNO, juli 2025](https://www.tno.nl/en/newsroom/2025/07/large-dataset-news-organizations-dutch/)
- Okt. 2025: NDP-voorzitter pleitte voor een afdwingbaar licentiemodel zodat uitgevers afspraken kunnen maken met AI-bedrijven. — [ioplus.nl](https://ioplus.nl/en/posts/what-role-does-journalism-play-in-a-world-dominated-by-ai)
- MLex meldt dat Nederlandse nieuwsmedia een nieuw collectief vormen voor licenties voor AI-training (alleen kop geverifieerd). — [MLex](https://www.mlex.com/mlex/articles/2365909)
- Google sloot een licentieovereenkomst met elf grote Nederlandse nieuwsorganisaties (persuitgeversrecht/Showcase-context, geen AI-specifieke deal geverifieerd). — [Google blog NL](https://blog.google/intl/nl-nl/google-nieuws/initiatieven/google-sluit-overeenkomst-met-grote-nieuwsorganisaties-nederland-enp/)
- Collectief model (levy via CBO's als Pictoright, Lira, Buma/Stemra) wordt in beleidscommentaar voorgesteld, niet als bestaande licentie beschreven. — [DEN](https://den.nl/en/knowledge-and-inspiration/ai-and-copyright-seeking-a-fair-balance-for-creators-and-ai-models)
- Geen OpenAI-deal met NDP, DPG Media of Mediahuis gevonden; buitenlandse voorbeelden: Washington Post–OpenAI, Schibsted–OpenAI. — [Press Gazette tracker](https://pressgazette.co.uk/platforms/news-publisher-ai-deals-lawsuits-openai-google/)
- Pictoright procedeert tegen Meta over AI-gebruik zonder licentie. — [CMS tracker](https://cms.law/en/nld/publication/artificial-intelligence-and-copyright-case-tracker/the-netherlands-meta-must-obtain-a-license-for-ai-organised-copyrighted-content-20-november-2024)

### Inferences
- Voor een kinder-app is de realistische route: (1) open licenties (Wikikids CC BY-SA, overheids-/open-data, CC-materiaal van Wikiwijs/erfgoed), (2) bilaterale licentie of partnerschap met specifieke aanbieders (bijv. jeugdomroep, kinderkrant/educatieve uitgever, museum), met expliciete toestemming voor indexeren, parafraseren, citeren en linken, (3) GPT-NL-achtige opt-in-overeenkomsten als model voor contractvoorwaarden.
- Een non-profit app krijgt geen automatische uitzondering: 15n geldt voor onderzoeksorganisaties/erfgoedinstellingen voor wetenschappelijk onderzoek, niet voor een publieksdienst.

### Gaps
- Geen Lira-, Stichting Reprorecht- of Pictoright-AI-licentievoorwaarden gevonden; aanbevolen direct bij deze CBO's na te vragen.
- Geen concrete Nederlandse edtech-AI-licentiedeals 2025–2026 (bijv. Noordhoff, Malmberg, ThiemeMeulenhoff, Squla) gevonden in deze ronde.

## 4. Technisch: leesniveau, actualiteit, chunking met bronvermelding, gevoelige onderwerpen, faithfulness-evaluatie, geen-bron-gedrag

### Takeaway
Er is geen open tool die automatisch een AVI-niveau toekent; AVI meet leesvaardigheid (niveaus 1–9) en is gekoppeld aan tekstkenmerken, CLIB is Cito's leesindex voor tekst én lezer. Voor automatische meting zijn T-Scan (400+ kenmerken, onderzoeksgericht) en LiNT/LiNT-II (spaCy, 4 niveaus, gericht op volwassen publiek) de beste open opties, maar ze moeten tegen kinderteksten worden gekalibreerd. Voor faithfulness is RAGAS de standaard, maar abstentie (niet-beantwoordbare vragen) moet apart worden gemeten.

### Cited Findings
**Leesbaarheid**
- LiNT = Leesbaarheidsinstrument voor Nederlandse Teksten (Universiteit Utrecht, Pander Maat e.a.); afgeleid van T-Scan; kent niveaus 1–4 toe die aangeven welk deel van de (volwassen) bevolking moeite heeft met de tekst. — [Cito kennisbank](https://cito.nl/kennisbank-stichting-cito/lint-een-leesbaarheidsformule-en-een-leesbaarheidsinstrument); [UU CDH LiNT](https://cdh.uu.nl/portfolio/lint/); [Pander Maat & Dekker 2016](https://lint.hum.uu.nl/assets/pander-maat-en-dekker-2016.pdf)
- T-Scan analyseert Nederlandse teksten op ruim 400 kenmerken, primair voor onderzoek; open source. — [GitHub proycon/tscan](https://github.com/proycon/tscan)
- LiNT-II vervangt de moeilijk installeerbare T-Scan-pipeline door spaCy. — [LiNT-II](https://vanboefer.github.io/lint_ii)
- Overheids-open-source implementatie "alletaal-lint" op basis van LiNT-methodiek. — [OSS-register](https://oss.developer.overheid.nl/repositories/a994f487-bf4d-4458-8f26-79e143a85275)
- Leidse scriptie (2025–2026) onderzoekt of LiNT-voorspellingen kloppen voor genres buiten de bouwgenres — validiteit buiten domein is dus niet vanzelfsprekend. — [LIACS thesis](https://theses.liacs.nl/pdf/2025-2026-DiermenAvanAnneroos.pdf)
- AVI-niveaus (1–9) beschrijven leesvaardigheid (correct gelezen woorden en leestijd), zijn gekoppeld aan groepen in de basisschool, en elk niveau heeft tekstkenmerken (woordlengte, lettercombinaties). — [CB servicemedia](https://servicemedia.cb.nl/hc/nl/articles/48378980855185-Wat-betekent-AVI-en-welke-indeling-hoort-daarbij); [Stichting Lezen: AVI gaat digitaal](https://www.lezen.nl/sites/default/files/AVI%20gaat%20digitaal.pdf)
- CLIB (Cito Leesindex) is een index voor zowel leesvaardigheid van lezers als leesbaarheid van teksten, formule op woordlengte, woordfrequentie en syntactische maten (Staphorsius 1994); een gedeelde objectieve basis maakt automatische screening mogelijk. — [Hacquebord 2012, LTT](https://static.diatoetsen.nl/media/filer_public/61/4c/614c0b3b-d6c0-4a57-9bde-33a0af53f59d/kunnen_we_de_moeilijkheid_van_teksten_meten_ltt_2012-13-2_14-24_hacquebord_1.pdf)

**Faithfulness en abstentie**
- RAGAS definieert faithfulness als: kunnen de claims in het antwoord uit de context worden afgeleid; een LLM extraheert claims en controleert welk percentage uit de context volgt. — [RAGAS paper](https://arxiv.org/pdf/2309.15217); [AI Policy QA study](https://arxiv.org/pdf/2603.24580)
- Abstenties krijgen bij RAGAS answer relevancy 0 "by construction"; in een meertalige RAG-studie scoorden opzettelijk onbeantwoordbare vragen 0,100 faithfulness. — [MTRACE](https://arxiv.org/pdf/2512.12694)
- Coverage kan kunstmatig worden verhoogd/verlaagd via weigergedrag; abstentie vereist een eigen metriek. — [Trust or Abstain?](https://arxiv.org/pdf/2605.18792)
- Nederlandstalige QA-dataset (1.320 medische/administratieve folders) testte of een Nederlands-getuned Llama "ik weet het niet" zegt bij onbeantwoordbare vragen. — [CL4Health 2024](https://aclanthology.org/2024.cl4health-1.25.pdf)

### Inferences
- Leesniveau-pipeline: (1) bronnen per chunk scoren met LiNT-II/T-Scan-features + eenvoudige CLIB-achtige maten (woordlengte, woordfrequentie t.o.v. BasiLex, zinslengte); (2) gegenereerde antwoorden opnieuw scoren en bij te hoog niveau laten herschrijven; (3) kalibreren met BasiLex-teksten per leeftijd/groep als referentie, omdat LiNT op volwassenen is gevalideerd. AVI-labels zijn niet automatisch toe te kennen; gebruik "AVI-indicatief" met kalibratie op AVI-gelabelde boeken.
- Chunking: per alinea/sectie met metadata (bron, URL, auteur/bijdragers, licentie, ophaal- en revisiedatum, leeftijdsdoelgroep, leesbaarheidsscore, gevoeligheidslabel). Toon kinderen een eenvoudige bronkaart ("Dit komt van Wikikids") en ouders een volledige bronvermelding + licentie.
- Actualiteit: periodiek her-indexeren via dumps/API met revisie-ID; verloopdatum per chunk voor tijdgevoelige onderwerpen (nieuws, records, politieke functies).
- Gevoelige onderwerpen (dood, seksualiteit, oorlog, ziekte, zelfbeschadiging): gevoeligheidsclassificatie op chunk- en vraagniveau, vaste kindvriendelijke routes (verwijzing naar ouder/leerkracht, Kindertelefoon), en strengere drempel voor generatie.
- Geen bron: liever eerlijk "dat weet ik (nog) niet zeker" + suggestie om het samen met ouder/leerkracht op te zoeken, dan terugvallen op ongegronde modelkennis. Meet dit met een aparte set onbeantwoordbare vragen (precision/recall van abstentie) naast RAGAS faithfulness, context precision/recall.

### Gaps
- Geen open tool of studie gevonden die AVI-niveau automatisch voorspelt of LiNT/T-Scan valideert op kinderteksten 6–12.
- Geen studie gevonden die RAGAS toepast op Nederlandse kinder-QA.
- Geen bron over richtlijnen voor gevoelige onderwerpen in Nederlandse kinder-AI (bijv. van Kinderrechtencollectief of AP) in deze ronde.

## 5. Open datasets met Nederlandse kinderteksten of kindervragen voor evaluatie

### Takeaway
BasiLex (11,5 mln woorden, teksten geschreven vóór kinderen) en BasiScript (9 mln woorden, geschreven dóór basisschoolkinderen) zijn de belangrijkste referentiecorpora voor kindertaal; ChiSCor (619 verhalen, 442 kinderen 4–12, CC BY-NC) en CHILDES-corpora (o.a. Van Kampen, WH-vragen) zijn aanvullend. Een open dataset van Nederlandse kindervragen voor QA-evaluatie is niet gevonden; die moet zelf worden gebouwd.

### Cited Findings
- BasiLex: 11,5 miljoen woorden Nederlandse teksten geschreven voor kinderen (Tellings, Hulsbosch, Vermeer, Van den Bosch 2014); BasiScript: 9 miljoen woorden hedendaagse teksten geschreven door basisschoolkinderen. — [Benjamins/IJCL (BasiScript)](https://www.benjamins.com/catalog/ijcl.17086.tel)
- ChiSCor: 619 vrij vertelde fantasieverhalen van 442 Nederlandse kinderen (4–12 jaar), gehost bij DANS, CC BY-NC 4.0. — [ChiSCor arXiv](https://ar5iv.labs.arxiv.org/html/2310.20328); [B2FIND](https://b2find.eudat.eu/dataset/25982b0f-6ca7-5cbc-ac7d-14ccd6394ca6)
- CHILDES Dutch-corpora (spontane kindertaal), o.a. Groningen (7 kinderen 1;05–3;07) en Van Kampen (focus op verwerving van WH-vragen). — [CHILDES Groningen](https://talkbank.org/childes/access/DutchAfrikaans/Groningen.html); [Van Kampen corpus](https://applejack.science.ru.nl/collbank/collection/view/43); [CHILDES Dutch overzicht](https://talkbank.org/childes/access/DutchAfrikaans/)
- BabyBabelLM: meertalige benchmark met "developmentally plausible" trainingsdata (incl. Nederlands, details niet geverifieerd). — [arXiv 2510.10159](https://arxiv.org/pdf/2510.10159)

### Inferences
- BasiLex is ideaal als woordfrequentielijst voor leesbaarheidsscoring van antwoorden (bekende woorden voor kinderen) en als referentieverdeling per leeftijd.
- CHILDES-data betreft vooral peuters (<4 jaar) en is daarom beperkt relevant voor 6–12; ChiSCor geeft wel realistische kindertaal 4–12 (NC-licentie: niet voor commercieel gebruik zonder toestemming).
- Eigen evaluatieset: verzamel echte kindervragen (met ouderlijke toestemming en AVG-conforme anonimisering), aangevuld met vragen uit bestaande "waarom-vragen"-boeken/rubrieken (let op auteursrecht) en synthetische vragen; label per vraag: beantwoordbaar vanuit corpus ja/nee, gevoeligheid, leeftijd.

### Gaps
- Hosting/licentie van BasiLex (INT/ivdnt.org of anders) niet bevestigd; voorwaarden voor commercieel gebruik onbekend.
- Geen open Nederlandse kindervragen-dataset gevonden (aanbevolen nog te zoeken: INT, CLARIN.nl, Nederlab, Schooltv/Klokhuis-vragenrubrieken, "Willem Wever"-archief).
