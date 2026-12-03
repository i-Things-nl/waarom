# Omroep- en kindermediabronnen (NL/Vlaanderen) als gecureerde kennisbron voor een AI-"Waarom"-app (6–12 jaar) — stand 3 december 2026

Notitie bij methode: robots.txt-bestanden en `/.well-known/tdmrep.json` zijn op 3 december 2026 rechtstreeks opgevraagd (curl); waar hieronder "robots.txt (opgevraagd 3-12-2026)" staat is dat eigen waarneming, met de URL als bron. Een aantal pagina's (KRO-NCRV) gaf 403/"Geen toegang", Ketnet.be verwijst door naar VRT MAX.

## 1. Welke content bestaat er per bron (type, omvang, actualiteit, leeftijd)?

### Takeaway
Er is veel hoogwaardige, kindgerichte uitleg-content (Jeugdjournaal, Klokhuis, Schooltv, Karrewiet, Kidsweek), maar het meeste is video; gestructureerde vraag-antwoordtekst bestaat vooral bij Het Klokhuis ("Vragen"-kaarten) en historisch bij Willem Wever, waarvan de huidige online status onduidelijk is. Schooltv is qua omvang en curriculum-dekking de sterkste kandidaat; Beeld en Geluid is groot maar vooral historisch.

### Cited Findings
**NOS Jeugdjournaal**
- Valt onder de NOS-websites (o.a. `jeugdjournaal.nl`, `nos.nl`) in de NOS Algemene Voorwaarden 2025 (PDF aangemaakt 1 oktober 2025) — [NOS Algemene Voorwaarden 2025](https://over.nos.nl/wp-content/uploads/2025/10/NOS-Algemene-Voorwaarden-2025.pdf)
- Uitzendingen (incl. ochtenduitzending voor de klas) staan ook op Schooltv — [Schooltv: NOS Jeugdjournaal ochtenduitzending](https://schooltv.nl/programma/nos-jeugdjournaal-ochtenduitzending)
- Kreeg een Ere Zilveren Nipkowschijf; juryleden merkten op dat het Jeugdjournaal complexe onderwerpen soms beter uitlegt dan nieuwsprogramma's voor volwassenen — [NOS](https://nos.nl/l/2613985)
- Ontwikkelde in 2025 met Boldly-XR een Roblox-game over mediawijsheid (>50.000 kinderen binnen 48 uur) — [Emerce](https://www.emerce.nl/cases/nos-jeugdjournaal-stimuleert-mediawijsheid-weerstand-tegen-nepnieuws-roblox)

**Het Klokhuis (NTR)**
- Site (bezocht 3-12-2026) biedt afleveringen, korte video's, series (bv. Het Kantoor, recent nr. 386 op 30 nov), podcasts, doe-opdrachten, games/tools (o.a. "AI Studio", Dierenzoeker, SoortSafari) en een rubriek **"Vragen"** met korte vraag-antwoordkaarten (bv. "Wat is een torenkraan?", "Wat is een woonark?"), plus "Klokhuis Vragendag". Geen totale archiefomvang vermeld; footer met Colofon/Disclaimer, geen zichtbare licentie — [hetklokhuis.nl](https://www.hetklokhuis.nl)
- Klokhuis-metadata werd al in 2015 via NPO Backstage als open data aangeboden (zie vraag 4) — [OpenState: NPO Backstage API](https://openstate.eu/en/projects/open-culture/npo-backstage-api/)

**Willem Wever (KRO-NCRV)**
- TVgids omschrijft het als informatief programma waarin presentatoren met kinderen op zoek gaan naar antwoorden op door kinderen ingestuurde vragen — [TVgids](https://www.tvgids.nl/informatief/willem-wever/lineair)
- `willemwever.nl` verwijst (301) door naar `willemwever.kro-ncrv.nl`, dat weer doorverwijst naar `kro-ncrv.nl/programmas/willem-wever`; die pagina gaf op 3-12-2026 "Oeps... Geen toegang! De pagina die je probeert te bezoeken is niet toegankelijk" en toont dan het programma-overzicht — eigen waarneming via [kro-ncrv.nl/programmas/willem-wever](https://kro-ncrv.nl/programmas/willem-wever)

**Schooltv (NTR)**
- Educatief videoplatform van NTR ("Altijd bij de les") voor primair en voortgezet onderwijs; vakken po: aardrijkskunde, natuur & techniek, geschiedenis, Engels, taal, kunst & cultuur, mens & maatschappij, rekenen, sport. Naast video ook quizzen, schoolplaten, tijdlijnen, scrollstories, podcasts. Geen totaalaantal, geen zichtbare gebruiksvoorwaarden of Entree-login op de homepage — [schooltv.nl](https://schooltv.nl/)
- Een oudere (ongedateerde, vermoedelijk ~2013) presentatie noemt ~10.000 educatieve video's, clips van 2–5 min en afleveringen van 10–15 min — [Appelman, SchoolTV (geografie.nl)](https://geografie.nl/sites/default/files/17_Appelman_SchoolTV.pdf)
- De Schooltv-sitemap (`schooltv.nl/sitemap`) bevat op 3-12-2026 65 deelsitemaps "media_objects" — eigen waarneming via [schooltv.nl/sitemap](https://schooltv.nl/sitemap) ; opgeteld bevatten die 20.567 media-object-URL's (video's/clips/afleveringen, po én vo; telling 3-12-2026, niet ontdubbeld)

**Zapp / Zappelin (NPO)**
- `zapp.nl` heeft een algemene sitemap en een aparte video-sitemap (`assets.zapp.nl/sitemaps/video-sitemap.xml`) — [zapp.nl/robots.txt](https://www.zapp.nl/robots.txt) (opgevraagd 3-12-2026). Inhoudelijk is Zapp een portal naar programma's van alle omroepen (Klokhuis, Jeugdjournaal, Willem Wever e.d.), geen eigen uitlegarchief (niet nader geverifieerd).

**Kidsweek / Samsam (DPG Media)**
- DPG Media kocht Kidsweek, Kidsweek in de Klas en Samsam (2022) van Sijthoff Media; toen bereik >164.000 kinderen, ouders en leraren per week — [Marketing Report](https://marketingreport.one/media-strategy/dpg-media-acquires-sijthoff-medias-children-platforms-kidsweek-and-samsam.html)
- DPG-profiel 2024: gemiddelde oplage Kidsweek 62.000, verkocht aan particulieren en scholen; 700 gratis abonnementen voor kinderen in kansarme gezinnen — [DPG Media 2024](https://dpgmedia.h5mag.com/2024-en/kidsweek)
- Kidsweek-edities verschijnen digitaal via de Lezerij-webreader — [webreader.lezerij.nl](https://webreader.lezerij.nl/publications/kidsweek/41687/issues/652032/articles)

**Ketnet / Karrewiet (VRT, Vlaanderen)**
- Karrewiet = jeugdjournaal van VRT NWS en Ketnet voor 9–12 jaar; video 5–10 min, op VRT MAX; opgenomen in de VRT-catalogus voor leerkrachten (lager onderwijs, burgerschap, mediawijsheid; ook quiz) — [VRT voor leerkrachten: Karrewiet](https://www.vrt.be/nl/vrt-voor-leerkrachten/catalogus/karrewiet)
- Karrewiet organiseerde in nov 2026 de 16e editie Kinderwoord van het Jaar — [VRT NWS 23-11-2026](https://www.vrt.be/vrtnws/nl/2026/11/23/kinder-en-tienerwoord-van-het-jaar-2026/)
- Karrewiet hield in okt 2025 een AI-themaweek (uitleg over AI voor kinderen); VRT NWS meldde dat "een chatbot ... op korte termijn nog niet" komt — [VRT NWS 13-10-2025](https://www.vrt.be/vrtnws/nl/2025/10/13/jong-redactie-vrt-nws-besteedt-aandacht-aan-ai-karrewiet-nwsnwsn/)
- VRT-conferentie (27-11-2025) over kindernieuws; noemt EDUbox (lespakket, secundair) met partners Mediawijs en WatWat — [VRT](https://www.vrt.be/nl/over-ons/nieuws-over-vrt/van-karrewiet-tot-tiktok-hoe-blijft-vrt-kinderen-en-jongeren-ook-morgen-informeren)
- `www.ketnet.be/robots.txt` levert op 3-12-2026 een VRT MAX HTML-pagina op (Ketnet-domein gaat op in VRT MAX) — eigen waarneming

**Nieuws in de Klas**
- In Vlaanderen is "Nieuws in de Klas" een project van Mediawijs met gratis lesmateriaal over nieuws/actualiteit — [VRT voor leerkrachten: aanbod](https://www.vrt.be/nl/vrt-voor-leerkrachten/aanbod)
- `nieuwsindeklas.nl` (NL, uitgeverssector) bestaat en blokkeert AI-crawlers (zie vraag 2).

**Beeld en Geluid**
- "De Schatkamer" ging online op 26 mei 2026: ca. 700.000 radio- en tv-programma's van de publieke omroep gratis en reclamevrij te bekijken; ~50% van de programma's 1920–2020, doel >60% eind 2026; downloaden nog niet mogelijk vanwege auteursrecht; commerciële omroepen nog niet opgenomen — [NOS](https://nos.nl/l/2615920)
- Open Beelden: CC-licenties (aanbevolen CC BY-SA, ook CC BY mogelijk) — [openbeelden.nl/help](https://openbeelden.nl/help); dataset op data.overheid.nl noemt ruim 1.500 video's (vooral Polygoon) onder CC0 (bijgewerkt 2020) — [data.overheid.nl](https://data.overheid.nl/dataset/open-beelden---beeld-en-geluidset); B&G-dataportal noemt >7.000 video's — [data.beeldengeluid.nl](https://data.beeldengeluid.nl/datasets/open-beelden). Getallen spreken elkaar tegen (verschillende peildata/afbakening).

### Inferences
- Voor 6–12 jaar zijn Klokhuis "Vragen", Schooltv-clips (po-vakken) en Jeugdjournaal-uitleg inhoudelijk de beste match met "waarom"-vragen; Karrewiet is 9–12 en Vlaams taalgebruik.
- Beeld en Geluid / Open Beelden is vooral historisch (Polygoon) en weinig bruikbaar als actuele kinderkennisbank; wel nuttig voor beeldmateriaal onder CC.
- Willem Wever's vragenarchief was historisch de meest directe "kindervraag → antwoord"-bron, maar lijkt online niet meer (publiek) beschikbaar.

### Gaps
- Geen actueel totaal voor Schooltv-video's, Klokhuis-"Vragen", Jeugdjournaal-explainers of het Willem Wever-vragenarchief gevonden.
- Of Willem Wever in 2025–2026 nog uitzendt en waar het vragenarchief staat, kon niet worden bevestigd (KRO-NCRV-pagina 403/geen toegang; geen nieuwsberichten gevonden).
- Geen actuele gegevens over Samsam (blad/website) of het NL "Nieuws in de klas"-aanbod gevonden.
- Of transcripties/ondertitels (bv. NPO-ondertiteling 888) machinaal beschikbaar zijn, niet geverifieerd.

## 2. Licentie, voorwaarden, robots.txt-AI-blokkades en TDM-opt-out (art. 15o Auteurswet)

### Takeaway
Geen van de kindermediabronnen biedt een open licentie; NOS/Jeugdjournaal heeft een expliciet, juridisch TDM-voorbehoud plus volledige AI-bot-blokkade, evenals VRT, DPG Media (Kidsweek), Nieuws in de klas en Beeld en Geluid. NPO, Schooltv, Klokhuis, Zapp en KRO-NCRV blokkeren in robots.txt (nog) geen AI-bots, maar dat betekent geen toestemming: alle rechten voorbehouden en een voorbehoud kan ook in voorwaarden staan.

### Cited Findings
- **NOS (incl. jeugdjournaal.nl), art. 6 "Automatische crawling en extractie"**: "Automatische toegang tot de Websites en/of Diensten door bepaalde AI agents, bots of andere soortgelijke systemen, zonder toestemming van NOS, is strikt verboden; ongeacht het doel". Expliciet verboden: bots die scrapen voor training van AI-modellen en GPAI, en "crawlers, scrapers en TDM agents" voor datasets. Uitgezonderd: zoekmachinebots en "bots die uitsluitend metadata indexeren ten behoeve van een publieke zoekfunctie voor AI-systemen". Art. 2/4.2: hergebruik anders dan persoonlijk en niet-commercieel alleen met voorafgaande schriftelijke toestemming. RSS-feeds alleen niet-commercieel; contact juza@nos.nl — [NOS Algemene Voorwaarden 2025](https://over.nos.nl/wp-content/uploads/2025/10/NOS-Algemene-Voorwaarden-2025.pdf)
- **nos.nl en jeugdjournaal.nl robots.txt** (opgevraagd 3-12-2026): `Disallow: /` voor o.a. CCBot, GPTBot, ChatGPT-User, Google-Extended, Applebot-Extended, anthropic-ai, ClaudeBot, PerplexityBot, cohere-ai, Meta-ExternalAgent, DeepSeek e.a. — [nos.nl/robots.txt](https://nos.nl/robots.txt), [jeugdjournaal.nl/robots.txt](https://jeugdjournaal.nl/robots.txt)
- **VRT (incl. Karrewiet/Ketnet via vrt.be)** robots.txt (3-12-2026): blokkeert o.a. GPTBot, OAI-SearchBot, ClaudeBot, Claude-User, Claude-SearchBot, Google-Extended, MistralAI-Training, PerplexityBot, Meta-ExternalAgent — [vrt.be/robots.txt](https://www.vrt.be/robots.txt)
- VRT AI-beleid: AI "een hulpmiddel en geen vervanging", conform AI Act/AVG/auteursrecht, AI-logo bij AI-gegenereerde beelden van echte personen/plaatsen; geen bepaling over AI-training door derden of TDM-opt-out op die pagina — [VRT AI-beleid](https://www.vrt.be/nl/over-ons/onze-organisatie/beleid/integriteit/AI-beleid)
- **Kidsweek (DPG Media)** robots.txt: alle genoemde AI-agents `Disallow: /` (OpenAI, Anthropic, Google-Extended, Meta, Perplexity, CCBot, Mistral, DeepSeek…), plus commentaarblok: alle auteurs-, naburige en databankrechten "explicitly reserved by DPG Media BV", alleen persoonlijk niet-commercieel gebruik, scraping verboden; geen formele tdm-reservation-directive — [kidsweek.nl/robots.txt](https://www.kidsweek.nl/robots.txt)
- **nieuwsindeklas.nl** robots.txt: sectie "AI / data collection crawlers (stricter)" met `Disallow: /` voor GPTBot, ClaudeBot, anthropic-ai, CCBot, Bytespider, PerplexityBot e.a. — [nieuwsindeklas.nl/robots.txt](https://www.nieuwsindeklas.nl/robots.txt)
- **Beeld en Geluid** (beeldengeluid.nl) robots.txt: blok "Limit aggressive scrapers, SEO tools, and AI trainers" met o.a. GPTBot, ClaudeBot, anthropic-ai, CCBot, Amazonbot, meta-externalagent — [beeldengeluid.nl/robots.txt](https://www.beeldengeluid.nl/robots.txt). `openbeelden.nl/robots.txt` alleen `User-agent: *` (geen AI-blokkade) — [openbeelden.nl/robots.txt](https://www.openbeelden.nl/robots.txt)
- **NPO (npo.nl)**: robots.txt alleen generieke `User-agent: *` met technische disallows; geen AI-bots genoemd — [npo.nl/robots.txt](https://www.npo.nl/robots.txt). **Schooltv**: `User-agent: * / Allow: /` — [schooltv.nl/robots.txt](https://schooltv.nl/robots.txt). **Het Klokhuis**, **Zapp**, **KRO-NCRV**: geen AI-specifieke regels — [hetklokhuis.nl/robots.txt](https://www.hetklokhuis.nl/robots.txt), [zapp.nl/robots.txt](https://www.zapp.nl/robots.txt), [kro-ncrv.nl/robots.txt](https://kro-ncrv.nl/robots.txt) (alle opgevraagd 3-12-2026)
- `/.well-known/tdmrep.json` (TDMRep-standaard): 404 bij nos.nl, hetklokhuis.nl, kro-ncrv.nl; schooltv.nl geeft een HTML-pagina (geen geldig TDMRep-bestand); npo.nl AccessDenied — eigen waarneming 3-12-2026
- Wettelijk kader: de Auteurswet staat TDM ook voor commerciële doeleinden toe, tenzij de rechthebbende een (machineleesbaar) voorbehoud maakt; KVAN adviseert (april 2026) erfgoedinstellingen zo'n voorbehoud machineleesbaar te maken — [KVAN Kennisdocument TDM (april 2026)](https://www.kvan.nl/wp-content/uploads/2026/04/Kennisdocument-KVAN-Tekst-en-Datamining-in-de-Auteurswet.pdf)
- IPTC-best practice: opt-out kenbaar maken via zichtbare voorbehoudsverklaring en TDMRep — [IPTC](https://iptc.org/news/iptc-publishes-best-practice-guidance-on-generative-ai-opt-out-for-publishers/)
- Beeld en Geluid-hergebruik: voor hergebruik is een licentie nodig; als de omroep eigenaar is, treedt de omroep op als licentiegever; rechthebbenden kunnen materiaal laten blokkeren (antwoorden minister OCW, juni 2026) — [Tweede Kamer 2026D31544](https://www.tweedekamer.nl/downloads/document?id=2026D31544) (via zoeksamenvatting, niet volledig gelezen)
- Open Beelden: CC BY-SA aanbevolen, CC BY mogelijk — [openbeelden.nl/help](https://openbeelden.nl/help)

### Inferences
- Art. 15o-TDM-uitzondering is voor NOS/Jeugdjournaal, Kidsweek en VRT praktisch uitgesloten (expliciet voorbehoud in voorwaarden en/of machineleesbaar via robots.txt).
- Voor NPO/NTR (Schooltv, Klokhuis) en KRO-NCRV ontbreekt een machineleesbaar AI-voorbehoud in robots.txt; juridisch kan een voorbehoud in hun voorwaarden staan (niet geverifieerd) en los daarvan staat TDM-uitzondering alleen analyse toe, niet het in een app reproduceren/tonen van teksten of video's aan kinderen. Voor een app die antwoorden baseert op en verwijst naar deze content (RAG met citaten/fragmenten) is een licentie de enige robuuste route.
- Alleen Open Beelden (CC BY/BY-SA/CC0) is zonder onderhandeling herbruikbaar, maar inhoudelijk beperkt.

### Gaps
- NPO-, NTR- (Schooltv/Klokhuis) en KRO-NCRV-gebruiksvoorwaarden zijn niet integraal gelezen; of zij een TDM-voorbehoud in tekst bevatten is onbekend.
- Geen VRT-voorwaarden over TDM gevonden (alleen robots.txt).
- Licentievoorwaarden Kidsweek in de Klas voor edtech niet gevonden.

## 3. NPO/omroepen en AI: beleid, open data/API's en partnerschappen 2025–2026

### Takeaway
Er is geen gepubliceerd NPO-breed AI/TDM-beleid gevonden; de publieke omroepen en Beeld en Geluid zijn (voor zover vindbaar) geen GPT-NL-datapartner — GPT-NL steunt op private nieuwsuitgevers (NDP Nieuwsmedia, ANP) met vergoeding. Beeld en Geluid stelt zich publiekelijk positief op over AI-training op het archief en levert al spraakdata aan een spraakherkenningsproject; dat maakt B&G de meest waarschijnlijke ingang voor een partnerschap.

### Cited Findings
- GPT-NL (TNO/NFI/SURF): NDP Nieuwsmedia-leden (DPG Media, Mediahuis, Erdee, De Groene) en ANP leveren archieven; uitgevers krijgen "appropriate remuneration" bij release; eerdere bijdragers DNB, ICTRecht, Het Utrechts Archief; NOS/NPO niet genoemd (17-07-2025) — [TNO](https://www.tno.nl/en/newsroom/2025/07/large-dataset-news-organizations-dutch/)
- KB stelt rechtenvrije collecties beschikbaar voor GPT-NL en beperkt toegang voor commerciële AI-training — [KB](https://www.kb.nl/en/news/kb-makes-royalty-free-collections-available-dutch-ai-model), [KB](https://www.kb.nl/en/news/kb-restricts-access-to-collections-for-training-commercial-ai)
- Eppo van Nispen tot Sevenaer (directeur B&G, VARAgids 5-10-2026): archief is "geweldig voor een AI-model om te kunnen trainen"; zit in strategische adviesraad AI4NL; geen licentievoorwaarden genoemd — [VARAgids](https://www.bnnvara.nl/varagids/artikelen/eppo-van-nispen-tot-sevenaer-directeur-van-beeld-geluid-over-de-toekomst-van-tv)
- HOSAN: B&G levert NPO-archief-spraakdata voor training van Nederlandse spraakmodellen op SURF-supercomputer (datum niet vermeld) — [ClickNL HOSAN](https://www.clicknl.nl/en/pps-projecten/hosan)
- B&G-labs: wil met onderzoekers verkennen of het archief bruikbaar is voor training (entity extraction, sentiment) — [labs.beeldengeluid.nl](https://labs.beeldengeluid.nl/topics/ai-in-media); B&G partner in AI4Culture — [B&G AI4Culture](https://www.beeldengeluid.nl/en/research/projects/ai4culture)
- NOS en NPO deden mee aan internationaal (EBU) onderzoek: >3.000 nieuwsvragen aan ChatGPT, Gemini, Copilot, Perplexity; AI-assistenten geven nieuws geregeld verkeerd weer — [NOS](https://nos.nl/l/2587368)
- Deloitte-interview met NPO: NPO wil GenAI benutten met behoud van publiek vertrouwen (geen beleidsdetails) — [Deloitte](https://www2.deloitte.com/content/dam/Deloitte/nl/Documents/technology-media-telecommunications/deloitte-nl-tmt-ai-npo-interviewv2.pdf)
- NL/BE mediapartijen maakten in sept 2026 gezamenlijke afspraken over AI-transparantie (labels), in lijn met AI Act-verplichtingen (aug 2026); deelname NPO niet bevestigd — [IO+](https://ioplus.nl/nl/posts/mediapartijen-maken-afspraken-over-transparantie-bij-ai)
- NPO Backstage (2015): metadata van o.a. College Tour en Het Klokhuis als open data; OpenState bouwde een REST/JSON-API; dataset >250.000 items incl. clipbeschrijvingen; actuele status onbekend — [OpenState NPO Backstage API](https://openstate.eu/en/projects/open-culture/npo-backstage-api/)
- Al in 2009 stelde NPO Uitzending Gemist-metadata beschikbaar aan ontwikkelaars — [Emerce](https://www.emerce.nl/nieuws/npo-stelt-data-beschikbaar-aan-ontwikkelaars)
- POMS (NPO-metadatasysteem) gebruikt MID-identifiers; beeldserver `images.poms.omroep.nl` is publiek — [images.poms.omroep.nl](https://images.poms.omroep.nl/picture/urn:vpro:image:2227486/width:%2090%25)
- VRT: geen chatbot op korte termijn voor jongeren (okt 2025) — [VRT NWS](https://www.vrt.be/vrtnws/nl/2025/10/13/jong-redactie-vrt-nws-besteedt-aandacht-aan-ai-karrewiet-nwsnwsn/); VRT experimenteert met AI "met het nieuws in dialoog" — [VRT](https://www.vrt.be/nl/over-ons/nieuws-over-vrt/met-het-nieuws-in-dialoog-hoe-vrt-experimenteert-met-ai)
- OpenAI publiceerde (NL) een pagina over steun aan journalistiek "from classrooms to newsrooms"; relatie met NL-omroepen niet vastgesteld — [OpenAI](https://openai.com/nl-NL/index/supporting-journalism-from-classrooms-to-newsrooms/)

### Inferences
- Geen bekende precedent van NPO-kindercontent gelicentieerd aan een AI-bedrijf; een "Waarom"-app zou pionier zijn. NOS' uitzondering voor "metadata-indexering voor publieke AI-zoekfunctie" wijst op een mogelijk model: indexeren + doorlinken naar jeugdjournaal.nl zonder content te reproduceren.
- De publieke taak (en commerciële terughoudendheid) van NPO maakt een niet-commerciële/maatschappelijke opzet (bv. met Kennisnet, bibliotheken of als publiek-private pilot) kansrijker dan een commerciële licentie.

### Gaps
- Geen NPO-breed AI-beleidsdocument of TDM-voorbehoud gevonden (noch op npo.nl, noch in pers); geen KRO-NCRV- of NTR-specifiek AI-beleid gevonden.
- Huidige status/documentatie van een publieke NPO/POMS-API (developer-toegang, voorwaarden) niet bevestigd; backstage-docs.npo.nl niet gecontroleerd.
- Geen bewijs van NOS/NPO-deelname aan GPT-NL; ook niet uitgesloten voor eind 2026.

## 4. Licentieroutes, onderwijsdistributie en kwaliteit/neutraliteit

### Takeaway
Realistische routes: (1) linken/verwijzen naar en embedden van officiële spelers (mits voorwaarden), (2) licentie/pilot via Beeld en Geluid of NTR (Schooltv) met een niet-commercieel/educatief karakter, (3) licentie bij DPG Media voor Kidsweek-tekst (commercieel, maar DPG licentieert wel aan GPT-NL). Kwaliteit en neutraliteit zijn hoog (publieke omroep, redactiestatuten), met als zwakte: videogericht, nieuwsgedreven, en NOS-voorwaarden verbieden zelfs framing/herpublicatie.

### Cited Findings
- NOS: linken alleen voor niet-commercieel incidenteel gebruik door particulieren; "Overneming, wijzigen, inframing, herpublicatie" niet toegestaan; ander gebruik vergt schriftelijke toestemming; contact juza@nos.nl (juridische zaken) — [NOS Algemene Voorwaarden 2025](https://over.nos.nl/wp-content/uploads/2025/10/NOS-Algemene-Voorwaarden-2025.pdf)
- Beeld en Geluid: bij hergebruik licentie nodig; omroep is licentiegever als eigenaar — [Tweede Kamer 2026D31544](https://www.tweedekamer.nl/downloads/document?id=2026D31544) (zoeksamenvatting)
- VRT + meemoo delen video en geluid met leerkrachten via "Het Archief voor Onderwijs" (Vlaanderen) — [VRT](https://www.vrt.be/nl/over-ons/nieuws-over-vrt/vrt-en-meemoo-delen-video-en-geluid-met-leerkrachten-en-leerlingen-op-het-archief-voor-onderwijs); VRT voor leerkrachten heeft een contactpagina — [VRT contact leerkrachten](https://www.vrt.be/nl/vrt-voor-leerkrachten/contacteer-vrt-voor-leerkrachten)
- Kennisnet/Entree: gratis Entree-accounts; Kennisnet-diensten met generieke + dienstspecifieke voorwaarden en aansluitvoorwaarden voor dienstverleners — [Kennisnet aansluitvoorwaarden](https://www.kennisnet.nl/app/uploads/Aansluitvoorwaarden_Categorie_C.pdf); Schooltv-homepage zelf vermeldt geen Entree-login — [schooltv.nl](https://schooltv.nl/)
- DPG Media levert archief (als NDP-lid) aan GPT-NL tegen vergoeding — [TNO](https://www.tno.nl/en/newsroom/2025/07/large-dataset-news-organizations-dutch/); Kidsweek wordt al aan scholen verkocht — [DPG Media 2024](https://dpgmedia.h5mag.com/2024-en/kidsweek)
- Kwaliteit: Jeugdjournaal geprezen om uitleg van complexe onderwerpen — [NOS](https://nos.nl/l/2613985); VRT: "Nieuws en duiding brengen ... is onze kernopdracht" en debat over hoe eerlijk kindernieuws mag/moet zijn — [VRT](https://www.vrt.be/nl/over-ons/nieuws-over-vrt/van-karrewiet-tot-tiktok-hoe-blijft-vrt-kinderen-en-jongeren-ook-morgen-informeren)
- Waarschuwing NOS-onderzoek: AI-antwoorden die alleen NOS als bron tonen kunnen de foutieve indruk wekken dat de NOS een standpunt aanhangt — [NOS](https://nos.nl/l/2587368) (relevant voor attributie-ontwerp)

### Inferences
- Rangorde haalbaarheid (indicatief): Open Beelden (direct, CC, maar inhoudelijk beperkt) > Beeld en Geluid/NTR-pilot (positieve AI-houding, educatieve missie) > Klokhuis/Schooltv-licentie via NTR > Kidsweek (commerciële licentie DPG) > NOS Jeugdjournaal (expliciet verbod; alleen via formele toestemming) > Karrewiet (VRT-blokkade, Vlaams).
- Merkrisico is voor omroepen een groot bezwaar (hallucinaties onder hun naam; zie EBU-onderzoek); een voorstel moet nadruk leggen op letterlijke citaten/doorverwijzing, menselijke review en geen merkgebruik zonder akkoord.
- Neutraliteit: publieke omroepen hebben journalistieke standaarden; maar levensbeschouwelijke omroepen (KRO-NCRV) en nieuwsgedreven selectie geven een inhoudelijke kleur — voor "waarom"-vragen over natuur/techniek is Klokhuis/Schooltv neutraler dan nieuwscontent.

### Gaps
- Geen concrete contactpersoon of bestaand licentieprogramma voor edtech bij NTR/Schooltv of NPO gevonden.
- Geen informatie over bestaande licenties van Schooltv-content aan edtech-uitgevers (bv. via Wikiwijs/LessonUp; B&G heeft wel een LessonUp-kanaal — [LessonUp B&G](https://www.lessonup.com/en/channel/beeldengeluid/search/plans)).
- Niet geverifieerd of Schooltv via Entree/Kennisnet gelicentieerd wordt of vrij toegankelijk is (homepage suggereert vrije toegang).
