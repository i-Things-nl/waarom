# Juridische voorbeelden: partner, account van de ouder en kinderen

*Verkenning, 3 december 2026. Geen juridisch advies. Gebaseerd op onderzoek door drie parallelle onderzoeksagents: rechtspraak en richtsnoeren, bestaande producten met eigen sleutel (BYOK), en toezicht en handhaving. Veel arresten konden niet integraal gelezen worden (EUR-Lex en Curia blokkeerden automatische toegang); zie "Niet geverifieerd".*

## Samenvatting

**De vraag:** een partner (bibliotheek, gemeente) draait de Waarom-server. Die filtert de berichten van kinderen en stuurt ze door naar de AI via het **eigen OpenRouter-account van de ouder**. De partner heeft geen contract met OpenRouter. Wie is dan waarvoor verantwoordelijk, en mag dit?

**Wat de voorbeelden laten zien:**

1. **De partner is vrijwel zeker verwerkingsverantwoordelijke** voor zijn eigen deel: het gezinsaccount, het ontvangen, filteren en doorsturen. Dat volgt uit de lijn van het Europese Hof (Fashion ID, NVSC). Dat de gesprekken niet leesbaar worden opgeslagen, verandert daar niets aan: doorgeven is ook verwerken.
2. **Een zuivere verwerkersrol is moeilijk vol te houden**, omdat de partner zelf het filter, de instructies en het publieke doel bepaalt.
3. **De zwakke plek:** de partner stuurt kinderdata naar OpenRouter zonder eigen verwerkersovereenkomst. De verwerkersovereenkomst die bestaat, loopt tussen **de ouder** en OpenRouter. Er is **geen precedent gevonden** dat deze constructie toelaat, en ook geen dat haar verbiedt.
4. **De huishoudelijke uitzondering helpt de partner niet.** Overweging 18 AVG zegt uitdrukkelijk dat de AVG blijft gelden voor wie de middelen levert voor persoonlijk gebruik.
5. **Bestaande producten met een eigen sleutel** lossen dit op twee manieren op. Óf het programma draait bij de gebruiker zelf en ziet niets (TypingMind, Zed, Home Assistant). Óf het platform blijft gewoon verantwoordelijke of verwerker voor de eigen doorvoer en zegt "voor de AI geldt uw eigen contract met die aanbieder" (Zapier).
6. **Organisaties voor kinderen en onderwijs gebruiken bewust géén sleutel van gebruikers.** Zij sluiten centraal contracten met nul-opslag (MagicSchool, SchoolAI, Khanmigo; in Nederland het SLM Rijk/SURF/SIVON-patroon).

**Conclusie:** de gekozen opzet (de partner biedt geen AI aan, de ouder koppelt de eigen AI) is **juridisch het minst uitgekristalliseerd** van alle varianten. Hij is niet aantoonbaar verboden, maar een partner met een eigen privacyfunctionaris zal er kritische vragen over stellen. **Bij Waarom Thuis speelt dit probleem niet**: daar draait de ouder alles zelf.

---

## 1. Rechtspraak van het Europese Hof

| Zaak | Wat het Hof zei | Wat het betekent voor de partner |
|---|---|---|
| **C-40/17 Fashion ID** (2019) | Een website met een Facebook-knop is samen met Facebook verantwoordelijk, maar **alleen voor het verzamelen en doorsturen**, niet voor wat Facebook daarna doet. | De partner is verantwoordelijk voor de fase "ontvangen, filteren, doorsturen", niet automatisch voor wat OpenRouter of Anthropic daarna doen. Wel moet hij voor zijn eigen fase informeren en een grondslag hebben. |
| **C-683/21 NVSC** (2023, Grote kamer) | Wie een app laat bouwen en meebepaalt wat erin zit, is verantwoordelijke, ook zonder zelf data te zien of een contract te hebben. Een regeling voor gezamenlijke verantwoordelijkheid is een gevolg, geen voorwaarde. | "Wij slaan niets leesbaar op" maakt de partner geen buitenstaander. |
| **C-210/16 Wirtschaftsakademie** en **C-25/17 Jehovan todistajat** | Verantwoordelijkheid kan per fase en in verschillende mate verdeeld zijn. Toegang tot de data is niet nodig. | Bevestigt dat de partner (mede)verantwoordelijk is voor zijn deel. |
| **C-604/22 IAB Europe** (2024) | Wie een standaard of raamwerk oplegt, kan gezamenlijk verantwoordelijke zijn zonder zelf data te zien. | Risico voor **de stichting**: als zij het filter en de instructies dwingend vastlegt, kan zij als "raamwerkbepaler" worden gezien. Daarom: standaardwaarden die de partner kan aanpassen, geen centrale configuratie. |
| **C-492/23 Russmedia** (2025, Grote kamer) | Een marktplaats is samen met de adverteerder verantwoordelijk, ook al is zij "alleen hosting". | Een tussenpartij met invloed op de verwerking komt niet weg met "ik geef alleen door". |
| **C-101/01 Lindqvist**, **C-212/13 Ryneš** | De huishoudelijke uitzondering moet strikt worden uitgelegd. | De ouder valt er voor het eigen handelen mogelijk onder; de partner nooit. |

## 2. Richtsnoeren van de Europese privacytoezichthouders (EDPB)

- **07/2020 (verantwoordelijke en verwerker):**
  - Verantwoordelijkheid kan beperkt zijn tot één fase.
  - Wie besluit een platform van een ander te gebruiken, bepaalt mee de middelen.
  - Een verwerker die eigen doelen nastreeft of zelf essentiële middelen kiest, wordt verantwoordelijke.
  - Een specifiek voorbeeld over "met het account van de gebruiker een derde dienst aanroepen" staat er niet in.
- **08/2020 (targeting op sociale media):** een platform dat gegevens ook voor zichzelf gebruikt, kan geen verwerker zijn. Voor OpenRouter en de modelaanbieders betekent dat: hun rol hangt af van wat ze bewaren of waarop ze trainen.
- **Opinion 28/2024 (AI-modellen):** rollen per geval vaststellen. Wie een model inzet, moet nagaan of het rechtmatig is ontwikkeld.

## 3. Vergelijkbare constructies

- **PSD2-rekeninginformatiediensten** (apps die met jouw bankgegevens inloggen bij je bank): de EDPB behandelt die als **zelfstandig verantwoordelijke** met een eigen overeenkomst met de gebruiker als grondslag. Dat ondersteunt het idee dat een partij die namens de gebruiker inlogt meestal zelf verantwoordelijk is.
- **E-mailprogramma's en BYOK bij software**: geen uitspraak van toezichthouder of rechter gevonden.

## 4. Hoe bestaande producten het regelen

| Product | Hoe | Wat ze zeggen over de AI-aanbieder |
|---|---|---|
| **TypingMind** | Sleutel blijft op het apparaat; het verzoek gaat rechtstreeks van de browser naar de AI | "Data sent to any AI providers is governed by their respective privacy policies." |
| **Zed**, **Msty**, **JetBrains** (BYOK) | Programma op de computer van de gebruiker | De aanbieder verwerkt onder de eigen voorwaarden |
| **Home Assistant** | Lokale software, sleutel van de gebruiker | Geen juridische regeling nodig: er zit geen dienstverlener tussen |
| **Zapier** | Server van het platform, met de eigen sleutel van de klant | "The customer's agreement with that provider governs how the provider handles customer content." Met de sleutel van Zapier is de AI-aanbieder gewoon subverwerker van Zapier. |
| **Raycast**, **Cursor** | Server van het platform | Noemen zichzelf verantwoordelijke of verwerker; over BYOK zeggen ze niets specifieks |
| **Moodle** | De **instelling** zet een eigen sleutel in; elke gebruiker accepteert eenmalig een AI-beleid | De instelling is verantwoordelijke; geen sleutel van de gebruiker |
| **Nextcloud Assistant** | De **beheerder** voert de sleutel in; externe AI staat standaard uit | De instelling beslist |
| **MagicSchool, SchoolAI, Khanmigo** (kinderen/onderwijs) | Eigen centrale contracten, met nul-opslag | Bewust géén sleutel van gebruikers |

**Patroon:** waar een server van een ander ertussen zit, blijft die server verantwoordelijke of verwerker voor de eigen doorvoer. Waar het om kinderen gaat, kiezen aanbieders voor een eigen contract met de AI-aanbieder.

## 5. Wat de contracten van OpenRouter, Anthropic en OpenAI zeggen

**OpenRouter** (voorwaarden 31 augustus 2026, verwerkersovereenkomst 2 december 2026):
- Alleen voor 18+. De klant is verantwoordelijk voor alle activiteit onder zijn sleutels, "whether or not authorized".
- Mag ingebouwd worden in "your own products and services"; de klant is aansprakelijk voor zijn gebruikers.
- **Verboden:** toegang doorverkopen of "sell or transfer". Of het gebruik van de sleutel van de ouder door de server van een partner daaronder valt, is onduidelijk. De OAuth-inlogroute van OpenRouter is wel juist bedoeld voor apps die namens de gebruiker werken.
- De **verwerkersovereenkomst geldt automatisch** voor iedere klant (niet alleen enterprise). Klant = verantwoordelijke, OpenRouter = verwerker. Is de klant zelf verwerker, dan is OpenRouter subverwerker.
- Gevoelige gegevens alleen met nul-opslag-routering en logging uit.
- Geen voorwaarden voor app-ontwikkelaars gevonden. Kinderen, apps en OAuth komen in de contracten niet voor.

**Anthropic** (commerciële voorwaarden):
- De klant mag producten bouwen voor "its own customers and end users", en is verantwoordelijk voor alle activiteit onder het account.
- De voorwaarden zijn "not for consumer use". Een ouder als particuliere klant past daar slecht bij. Via OpenRouter loopt het contract met OpenRouter, maar de modelvoorwaarden van Anthropic gelden wel.
- De richtlijn voor diensten aan minderjarigen is gericht aan organisaties, niet aan ouders.

**OpenAI** (Services Agreement):
- Inloggegevens niet delen tussen meerdere gebruikers; geen API-sleutels kopen, verkopen of overdragen "with a third party" (§3.3(g)).
- Minderjarigen alleen met toestemming van ouder of voogd (§3.3(c)).
- Een partner die de rechtstreekse OpenAI-sleutel van een ouder bewaart, zit hiermee in een grijs gebied. Via OpenRouter met OAuth is dat minder, maar niet getoetst.

## 6. Toezicht en handhaving: wat toezichthouders controleren

| Zaak | Kernverwijten | Les voor Waarom |
|---|---|---|
| **Garante (Italië) – OpenAI**, € 15 mln (2024) | Geen grondslag, te weinig transparantie, datalek niet gemeld, **geen leeftijdscontrole**. *De rechtbank van Rome vernietigde het besluit in maart 2026, maar alleen omdat de Ierse toezichthouder bevoegd was.* | Grondslag en leeftijdsborging zijn het eerste wat wordt gecontroleerd. |
| **Garante – Replika**, € 5 mln (2025) | Geen grondslag, slechte privacyverklaring, "wij sluiten minderjarigen uit" zonder werkende controle | Het ouderaccount moet aantoonbaar werken als poort. |
| **ICO (VK) – Snap My AI** (2023–2024) | DPIA te algemeen, risico's voor tieners niet beoordeeld; afgesloten na een nieuwe DPIA | DPIA **vóór** de start, specifiek voor 6–12 jaar. |
| **AP – TikTok**, € 750.000 (2021) | Privacyverklaring alleen in het Engels | Begrijpelijk Nederlands, voor kind én ouder. |
| **AP – rapportage chatbots** (2025) en oproep (september 2025) | Bots die ontkennen AI te zijn, verslavend ontwerp, slechter Nederlands, geen doorverwijzing bij crisis | Herkenbaar als AI, geen persona, crisisdoorverwijzing. Zit al in het ontwerp. |
| **Concept-leidraad chatbots AP en ACM** (30 november 2026, reageren tot 11 januari 2027) | Herkenbaar, toegankelijk, juiste informatie, route naar een mens, regelmatig testen | Geldt ook voor overheidsorganisaties. Kans om te reageren vanuit kinderperspectief. |
| **FTC (VS) – onderzoek AI-companions** (2025) | Testen op schade bij kinderen, leeftijdsgrenzen, informatie aan ouders, verdienmodel | Geen commerciële prikkels, geen engagement-trucs. |
| **Rechtszaken Character.AI en OpenAI** (VS, 2025–2026) | Rechters behandelen chatbots als **product met ontwerpplichten**; ook een licentiepartner (Google) werd aangesproken | Een partner die Waarom onder eigen naam aanbiedt, loopt reputatie- en mogelijk aansprakelijkheidsrisico. |

**Nederlandse publieke voorbeelden:**
- **SLM Rijk, SURF, SIVON** (DPIA's op Microsoft 365 Copilot en Google Workspace): de afnemende organisatie blijft verantwoordelijke, de leverancier is verwerker, met een centraal onderhandeld contract. Gebruik van data voor eigen doelen door de leverancier gold als hoog risico.
- **SIVON/Kennisnet Toetsingskader AI**: een school die AI-tools aanpast, kan zelf **aanbieder** worden onder de AI Act. Dat geldt ook voor een Waarom-partner die het product onder eigen naam aanbiedt.
- **Estland (AI Leap)**: de uitrol aan leerlingen liep vertraging op omdat een wettelijke grondslag voor het verwerken van gegevens van minderjarigen ontbrak.

**Normenkaders:** de Nederlandse **Code voor Kinderrechten** (10 beginselen, o.a. kinderrechtenimpacttoets, geen profilering, geen economische uitbuiting), de Ierse **Fundamentals** en de Britse **Age Appropriate Design Code**.

---

## 7. Wat betekent dit voor de partner?

**Rolverdeling die het best verdedigbaar is:**

| Partij | Rol | Toelichting |
|---|---|---|
| **Partner** | Verwerkingsverantwoordelijke voor eigen fase | Gezinsaccount, ontvangen, filteren, doorsturen, meldingen |
| **Ouder** | Accounthouder bij OpenRouter; mogelijk huishoudelijke uitzondering voor eigen handelen | Kiest account en model |
| **OpenRouter** | Verwerker van de ouder (eigen DPA); zelfstandig verantwoordelijke voor account- en factuurgegevens | Geen contract met de partner |
| **Anthropic / OpenAI** | Subverwerker via OpenRouter, of zelfstandig verantwoordelijke als ze bewaren of trainen | Nul-opslag maakt het eenvoudiger |
| **Stichting** | Alleen software | Mits standaardwaarden, geen centrale configuratie, geen toegang |

**De open plek blijft:** de partner is verantwoordelijk voor het doorsturen, maar heeft geen verwerkersovereenkomst met de partij waarnaar hij doorstuurt.

### Varianten om de keten helderder te maken

| Variant | Helderheid | Past bij "partner biedt geen AI aan"? |
|---|---|---|
| **1. Fashion ID-lezing**: partner is verantwoordelijke tot en met het doorsturen; daarna is de ouder met eigen contract aan zet (zoals Zapier). Partner informeert hierover en doet een DPIA. | Middel. Verdedigbaar, maar zonder precedent. | **Ja** |
| **2. Partner als verwerker van de ouder**, OpenRouter als subverwerker (de DPA van OpenRouter voorziet hierin) | Laag. Botst met het eigen doel en filter van de partner en met de huishoudelijke uitzondering van de ouder. | Ja |
| **3. Partner neemt een eigen OpenRouter-account**, ouder betaalt de kosten aan de partner | **Hoog.** Patroon van SLM Rijk en SURF. | **Nee**: de partner koopt dan AI in |
| **4. Tablet praat rechtstreeks met OpenRouter**, partner host alleen de app | Hoog voor de AVG | Ja, maar **het filter verhuist naar de tablet** en is te omzeilen (zie eerder rapport) |
| **5. Waarom Thuis** | **Hoog.** De ouder draait alles zelf. | Ja |

**Aanbeveling:** houd voor het partnerspoor **variant 1** aan, en leg die voor aan een jurist en de privacyfunctionaris van de eerste partner. Leg de keuze vast in de DPIA, met:
- de Fashion ID-redenering per fase;
- de verwijzing naar de automatisch geldende verwerkersovereenkomst tussen ouder en OpenRouter;
- verplichte nul-opslag-routering en uitgeschakelde logging bij elke aanroep;
- inloggen via OAuth (geen geplakte sleutels), sleutels versleuteld;
- duidelijke informatie aan de ouder dat voor de AI het eigen contract met OpenRouter geldt;
- de kindermaatregelen die Anthropic en OpenAI van organisaties vragen, toch volledig ingebouwd.

Wijst de jurist variant 1 af, dan zijn er twee schone uitwegen: **variant 3** (in strijd met het huidige besluit) of de partner verwijzen naar **Waarom Thuis**.

### Wat een toezichthouder als eerste zou controleren

1. Een DPIA vóór de start, specifiek voor kinderen van 6–12, plus een kinderrechtenimpacttoets.
2. De rolverdeling op papier, ook de AI Act-rol van de partner.
3. Een grondslag per verwerking. Gerechtvaardigd belang is bij kinderen nauwelijks bruikbaar; denk aan toestemming van de ouder of een publieke taak.
4. Een ouderaccount dat aantoonbaar werkt als poort.
5. Begrijpelijke informatie in het Nederlands, voor kind en ouder.
6. Herkenbaar als AI, geen persona, doorverwijzing bij crisis.
7. Wat er naar de AI-aanbieder gaat, of die bewaart of traint, en waar.
8. Geen verslavend ontwerp, geen profilering, geen commerciële prikkels.
9. Testen en bewaken van schadelijke antwoorden, met incidentonderzoek dat past bij "niets leesbaar opslaan".
10. Welke toezichthouder bevoegd is als een leverancier buiten Nederland zit.

---

## 8. Voor de jurist

1. Is de Fashion ID-lezing (variant 1) houdbaar voor een partner die kinderdata doorstuurt naar een verwerker van de ouder, zonder eigen verwerkersovereenkomst?
2. Kan een partij verwerker zijn van een ouder die zelf onder de huishoudelijke uitzondering valt?
3. Valt het gebruik van de OpenRouter-sleutel van de ouder door de server van een partner onder het verbod op "sell or transfer" in de voorwaarden van OpenRouter?
4. Wordt de stichting gezamenlijk verantwoordelijke (IAB Europe-lijn) als zij standaardinstructies en een filter meelevert?
5. Welke grondslag past voor een bibliotheek of gemeente: publieke taak of toestemming van de ouder?
6. Is de partner "aanbieder" onder de AI Act als hij Waarom onder eigen naam aanbiedt?

## 9. Niet geverifieerd

- Volledige teksten van Fashion ID (behalve r.o. 74), Wirtschaftsakademie, Jehovan todistajat, IAB Europe, Deutsche Wohnen, Russmedia, Lindqvist en Ryneš; alleen persberichten en commentaren gelezen.
- Volledige besluiten van de Garante (OpenAI, Replika) en de ICO (Snap); alleen persberichten.
- De rolbepaling in de PSD2-richtsnoeren (alleen globaal gelezen).
- Citaten uit voorwaarden van BYOK-producten komen uit samengevatte paginaweergaven; letterlijk nakijken vóór gebruik.
- Of OpenRouter aparte voorwaarden voor app-ontwikkelaars heeft (niet gevonden).
- Of Anthropic de richtlijn voor minderjarigen toepast op verkeer via OpenRouter.
- De inhoud van de DPIA's van SLM Rijk, SURF en SIVON (alleen samenvattingen); of er een overheids-DPIA op ChatGPT of Gemini bestaat.
- De afloop van de schikking met Character.AI, de stand van Raine tegen OpenAI, het verzet van Replika.
- Of er precedenten bestaan over e-mailprogramma's of BYOK; niet gevonden betekent niet dat ze er niet zijn.

## Bronnen

**Rechtspraak en richtsnoeren**
- HvJ C-40/17 Fashion ID, persbericht: https://curia.europa.eu/jcms/upload/docs/application/pdf/2019-07/cp190099en.pdf
- HvJ C-683/21 NVSC: https://collab.dpa.gr/wp-content/uploads/2023/12/CJEU-C-683-21_en.pdf
- HvJ C-604/22 IAB Europe (commentaar): https://www.orrick.com/en/Insights/2024/05/CJEU-Issues-Landmark-Adtech-Decision-on-Personal-Data-and-Joint-Control-with-Broad-Implications
- HvJ C-492/23 Russmedia (commentaar): https://www.orrick.com/en/Insights/2025/12/Are-Operators-of-Online-Marketplaces-Responsible-for-User-Content-Under-the-GDPR
- HvJ C-212/13 Ryneš, persbericht: https://curia.europa.eu/jcms/upload/docs/application/pdf/2014-12/cp140175en.pdf
- AVG overweging 18: https://gdpr-info.eu/recitals/no-18/
- EDPB 07/2020: https://www.edpb.europa.eu/system/files/2023-10/EDPB_guidelines_202007_controllerprocessor_final_en.pdf
- EDPB 08/2020: https://www.edpb.europa.eu/system/files/2021-04/edpb_guidelines_082020_on_the_targeting_of_social_media_users_en.pdf
- EDPB Opinion 28/2024: https://www.edpb.europa.eu/system/files/2024-12/edpb_opinion_202428_ai-models_en.pdf
- EDPB 06/2020 PSD2: https://edpb.europa.eu/sites/default/files/files/file1/edpb_guidelines_202006_psd2_afterpublicconsultation_en.pdf

**Producten en contracten**
- TypingMind privacy: https://docs.typingmind.com/security-and-compliance/privacy-policy
- Zapier: https://zapier.com/legal/automation-platform-information
- Zed: https://zed.dev/docs/ai/privacy-and-security
- Raycast: https://www.raycast.com/privacy
- Cursor: https://cursor.com/privacy
- Home Assistant OpenAI: https://www.home-assistant.io/integrations/openai_conversation/
- Moodle AI: https://docs.moodle.org/en/AI_subsystem
- Nextcloud integration_openai: https://github.com/nextcloud/integration_openai
- OpenRouter voorwaarden: https://openrouter.ai/terms
- OpenRouter DPA: https://openrouter.ai/data-processing-agreement
- OpenRouter privacy: https://openrouter.ai/privacy
- OpenRouter OAuth PKCE: https://openrouter.ai/docs/use-cases/oauth-pkce
- Anthropic commerciële voorwaarden: https://www.anthropic.com/legal/commercial-terms
- Anthropic DPA: https://www.anthropic.com/legal/data-processing-addendum
- Anthropic, minderjarigen: https://support.claude.com/en/articles/9307344
- OpenAI Services Agreement: https://openai.com/policies/services-agreement/
- OpenAI DPA: https://openai.com/policies/data-processing-addendum/

**Toezicht en handhaving**
- Garante – OpenAI: https://www.garanteprivacy.it/home/docweb/-/docweb-display/docweb/10085432
- Vernietiging door rechtbank Rome (commentaar): https://www.wsgr.com/en/insights/openai-prevails-in-landmark-italian-ai-and-gdpr-enforcement-case.html
- Garante – Replika: https://www.garanteprivacy.it/home/docweb/-/docweb-display/docweb/10132048
- ICO – Snap My AI: https://ico.org.uk/about-the-ico/media-centre/news-and-blogs/2024/05/ico-warns-organisations-must-not-ignore-data-protection-risks-as-it-concludes-snap-my-ai-chatbot-investigation/
- FTC – AI-companions: https://www.ftc.gov/news-events/news/press-releases/2025/09/ftc-launches-inquiry-ai-chatbots-acting-companions
- AP – TikTok: https://nos.nl/l/2390316
- AP – chatbots 2025: https://nltimes.nl/2025/02/13/dutch-watchdog-warns-ai-chatbots-mental-health-unreliable-harmful
- AP – oproep september 2025: https://nos.nl/l/2581211
- ACM/AP concept-leidraad chatbots: https://www.acm.nl/nl/publicaties/chatbot-moet-klanten-en-burgers-helpen-niet-van-het-kastje-naar-de-muur-sturen
- SIVON Toetsingskader AI: https://vo-raad.nl/nieuws/sivon-publiceert-toetsingskader-ai-voor-onderwijssector
- SURF over Copilot: https://vo-raad.nl/nieuws/surf-raadt-gebruik-van-microsoft-365-copilot-vooralsnog-af-vanwege-privacyrisico-s
- Estland AI Leap: https://news.err.ee/1609641896/how-will-estonia-s-new-ai-initiative-change-schools
- Character.AI-schikking: https://news.bloomberglaw.com/litigation/character-ai-google-agree-to-settle-teen-chatbot-harm-lawsuits
- Code voor Kinderrechten: https://codevoorkinderrechten.waag.org/wp-content/uploads/2021/10/Code-voor-kinderrechten-NL.pdf
- Ierse Fundamentals: https://www.dataprotection.ie/en/dpc-guidance/fundamentals-child-oriented-approach-data-processing
