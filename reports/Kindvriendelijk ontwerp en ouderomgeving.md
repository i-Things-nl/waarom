# Kindvriendelijk ontwerp en ouderomgeving

*Onderzoek, 3 december 2026. Geen juridisch advies: punten met **[jurist]** moeten getoetst worden.*

*Bouwt voort op* Veilige AI voor kinderen via het account van de ouder *en* Waarom in twee sporen. *Uitgevoerd met drie parallelle onderzoeksagents: (1) ontwerpprincipes voor kinderen, (2) bestaande producten en spraaktechniek, (3) ouderomgeving en backend. De volledige notities met een bron per bewering en een label voor hoe stevig die is, staan in* `research_notes/Kindvriendelijk ontwerp en ouderomgeving/`.

## Samenvatting

**Kind-app: groot, gesproken, rustig en eerlijk.**
- **Tikdoelen** van minimaal 2×2 cm, op een tablet ongeveer 112 px. De microfoonknop is nog veel groter en staat in het midden van het scherm.
- **Alleen tikken.** Geen vasthouden, slepen of vegen.
- **Te bedienen zonder lezen** voor 3–6 jaar.
- **Vier duidelijke toestanden:** klaar, luistert, denkt na, praat.
- **"Ik hoorde: …"** met Ja/Nee voordat de vraag naar de AI gaat. Spraakherkenning maakt bij kinderen veel fouten (zie §2).
- **Stoppen met een afgesproken vragenbudget** in plaats van een harde blokkade of afteltimer.
- **Geen mascotte met gezicht en naam.** Geen streaks of beloningen en geen "nog een vraag?".

**Spraak: opnemen in de browser, herkennen en voorlezen via de server.**
- **De ingebouwde spraakherkenning van de browser werkt niet** in een iPad-app op het beginscherm.
- **Spraakherkenning (STT)** loopt daarom via OpenRouter (Whisper) met dezelfde sleutel van de ouder, voor ongeveer € 0,03 per kind per maand.
- **Voorlezen (TTS)** gebeurt lokaal met Piper (gratis, de Nederlandse stemmen zijn matig). Een betaalde, mooiere stem kost ongeveer € 4–5 per kind per maand.

**Ouderomgeving: minder meelezen, beter melden.**
- **De markt is weggegaan van volledige gesprekken tonen.** OpenAI, Character.AI en Meta tonen ouders alleen onderwerpen, tijd of meldingen.
- **Ons voorstel hangt af van de leeftijd:**
  - 3–5: hele gesprekken;
  - 6–8: samenvatting, en het hele gesprek alleen als het kind dat ziet;
  - 9–12: onderwerpen, plus een privéhoekje waarover de ouder alleen een zorgmelding krijgt.
- **Het kind ziet altijd wat de ouder kan zien.** De Code voor Kinderrechten en de ICO-code vragen dat.

**Backend: één eenvoudig datamodel voor beide sporen.**
- **Inloggen** met een passkey; een magic link is de terugvaloptie.
- **Meerdere ouders per gezin.** Bij een conflict in de instellingen geldt de strengste.
- **Het kindapparaat** wordt gekoppeld met een QR-code die kort geldig is, en daarna met een apparaattoken dat de ouder kan intrekken.
- **In het partnerspoor** bewaart de server alleen meldingslabels en versleutelde samenvattingen. De gesprekken staan versleuteld met een gezinssleutel op de gezinsapparaten.

**Grootste onzekerheden:**
- **Spraakherkenning bij Nederlandse kinderen van 3–6 jaar.** Er zijn geen cijfers.
- **Passkeys in een geïnstalleerde PWA.** Niet bevestigd.
- **Zorgmeldingen en vertrouwelijke hulp.** Hoe een melding aan de ouder zich verhoudt tot vertrouwelijke hulp voor het kind (Kindertelefoon). Voorleggen aan de Kindertelefoon of 113.

---

## 1. De kind-app

### Wat verandert per leeftijd

| | 3–6 (samen met ouder) | 6–9 | 9–12 |
|---|---|---|---|
| Lezen | Niet nodig: alles met concrete iconen en gesproken uitleg | Icoon + label van 1–2 woorden | Tekst, met voorlezen |
| Letter (afgeleid, niet getest) | n.v.t. | ≥ 24 px | ≥ 20 px |
| Invoer | Alleen spraak | Spraak; typen optioneel | Spraak of typen |
| Antwoord | Kort, voorgelezen, met een **tip voor de ouder** | Kort, voorgelezen, ondertiteld | Hints en terugvragen (leermodus) |
| Scherm | Twee mensen op één scherm | Eén kind | Eén kind |

**Lettertype:** speciale dyslexielettertypes (OpenDyslexic, Dyslexie) helpen aantoonbaar níét. Wat wel enig effect heeft is extra letter- en woordafstand; bied dat aan als instelling. *(stevig)*

### Bediening

- **Tikdoelen:** NN/g adviseert voor kinderen onder 9 jaar minimaal 2×2 cm, vier keer de norm voor volwassenen. Op een tablet is dat ongeveer 104–125 CSS-px. Neem **≥ 112 px** met 16–24 px ruimte ertussen. *(stevig voor 2×2 cm, de omrekening is eigen)*
- **De microfoonknop:** groot, in het midden, niet aan de onderrand. Kinderen raken onderranden per ongeluk aan of grijpen er de tablet vast.
- **Alleen tikken.** Geen vasthouden-om-te-praten, geen precies slepen, geen acties met twee handen.
- **Navigatie** is maximaal één laag diep. Er is één hoofdscherm, plus "Wat ziet mijn ouder?" en "Klaar".

### Praten met de app

1. **Tik om te praten.** De app stopt vanzelf na 1,5–2 seconden stilte, en het kind kan ook nog een keer tikken. Er wordt nooit altijd geluisterd.
2. **Vier toestanden**, te onderscheiden aan vorm en beweging, niet alleen aan kleur:
   - **klaar**: rustig symbool;
   - **luistert**: golf die met het geluid meebeweegt, en een vast microfoonicoon zolang de microfoon aan staat;
   - **denkt na**: langzaam draaiende of pulserende vorm;
   - **praat**: symbool beweegt met de stem.
3. **"Ik hoorde: …"** met grote Ja/Nee-knoppen. Bij Nee: "Zeg het nog eens."
4. **Gaat het mis, dan herstelt de app het als in een gewoon gesprek, zonder foutmelding.** Kleuters herhalen zich in 79% van de gevallen uit zichzelf; de app vraagt dus gewoon opnieuw. *(matig: klein onderzoek)*
5. **Knoppen "Nog eens" en "Langzamer".** Het voorlezen kan altijd worden onderbroken met een tik.

### Wachten (3–5 seconden)

- **Binnen 0,1 seconde** ziet het kind dat de tik is aangekomen.
- **Binnen 1 seconde** staat de app in "denkt na".
- **De app herhaalt de vraag hardop.** Dat vult de wachttijd en controleert meteen de herkenning.
- **Het antwoord wordt gestreamd**, en het voorlezen begint bij de eerste zin.
- **Geen spelletjes, filmpjes of beloningen tijdens het wachten.**

*Let op: er is geen onderzoek naar kinderen en wachttijden bij AI. Dit is afgeleid uit algemene richtlijnen voor reactietijden.*

### Stoppen

Het sterkste bewijs (Hiniker, CHI 2016 en 2018):
- **Harde blokkades helpen niet.**
- **Een waarschuwing van twee minuten van tevoren maakt stoppen juist moeilijker.**
- **Wat wel werkt is vooraf samen plannen.**

Ontwerp daarom zo:
- Ouder en kind spreken een **vragenbudget** af, getoond als bolletjes (bijvoorbeeld 5).
- Als de vragen op zijn, maakt de app **het lopende antwoord af** en rondt af met iets voor de echte wereld: "Vraag eens aan papa of mama wat zij van vulkanen weten."
- **Verlengen kan alleen via de ouder.**
- **Geen streaks, badges, pushmeldingen naar het kind of standaard vervolgvragen.** Dat sluit aan bij de ICO-code (standaard 13, nudging), de Code voor Kinderrechten (beginsel 9) en de DSA-richtsnoeren voor minderjarigen.

### "Ik ben een computer"

- **Geen mascotte met gezicht, naam en persoonlijkheid.** Gebruik een abstract symbool.
- **Een abstract uiterlijk alleen is niet genoeg.** Een systematische review van 35 studies laat zien dat kinderen ook bots zonder menselijk uiterlijk vermenselijken. Hoe de bot reageert en welke taal hij gebruikt weegt zwaarder dan hoe hij eruitziet.
- **De bescherming zit daarom vooral in de instructies aan de AI en het controlemodel:**
  - geen eigen gevoelens;
  - geen vriendschapstaal;
  - geen vleierij ("wat een slimme vraag!");
  - bij persoonlijke onderwerpen doorverwijzen naar een volwassene.
- **Eerste keer:** een gesproken uitleg van 20 seconden ("Ik ben een computerprogramma. Ik weet veel, maar ik maak ook fouten. Vraag het ook aan een grote mens.").
- **Daarna** staat er altijd een klein, vast label "computer" in beeld. Dat past bij de AI Act (art. 50 en overweging 132).
- **Verschil met de concurrent:** Mini Ai noemt zich "de veilige AI-vriend voor kinderen". Waarom zegt bewust: *geen vriend, een hulpmiddel*.

### Samen gebruiken (3–6)

- **Het scherm is voor twee:** het antwoord voor het kind, en daaronder een kleine **tip voor de ouder** met een vervolgvraag of een doe-opdracht.
- **Wat het onderzoek laat zien:** een AI-gesprekspartner gaf 3–6-jarigen een even goed verhaalbegrip als een volwassene, maar volwassenen lokten rijkere taal uit. De AI vult de ouder dus aan en vervangt hem niet. *(matig)*
- **Ouderlijke aanwezigheid lijkt kinderen te helpen de AI te duiden.** *(zwak: klein, verkennend onderzoek)*

### "Wat ziet mijn ouder?"

- **Een vast oog-icoon** laat zien dát er meegekeken kan worden.
- **Een tik op het icoon** opent een scherm, voor jonge kinderen gesproken, dat precies laat zien wat de ouder ziet: "Papa en mama zien waar je vragen over stelt. Als je iets heel verdrietigs vertelt, krijgen ze een bericht."
- **Dit is verplicht** volgens de ICO-code (standaard 11) en de Code voor Kinderrechten (beginsel 6). Zie ook §3.

---

## 2. Spraaktechniek

### Wat niet werkt

- **Spraakherkenning van de browser (Web Speech API):** niet beschikbaar in een PWA op het iPad-beginscherm (WebKit-bug 225298, "RESOLVED LATER"). Bovendien gaat de audio dan naar Apple of Google. *(stevig)*
- **Ingebouwde voorleesstemmen van het apparaat:** op iOS onbetrouwbaar in kwaliteit en gedrag. Alleen als terugvaloptie.
- **Lokale spraakherkenning op een Raspberry Pi 5 (whisper.cpp):** alleen haalbaar met de tiny- of base-modellen, en die zijn te slecht voor kinderstemmen. Lokaal levert ook weinig privacy op, omdat de vraag daarna toch naar een cloud-AI gaat.

### Wat wel werkt

```
Tablet                         Waarom-server                     OpenRouter
getUserMedia + MediaRecorder ─▶ audio (alleen in geheugen) ────▶ whisper-large-v3-turbo
                                tekst ─▶ filter ─▶ AI ─────────▶ Claude / GPT
◀── audio per zin ───────────── Piper (lokaal)  of  TTS-API ───▶ (optioneel)
```

- **Spraakherkenning (STT):** OpenRouter heeft sinds mei 2026 audio-endpoints (`/api/v1/audio/transcriptions`). Ze werken met dezelfde sleutel van de ouder. Whisper-large-v3-turbo kost ongeveer $ 0,0002–0,0007 per minuut, dus ongeveer **€ 0,03 per kind per maand** bij 20 vragen per dag.
- **Voorlezen (TTS):**

  | Optie | Kosten per kind per maand | Opmerking |
  |---|---|---|
  | **Piper, lokaal** (nl_NL-pim, nl_BE-nathalie) | € 0 | Korte zin in < 1 s op een Pi 5. Nederlandse stemmen zijn matig. **Standaard.** |
  | Gemini Flash TTS (via OpenRouter) | ± € 4–5 | Goed Nederlands niet bevestigd. Google-voorwaarden en kinderen: zie eerder rapport. |
  | Azure Neural | ± € 4 | Goede Nederlandse stemmen; prijs niet uit de officiële pagina gehaald. |
  | ElevenLabs | ± € 13 | Duur. |
  | OpenAI gpt-4o-mini-tts | ± € 1–2 | **Wordt op 6 januari 2027 uitgeschakeld.** Niet op bouwen. |

- **Voorlezen zin voor zin streamen:** zodra de AI een zin af heeft, wordt die omgezet en afgespeeld.

### Valkuilen op de iPad

- **iOS vraagt opnieuw om de microfoon na een route- of hashwijziging** in de standalone-modus. Bouw de kind-app daarom als **één pagina zonder hash-routing**.
- **Audio afspelen mag pas na een tik.** Ontgrendel de AudioContext bij de eerste tik op de microfoonknop.

### Hoe goed verstaat het kinderen?

- **Zonder aanpassing:** Whisper large-v2 haalt 26% WER (woordfoutpercentage) op Nederlandse kinderen in het JASMIN-corpus, en 38% bij kinderen met een andere moedertaal.
- **Na fine-tuning:** 5–13%.
- **Jonge kinderen:** voor 3–6-jarigen zijn er geen cijfers.

Daarom is het scherm "Ik hoorde: …" geen luxe maar noodzaak. Fine-tuning is iets voor later: dat vraagt opnames van kinderen, en die verzamelen we bewust niet.

### Privacy van spraak

- **Een kinderstem is een persoonsgegeven.**
- **Audio gaat alleen door het geheugen van de server** en wordt niet opgeslagen.
- **Kies bij OpenRouter een aanbieder met nul-opslag (ZDR)** voor de transcriptie, net als voor de AI zelf. **[controleren: welke STT-aanbieders op OpenRouter ZDR bieden]**

---

## 3. De ouderomgeving

### Wat bestaande producten doen

| Product | Wat ziet de ouder | Les voor Waarom |
|---|---|---|
| ChatGPT (ouderfuncties, 2025) | Geen gesprekken. Een melding bij ernstige zorg (na menselijke beoordeling), met het soort zorg. Melding als de tiener de koppeling verbreekt | Melden zonder inhoud kan; meld ook als de koppeling wordt verbroken |
| Character.AI | Wekelijkse e-mail: tijd per dag, gebruikte characters | Weekoverzicht werkt |
| Meta AI (tieners) | Maximaal 10 onderwerpen van de laatste 7 dagen; **de tiener ziet dezelfde lijst** | Openheid naar het kind |
| Khanmigo, PinwheelAsk | Volledige gesprekken | Bij jonge kinderen en leren is dat gangbaar |
| Mini Ai | Alle gesprekken | Directe concurrent kiest voor volledig meelezen |
| Bark, Qustodio (scannen inhoud) | Meldingen op trefwoorden | **Valse alarmen zijn de grootste klacht**: 48% positieve reviews, tegenover 74–78% voor tijdslimieten (MIT Technology Review, 2026) |

**Onderzoek naar zorgmeldingen** (JMIR 2025, 217 ouders):
- 72% zag de band met het kind verbeteren.
- Ongeveer een kwart zag het vertrouwen van het kind dalen.
- Het advies van de auteurs: geef bij elke melding gesprekshandvatten mee, en wees open naar het kind.

### Toezicht en privacy van het kind

- **UN General Comment 25 (§76):** toezicht moet passen bij de groeiende capaciteiten van het kind, en mag de toegang tot hulplijnen niet blokkeren.
- **Code voor Kinderrechten, beginsel 6:** ook jonge kinderen hebben recht op privacy tegenover hun ouders. Overweeg een deel van de app dat ouders niet kunnen inzien.
- **ICO-code, standaard 11:** het kind moet een duidelijk teken zien als er wordt meegekeken. Voor 0–9 jaar met uitleg in audio of video.
- **Onderzoek (EU Kids Online, Wisniewski):** kinderen willen liever dat ouders met ze práten. Streng toezicht verlaagt risico's, maar ook kansen en vaardigheden.

### Voorstel: wat ziet de ouder? (nog niet getest met gezinnen)

| Leeftijd | Standaard zichtbaar | Hele gesprek | Privé |
|---|---|---|---|
| 3–5 | Hele gesprekken (ze gebruiken het toch samen) | Ja | Nee |
| 6–8 | Samenvatting en onderwerpen | Ja, en **het kind ziet daarna "papa heeft dit gesprek bekeken"** | Nee |
| 9–12 | Onderwerpen en weekoverzicht | Alleen als het kind het deelt | **Privéhoekje**: het filter blijft werken, de ouder krijgt alleen een zorgmelding zonder inhoud |

Dit is een verfijning van het eerdere ontwerp ("weekoverzicht van onderwerpen, doorklikken kan").

**Voor alle leeftijden:**
- **Zorgmeldingen** gaan altijd naar de ouder, met het onderwerp en een gesprekstip, nooit met de letterlijke tekst. Er is een knop "Was dit terecht?" om valse alarmen terug te dringen.
- **Kindertelefoon en 113** worden nooit geblokkeerd en nooit gemeld.
- **Melding als de koppeling verdwijnt:** de ouder krijgt een melding als een kindapparaat ontkoppeld wordt of lang niets van zich laat horen.
- **Openstaande vraag:** een melding aan de ouder kan botsen met een kind dat vertrouwelijk hulp zoekt. Leg de regels voor zorgmeldingen voor aan de Kindertelefoon of 113. **[jurist]**

### Meldingen

| Ernst | Voorbeeld | Hoe |
|---|---|---|
| Hoog | Zelfbeschadiging, misbruik | Push, direct, plus e-mail als terugvaloptie |
| Middel | Herhaaldelijk enge of seksuele onderwerpen | In het dagoverzicht |
| Laag | Een vraag geweigerd door het filter | Alleen in het weekoverzicht |

- **Nooit inhoud in de pushmelding.** Die verschijnt op het vergrendelscherm. Wel: "Er is iets om naar te kijken bij Sam."
- **Elke melding heeft een gesprekstip:** "Je kind vroeg naar doodgaan. Je zou kunnen vragen: 'Waar dacht je aan?'"

### Instellingen en onboarding

**Eerste keer: maximaal vijf vragen.**
1. Bijnaam en **leeftijdsgroep**. De leeftijdsgroep zet alle standaarden.
2. **Budget** in euro's, getoond als "ongeveer X vragen per dag".
3. **Tijden** waarop de app werkt.
4. **Stem** (luister en kies).
5. **Tablet koppelen** met de QR-code.

**Onder "Meer instellingen":**
- onderwerpen blokkeren;
- leermodus (aan, of alleen op schooltijden);
- wat de ouder ziet (binnen de grenzen van de leeftijd);
- meldingskanalen;
- vragenbudget per dag.

**Onder "Geavanceerd":** AI-model, AI-koppeling, export, bewaartermijn, back-up (Thuis).

---

## 4. De backend

### Datamodel (gelijk in beide sporen)

| Tabel | Belangrijkste velden | Opmerking |
|---|---|---|
| gezin | id, naam, gezinssleutel-metadata | |
| ouder | id, gezin, rol (beheerder / ouder / verzorger), passkeys, e-mail | Meerdere per gezin |
| kind | id, gezin, bijnaam, leeftijdsgroep, instellingen | Geen echte naam, geen geboortedatum nodig |
| apparaat | id, kind of ouder, hash van token, laatst gezien, push-abonnement, publieke sleutel | Intrekbaar |
| gesprek / bericht | id, kind, tijd, inhoud | **Thuis:** versleuteld op de server. **Partner:** niet op de server, alleen op gezinsapparaten |
| melding | id, kind, categorie, ernst, tijd, versleutelde samenvatting, terecht? | Partner kan het label lezen, de samenvatting niet |
| verbruik | kind, dag, aantal vragen, kosten | Voor het budget |
| wijziging | wie, wat, wanneer | Elke ouder ziet wat een andere ouder veranderde |

### Inloggen voor ouders

- **Passkeys als hoofdlogin.** Bibliotheken: SimpleWebAuthn (TypeScript), go-webauthn (Go), of Better Auth als complete oplossing. Lucia is uitgefaseerd.
- **Terugvaloptie:** een magic link per e-mail in het partnerspoor. Thuis kan dat een herstelcode op de herstelkaart zijn, omdat een Pi meestal geen e-mail verstuurt.
- **Geen wachtwoorden.**
- **Te testen:** of passkeys werken binnen een geïnstalleerde PWA op iOS is niet bevestigd.

### Meerdere ouders (ook bij gescheiden ouders)

- **Rollen:** beheerder (betaalt de AI, beheert het gezin), ouder, verzorger (bijvoorbeeld een oppas: alleen tijden en budget, geen inhoud).
- **Instellingen gelden per kind.** Elke wijziging is zichtbaar voor alle ouders. Bij een conflict geldt de strengste instelling.
- **Zorgmeldingen** gaan naar alle ouders met gezag (art. 1:377b BW). **[jurist]**

### Kindapparaat koppelen

1. De ouder toont een QR-code die **kort geldig is** (bijvoorbeeld 5 minuten) en maar één keer werkt.
2. De tablet scant de code en krijgt een **apparaattoken**. De server bewaart alleen een hash daarvan.
3. Het dashboard heeft per apparaat een knop **"Intrekken"**. Bij Partner komt er dan ook een nieuwe gezinssleutel.

### Partnerspoor: eerlijk over wat de server ziet

De server ziet de tekst wél, in het geheugen, want hij moet de vraag naar OpenRouter sturen en filteren. De belofte is dus **"niets leesbaar opslaan en niets loggen"**, niet "nooit zien".

- **Het controlemodel geeft een label** (categorie en ernst). Alleen dat label wordt opgeslagen.
- **Samenvatting en zorgmelding** worden direct versleuteld naar de publieke sleutels van de ouderapparaten (libsodium sealed box, met een serverhandtekening), en de leesbare versie wordt weggegooid.
- **Gesprekken** staan versleuteld met een **gezinssleutel** op de apparaten van het gezin. Herstel loopt via de herstelkaart (sleutel afgeleid met Argon2id).
- **Later mogelijk:** passkey-PRF als extra herstelroute. Op iOS is die pas vanaf ongeveer 18.4 betrouwbaar, dus niet als enige route.
- **MLS** (groepsversleuteling) is te zwaar voor 2 tot 6 apparaten per gezin. Niet in de eerste versie.

### Budget per kind

- **Hoofdmechanisme:** de server telt vragen en kosten per kind, en stopt als het budget op is.
- **Vangnet:** een maximumbedrag op het OpenRouter-account van de ouder.
- **Optioneel, voor Thuis:** met de OpenRouter Management API kan de server per kind een subsleutel met een eigen limiet aanmaken, die dagelijks, wekelijks of maandelijks reset. Dan dwingt OpenRouter het budget ook zelf af.
  - **Probleem:** inloggen met één klik (OAuth) geeft één gewone sleutel, geen managementsleutel. De ouder moet die dan zelf aanmaken en plakken.
  - **Risico:** een managementsleutel is krachtig, want er kunnen sleutels mee gemaakt en verwijderd worden. Daarom alleen als geavanceerde optie. **[controleren]**

### Pushmeldingen op iOS

- **Werkt alleen als PWA op het beginscherm** (iOS 16.4+), en alleen na een tik van de gebruiker.
- **Kiest de ouder "Niet toestaan", dan vraagt iOS niet opnieuw.** Vraag daarom pas om toestemming na uitleg ("Zo hoor je het als er iets ernstigs is").
- **Verwijdert de ouder het icoon, dan vervalt het abonnement.** Het dashboard toont per apparaat of meldingen werken, en e-mail is de terugvaloptie.
- **De pushdienst kan de inhoud niet lezen** (RFC 8291). Toch nooit inhoud in een melding zetten (zie §3).
- **Risico:** Apple wilde PWA's in de EU in 2024 uitzetten en draaide dat terug. Dat kan terugkomen.

### AVG

- **Toestemming van de ouder** is nodig voor kinderen onder de 16.
- **Partner:** DPIA en verwerkersovereenkomst nodig (zie eerder rapport).
- **Voorgestelde bewaartermijnen:**
  - gesprekken 30 dagen (instelbaar);
  - meldingen 90 dagen;
  - verbruik 13 maanden.
- **Export** als JSON en HTML.
- **Een verwijderknop, ook voor het kind.**
- **Wissen werkt door de sleutels weg te gooien.**

### Wat we kunnen hergebruiken of bekijken

| Bouwsteen | Waarvoor | Let op |
|---|---|---|
| SimpleWebAuthn / go-webauthn | Passkeys | |
| web-push / webpush-go | Web Push met VAPID | |
| libsodium (libsodium.js) | Sealed boxes, gezinssleutel | |
| Piper | Lokale TTS | Nederlandse stemmen matig |
| Open WebUI | Voorbeeld van rechten per groep | Daar kan de beheerder alle chats lezen; níét als basis voor Partner |
| LibreChat | Voorbeeld van tokenbudget per gebruiker | |

---

## 5. Wat dit verandert aan eerdere rapporten

- **3–6 "alleen samen met een ouder"** wordt concreet: een scherm voor twee, met een tip voor de ouder.
- **Ouder-dashboard:** "weekoverzicht van onderwerpen, doorklikken kan" wordt **afhankelijk van de leeftijd**, met een scherm "Wat ziet mijn ouder?" voor het kind en een privéhoekje vanaf 9 jaar.
- **Spraak:** STT via OpenRouter en TTS lokaal met Piper. Er komt geen extra aanbieder bij, de kosten blijven verwaarloosbaar en de AI-sleutel blijft die van de ouder.
- **Budget per kind via OpenRouter-subsleutels** is alleen een geavanceerde optie. Het eerdere rapport noemde al dat OAuth één sleutel geeft.
- **Toon en positionering:** "geen vriend" wordt ook in het ontwerp doorgevoerd: geen mascotte, geen vleierij. Dat onderscheidt ons van Mini Ai.

---

## 6. Eerst testen (vóór er veel gebouwd wordt)

1. **Microfoon in een iPad-PWA:** opnemen, opnieuw vragen om toestemming, en afspelen na een tik.
2. **Spraakherkenning op echte kinderstemmen:** een handvol opnames van eigen kinderen (3–12 jaar, met toestemming, daarna wissen) door whisper-large-v3-turbo en gpt-4o-transcribe.
3. **Luistertest van de stemmen:** Piper (pim, nathalie) tegenover Azure en Gemini, met kinderen.
4. **Vertraging van de hele keten:** van het einde van het praten tot de eerste voorgelezen zin. Doel: onder 3 seconden.
5. **Passkeys** in een geïnstalleerde PWA op iOS en Android.
6. **Papieren of klikbaar prototype** van het kindscherm en het voorstel "Wat ziet de ouder?", getest met 3–5 gezinnen.

---

## 7. Niet geverifieerd en open vragen

- **Mini Ai:** geen onafhankelijke reviews, alleen persberichten en de eigen website.
- **Benchmarks op een Pi 5:** geen betrouwbare cijfers voor Whisper en Piper.
- **Nederlands bij Gemini TTS:** niet bevestigd.
- **Azure-prijzen:** niet uit de officiële pagina gehaald.
- **Kinderen van 3–6 jaar:** geen cijfers voor spraakherkenning, en geen onderzoek dat tik-om-te-praten en altijd luisteren vergelijkt.
- **Ondertitels en woordmarkering:** onduidelijk of ze het lezen helpen; de beste recente studie vond geen extra effect.
- **Juridische status van DSA en ICO-code:** of de DSA-richtsnoeren en de ICO-code op Waarom van toepassing zijn, is onzeker. Waarom is waarschijnlijk geen "platform" in de zin van de DSA. Ze zijn hier als ontwerpnorm gebruikt. **[jurist]**
- **Informatieplicht bij gescheiden ouders**, en de rol van de partner daarbij. **[jurist]**
- **ZDR bij spraakherkenning:** welke STT-aanbieders op OpenRouter bieden nul-opslag?

---

## Bronnen

Alle bronnen, met een label per bewering, staan in de drie notities in `research_notes/Kindvriendelijk ontwerp en ouderomgeving/`. De belangrijkste:

**Ontwerp voor kinderen**
- NN/g, fysieke ontwikkeling en UX: https://www.nngroup.com/articles/children-ux-physical-development/
- NN/g, cognitie van kinderen: https://www.nngroup.com/articles/kids-cognition/
- NN/g, reactietijden: https://www.nngroup.com/articles/response-times-3-important-limits/
- Spraakinterfaces voor 3–4-jarigen: https://storycarnival.cs.uiowa.edu/public/research/Explorations%20of%20Voice%20User%20Interfaces%20for%203%20to%204%20Year%20Old%20Children.pdf
- Kinderen en Alexa (UW): https://ischool.uw.edu/news/2018/08/alexa-be-my-friend-children-talk-technology-how-does-it-respond
- Risico's van chatbots voor kinderen (Hiniker e.a.): https://faculty.washington.edu/alexisr/chatbotRisks.pdf
- Joan Ganz Cooney Center, apps en gezinsbetrokkenheid: https://joanganzcooneycenter.org/2018/05/21/research-suggests-well-designed-preschool-apps-can-encourage-family-engagement-and-self-regulation/
- Cambridge, "empathy gap" van chatbots: https://cam.ac.uk/research/news/ai-chatbots-have-shown-they-have-an-empathy-gap-that-children-are-likely-to-miss
- ICO Age Appropriate Design Code: https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/age-appropriate-design-a-code-of-practice-for-online-services/
- Code voor Kinderrechten: https://codevoorkinderrechten.waag.org/wp-content/uploads/2021/10/Code-voor-kinderrechten-NL.pdf
- DSA-richtsnoeren minderjarigen: https://digital-strategy.ec.europa.eu/en/library/commission-publishes-guidelines-protection-minors

**Bestaande producten**
- Common Sense, AI-speelgoed (jan 2026): https://www.commonsensemedia.org/sites/default/files/ai-ratings/csm-ai-risk-assessment-ai-toys-01142026.pdf
- Common Sense, Gemini onder 13: https://institute.commonsensemedia.org/risk-assessments/gemini-under-13
- Moxie stopt: https://www.axios.com/2024/12/10/moxie-kids-robot-shuts-down
- Mini Ai: https://mini-ai.nl/
- Common Sense, Khanmigo: https://www.commonsensemedia.org/ai-ratings/khanmigo

**Spraak**
- WebKit-bug 225298: https://bugs.webkit.org/show_bug.cgi?id=225298
- OpenRouter audio-API's: https://openrouter.ai/blog/announcements/announcing-audio-apis
- OpenRouter STT: https://openrouter.ai/docs/guides/overview/multimodal/stt
- OpenAI TTS-gids: https://developers.openai.com/api/docs/guides/text-to-speech
- Piper Nederlandse stemmen: https://tts.ai/voices/piper/?lang=nl
- Whisper op kinderspraak: https://arxiv.org/html/2502.17284v1

**Ouderomgeving en backend**
- OpenAI ouderfuncties: https://openai.com/index/introducing-parental-controls/ en https://help.openai.com/en/articles/12315553-parental-controls-on-chatgpt-faq
- Character.AI ouderfuncties: https://techcrunch.com/2025/03/25/character-ai-is-adding-parental-supervision-tools
- Meta, onderwerpen voor ouders: https://about.fb.com/news/2026/04/helping-parents-understand-conversations-their-teens-are-having-with-ai/
- MIT Technology Review, monitoring-apps: https://www.technologyreview.com/2026/08/19/1141623/child-monitoring-apps-need-reboot/
- Zorgmeldingen en ouders (JMIR): https://pmc.ncbi.nlm.nih.gov/articles/PMC12629623/
- ICO standaard 11, ouderlijk toezicht: https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/age-appropriate-design-a-code-of-practice-for-online-services/11-parental-controls/
- UN General Comment 25: https://digitallibrary.un.org/record/3906061/files/CRC_C_GC_25-EN.pdf
- Livingstone, ouderlijke mediatie: https://researchonline.lse.ac.uk/id/eprint/68612/7/Livingstone_Parental%20mediation%20of%20children_Author_2016%20LSERO.pdf
- OpenRouter limieten en Management API: https://openrouter.ai/docs/api/reference/limits
- SimpleWebAuthn passkeys: https://simplewebauthn.dev/docs/advanced/passkeys
- RFC 8291 (versleutelde Web Push): https://rfc-editor.org/rfc/rfc8291
