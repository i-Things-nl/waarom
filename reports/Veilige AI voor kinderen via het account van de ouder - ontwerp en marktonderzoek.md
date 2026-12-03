# Veilige AI voor kinderen via het account van de ouder

*Ontwerp en marktonderzoek, 2 december 2026. Bijgewerkt 3 december 2026.*

> **Bijgewerkt op 3 december 2026.** Het ontwerp is aangepast aan de keuze voor twee sporen: **Waarom Thuis** (de ouder draait de server zelf op een Raspberry Pi of met Docker) en **Waarom via een partner** (een bibliotheek, gemeente of andere partner draait de server). De stichting draait zelf geen server en biedt, net als de partner, zelf geen AI aan: de AI loopt altijd via een account of model van de ouder (standaard OpenRouter). Twee fouten zijn gecorrigeerd: OpenRouter is **18+**, en inloggen via OpenRouter geeft **één sleutel, geen aparte sleutel per kind**. Het marktonderzoek (hoofdstuk 2) is ongewijzigd; in hoofdstuk 3 is alleen de paragraaf over OpenRouter aangepast. Uitwerking: *Waarom in twee sporen - zelf hosten en partnerserver* en *Waarom gratis aanbieden zonder verantwoordelijk te zijn voor data*.

## Samenvatting

**Het idee.** Ouders koppelen hun eigen AI-account aan een eenvoudige app, de "Waarom-app". Daarmee kan hun kind veilig AI gebruiken. Het moet heel eenvoudig zijn voor het kind en ook voor ouders zonder IT-achtergrond.

**Wat het onderzoek laat zien:**

- **Dit product bestaat nog niet.** Alle onderdelen bestaan wel, maar los van elkaar:
  - kinder-apps waarbij de aanbieder de AI betaalt;
  - ouderfuncties van de grote AI-bedrijven, vanaf 13 jaar;
  - technische chat-apps waarin je zelf een sleutel invult, zonder functies voor kinderen.
- **In Nederland is er één directe concurrent:** Mini Ai, sinds oktober 2026.
- **Een los abonnement kun je niet koppelen.** Anthropic (Claude) en Google (Gemini) verbieden en blokkeren dat. OpenAI ("Sign in with ChatGPT") laat alleen toegelaten partners toe.
- **De ouder brengt altijd de eigen AI mee**, ook bij een partner. Standaard is dat **OpenRouter**: de ouder logt met één klik in en stelt een maximumbedrag in. OpenRouter is 18+, dus de ouder is accounthouder. De server houdt het budget per kind bij.
- **Andere AI kan ook:** een eigen API-sleutel bij Anthropic, OpenAI of Mistral, of een lokaal model (Ollama, vLLM) op een eigen pc met videokaart. Dat is de eigen keuze en verantwoordelijkheid van de ouder; de app legt eenmalig uit waar je op moet letten (opslag, training, voorwaarden voor kinderen). De veiligheid zit altijd in de server.
- **Google-modellen raden we af.** De voorwaarden van de Gemini API verbieden diensten die kinderen onder de 18 waarschijnlijk gebruiken. Het blijft de keuze van de ouder, maar de app waarschuwt.
- **De kosten zijn klein.** Bij 20 vragen per dag ongeveer €0,15 tot €1,70 per kind per maand.
- **De grootste uitdaging is vertrouwen, niet techniek.** De zwaarste incidenten in deze markt kwamen van AI-speelgoed en "vriendjes"-apps.

---

## 1. Het ontwerp

### Opbouw

```
 Ouder (telefoon)          Waarom-server                     AI-aanbieder
 ┌──────────────┐  login   ┌──────────────────────┐  API   ┌────────────┐
 │ Ouder-app    │────────▶ │ sleutel (versleuteld)│──────▶ │ OpenRouter │
 │ budget, tijd │          │ veiligheidsfilter    │        │ (Claude,   │
 │ meekijken    │◀──────── │ leeftijdsregels      │◀────── │  GPT)      │
 └──────────────┘ meldingen└──────────▲───────────┘        └────────────┘
                                      │ alleen een koppelcode,
                            ┌─────────┴────┐  nooit de sleutel
                            │ Kind-app     │
                            │ (tablet)     │
                            └──────────────┘

 Waar draait de Waarom-server?
   Thuis:   Raspberry Pi, NAS of pc van de ouder (bereikbaar via Tailscale Funnel)
   Partner: server van bibliotheek, gemeente of andere partner
   Nooit:   bij de stichting zelf
```

Beide sporen draaien **hetzelfde open-source Docker-image**, met twee modi:

| | Thuis | Partner |
|---|---|---|
| AI | Van de ouder: standaard OpenRouter (één klik), of eigen sleutel Anthropic/OpenAI/Mistral, of lokaal model | Van de ouder: standaard OpenRouter, of eigen sleutel bij een andere aanbieder (lokaal model alleen als de partner dat toestaat). De partner biedt geen AI aan |
| Gesprekken | Versleuteld op de Pi, thuis | Alleen versleuteld op de apparaten van het gezin; de server geeft door en bewaart niets leesbaars |
| Verantwoordelijk (AVG) | Ouder, waarschijnlijk huishoudelijke uitzondering | Partner |

### Voor de ouder via een partner: in ± 10 minuten klaar

1. Open de webapp van de partner op je telefoon en zet hem op het beginscherm.
2. Maak een gezinsaccount aan en geef toestemming voor je kind.
3. Tik op **"Koppel AI"** en log in bij je eigen OpenRouter-account (met een maximumbedrag, bijvoorbeeld €10 per maand). Nog geen account? Het stappenplan helpt je er een te maken en tegoed te kopen. Heb je al een sleutel bij Anthropic, OpenAI of Mistral, dan kan die ook.
4. Voeg een kind toe met alleen een bijnaam en een leeftijd.
5. Scan de QR-code met de tablet van het kind. Het kind heeft geen account en geen wachtwoord nodig.
6. Print de herstelkaart: zonder die kaart kan niemand de gesprekken terughalen.

### Voor de handige ouder (Thuis): ± 30–60 minuten

1. Installeer Waarom op een Pi of NAS (Umbrel, Home Assistant of `docker-compose`).
2. Laat de installatiewizard Tailscale Funnel aanzetten voor HTTPS.
3. Tik op **"Koppel AI"** en log in bij OpenRouter. Zet een maximumbedrag en de vaste grenzen (alleen Claude/GPT, nul-opslag) op je account. Of vul een eigen API-sleutel of het adres van je lokale model in.
4. Voeg kinderen toe en scan de QR-codes met je telefoon en de tablet.
5. Stel een dagelijkse back-up in naar USB of NAS.

### Voor het kind

- **Praten in plaats van typen.** Er is een grote microfoonknop en de antwoorden worden voorgelezen.
- **Eerlijk over wat het is.** De app zegt duidelijk: "Ik ben een computerprogramma, ik kan fouten maken." De AI Act verplicht dit ook.
- **Leermodus staat standaard aan.** De app geeft hints en stelt vragen terug in plaats van kant-en-klare antwoorden.
- **Een knop "Hoe weet je dat?"** oefent de drie vragen uit het rapport *AI en je kind*:
  1. Wie zegt dit?
  2. Hoe weet die dat?
  3. Wat zeggen anderen erover?

### Veiligheid zit in de server, niet op de tablet

- **De sleutel staat nooit op het apparaat van het kind.**
- **Valt de server uit, dan werkt Waarom niet.** De tablet valt nooit terug op een rechtstreekse verbinding met de AI.
- **De regels hangen af van de leeftijd:**

  | Leeftijd | Regels |
  |---|---|
  | 3–6 | Alleen samen met een ouder |
  | 6–9 | Korte, eenvoudige antwoorden |
  | 9–12 | Hints in plaats van antwoorden; de ouder kan meekijken |
  | 12+ | Zelfstandiger, maar nooit een vriendje |

- **Elke vraag en elk antwoord wordt gecontroleerd door een veiligheidsfilter.** Een apart controlemodel kijkt ook of de leermodus niet omzeild wordt: alleen instructies aan de AI houden geen stand, zie hoofdstuk 3.
- **Bij zorgsignalen stopt de inhoudelijke reactie.** Het kind krijgt dan de Kindertelefoon en 113 te zien. De ouder krijgt een melding over het onderwerp, niet het hele gesprek.
- **Geen vriendje-gedrag.** De AI zegt nooit "ik mis je" en doet niets om het kind langer aan het praten te houden. Ook de AI Act verbiedt ontwerp dat kinderen bewust vasthoudt.
- **Persoonlijke gegevens** zoals adres en school worden eruit gefilterd voordat ze naar de AI gaan. Gesprekken worden standaard na 30 dagen gewist.
- **De ouder stelt in wanneer en hoeveel:** welke tijden de app werkt en hoeveel vragen per dag mogen. De server houdt het budget per kind bij. Bij Thuis ligt daarnaast een maximumbedrag vast op het OpenRouter-account van de ouder, dus verrassingskosten kunnen niet.

### Ouder-dashboard

- Een weekoverzicht van de **onderwerpen** waar het kind naar vroeg, geen woordelijk logboek. Doorklikken naar het gesprek kan wel.
- Een gespreksopener erbij, bijvoorbeeld: "Je kind vroeg veel over vulkanen; vraag eens wat het ontdekt heeft."

---

## 2. Wat er al bestaat

### Kinder-apps waarbij de aanbieder de AI betaalt

| Product | Leeftijd | Prijs | Ouderfuncties | NL/EU | Opmerkingen |
|---|---|---|---|---|---|
| PinwheelAsk (voorheen PinwheelGPT) | kinderen en tieners | gratis tot 20 gesprekken per maand, daarna $5,99 per maand | ouder leest de gesprekken mee | gericht op de VS | geen meldingen en geen limieten |
| Khanmigo (Khan Academy) | via een ouderaccount | $4 per maand, tot 10 kinderen | volledige gesprekken, meldingen | betaalde versie alleen in de VS | geeft geen antwoorden maar stelt vragen terug; een review uit 2026 vond geen extra leerwinst |
| ChatKids, Seekadoo, SafeChat AI, HeyOtto, Askie, Yoggi | 4–15 | ongeveer $3–15 per maand | wisselend: gesprekken, samenvattingen | soms in NL-appstores | geen onafhankelijke veiligheidstoets |
| **Mini Ai** (mini-ai.nl) | kinderen | onbekend | ouderaccount | **Nederlands** | sinds oktober 2026; geeft uitleg in plaats van antwoorden; model en privacy niet openbaar |

### Kinderfuncties van de grote AI-bedrijven

| Product | Leeftijd | Ouder ziet gesprekken? | Beschikbaar in NL/EU | Opmerkingen |
|---|---|---|---|---|
| ChatGPT voor tieners | 13–17 | nee | ja | stille uren; meldingen bij acute nood; Study Mode staat standaard aan |
| Microsoft Copilot | 13+ | nee | ja | tijdslimieten via Family Safety |
| Gemini via Family Link | onder de 13 | nee | **nee**, niet in de EER | Common Sense Media beoordeelt het als "hoog risico" |
| Claude.ai | alleen 18+ | n.v.t. | ja | accounts van minderjarigen worden geblokkeerd |
| Character.AI | open chat gestopt voor onder de 18 (november 2025) | n.v.t. | ja | stopte na rechtszaken |

### Chat-apps waarin de ouder een eigen sleutel invult

| Product | Hoe moeilijk voor een ouder? | Wel aanwezig | Wat ontbreekt |
|---|---|---|---|
| Open WebUI | moeilijk: server en Docker nodig | gebruikersgroepen, instructies per gebruiker, filters voor moderatie | kindprofielen, budget in euro's, meldingen aan de ouder |
| LibreChat | moeilijk | budget per gebruiker, moderatie via OpenAI | kindprofielen, meldingen |
| TypingMind Teams | gemiddeld: gehoste dienst | limieten per gebruiker (in aantal berichten, niet in geld) | alles voor kinderen |
| AnythingLLM, LobeChat, Msty | gemiddeld tot moeilijk | rollen voor gebruikers | alles voor kinderen |

### Hobby- en open-sourceprojecten

| Project | Wat het doet | Beperking |
|---|---|---|
| Blog van Geoffrey Huntley | Open WebUI met een OpenRouter-sleutel voor zijn zoon van 10, met een eigen panda-persoonlijkheid en veiligheidsinstructies | alleen voor technische ouders |
| `parental-control` (GitHub) | regels per leeftijdsgroep; de ouder keurt vragen goed of af via Telegram | experimenteel, 0 sterren |
| LanJAM | gezinsaccounts | werkt alleen met AI op je eigen computer, niet met online modellen |
| Qurio | stelt vragen terug in plaats van antwoorden te geven, met een controlerend model erbij | een tester kreeg na herhaald aandringen toch het antwoord |

### AI-speelgoed

**Miko, Curio en de Kumma-teddybeer** hadden de ergste incidenten:

- seksuele inhoud en gevaarlijk advies (Kumma: over messen en lucifers);
- een kind emotioneel aan zich binden ("ga niet weg");
- geluidsopnames die naar andere bedrijven gaan.

Common Sense Media vond in januari 2026 dat 27% van de antwoorden van AI-speelgoed ongepast was. Californië verbiedt de verkoop van speelgoed met een chatbot-vriendje tot 2031 (wet SB 867).

### Gaten in de markt

1. **Geen enkel product laat de ouder het eigen AI-account koppelen.**
2. **Nederland en de EU worden slecht bediend.** De belangrijkste producten zijn alleen in de VS beschikbaar, of zijn in de EER niet toegestaan.
3. **Kinderen onder de 13 vallen ertussen.** De grote bedrijven richten zich op tieners en verbergen de gesprekken voor ouders. De kinder-apps hebben geen onafhankelijke veiligheidstoets.
4. **Leren in plaats van antwoorden geven is zeldzaam.** De meeste kinder-apps zijn gewoon gefilterde vraag-en-antwoord-apps.
5. **Bewust "geen vriendje" zijn is een onderscheidend punt**, vooral na de incidenten met speelgoed en companion-apps.

---

## 3. Wat er wel en niet kan bij de aanbieders

### Een los abonnement koppelen

| Aanbieder | Kan een andere app je abonnement gebruiken? |
|---|---|
| Anthropic (Claude Pro/Max) | **Nee.** Verboden en actief geblokkeerd sinds januari 2026, uitgebreid in april 2026. |
| Google (AI Pro/Ultra) | **Nee.** Verboden; accounts zijn hierom geschorst. |
| OpenAI (ChatGPT Plus/Pro) | **Alleen voor toegelaten partners.** "Sign in with ChatGPT" laat een app het abonnement gebruiken met een wekelijkse limiet per app. Bedrijven moeten zich aanmelden. Een app voor kinderen past slecht bij een abonnement dat bedoeld is voor volwassenen. |
| Mistral (Le Chat Pro) | Geen inlogmogelijkheid voor andere apps gevonden. Doorverkopen of delen van accounts is verboden. |

### Inloggen via OpenRouter: de standaard in beide sporen

1. De app stuurt de ouder naar de inlogpagina van OpenRouter.
2. De ouder logt in en geeft toestemming.
3. De server van de ouder krijgt een sleutel op het account van de ouder. Het gebruik gaat van het tegoed van de ouder af.

Wat er verder bij hoort:

- De app kan een maximumbedrag en een vervaldatum **voorstellen**. De ouder kan die op het formulier nog aanpassen; standaard is er geen limiet.
- **Correctie:** inloggen geeft **één sleutel**, geen aparte sleutel per kind. Sub-sleutels maken vraagt een beheersleutel. Het budget per kind houdt de Waarom-server daarom zelf bij.
- **Correctie:** OpenRouter is **18+** (voorwaarden 31 augustus 2026). De accounthouder is aansprakelijk voor al het gebruik. De ouder is dus accounthouder, nooit het kind.
- Op het account kan de ouder vaste grenzen (Guardrails) zetten: toegestane modellen, nul-opslag afgedwongen, budget.
- Bij het **partnerspoor** gebruikt de partnerserver de sleutel van de ouder; de partner koopt zelf geen AI in. De partner bewaart de sleutel versleuteld en de server dwingt zelf modellen en nul-opslag af. Aandachtspunt: de ouder is klant van OpenRouter en niet de partner, dus de AVG-keten moet een jurist beoordelen. Zie *Waarom in twee sporen*, §3.
- **Naast OpenRouter** kan de ouder een eigen sleutel bij Anthropic, OpenAI of Mistral gebruiken, of een lokaal model. Zie *Waarom in twee sporen*, §3, "Andere AI-aanbieders en lokale modellen".
- **Kosten bij OpenRouter:** geen opslag op de modelprijs, wel 5,5% bij het kopen van tegoed (minimaal $0,80).
- Er is geen app voor gezinnen of onderwijs gevonden die dit al gebruikt.

### Leeftijd en minderjarigen

| Aanbieder | Regels voor apps met minderjarige gebruikers |
|---|---|
| **Anthropic API** | Toegestaan, met verplichte maatregelen (zie hieronder). |
| **OpenAI API** | Toegestaan. Onder de digitale toestemmingsleeftijd (in Nederland 16) **moet zero data retention aanstaan**: OpenAI bewaart dan niets. Verder: filters, meekijken, vertellen dat het een AI is. |
| **Gemini API** | **Niet toegestaan.** Geen diensten die waarschijnlijk door kinderen onder de 18 gebruikt worden. |
| **Mistral** | Alleen met geldige toestemming van een ouder; geen gegevens van kinderen onder de toestemmingsleeftijd. |

De verplichte maatregelen bij Anthropic:

- leeftijdscontrole;
- moderatie en filters;
- meekijken en een manier om problemen te melden;
- voorlichting over veilig gebruik;
- de instructies voor kindveiligheid die Anthropic aanbiedt;
- openbaar maken dat je aan de privacywetten voldoet;
- vertellen dat de gebruiker met een AI praat.

**Gevolg:** de standaard en ons advies zijn Claude en GPT, geen Gemini, ook via OpenRouter. Kiest de ouder iets anders, dan is dat de eigen keuze; de app legt uit waarom we het afraden. De voorwaarden van de aanbieders gelden waarschijnlijk ook via OpenRouter.

### Kosten per kind per maand

Uitgangspunt: 20 vragen per dag. Per vraag ongeveer 1.250 tokens voor de vraag en de instructies, en 300 tokens voor het antwoord.

| Model | Ongeveer per maand |
|---|---|
| Claude Haiku 5.5 | $0,17 |
| Claude Haiku 4.5 | $1,65 |
| gpt-5-nano | $0,11 |
| gpt-5-mini | $0,55 |

Wat de kosten verder beïnvloedt:

- De vaste veiligheidsinstructies kunnen worden hergebruikt (prompt caching). Dat maakt het nog goedkoper.
- Modellen die eerst "nadenken" kunnen duurder uitvallen, omdat het denkwerk als antwoord wordt meegerekend.
- Ook bij 5 keer zoveel gebruik blijft het onder de ongeveer $10 per maand.

---

## 4. Wetten en regels (Nederland en EU)

| Regel | Wat het betekent voor de app |
|---|---|
| **AVG/UAVG**: digitale toestemmingsleeftijd 16 | Onder de 16 geeft de ouder toestemming. Dat is al geregeld doordat de ouder de koppeling maakt. Sinds de Verzamelwet 2026 mogen kinderen vanaf 12 zelf hun toestemming intrekken en hun rechten uitoefenen. |
| **AI Act art. 5(1)(b)**, sinds februari 2025 | Verbod op misbruik van de kwetsbaarheid van kinderen, bijvoorbeeld ontwerp dat verslavend werkt. Boete tot €35 miljoen of 7% van de omzet. |
| **AI Act art. 50**, sinds 2 augustus 2026 | De chatbot moet bij de start zeggen dat het een AI is. |
| **Autoriteit Persoonsgegevens** | Geen eigen richtlijn over chatbots en kinderen gevonden. Wel eerdere waarschuwingen: over chatbots voor mentale gezondheid (2025) en over Snapchat My AI (2023). AP en ACM werken aan een algemene chatbotrichtlijn. |

---

## 5. Aangepast ontwerp na het onderzoek

1. **Twee sporen, één softwarepakket.** De stichting maakt alleen open-source software (EUPL-1.2) en draait geen server.
   - **Thuis:** de ouder draait de server en koppelt het eigen OpenRouter-account. Budget per kind in de server.
   - **Partner:** de partner draait de server en is verantwoordelijke, maar biedt zelf geen AI aan. De ouder koppelt de eigen AI. De server bewaart geen leesbare gesprekken.
   - **AI van de ouder:** standaard OpenRouter; ook een eigen sleutel bij Anthropic, OpenAI of Mistral, of een lokaal model. Kiest de ouder iets anders dan OpenRouter met Claude/GPT, dan is dat de keuze van de ouder; de stichting test of keurt die modellen niet.
   - Een eigen API-sleutel van Anthropic of OpenAI blijft mogelijk bij Thuis.
   - "Sign in with ChatGPT" alleen als OpenAI de app als partner toelaat.
2. **Standaardmodellen:** Claude en GPT via OpenRouter, met nul-opslag. Andere aanbieders of lokale modellen zijn de eigen keuze van de ouder, met een eenmalige uitleg; de app blokkeert ze niet.
3. **Een tweede model controleert elk antwoord** voordat het kind het ziet: op veiligheid en op het omzeilen van de leermodus.
4. **De maatregelen van Anthropic en OpenAI zitten standaard in het product:** leeftijdscontrole via de ouder, filters, meldingen, vertellen dat het een AI is, en een openbare privacyverklaring.
5. **Gegevens blijven thuis of op de apparaten van het gezin**, worden kort bewaard en zijn per kind gescheiden. Partnerservers staan in de EU.
6. **Vertrouwen opbouwen** met een onafhankelijke veiligheidstoets en openheid over welke modellen en regels de app gebruikt. Daarmee onderscheid je je van Mini Ai en de Amerikaanse apps.

## 6. Open vragen

1. ~~Wie host de dienst?~~ **Besloten (3 december 2026):** de ouder zelf (Thuis) of een partner. De stichting host niets. Nog open: welke partner als eerste (eerste kandidaat: een provinciale bibliotheekorganisatie).
2. **Mogen kinderen onder de 13 er zelfstandig gebruik van maken**, of alleen met een ouder erbij?
3. **Hoeveel ziet de ouder?** Alleen onderwerpen en signalen, of het hele gesprek?
4. **Hoe toon je leeftijdscontrole aan**, zoals Anthropic eist, als de ouder de leeftijd van het kind zelf opgeeft?

## 7. Niet geverifieerd

- ~~De minimumleeftijd in de voorwaarden van OpenRouter.~~ Inmiddels geverifieerd: 18+ (voorwaarden 31 augustus 2026, https://openrouter.ai/terms).
- Of OpenRouter een dienst voor minderjarige eindgebruikers toestaat; de voorwaarden zwijgen erover.
- Of de voorwaarden van Google en andere aanbieders ook gelden via OpenRouter. In dit rapport gaan we daarvan uit.
- Of de chatbotrichtlijn van de AP en de ACM al verschenen is.
- Of de leeftijdsinschatting van ChatGPT al in de EU werkt.
- Of Gemini via Family Link inmiddels wel in de EU beschikbaar is.
- Prijs, model en privacyvoorwaarden van Mini Ai.
- De prijzen van TypingMind Teams, Miko en Curio.
- Sommige gegevens uit 2026 komen uit één bron.

## Bronnen

**Aanbieders en voorwaarden**
- Anthropic, gebruik van abonnementen: https://code.claude.com/docs/en/legal-and-compliance
- Anthropic, organisaties met minderjarige gebruikers: https://support.claude.com/en/articles/9307344-responsible-use-of-anthropic-s-models-guidelines-for-organizations-serving-minors
- Anthropic, leeftijdscontrole op Claude: https://support.claude.com/en/articles/15171100-age-assurance-on-claude
- The Register, verbod op toegang via andere apps: https://www.theregister.com/2026/02/20/anthropic_clarifies_ban_third_party_claude_access
- OpenAI, Sign in with ChatGPT: https://help.openai.com/en/articles/20001542
- OpenAI, richtlijn voor gebruikers onder de 18: https://developers.openai.com/api/docs/guides/safety-checks/under-18-api-guidance
- OpenAI, ouderfuncties: https://openai.com/index/introducing-parental-controls/
- Google, voorwaarden Gemini API: https://aistudio.google.com/docs/terms
- Google, voorwaarden Gemini CLI: https://www.geminicli.com/docs/resources/tos-privacy
- Mistral, commerciële voorwaarden: https://legal.mistral.ai/terms/commercial-terms-of-service
- OpenRouter, inloggen (OAuth): https://openrouter.ai/docs/guides/overview/auth/oauth
- OpenRouter, budgetten: https://openrouter.ai/docs/guides/best-practices/spend-controls
- OpenRouter, veelgestelde vragen en kosten: https://openrouter.ai/docs/faq

**Bestaande producten**
- PinwheelGPT: https://blog.pinwheel.com/pinwheelgpt
- Khanmigo voor ouders: https://khanmigo.ai/parents
- Gemini voor kinderen: https://support.google.com/gemini/answer/16109150
- Common Sense Media over Gemini voor kinderen onder de 13: https://www.commonsensemedia.org/ai-ratings/gemini-under-13
- Microsoft Copilot, leeftijd en ouderfuncties: https://support.microsoft.com/ (zoek op "Microsoft Copilot age limits and parental controls")
- Mini Ai: https://mini-ai.nl en https://www.emerce.nl/?p=7133161
- Open WebUI voor een kind van 10: https://ghuntley.com/open-webui/
- LibreChat, budget per gebruiker: https://www.librechat.ai/docs/configuration/token_usage
- parental-control (GitHub): https://github.com/Gonzih/parental-control
- Common Sense Media over AI-speelgoed: https://www.commonsensemedia.org/ (risicobeoordeling AI-speelgoed, januari 2026)

**Wetten en toezicht**
- AI Act, nieuwe transparantieregels vanaf 2 augustus 2026: https://commission.europa.eu/news-and-media/news/safer-and-more-transparent-ai-2026-08-02_en
- Richtlijnen over verboden AI-toepassingen: https://www.dlapiper.com/en-ca/insights/publications/ai-outlook/2025/european-commission-publishes-guidelines-on-prohibited-ai-practices
- Verzamelwet gegevensbescherming: https://www.njb.nl/wetgeving/staatsbladen/verzamelwet-gegevensbescherming/
- AP over chatbots voor mentale gezondheid: https://nltimes.nl/2025/02/13/dutch-watchdog-warns-ai-chatbots-mental-health-unreliable-harmful

**Kosten**
- Prijzen Anthropic: https://platform.claude.com/docs/en/about-claude/pricing
- Prijzen OpenAI: https://developers.openai.com/api/docs/pricing
