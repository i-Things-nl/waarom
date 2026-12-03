# Dutch-language (and Flemish) children's encyclopedias and wikis as RAG sources for a "Waarom"-app (status 3 December 2026)

Method note: live checks were done on 3 Dec 2026 against the sites themselves (MediaWiki API of wikikids.nl, robots.txt files, HTTP/DNS checks) plus web searches. Where a figure comes from a live API call it is marked "(live, 2026-12-03)". Several sites (fr.vikidia.org, wikimini.org) refused automated fetches, so some points could not be verified first-hand.

## 1. What sources exist, who runs them, and how active are they in 2026?

### Takeaway
WikiKids (wikikids.nl) is effectively the **only** substantial, living, Dutch-language children's encyclopedia: ~55,000 articles, still edited daily in Dec 2026, run by Stichting WikiKids (historically backed/hosted by Kennisnet). There is **no Dutch Vikidia, no Dutch Wikimini, no Dutch "Simple Wikipedia"**, and no Flemish children's wiki was found. Other Dutch kids' sites (Spreekbeurten.info, Kidsweek, Klokhuis/Schooltv, NOS Jeugdjournaal) are content/media sites, not encyclopedias, and are all-rights-reserved.

### Cited Findings

**WikiKids (wikikids.nl)**
- Size (live, 2026-12-03, Special:Statistics / siteinfo API): 54,976 content pages ("artikelen"), 149,302 total pages, 1,118,044 edits, 5,601 uploaded files, 256,474 registered accounts, **84 active users** (action in last 30 days), 10 admins (moderators), 6 bureaucrats, 5 bots — [Wikikids Speciaal:Statistieken](https://wikikids.nl/Speciaal:Statistieken); [Wikikids API siteinfo](https://wikikids.nl/api.php?action=query&meta=siteinfo&siprop=general|rightsinfo|statistics&format=json)
- Software: MediaWiki 1.43.9, write API enabled; most recent changes on 2 Dec 2026 (e.g. article "Verenigd Koninkrijk" edited 2026-12-02 21:41 UTC; maintenance project "Wikiproject/Groot onderhoud") — [Wikikids API recentchanges](https://wikikids.nl/api.php?action=query&list=recentchanges&rclimit=5&format=json)
- Operator: the disclaimer states the site is "onderdeel van de diensten van Stichting WikiKids" and that it is "geschreven voor en door kinderen" — [Wikikids:Algemeen voorbehoud](https://wikikids.nl/Wikikids:Algemeen_voorbehoud)
- History/backing: started March 2006; listed by Meta as "backed by Kennisnet", "mostly written by children and teens", registration not required (Meta size figure 31,077 articles is from Nov 2020, now outdated) — [Meta: List of wikis for children](https://meta.wikimedia.org/wiki/List_of_wikis_for_children). The old Kennisnet domain wikikids.wiki.kennisnet.nl now 301-redirects to wikikids.nl (live check) — [Wikikids:English explanation](https://wikikids.nl/Wikikids:English_explanation)
- Founder reported as Gerard Dümmer; reached 50,000 articles at the beginning of September 2025 (per Vikidia's page on WikiKids, via search summary) — [Vikidia: WikiKids](https://fr.vikidia.org/wiki/WikiKids); a WikiKids project page "Wikikids:50.000 artikelen" exists — [Wikikids allpages API](https://wikikids.nl/api.php?action=query&list=allpages&apnamespace=4&aplimit=500&format=json)
- 2026 is its 20th anniversary; an overarching "Herziening WikiKids 2026" project (content structure + visual identity) is organised by volunteers Groempdebeer, Hanssain and S.Perquin, noting the foundation board ("stichtingsbestuur") should be involved and "Wellicht is er ook een rol weggelegd voor Kennisnet" — [Wikikids:Wikiproject/Herziening WikiKids 2026](https://wikikids.nl/Wikikids:Wikiproject/Herziening_WikiKids_2026); [Wikikids:20 jaar WikiKids](https://wikikids.nl/Wikikids:20_jaar_WikiKids)
- Many project pages are named after primary schools (e.g. "Wikikids:Annie MG Schmidtschool, Arnhem", "Wikikids:Antoniusschool Ulft"), showing class-based contribution — [Wikikids allpages API](https://wikikids.nl/api.php?action=query&list=allpages&apnamespace=4&aplimit=500&format=json)
- Cooperation with French Vikidia (translating missing articles in both directions; Vikidia's founder and a Vikidia board member are listed) — [Wikikids:Vikidia & WikiKids](https://wikikids.nl/Wikikids:Vikidia_%26_WikiKids)

**Vikidia (Dutch edition?)**
- No Dutch edition: nl.vikidia.org does not resolve (live DNS/HTTP check, 2026-12-03). Vikidia's interwiki map lists editions ar, ca, de, el, en, es, eu, hy, it, oc, pt, ru, scn, uk (+fr) — no nl (live, [fr.vikidia.org API interwikimap](https://fr.vikidia.org/w/api.php?action=query&meta=siteinfo&siprop=interwikimap&sifilteriw=local&format=json))
- A 2009 French Vikidia talk page discussed a possible nl.vikidia only after the project was run by an association; it never launched — [Discussion utilisateur:Jillids (fr.vikidia)](https://fr.vikidia.org/wiki/Discussion_utilisateur:Jillids). Vikidia has a Dutch-language info page "Vikidia:Over" (fetch blocked, 403) — [Vikidia:Over](https://fr.vikidia.org/wiki/Vikidia:Over)
- Vikidia licence GFDL + CC BY-SA 3.0; French edition 36,550 articles (Sep 2022) — [Meta list](https://meta.wikimedia.org/wiki/List_of_wikis_for_children)

**Wikimini (Dutch edition?)**
- Meta lists only French (since 2008, ~15,500 articles Aug 2015) and Swedish (~350) editions, "others in development" on a lab site; CC BY-SA 3.0; content almost entirely written by children — [Meta list](https://meta.wikimedia.org/wiki/List_of_wikis_for_children)
- nl.wikimini.org does not resolve; wikimini.org itself refused HTTPS connections on 2026-12-03 (ECONNREFUSED) (live check).

**Dutch "Simple/Kids Wikipedia"**
- No Dutch Simple Wikipedia or kids version exists; nl.wikipedia.org/wiki/Wikipedia:Wikipedia_voor_kinderen returns 404 (live check). Meta's list names WikiKids.nl as the only Dutch-language children's wiki and lists no Flemish one — [Meta list](https://meta.wikimedia.org/wiki/List_of_wikis_for_children)

**WikiWeet (defunct)**
- An older Dutch children's wiki, abandoned by most contributors after a conflict between its managers and its host (per Vikidia, via search summary) — [Vikidia: WikiWeet](https://fr.vikidia.org/wiki/WikiWeet)

**Spreekbeurten.info**
- Dutch site with ready-made spreekbeurten/werkstukken for groep 4–8, ~600 topic links across ~18 categories (Dieren, Geschiedenis, Landen en Steden, Sporten…); still publishing in 2026 (newest posts 8 July and 23 Aug 2026; many popular posts from 2014); operator not named on homepage; only "© 2026 Spreekbeurten.info"; no authoring/review process described — [Spreekbeurten.info](https://spreekbeurten.info/)

**Kidsweek**
- Weekly newspaper for children aged ~7–12; no "Kidsweek-wiki" or encyclopedia found (only e.g. moppen section) — [go-kids.nl on Kidsweek](https://go-kids.nl/haarlem/opgroeien/kidsweek-is-de-weekkrant-voor-kinderen)

**Publisher "Junior/Kinderencyclopedie"-type sites (Zwijsen, Malmberg, ThiemeMeulenhoff etc.)**
- No free online Dutch publisher children's encyclopedia was found; domains junior-encyclopedie.nl, kinderencyclopedie.nl and wiewatwaarom.nl do not resolve (live check). Existing products are printed books, e.g. "De Britannica Kinderencyclopedie" (Lannoo) and "Kinderencyclopedie in vraag en antwoord" — [bol.com: De Britannica Kinderencyclopedie](https://www.bol.com/be/fr/p/de-britannica-kinderencyclopedie/9300000269906974/); [Bibliotheek.nl catalogus](https://www.bibliotheek.nl/catalogus/titel.099094088.html/kinderencyclopedie-in-vraag-en-antwoord)

**Flemish**
- ketnet.be now redirects to VRT MAX (vrt.be/vrtmax/ketnet, "ketnet-migratie") (live check); VRT offers material for teachers but no encyclopedia was found — [VRT voor leerkrachten](https://www.vrt.be/nl/vrt-voor-leerkrachten/aanbod)
- No Flemish children's wiki/encyclopedia ("Junior Wikipedia" etc.) was found in Meta's list or searches — [Meta list](https://meta.wikimedia.org/wiki/List_of_wikis_for_children). KlasCement (Flemish teacher platform) hosts a WikiKids workbook, indicating Flemish schools use WikiKids — [KlasCement WikiKids Workbook](https://www.klascement.net/docs/35897/?hl=en)

**Kennisnet-related**
- Wikiwijs (Kennisnet's open-materials platform) hosts lesson material about WikiKids — [Wikiwijs: Wikikids](https://maken.wikiwijs.nl/206746/Wikikids). Kennisnet is described as a public (semi-governmental) organization for ICT in education — [Meta: Kennisnet](https://meta.wikimedia.org/wiki/Kennisnet/en)

**English-language comparators (brief)**
- Simple English Wikipedia (targets children among others), Wikijunior (Wikibooks, many languages), KidzSearch Wiki (modified Simple English Wikipedia, edits restricted to approved staff), Britannica Kids (non-free, non-wiki) — [Meta list](https://meta.wikimedia.org/wiki/List_of_wikis_for_children)
- German comparator Klexikon (CC BY-SA, 3,500+ articles Nov 2024, edited mainly by registered adults, focus on text quality) — [Meta list](https://meta.wikimedia.org/wiki/List_of_wikis_for_children)

### Inferences
- For Dutch, WikiKids is the only realistic open encyclopedic corpus; everything else is either all-rights-reserved media (NOS/NTR/Kidsweek), small/commercial (Spreekbeurten.info) or non-existent.
- The ratio of 84 active users to ~55k articles means maintenance capacity is thin; content freshness will vary strongly per article.
- A Flemish app variant would also have to rely on WikiKids (Netherlands-centric) plus own content.

### Gaps
- Could not verify current Kennisnet funding/hosting role for Stichting WikiKids in 2026 (no 2025–2026 announcement found).
- Could not reach wikimini.org or read Vikidia:Over (blocked), so "no Dutch edition" for these rests on DNS checks + Meta list + Vikidia interwiki map.
- No Willem Wever (KRO-NCRV) question archive or other Dutch "kids ask, experts answer" archive was found online.
- No Flemish publisher or VRT encyclopedia found; may exist behind school logins (not checked).

## 2. Target age, reading level, depth and coverage of typical "why"-topics

### Takeaway
WikiKids aims at roughly 8–12 (sometimes cited 8–13/15) and is written largely by children, so language is simple but uneven; no AVI/CEFR levels are stated. It does cover sensitive "why" topics (death, sexuality, puberty, WWII, God, climate, Ukraine), with many recently edited in 2025–2026.

### Cited Findings
- WikiKids describes itself as "made by children of approximately 8 to 12 years old" — [Wikikids:English explanation](https://wikikids.nl/Wikikids:English_explanation); Meta describes it as for 8–13-year-olds and mostly written by children and teens — [Meta list](https://meta.wikimedia.org/wiki/List_of_wikis_for_children)
- No page on AVI/leesniveau found in the WikiKids project namespace (API search "AVI leesniveau" returned 0 hits, live) — [Wikikids API search](https://wikikids.nl/api.php?action=query&list=search&srsearch=AVI%20leesniveau&srnamespace=4&format=json)
- Coverage spot-check (live, 2026-12-03; article size in bytes, last edit): Zon 18,003 (2026-08-14); Tweede Wereldoorlog 35,800 (2026-11-07); Dood (redirect from "Doodgaan") 7,794 (2025-07-27); Seksualiteit (redirect from "Seks") 8,587 (2026-11-09); Puberteit 10,470 (2026-08-11); God 5,950 (2026-11-09); Evolutietheorie 5,787 (2025-08-24); Klimaatverandering 18,917 (2026-11-11); Oekraïne 42,390 (2026-10-24); Zwart gat 11,924 (2025-07-17); Regenboog 6,381 (2022-12-15); "Hart" only 193 bytes (likely a stub/disambiguation); no article "Russisch-Oekraïense Oorlog" — [Wikikids API page info](https://wikikids.nl/api.php?action=query&prop=info|revisions&rvprop=timestamp&titles=Seks|Dood|Tweede_Wereldoorlog|Zon|Regenboog|Hart|Puberteit|Oekra%C3%AFne|Zwart_gat|Evolutie|Klimaatverandering|God&format=json&formatversion=2&redirects=1)
- Sample style ("Regenboog"): explanatory, question-led headings ("Hoe kunnen we kleuren zien?"), simple sentences — but contains a garbled sentence ("zien we een regenboog regen") — [Wikikids: Regenboog](https://wikikids.nl/Regenboog)
- Spreekbeurten.info is organised by groep 4–5, 6, 7, 8 — [Spreekbeurten.info](https://spreekbeurten.info/)
- Kidsweek writes for 7–12 year olds — [go-kids.nl](https://go-kids.nl/haarlem/opgroeien/kidsweek-is-de-weekkrant-voor-kinderen)

### Inferences
- WikiKids text is roughly suitable for 9–12; for 6–8 year olds an app would still need to simplify (rewrite) retrieved text.
- "Why" coverage of nature/space/history is good; body-topics may be patchy (e.g. "Hart" stub) — coverage must be measured per topic list before relying on it.
- Sensitive topics exist but tone/age-appropriateness was not reviewed by editorial staff; needs own review layer.

### Gaps
- No readability (AVI/CLIB) measurement of WikiKids text was found; would need own analysis.
- No systematic coverage study vs. a list of real children's "why"-questions.

## 3. Licence, terms on scraping/AI/TDM, dumps/APIs, robots.txt

### Takeaway
WikiKids text is **CC BY-SA 3.0** (images per-file), with an open MediaWiki API — reusable for RAG with attribution and share-alike obligations, but its robots.txt disallows all crawlers except Googlebot/Bingbot, so bulk access should go via the API with permission/contact (webmaster@wikikids.nl). Commercial Dutch kids media (Kidsweek, NOS) explicitly block AI crawlers.

### Cited Findings
- WikiKids copyright page: "De teksten op Wikikids worden vrijgegeven onder dezelfde licentie als op Wikipedia, namelijk de CC-BY-SA-3.0 licentie. Afbeeldingen kunnen een andere licentie dragen." — [Wikikids:Auteursrechten](https://wikikids.nl/Wikikids:Auteursrechten)
- Disclaimer: material "Tenzij anders vermeld … beschikbaar gesteld onder CC-BY-SA 3.0 licentie"; aim is that material is "open, vrij van rechten en gratis te gebruiken" for every pupil; WikiKids "modereert deze bijdragen niet" and accepts no liability for errors; notice-and-takedown via webmaster@wikikids.nl (reply within 10 working days) — [Wikikids:Algemeen voorbehoud](https://wikikids.nl/Wikikids:Algemeen_voorbehoud)
- Meta lists WikiKids licence as GFDL + CC BY-SA 3.0 — [Meta list](https://meta.wikimedia.org/wiki/List_of_wikis_for_children). The siteinfo API returns empty rightsinfo (no licence in footer) (live) — [Wikikids API siteinfo](https://wikikids.nl/api.php?action=query&meta=siteinfo&siprop=rightsinfo&format=json)
- No explicit clause on AI training/scraping/TDM in the disclaimer (checked full text, live).
- robots.txt (live, 2026-12-03): `User-agent: googlebot Disallow:` / `User-agent: bingbot Disallow:` / `User-agent: * Disallow: /` — i.e. all other bots, including AI crawlers, are disallowed — [wikikids.nl/robots.txt](https://wikikids.nl/robots.txt)
- MediaWiki API (api.php) is publicly reachable (query, parse, recentchanges, allpages all work, live); Special:Export returns HTTP 200 (live). No public XML dump found. TextExtracts extension not installed (prop=extracts returns empty), so plain text must be derived from wikitext/parse output (live).
- WikiKids policy forbids writing articles with AI (ChatGPT, Gemini, Copilot, Grok) and uploading AI images (decisions April 2023 and Jan 2024) — [Wikikids:AI](https://wikikids.nl/Wikikids:AI)
- Kidsweek robots.txt disallows GPTBot, ChatGPT-User, ClaudeBot, Claude-Web, anthropic-ai, CCBot, Google-Extended, PerplexityBot, cohere-ai, Applebot-Extended, Bytespider, MistralAI-User etc. (live) — [kidsweek.nl/robots.txt](https://www.kidsweek.nl/robots.txt)
- NOS (incl. Jeugdjournaal) robots.txt has separate groups for CCBot, GPTBot, Google-Extended, anthropic-ai, ClaudeBot (live) — [nos.nl/robots.txt](https://nos.nl/robots.txt)
- Spreekbeurten.info: "© 2026 Spreekbeurten.info", no reuse licence; robots.txt has only a generic `User-agent: *` group (live) — [Spreekbeurten.info](https://spreekbeurten.info/)
- Vikidia, Wikimini: CC BY-SA (3.0) per Meta; Klexikon CC BY-SA; KiwiThek not free — [Meta list](https://meta.wikimedia.org/wiki/List_of_wikis_for_children)

### Inferences
- CC BY-SA 3.0 permits RAG use including commercial, but answers that substantially reproduce WikiKids text should carry attribution (title/link) and adaptations may be share-alike; short AI-generated paraphrases are a grey zone — legal check advisable.
- robots.txt `Disallow: /` for all non-search bots signals the operators do not want generic crawling; best practice is to contact Stichting WikiKids (webmaster@wikikids.nl) and use the API politely (or request a dump). A partnership could also fund their 2026 overhaul.
- Note the cultural tension: the community rejects AI-written content; an AI app built on it should be transparent and respectful (attribution, no write-back).

### Gaps
- No statement from Stichting WikiKids on AI/TDM reuse found; Dutch TDM opt-out (Auteurswet art. 15o) status for WikiKids unclear beyond robots.txt.
- Image licences vary per file (not audited).
- Kiddle/DKfindout/Britannica Kids terms not checked in detail (only robots: kiddle has a generic `*` group; dkfindout/britannica kids robots returned no matching lines).

## 4. Known quality issues, vandalism, outdated content, bias — and RAG suitability

### Takeaway
WikiKids is child-written and explicitly unmoderated in a legal sense; it has heavy vandalism-handling infrastructure, uneven quality, typos, stubs and stale articles. Usable as a RAG source only with filtering (length, recency, revision checks), own fact-checking for sensitive topics, and a rewrite step for 6–8 year olds.

### Cited Findings
- Disclaimer: content may be "onvolledig en/of onjuist"; WikiKids "modereert deze bijdragen niet" — [Wikikids:Algemeen voorbehoud](https://wikikids.nl/Wikikids:Algemeen_voorbehoud)
- Project namespace contains 63+ archives of "Blokverzoek" (block requests) plus pages "Blokkeren", "Bewerkingsoorlog", "Beveiligde pagina's", indicating substantial vandalism handling — [Wikikids allpages API](https://wikikids.nl/api.php?action=query&list=allpages&apnamespace=4&aplimit=500&format=json)
- Ongoing "Groot onderhoud" (major maintenance) project active on 2 Dec 2026 and a 2026 overhaul of "structuur en inhoud" — [Wikikids API recentchanges](https://wikikids.nl/api.php?action=query&list=recentchanges&rclimit=5&format=json); [Herziening WikiKids 2026](https://wikikids.nl/Wikikids:Wikiproject/Herziening_WikiKids_2026)
- Example errors/staleness: "Regenboog" last edited 2022 and contains a garbled sentence; "Hart" is a 193-byte page — [Wikikids API page info](https://wikikids.nl/api.php?action=query&prop=info|revisions&rvprop=timestamp&titles=Regenboog|Hart&format=json&formatversion=2)
- Community policy bans AI-written text, citing verifiability and hallucination risk — [Wikikids:AI](https://wikikids.nl/Wikikids:AI)
- WikiKids' founding claim "there is no online encyclopedia for and by children yet" is from its early (Kennisnet-era) English explanation page and is outdated — [Wikikids:English explanation](https://wikikids.nl/Wikikids:English_explanation)

### Inferences (suitability ranking for a Dutch kids' RAG)
1. **WikiKids** — best available Dutch base (size, open licence, API, kid-level language, Dutch/NL context). Requirements: ask permission/inform foundation; ingest via API with revision IDs; filter stubs (<~1–2 KB) and very old/unchecked pages; flag sensitive topics (dood, seksualiteit, oorlog, religie) for human-curated answers; attribute.
2. **nl.wikipedia (adult)** — fallback for facts, CC BY-SA, dumps available, but too difficult; would need simplification (not researched in depth here).
3. **Spreekbeurten.info, Kidsweek, NOS Jeugdjournaal, Klokhuis/Schooltv** — good kid-level material but all rights reserved and/or AI-bot opt-outs; only via licence agreement.
4. **Vikidia/Wikimini/Klexikon/Simple English** — no Dutch; could be translated (CC BY-SA) to fill gaps, with quality review.

### Gaps
- No independent (press/academic) quality evaluation of WikiKids found.
- No data on vandalism rates or revert times; would require analysing recentchanges/revision history.
- No evidence found of bias analysis of WikiKids content.
