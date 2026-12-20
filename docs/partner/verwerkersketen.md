# Verwerkersketen: wie doet wat met welke gegevens

*Sjabloon, versie 0.1, 3 december 2026. Geen juridisch advies. Punten met **[jurist]** (J-nummers) staan in [`jurist-lijst.md`](jurist-lijst.md). Statuslabels: zie [`README.md`](README.md).*

## 1. Kort

Een gezin gebruikt Waarom via de server van de partner. De AI komt **niet** van de partner: de ouder koppelt het eigen AI-account (standaard OpenRouter). De partner draait de server en is verantwoordelijk voor wat daar gebeurt. De stichting levert alleen de software.

```
Tablet van het kind ──► Server van de partner ──► OpenRouter (account van de ouder) ──► modelaanbieder
 (gesprek versleuteld     (filtert, stuurt door,      (doorgifte, nul-opslag gevraagd)      (Claude, GPT, ...)
  opgeslagen, sleutel      vergeet meteen)
  alleen bij het gezin)           │
                                  ├──► e-mailversturing (inloglink, terugvalmelding)
                                  └──► pushdienst van het toestel (Apple/Google/Mozilla), zonder inhoud
Telefoon van de ouder ◄───────────┘
```

## 2. Schakels

| # | Schakel | Wat gaat er heen | Rol (voorstel) | Contract | Status |
|---|---|---|---|---|---|
| 1 | **Ouder** | Toestemming, e-mailadres, bijnaam en leeftijdsgroep van het kind, instellingen | Betrokkene; geeft toestemming namens het kind. Mogelijk huishoudelijke uitzondering voor eigen handelen [jurist J14] | Toestemming + privacyverklaring | UI klaar |
| 2 | **Partner** | Alles wat via de server loopt: vraag van het kind (kortstondig), login, versleutelde AI-sleutel, budget, metadata van meldingen | **Verwerkingsverantwoordelijke** voor ontvangen, filteren, doorsturen, accounts en meldingen [jurist J1] | Eigen privacyverklaring en DPIA | ontwerp |
| 3 | **Hoster** (EU-VPS) | Versleutelde database, serverlogs zonder inhoud, netwerkverkeer | **Verwerker** van de partner | Verwerkersovereenkomst: **partner sluit zelf af** | partner regelt |
| 4 | **Reverse proxy / HTTPS** | Verkeer van tablet en telefoon. Een proxy op eigen server of een CDN | Onderdeel van de partner. Een externe CDN (bijvoorbeeld Cloudflare) kan inhoud lezen: **afgeraden** (*Twee sporen* §2) | Als externe dienst: verwerkersovereenkomst | partner regelt |
| 5 | **E-mailversturing** (SMTP) | E-mailadres van de ouder, tekst van de inloglink, bij hoge ernst een terugvalmelding | **Verwerker** van de partner | Verwerkersovereenkomst met de mailaanbieder. Kies een aanbieder in de EU | partner regelt. Wie de SMTP beheert, kan inloglinks lezen en hoort dus bij de **vertrouwde partij** (DPIA R19). Getest met een SMTP-sink, niet met een echte aanbieder |
| 6 | **Pushdienst van het toestel** (Apple, Google, Mozilla) | Een versleutelde pushmelding zonder gespreksinhoud. De bijnaam van het kind staat nu in de tekst [jurist J13] | Dienst van de toestelmaker; de partner heeft hier geen contract mee | Voorwaarden van de toestelmaker | ontwerp; **[niet getest]** op echte toestellen |
| 7 | **OpenRouter** | De gefilterde vraag, de instructies, eventueel een transcript van een opname (Whisper) [jurist J9], de AI-sleutel van de ouder | **Verwerker van de ouder** (de verwerkersovereenkomst van OpenRouter geldt automatisch voor elke klant) en zelfstandig verantwoordelijke voor account- en factuurgegevens. **Geen contract met de partner** [jurist J1, J3] | Voorwaarden en DPA van OpenRouter, gesloten door de ouder | koppeling ontwerp |
| 8 | **Modelaanbieder** (Anthropic, OpenAI, andere) | Dezelfde inhoud, via OpenRouter | Subverwerker via OpenRouter, of zelfstandig verantwoordelijke als zij bewaren of trainen. Nul-opslag wordt per aanroep gevraagd | Via OpenRouter | ontwerp |
| 8b | **Google Text-to-Speech** (alleen met `WAAROM_GOOGLE_TTS_SLEUTEL`) | De voorleestekst (antwoord na het filter), zonder naam, kind-id of opname. EU-adres (eu-texttospeech.googleapis.com) | **Verwerker van de partner** (sleutel en Google Cloud-account van de partner) | Google Cloud-voorwaarden en DPA, gesloten door de partner [jurist] | gebouwd 2026-12-20; zonder sleutel Nathalie (lokaal) |
| 9 | **Stichting** | Niets | Alleen softwareleverancier [jurist J4] | EUPL-1.2 | gebouwd |

**Doorgifte buiten de EU:** niet vastgesteld. Zie J10. Dit moet de partner navragen vóór de start; de bronnen van dit pakket geven er geen antwoord op.

## 3. De stichting

De stichting wil alleen software zijn: geen verantwoordelijke en geen verwerker. Dat hangt af van wat de software níét doet:

- Geen telemetrie, crashrapporten of phone-home. **[gebouwd]** (M0: de server belt nergens heen; geen domein van de stichting.)
- Geen centrale configuratie. Standaardwaarden (instructies, filter) kan de partner aanpassen of laten staan. De veiligheidskern is wel niet aanpasbaar door ouder of kind; of dat de stichting tot "raamwerkbepaler" maakt (IAB Europe), staat in J4.
- Geen toegang tot draaiende servers, geen support met inlog.
- De webapp komt van de server van de partner, niet van een domein van de stichting. Anders zou de stichting IP-adressen zien.
- De server kan het **openbare versienummer** van de stichting opvragen om te melden dat er een nieuwe versie is. Dat lekt geen kinderdata maar geeft de stichting wel een IP-contact. **[ontwerp]**: in dit pakket staat de check uit (zie `beheerhandleiding.md` §7) tot J4 is beantwoord.
- **Een commerciële hoster mag de software betaald aanbieden** (open source). Dan speelt productaansprakelijkheid anders [jurist J15].

## 4. Hoe de keten partner → OpenRouter wordt gelezen

Dit is de belangrijkste juridische vraag van het partnerspoor. De partner stuurt kinderdata door via het account van de ouder, zonder zelf een overeenkomst met OpenRouter. Er is in de onderzoeksrapporten **geen precedent gevonden** dat dit toelaat of verbiedt.

| Variant | Inhoud | Helderheid | Past bij "partner biedt geen AI aan"? |
|---|---|---|---|
| **1. Fashion ID-lezing** (voorlopig aangehouden) | Partner is verantwoordelijk tot en met het doorsturen. Daarna is de ouder met een eigen contract aan zet (zoals Zapier: "voor de AI geldt uw eigen contract"). Partner informeert hierover en doet een DPIA. | Middel | **Ja** |
| 2. Partner als verwerker van de ouder | OpenRouter als subverwerker | Laag: botst met het eigen doel en filter van de partner en met de huishoudelijke uitzondering van de ouder [jurist J2] | Ja |
| 3. Partner neemt eigen OpenRouter-account | Ouder betaalt aan de partner | Hoog | **Nee**: de partner koopt dan AI in |
| 4. Tablet praat direct met OpenRouter | | Hoog voor de AVG | Ja, maar het filter verhuist naar de tablet en is te omzeilen. **Niet toepassen.** |
| 5. Waarom Thuis | De ouder draait alles zelf | Hoog | Ja |

**Voorstel:** variant 1, vastgelegd in de DPIA (§5) met:

- de Fashion ID-redenering per fase;
- een verwijzing naar de automatisch geldende verwerkersovereenkomst tussen ouder en OpenRouter;
- verplichte nul-opslag-routering en uitgeschakelde logging bij elke aanroep (`zdr: true`, `data_collection: "deny"`, geen terugval naar andere aanbieders) **[ontwerp]**: de adapter is in M1 gebouwd, het afdwingen op de partnerserver wordt getest in M7;
- inloggen via OAuth (geen geplakte sleutels voor de standaardkoppeling), sleutels versleuteld op de server;
- duidelijke informatie aan de ouder dat voor de AI het eigen contract met OpenRouter geldt (zie `privacyverklaring.md` deel A §6);
- de kindermaatregelen die Anthropic en OpenAI van organisaties vragen, volledig ingebouwd.

Wijst de jurist variant 1 af, dan zijn er twee schone uitwegen: **variant 3** of de partner verwijst gezinnen naar **Waarom Thuis**.

## 5. Voorwaarden van AI-aanbieders (samengevat, letterlijk nalezen)

Uit de samenvattingen in *Juridische voorbeelden* §5. **Lees de volledige voorwaarden zelf na.**

- **OpenRouter:** alleen 18+; de accounthouder is verantwoordelijk voor alle gebruik onder zijn sleutels; verboden is "sell or transfer" van toegang. Of het gebruik door de server van een partner daaronder valt, is onduidelijk [jurist J3]. De OAuth-route is bedoeld voor apps die namens de gebruiker werken. Kinderen en apps komen in de voorwaarden niet voor. Of een getekende DPA alleen voor enterprise-klanten is, staat in het rapport als niet geverifieerd, ook al meldt het rapport dat de DPA automatisch geldt.
- **Anthropic:** de richtlijn voor diensten aan minderjarigen is gericht aan organisaties (leeftijdscontrole, moderatie, monitoring, publieke verklaring). Of die geldt voor verkeer via OpenRouter, is niet nagevraagd [jurist J7].
- **OpenAI:** geen sleutels overdragen aan een derde; minderjarigen alleen met toestemming van ouder of voogd. Een rechtstreekse OpenAI-sleutel van een ouder op de server van een partner is een grijs gebied. Daarom is OAuth via OpenRouter de standaard.

**De partner kan koppelingen beperken** (alleen OpenRouter) **[ontwerp]**: acceptatiecriterium M7.

## 6. Wat de partner zelf moet vastleggen

1. De hoster en de mailaanbieder met naam, vestigingsland en verwerkersovereenkomst.
2. Of er een proxy of CDN van een derde tussen zit.
3. Welke AI-koppelingen de partner toestaat.
4. Een contactpersoon voor ouders (verzoeken om inzage of verwijdering) en voor datalekken.
5. Doorgifte buiten de EU (J10).
