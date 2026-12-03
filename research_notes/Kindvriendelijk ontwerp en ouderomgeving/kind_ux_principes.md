# Kindvriendelijke UI/UX per leeftijdsgroep: ontwerpprincipes voor "Waarom"

*Webonderzoek, december 2026. Elke bewering heeft een bron-URL. Labels voor bewijskracht:*

- **[STERK]**: empirisch onderzoek met redelijke steekproef, (quasi-)experimenteel of gerepliceerd, óf een officiële regel of richtlijn
- **[MATIG]**: één studie, kleine steekproef, kwalitatief, of praktijkrichtlijn van een gerenommeerde partij
- **[ZWAK]**: anekdotisch, blog of praktijkgids zonder empirische basis, of mijn eigen afleiding (expliciet gemarkeerd als *afleiding*)

---

## 0. Samenvatting in één tabel

| Aspect | 3–6 (samen met ouder) | 6–9 (korte antwoorden) | 9–12 (zelfstandiger) |
|---|---|---|---|
| Tikdoel | ≥ 2 × 2 cm (≈ 100–130 CSS-px op tablet), hoofdknop veel groter | ≥ 2 × 2 cm | ≥ 1,5–2 cm; volwassen minimum (44 px) is ondergrens |
| Gebaren | alleen tikken (evt. vegen); geen precisie-slepen, geen twee handen, geen tijdsdruk | tikken, eenvoudig vegen | tikken, vegen, scrollen |
| Tekst | geen tekst nodig om te bedienen; alles gesproken + icoon | korte labels + icoon; tekst = ondersteuning | tekst mag hoofdkanaal zijn, met voorleesoptie |
| Lettergrootte (*afleiding*) | n.v.t. / groot (≥ 24 px) voor ouder-meelezen | ≥ 20–24 px, x-hoogte ruim | ≥ 18–20 px |
| Microfoon | tik-om-te-praten; ouder bedient mee | tik-om-te-praten met duidelijke "ik luister"-staat | idem, + typen als alternatief |
| Uitleg "wat is AI" | regels i.p.v. uitleg; via ouder | korte verhalen/voorbeelden, "computer kan zich vergissen" | uitleg + bronnenknop, kritisch denken |
| Stoppen | ouder beslist; natuurlijk eindpunt in app | natuurlijk eindpunt + vooraf afgesproken tijd | zelf plannen, vriendelijke reminder |

---

## 1. Motoriek, tikdoelen en gebaren

**Bevindingen**

- **[MATIG–STERK]** NN/g (gebruikerstests met kinderen van 3–12) adviseert voor kinderen onder 9 jaar tikdoelen van **minimaal 2 × 2 cm**, vier keer zo groot als het volwassenenadvies van 1 × 1 cm. Een sluitknop van 5 mm was voor twee zevenjarigen niet betrouwbaar te raken. https://www.nngroup.com/articles/children-ux-physical-development/
- **[MATIG]** NN/g per leeftijd: 3–5 jaar heeft beperkte grove en zeer beperkte fijne motoriek en gebruikt bij voorkeur een touchscreen. 6–8 jaar heeft beperkte fijne motoriek. 9–12 jaar is goed ontwikkeld, en rond 11 jaar is de motoriek ongeveer volwassen. Tikken, vegen en slepen op grote doelen werken op touchscreens voor alle leeftijden. **Precies slepen naar een exacte plek** frustreert jonge kinderen. Vermijd onder 5 jaar **tweehandige interacties en snelle reacties op visuele prikkels**. Bied dezelfde taak via meerdere gebaren aan (bv. slepen óf tikken). https://www.nngroup.com/articles/children-ux-physical-development/
- **[ZWAK]** Smashing Magazine (praktijkgids, geen eigen onderzoek) noemt 75 × 75 px als minimum, 18–19 px bodytekst, en adviseert knoppen niet onderaan het scherm te zetten omdat kinderen die per ongeluk aantikken. https://www.smashingmagazine.com/2024/02/practical-guide-design-children/
- **[STERK, voor volwassenen]** Ondergrenzen voor volwassenen: Apple 44 × 44 pt, Material 48 × 48 dp, WCAG 2.5.5 (AAA) 44 × 44 CSS-px, WCAG 2.5.8 (AA) 24 × 24 CSS-px. Dit zijn ondergrenzen, geen kinderwaarden. https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced , https://www.w3.org/WAI/WCAG21/Understanding/target-size.html

**Aanbevelingen voor Waarom**

1. *Afleiding:* 2 cm is op een gewone iPad (ca. 132 CSS-px per inch) ongeveer **104 CSS-px**, op een iPad mini of Android-tablet (ca. 160 px/inch) ongeveer **125 CSS-px**. Gebruik daarom **minimaal 112 × 112 CSS-px** voor alle tikdoelen in de kindweergave, met **minstens 16–24 px tussenruimte**. Maak de microfoonknop veel groter (bv. 180–240 px doorsnee) en zet hem centraal, niet aan de onderrand.
2. Alleen **tikken** als primair gebaar. Geen lang-indrukken, geen dubbeltik, geen knijpen of slepen nodig om iets te doen. Vegen hoogstens als extra.
3. Geen **hold-to-talk** (vasthouden tijdens het praten) voor 3–6. Dat vraagt aanhoudende motorische controle terwijl het kind tegelijk praat. *Afleiding* uit het NN/g-advies om motorische coördinatie onder 8 jaar te beperken. Gebruik **tik om te starten, automatisch stoppen bij stilte**, plus een grote "klaar"-knop.
4. Destructieve of "volwassen" knoppen (instellingen, uitloggen, gesprek wissen) buiten bereik: klein, in een hoek, achter een ouderpoort (bv. "houd 3 seconden vast" of een rekensom). *Afleiding.* Het ICO raadt voor 0–5 aan wijzigingen van standaardinstellingen te blokkeren zonder ouder (zie §5).

---

## 2. Cognitie, lezen, iconen en tekst

**Bevindingen**

- **[MATIG]** NN/g (cognitie): jonge kinderen begrepen abstracte iconen zoals ongedaan maken- en opnieuw-pijlen niet en gebruikten liever een "gum". Herkenbare, concrete metaforen uit het dagelijks leven werken beter, ook bij 9–12. Kinderen onder 6 misten subtiele feedback (gezichtsuitdrukking, geluidjes) en hadden **expliciete gesproken feedback** nodig. Een 7-jarige raakte in de war door een instructie die een apparaat noemde ("gebruik de muis") dat hij niet gebruikte. Vertrouw nooit alleen op audio: wanneer audio werd geblokkeerd, raakten kinderen de draad kwijt. Kinderen met minder interfacekennis raken eerder gefrustreerd door fouten, en hun werkgeheugen is kleiner. https://www.nngroup.com/articles/kids-cognition/
- **[ZWAK–MATIG]** Secundaire bronnen melden dat 6–8-jarigen woorden als "submit" en "username" niet begrepen, maar "start" en "bijnaam" wel. 3–5-jarigen kunnen zich op één ding tegelijk richten. https://www.nngroup.com/articles/kids-cognition/ (samengevat via zoekresultaten, niet volledig geverifieerd)
- **[STERK]** Lovato, Piper & Wartella (IDC 2019): 18 gezinnen met kinderen van 5–6, twee weken thuis. Spraakassistenten bieden kinderen die nog niet vlot lezen een kans om zelf vragen te stellen. Fantasievragen ("bestaan eenhoorns?") kwamen veel voor, en een standaard "dat weet ik niet" maakt de assistent minder geloofwaardig voor kinderen. https://www.csee.umbc.edu/courses/graduate/691/spring23/pdf/3311927.3323150.pdf , https://www.technologyreview.com/2019/12/06/131668/why-kids-dont-trust-alexa/

**Aanbevelingen**

1. **3–6:** bediening volledig zonder lezen. Elke knop heeft een concreet icoon (oor = luisteren, luidspreker = nog eens, schildpad = langzamer) **en** spreekt zijn functie uit bij de eerste keer of bij twijfel. Teksten zijn er voor de meelezende ouder.
2. **6–9:** icoon + kort label (1–2 woorden, kindertaal: "Nog eens", "Langzamer", "Hoe weet je dat?"). Geen jargon zoals "prompt", "model" of "verzenden".
3. **9–12:** tekst mag het hoofdkanaal zijn, met voorlezen als standaardoptie.
4. Geef geen leeg "dat weet ik niet" op fantasievragen, maar een eerlijke, kindvriendelijke framing, bijvoorbeeld: "Eenhoorns komen in verhalen voor. In het echt heeft niemand er ooit een gevonden." (Lovato e.a.)

---

## 3. Lettertype, leesbaarheid en dyslexie

**Bevindingen**

- **[MATIG]** Wilkins e.a. (2009, Journal of Research in Reading): bij 7–9-jarigen werden zinnen in een grotere Arial (x-hoogte 5,0 mm i.p.v. 4,2 mm) ongeveer **9% sneller** geverifieerd. Hughes & Wilkins (2000): **5–7-jarigen lezen trager bij kleinere letters**, 8–11-jarigen niet. https://repository.essex.ac.uk/1476/ , https://pmc.ncbi.nlm.nih.gov/articles/PMC3428264
- **[MATIG]** Tegengeluid: bij beginnende lezers (groep 3–4 equivalent) verslechterde een lettertype dat groter was dan normaal juist de uitspraaknauwkeurigheid. Groter is dus niet onbeperkt beter. https://escholarship.org/uc/item/5m91913s
- **[STERK]** Dyslexielettertypes: **OpenDyslexic gaf geen winst** in snelheid of nauwkeurigheid (Wery & Diliberto 2017). Het voordeel van het lettertype "Dyslexie" verdween zodra de letter- en woordafstand in Arial gelijk werd getrokken (Marinus e.a. 2016). https://pubmed.ncbi.nlm.nih.gov/27194598/ , https://link.springer.com/10.1007/s11881-020-00194-x
- **[MATIG–STERK]** **Extra letterafstand** hielp dyslectische kinderen in Zorzi e.a. (2012, PNAS, Italiaanse en Franse kinderen), niet de gewone lezers. Een Nederlandse replicatie (Hakvoort e.a. 2017) vond minder fouten maar geen snelheidswinst. Meer letterafstand zonder meer woordafstand kan de snelheid juist verlagen (Galliussi e.a. 2020, n = 128). https://pubmed.ncbi.nlm.nih.gov/22665803/ , https://link.springer.com/10.1007/s11881-020-00194-x

**Aanbevelingen**

1. Gebruik een gewoon, goed leesbaar schreefloos lettertype met **ruime x-hoogte** en kindvriendelijke vormen (enkelverdiepings-"a" en -"g", duidelijk onderscheid tussen I, l en 1), bijvoorbeeld Atkinson Hyperlegible, Lexend of Andika. Een speciaal dyslexiefont heeft geen bewezen meerwaarde. *Lettertypekeuze = afleiding; dat dyslexiefonts niet werken = STERK.*
2. *Afleiding* voor tabletleesafstand: antwoordtekst **≥ 24 px voor 6–9** en **≥ 20 px voor 9–12**, regelafstand 1,5, maximaal ca. 40–60 tekens per regel, links uitgelijnd (geen uitvullen).
3. Bied een instelling "**ruimere letters**" (letterafstand ca. +0,12 em **en** woordafstand ca. +0,16 em samen; dit zijn de WCAG 1.4.12-waarden) voor kinderen met dyslexie, liever dan een dyslexiefont.
4. Korte zinnen en korte alinea's. Antwoorden voor 6–9 ongeveer 2–4 zinnen (sluit aan bij jullie leeftijdsregel).

---

## 4. Spraakinterface: luisteren, denken, praten

**Bevindingen**

- **[STERK]** Spraakherkenning is voor kinderen aantoonbaar slechter dan voor volwassenen, vooral voor jonge kinderen. Zelfs bij 8–11-jarigen (MyST-corpus) heeft standaard Whisper ca. 13–14% woordfoutpercentage, na fine-tuning ca. 9%. Voor 3–6-jarigen is weinig bekend, maar het ligt vrijwel zeker hoger. https://arxiv.org/abs/2309.07927v3 , https://par.nsf.gov/servlets/purl/10520979
- **[MATIG]** Cheng, Yen, Chen, Chen & Hiniker (IDC 2018): 14 kleuters, twee weken thuis, 107 opnames van mislukte spraakpogingen. Kinderen **herhalen zich (79%)**, variëren volume en uitspraak en geven zelden op. In 78% was geen frustratie hoorbaar. Ze proberen het liever zelf dan om hulp te vragen, en structureren hun pogingen als **beurtwisseling**. Ouders gaan van suggesties via ingrijpen naar opgeven. Aanbeveling van de auteurs: ontwerp voor **gezamenlijk herstel** (de app vraagt door) in plaats van alleen "sorry, dat begreep ik niet". https://faculty.washington.edu/alexisr/quack.pdf , https://ischool.uw.edu/news/2018/08/alexa-be-my-friend-children-talk-technology-how-does-it-respond
- **[MATIG]** In eerder onderzoek probeerden kinderen een gesprek in >99% van de gevallen te herstellen als een volwassene liet merken het niet te begrijpen (geciteerd in Cheng e.a. 2018). https://faculty.washington.edu/alexisr/quack.pdf
- **[MATIG]** 3–4-jarigen wilden voice-agents fysiek aanraken en bedienen (8 kinderen, CHI 2019 LBW). Dat pleit voor een tastbare of knopgestuurde trigger. https://storycarnival.cs.uiowa.edu/public/research/Explorations%20of%20Voice%20User%20Interfaces%20for%203%20to%204%20Year%20Old%20Children.pdf
- **[ZWAK]** Er is **geen studie gevonden die push-to-talk en altijd-luisteren of een wekwoord direct vergelijkt** bij kinderen. Lovato e.a. 2019 beschrijven beide als ingang. https://www.csee.umbc.edu/courses/graduate/691/spring23/pdf/3311927.3323150.pdf
- **[MATIG]** Ondertitels: een recente gecontroleerde studie (Lopukhina & Rastle 2025, *Psychological Science*) vond dat kinderen ondertitels wel lezen, maar dat ondertitels **geen extra leesvloeiendheid** opleverden (interventie n = 127, groep 4–5). Oudere studies (Kothari, India) rapporteren wel winst, maar zijn methodologisch zwakker. Voor karaoke-markering per woord is weinig direct bewijs. https://www.psychologicalscience.org/journals/psychological-science/09567976251325789/ , https://www.royalholloway.ac.uk/media/g4fjpy52/lopukhina_rp_2025.pdf

**Aanbevelingen**

1. **Tik om te praten (niet altijd luisteren).** Dit volgt uit privacy (ICO en Code voor Kinderrechten: meldingen wanneer de microfoon aan staat, zie §6), voorspelbaarheid en kosten. Na de tik luistert de app tot ca. 1,5–2 s stilte (*afleiding*; kinderen pauzeren lang midden in een zin, dus wees ruimer dan bij volwassenen). Zet een harde limiet op bv. 30 s.
2. **Vier duidelijk verschillende toestanden** met vorm, beweging én geluid, niet alleen kleur: *klaar* (rustige knop), *luisteren* (pulserende ring die meebeweegt met het volume, plus een "ding"), *nadenken* (langzame, rustige animatie), *praten* (golven of geanimeerde tekst). Een permanent zichtbaar **microfoonsymbool** wanneer de microfoon aan staat. *Bron voor de microfoonindicator:* Code voor Kinderrechten beginsel 6 (zie §6). De rest is afleiding.
3. **Laat zien wat er verstaan is** ("Ik hoorde: *waarom is de lucht blauw?*") met grote knoppen "Ja!" en "Nee, opnieuw". Dit vangt ASR-fouten af voordat er een (duur) LLM-antwoord komt. Voor 3–6 leest de ouder mee.
4. **Herstel als gesprek**, niet als foutmelding: "Ik verstond je niet goed. Wil je het nog een keer zeggen, een beetje langzamer?" Na twee mislukkingen: "Vraag het aan papa of mama, of typ het samen." (Cheng e.a. 2018.)
5. **Voorlezen met ondertitel** als standaard. Markeer het woord dat wordt uitgesproken voor 6–9 (beperkt bewijs voor leeswinst, maar het helpt het kind de draad te houden en kost weinig). Knoppen "**Nog eens**" en "**Langzamer**" (TTS-snelheid bv. 0,85× en 0,7×) altijd zichtbaar tijdens en na het antwoord. Kind kan het voorlezen **altijd onderbreken** met een tik.
6. Speel geen antwoord automatisch af als het kind wegloopt. Geen automatische vervolgvraag of autoplay naar een volgende vraag (zie §7).

### 4a. Wachten (latency): wat doet een kind bij 3–5 s?

- **[STERK, volwassenen]** NN/g: na 0,1 s voelt een reactie niet meer direct, na ca. 1 s merkt de gebruiker het wachten, rond 10 s is de aandacht op. Toon een voortgangsindicatie vanaf ca. 1 s, een spinner bij 2–10 s, en daarboven een schatting. https://www.nngroup.com/articles/response-times-3-important-limits/ (zie ook https://www.nngroup.com/alertbox/response-times.html , https://nngroup.com/articles/progress-indicators)
- **[ZWAK]** Specifiek onderzoek naar **kinderen en AI-latency of "denk"-indicatoren is niet gevonden.** Indirect: kleuters zijn geduldig en volhardend bij haperende spraakinterfaces (Cheng e.a. 2018), maar zijn snel afgeleid (zie Garg & Cui-review). https://faculty.washington.edu/alexisr/quack.pdf , https://www.adaptcentre.ie/publications/the-last-decade-of-hci-research-on-children-and-voice-based-conversational-agents/

**Aanbevelingen (afleiding)**

- Binnen **0,1 s** visuele bevestiging na de tik, binnen **1 s** een "nadenken"-staat.
- Vul 3–5 s **zinvol maar niet verslavend**: herhaal de vraag hardop ("Goede vraag: waarom is de lucht blauw? Even nadenken…"), of laat de vraag in grote tekst staan. Geen minigames of beloningen tijdens het wachten (dat traint wachten = spelen).
- **Stream** het antwoord en begin TTS zodra de eerste zin binnen is. Dat is technisch de grootste winst.
- Na ca. 10 s: "Het duurt wat langer. Wil je wachten of het opnieuw proberen?" Bij een fout een vriendelijke tekst en icoon, geen technische melding.
- Formuleer de denkstaat **niet menselijk** ("De computer zoekt een antwoord…" in plaats van "Ik denk heel hard na! 🤔"), zie §8.

---

## 5. Feedback, fouten en navigatiediepte

**Bevindingen**

- **[MATIG]** Kinderen onder 6 hebben duidelijke, gesproken feedback nodig. Subtiele cues missen ze. https://www.nngroup.com/articles/kids-cognition/
- **[ZWAK]** Kinderen verwachten feedback op elke actie (praktijkgids). https://www.smashingmagazine.com/2024/02/practical-guide-design-children/
- **[MATIG]** Autocorrectie en gedeeltelijke matches hielpen kinderen van 5–11 bij typfouten. Twee 8-jarigen raakten gefrustreerd door nul resultaten op "expolding toads". https://www.nngroup.com/articles/kids-cognition/

**Aanbevelingen**

1. **Eén scherm** voor het kind, met hooguit één laag diepte (bv. "geschiedenis" als plaatjes). *Afleiding* uit kleinere werkgeheugens. Er is geen harde NN/g-norm voor maximale diepte gevonden.
2. Elke tik geeft binnen 100 ms zichtbare en hoorbare respons (zacht geluid, knop deukt in).
3. Fouten zijn nooit de schuld van het kind ("Ik kon je niet goed horen", niet "Ongeldige invoer"). Altijd één duidelijke volgende stap.
4. Voor 9–12 bij typen: spellingtolerantie. Het LLM begrijpt "expolding" gewoon, dus stuur niet terug met een fout.

---

## 6. Regelgeving en ethische codes: wat volgt eruit voor het ontwerp

### 6a. UK ICO Age Appropriate Design Code ("Children's Code")
- **[STERK, officieel]** 15 standaarden, waaronder *best interests*, *transparency*, *default settings* (hoge privacy standaard), *parental controls*, *profiling* (standaard uit) en *nudge techniques*. https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/age-appropriate-design-a-code-of-practice-for-online-services/
- **Transparantie per leeftijd:** 0–5: volledige info voor ouders, plus audio- of videoprompts die het kind vragen instellingen te laten zoals ze zijn of een ouder te halen. 6–9: cartoons, video of audio die basisbegrippen uitleggen. 10–12: keuze tussen tekst en audio/video, en info op- of afschalen. Verder algemeen: **"just-in-time"-uitleg** in kleine stukjes op het moment dat iets aangaat. https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/age-appropriate-design-a-code-of-practice-for-online-services/4-transparency/
- **Nudges:** geen grote "ja" naast een kleine "nee", geen positieve en negatieve framing, geen omslachtige route naar de privacyvriendelijke optie. **Toegestaan en aangemoedigd**: nudges naar pauzes, en pauze- en bewaarknoppen. Per leeftijd: 0–5 regels in plaats van uitleg, 6–9 simpele uitleg geformuleerd als regels, 10–12 uitleg plus bewuste keuze. https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/age-appropriate-design-a-code-of-practice-for-online-services/13-nudge-techniques/
- **Ouderlijk toezicht:** als ouders kunnen meekijken, moet het kind dat in kindertaal te horen krijgen (audio of video voor 0–9), en moet er een **duidelijk zichtbaar signaal zijn wanneer monitoring actief is** (bv. een oplichtend icoon). https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/age-appropriate-design-a-code-of-practice-for-online-services/11-parental-controls/

### 6b. Code voor Kinderrechten (Waag + Universiteit Leiden/eLaw, 2021, i.o.v. BZK)
- **[STERK, NL-richtsnoer]** Tien beginselen, waaronder 1: belang van het kind voorop, 2: betrek kinderen, 4: transparantie in kindertaal, 6: kindvriendelijk privacyontwerp, met **"meldingen wanneer geolocatie of microfoon aan staan"**, 8: geen economische exploitatie, 9: **voorkom schadelijk ontwerp**, met het voorzorgsbeginsel ("better safe than sorry"). https://codevoorkinderrechten.waag.org/wp-content/uploads/2021/10/Code-voor-kinderrechten-NL.pdf , https://www.universiteitleiden.nl/nieuws/2021/03/code-voor-kinderrechten-ontwerpen-in-het-belang-van-het-kind
- Concrete regels bij beginsel 9 (p. 62–63 van de NL-pdf): opties om door te gaan **neutraal presenteren**, zonder te suggereren dat het kind zichzelf tekortdoet. **Minder of geen tijdsgebonden opdrachten.** Geen automatisch verlengen (autoplay): het kind maakt een actieve keuze. **Pauzeknoppen** zonder verlies van voortgang. Notificaties beperken of makkelijk uit te zetten. Kinderen moeten **altijd kunnen stoppen zonder schuldgevoel**. https://codevoorkinderrechten.waag.org/wp-content/uploads/2021/10/Code-voor-kinderrechten-NL.pdf
- De bijlage over communicatie per leeftijd volgt de ICO-indeling. Voor 0–5: eenvoudige taal, herhaling, ritme, rijmpjes. Voor 6–9: verhalen over alledaagse gebeurtenissen en kritisch denken. Voor 10–12: rolmodellen en experimenteren met zelfstandige keuzes. (zelfde pdf, p. 75)

### 6c. EU DSA art. 28, richtsnoeren bescherming minderjarigen (14 juli 2025, C/2025/5519)
- **[STERK, officieel maar formeel niet bindend; benchmark voor handhaving]** Functies die bijdragen aan overmatig gebruik (**streaks**, likes-tellers, "is aan het typen", leesbevestigingen, vluchtige content) staan standaard uit. **Autoplay** staat standaard uit. Pushmeldingen staan standaard uit en altijd uit tijdens de slaapuren. Er zijn tijdbeheerinstrumenten. Geen intermitterende of willekeurige beloningen en geen persuasive design. **AI-functies (zoals chatbots) staan voor minderjarigen standaard uit, zonder nudging om ze te gebruiken, alleen na risicobeoordeling, en zonder commerciële beïnvloeding.** In de conceptversie stond nog dat minderjarigen gewaarschuwd moeten worden dat ze met AI praten, dat dit anders is dan met een mens, en dat AI kan "hallucineren". In de definitieve versie werd dit vervangen door het beperken van AI-supporttools. https://eur-lex.europa.eu/eli/C/2025/5519/oj/eng , https://www.algoodbody.com/files/uploads/news_insights_pub/Protection_of_minors_on_online_platforms_DSA_Guidelines.pdf , https://digital-strategy.ec.europa.eu/en/library/commission-publishes-guidelines-protection-minors
- *Kanttekening:* Waarom is waarschijnlijk geen "online platform" in DSA-zin (geen verspreiding van content aan het publiek). De richtsnoeren gelden dan juridisch niet, maar zijn wel een goede ontwerpnorm. Geen juridisch advies; laat dit apart toetsen.

### 6d. EU AI Act art. 50 (transparantie)
- **[STERK, wet]** Wie een AI-systeem aanbiedt dat direct met mensen praat, moet ervoor zorgen dat mensen weten dat ze met AI praten, tenzij dat evident is. Dat moet uiterlijk bij de **eerste interactie**, "duidelijk en onderscheidbaar", en toegankelijk. Van toepassing vanaf 2 augustus 2026. https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-50 , https://digital-strategy.ec.europa.eu/en/faqs/transparency-obligations-under-article-50-ai-act
- **Overweging 132**: houd rekening met de kenmerken van **kwetsbare groepen vanwege leeftijd** als het systeem bedoeld is voor interactie met die groepen. Voor een kinder-app is "evident" dus strenger te lezen: een 4-jarige ziet niet vanzelf dat het een computer is. https://ai-act-service-desk.ec.europa.eu/en/ai-act/recital-132

**Ontwerpconsequenties (samengevat)**
- Microfoonindicator altijd zichtbaar wanneer de microfoon aan staat.
- Geen streaks, punten, badges, "je hebt al 5 dagen…", autoplay, eindeloze feed of pushmeldingen naar het kind.
- Standaard hoogste privacy. Gesprekken worden niet langer bewaard dan nodig.
- Als de ouder gesprekken kan teruglezen: vertel dat het kind in kindertaal ("Papa of mama kan later zien wat je gevraagd hebt") en toon een klein, vast icoon.
- AI-disclosure bij de **eerste** keer en terugkerend (zie §8), in gesproken vorm voor niet-lezers.

---

## 7. Geen dark patterns, wel natuurlijke stoppunten

**Bevindingen**

- **[STERK]** Hiniker e.a. (CHI 2018, "Coco's Videos"): 24 gezinnen, kleuters, drie weken, 411 afspeellijsten. **Post-play/autoplay** aan het einde **verlengde de kijktijd, verminderde de autonomie en zelfregulatie van het kind, en leidde tot meer ingrijpen door ouders**. Een **lock-out** (hard blokkeren) verkortte de kijktijd niet en verminderde het ingrijpen van ouders niet. Wat wel werkte: **kind en ouder plannen vooraf samen** (hoe lang, en wat er daarna komt), met een afsluitscherm dat de gekozen vervolgactiviteit toont. Conclusie van de auteurs: platforms die de intenties van de gebruiker niet ondermijnen helpen meer dan rigide ouderlijk toezicht. https://faculty.washington.edu/alexisr/CocosVideos.pdf , https://joanganzcooneycenter.org/2018/05/21/research-suggests-well-designed-preschool-apps-can-encourage-family-engagement-and-self-regulation/
- **[MATIG]** Hiniker e.a. (CHI 2016, kinderen van 1–5, 27 interviews + dagboek bij 28 gezinnen): **twee-minuten-waarschuwingen maakten overgangen juist moeilijker**. Natuurlijke stoppunten, routines en "de techniek is de oorzaak" (wifi weg, batterij leeg) maakten stoppen makkelijker. Autoplay was een belangrijke bron van ruzie. De onderzoekers opperen dat een **waarschuwing van het apparaat zelf** (in plaats van de ouder) helpt. https://www.washington.edu/news/2016/05/05/two-minute-warnings-make-kids-screen-time-tantrums-worse/
- **[MATIG]** Het Joan Ganz Cooney Center (Preston, mei 2026) pleit voor AI-ontwerp dat "relationeel" is (het kind terugleiden naar ouders, vriendjes en leraren), steun die afbouwt naarmate het kind meer kan, en geen engagement-maximalisatie. https://joanganzcooneycenter.org/?p=27618

**Aanbevelingen voor stoppen en tijdslimiet**

1. **Zachte afronding als standaard, harde limiet als vangnet.** Ouder en kind stellen bij de start (QR-koppeling) samen een budget in, bv. "**5 vragen**" of "**15 minuten**". Vragen zijn voor kinderen concreter dan minuten, dus *afleiding*: gebruik voor 3–9 bij voorkeur een **vragenbudget**, voor 9–12 tijd of vragen.
2. Toon het budget als **eindige, rustige visual** (bv. 5 bolletjes die één voor één leeg worden). Geen aftellende klok met tijdsdruk, geen sterren of punten.
3. **Niet onderbreken midden in een antwoord.** Stoppen gebeurt na het lopende antwoord (natuurlijk stoppunt, Hiniker 2016). Ruim van tevoren een melding geven doen we niet; aan het eind spreekt de app zelf: "Dat waren je vragen voor vandaag. Welke vraag wil je straks aan papa of mama vertellen?" Zo wordt het kind teruggeleid naar de echte wereld (Cooney Center).
4. Daarna een **rustig eindscherm** zonder "nog één vraag?"-knop en zonder suggesties. Verlengen alleen via de ouder (ouderpoort). Bewaar de laatste vraag zodat het kind niets "kwijtraakt" (pauzeren zonder verlies, ICO en Code beginsel 9).
5. Geen **vervolgvraag-suggesties** van de AI aan het eind van elk antwoord als standaard. Die werken als autoplay. In leermodus mag de AI **één** terugvraag stellen ("Wat denk jij?"), want dat is didactisch, maar zonder een eindeloze ketting.
6. **Geen streaks, badges, dagelijkse doelen of notificaties.** (DSA-richtsnoeren, Code voor Kinderrechten beginsel 9; Smashing-gids over intrinsieke motivatie [ZWAK].)

---

## 8. "Het is een computer": antropomorfisme, mascotte of niet

**Bevindingen**

- **[STERK, consensus; langetermijnbewijs dun]** Kinderen behandelen chatbots eerder als mens dan volwassenen doen. Kurian (2024, *Learning, Media and Technology*, Cambridge) spreekt van een "empathy gap". Kinderen zien chatbots als quasi-menselijke vertrouwelingen, en een vriendelijk, levensecht ontwerp vergroot dat vertrouwen. Ze stelt een kader van 28 vragen op, waaronder: verwijst de bot bij gevoelige onderwerpen door naar een volwassene? https://cam.ac.uk/research/news/ai-chatbots-have-shown-they-have-an-empathy-gap-that-children-are-likely-to-miss
- **[MATIG–STERK, viewpoint]** Radesky, Bragg & Hiniker (JAMA Pediatrics, mei 2026): "**anthropomorphism should be carefully limited** in social AI products for minors". Rapport en relationele feedback moeten altijd een specifiek gebruiksdoel dienen. Een altijd beschikbare, altijd bevestigende chatbot is zorgwekkend. https://faculty.washington.edu/alexisr/chatbotRisks.pdf , https://www.pbs.org/newshour/education/helpful-or-harmful-when-it-comes-to-ai-and-young-kids-experts-have-these-tips-for-parents
- **[MATIG]** Systematische review (Jayathilake & Ma, IDC 2026, 35 studies uit 2022–2025): kinderen vermenselijken ook chatbots met **expliciet niet-menselijk uiterlijk**. Volgens de review zijn **responsiviteit, gespreksconsistentie en schijnbare intentionaliteit** de drijvers, niet het uiterlijk. Een robotgezicht of "machinale" stijl alleen is dus een zwakkere bescherming dan gedacht. https://arxiv.org/abs/2607.18250
- **[MATIG]** Kim e.a. (2025, n = 23, 5–6 jaar, fNIRS): kinderen vermenselijken de AI minder dan hun ouder, maar kennen de AI toch relatief veel "waarneming" en "kennis" toe. **Aanwezigheid van een ouder** leek kinderen te helpen de AI-interactie te duiden (verkennend). https://arxiv.org/abs/2512.02179
- **[MATIG]** Jongere kinderen (3–5) vermenselijken robots meer dan oudere. Uiterlijk beïnvloedt vertrouwen, maar de resultaten zijn inconsistent. https://pmc.ncbi.nlm.nih.gov/articles/PMC7554578 , https://link.springer.com/doi/10.1007/s12369-019-00569-0
- **[MATIG]** Druga e.a.: 3–4-jarigen vinden agents vaker "slimmer dan zichzelf". Oudere kinderen zijn genuanceerder. https://robots.media.mit.edu/wp-content/uploads/sites/7/2017/06/idcwp0180-drugaACR.pdf
- **[MATIG]** Girouard-Hallam & Danovitch (2022, *Developmental Psychology*): met de leeftijd (4–5 → 7–8) vertrouwen kinderen een spraakassistent meer voor **feitenvragen**, maar een mens meer voor persoonlijke vragen. https://www.cambridge.org/core/product/00529D3B294882679C6C773B99A4D1C0 , https://www.technologyreview.com/2019/12/06/131668/why-kids-dont-trust-alexa/
- **[STERK, beleid]** Common Sense Media (april 2025, met Stanford): sociale AI-companions zijn een "**onaanvaardbaar risico**" voor iedereen onder 18. https://www.commonsensemedia.org/press-releases/ai-companions-decoded-common-sense-media-recommends-ai-companion-safety-standards
- **[ZWAK, bedrijfsstandpunt]** Sesame Workshop zegt geen antropomorfe AI-speelgoedfiguren (zoals een AI-Elmo) te zullen maken. https://fortune.com/2026/11/17/sesame-workshop-ceo-never-see-ai-powered-elmo-toy/
- **[MATIG]** Oververtrouwen kan omslaan wanneer kinderen fouten van de AI zelf zien (meisjes uit de middenbouw van het voortgezet onderwijs, n = 26). "AI Puzzlers" (kinderen sporen redeneerfouten van AI op) is ontwikkeld met kinderen. https://arxiv.org/pdf/2404.14511 , https://arxiv.org/pdf/2505.16034

**Aanbevelingen**

1. **Geen mascotte met gezicht, naam en persoonlijkheid.** Kies een **abstract, "gereedschapachtig" symbool** (bv. een vraagteken-lamp of een boek met een luidspreker). Een ander uiterlijk alleen is niet genoeg (review 2026), dus doe het vooral via **taal en gedrag**.
2. **Taal van de AI** (via de systeemprompt), *afleiding* uit Radesky e.a. en de review:
   - geen beweringen over eigen gevoelens ("ik vind dat leuk", "ik ben blij je te zien", "ik heb je gemist")
   - geen vriendschapstaal ("we zijn vrienden", "ik ben er altijd voor je")
   - zeg "deze computer" of "het programma" waar dat natuurlijk kan. Volledig "ik"-loos praten is onnatuurlijk; een neutraal "ik weet het niet zeker" mag.
   - geen vleierij ("wat een geweldige vraag!" bij elke vraag)
   - bij emotionele of persoonlijke onderwerpen: kort en warm doorverwijzen naar een volwassene (Kurian; Girouard-Hallam: voor persoonlijke vragen hoort een mens).
3. **Stem:** een duidelijk synthetische maar prettige TTS-stem, geen hyperrealistische of gekloonde stem van een bekend persoon. *Afleiding*, zwak bewijs, maar consistent met het advies om antropomorfisme te beperken.
4. **Disclosure in de interface** (AI Act art. 50 + overweging 132):
   - Eerste keer: korte gesproken uitleg (± 20 s), bijvoorbeeld: "Dit is een computerprogramma. Het heeft heel veel teksten gelezen en raadt welk antwoord past. Het is geen mens en geen vriend. Het weet veel, maar het kan zich vergissen. Twijfel je? Vraag het aan een grote mens."
   - Steeds zichtbaar: een vast label/icoon "computer" bij elk antwoord.
   - Terugkerend: af en toe (bv. bij elke nieuwe sessie) een korte herinnering in één zin.
5. **Fouten zichtbaar maken als leerstof.** De knop "Hoe weet je dat?" sluit goed aan. Voor 9–12 kun je af en toe een "speurneus"-vraag stellen: "Klopt dit volgens jouw boek of juf?" Laat de AI bij onzekerheid expliciet zeggen dat hij het niet zeker weet. *Gebaseerd op* het overtrust-onderzoek en AI Puzzlers (MATIG).
6. Per leeftijd: **3–6** krijgt regels in plaats van uitleg ("De computer kan zich vergissen, daarom kijken we samen") en de ouder legt het uit. **6–9** krijgt korte verhaaltjes ("Soms raadt de computer verkeerd, net als bij een raadspelletje"). **9–12** krijgt uitleg over hoe het werkt (voorspelt woorden, kent niet alles, kan verzinnen). Dit volgt de ICO- en Code-indeling naar leeftijd (§6).

---

## 9. Samen gebruiken (3–6): co-use-ontwerp

**Bevindingen**

- **[MATIG]** Ouderlijke aanwezigheid helpt jonge kinderen een AI-interactie te duiden en te reguleren (Kim e.a. 2025, verkennend). https://arxiv.org/abs/2512.02179
- **[STERK]** Een conversational agent die bij voorlezen vragen stelt en op het antwoord van het kind reageert, gaf bij 3–6-jarigen (n = 117) een **vergelijkbaar** begrip van het verhaal als een volwassen gesprekspartner. Volwassenen lokten wel rijkere taal uit (meer woorden, grotere woordenschat) (Xu & Warschauer e.a., *Child Development* 2021). De AI vult de ouder dus aan, maar vervangt hem niet. https://academic.oup.com/chidev/article/93/2/e149/8255019
- **[MATIG]** In Coco's Videos werkte **samen vooraf plannen** (ouder + kind) beter dan blokkeren. https://faculty.washington.edu/alexisr/CocosVideos.pdf
- **[MATIG]** Ouders doorlopen bij haperende spraak fasen van suggereren → ingrijpen → opgeven (Cheng e.a. 2018). https://faculty.washington.edu/alexisr/quack.pdf
- **[ZWAK–MATIG]** StoryBuddy (CHI 2022): chatbot voor ouder-kind-verhalen met flexibele mate van ouderbetrokkenheid. https://arxiv.org/pdf/2202.06205
- **[ZWAK]** Een Stanford-notitie (2025) adviseert voor kinderen tot 8 jaar **synchrone, door een volwassene begeleide** AI-interactie en tastbare vormen (de PDF was niet meer bereikbaar; dit staat alleen in de zoeksnippet). https://publicscholarship.stanford.edu/sites/default/files/2025-01/

**Aanbevelingen voor de 3–6-modus**

1. **Ontwerp voor twee mensen op één scherm.** Het antwoord wordt voorgelezen **voor het kind**, en eronder staat in kleinere tekst een "**tip voor de ouder**": een vervolgvraag om samen over te praten of een doe-opdracht ("Kijk samen naar de lucht vanavond…"). Zo leidt de app terug naar het gesprek tussen ouder en kind, en het kind hoeft niet te kunnen lezen.
2. Bevestiging van de vraag ("Ik hoorde: …") via een knop die **de ouder** indrukt. Het is ook prima als de ouder de vraag van het kind herformuleert en inspreekt.
3. Antwoorden heel kort (1–3 zinnen), concreet, met een vergelijking uit de leefwereld van het kind.
4. Start de sessie met een **gezamenlijk plan** ("Hoeveel vragen gaan we stellen? Wat doen we daarna?") en eindig met het afsluitscherm dat die vervolgactiviteit toont (Coco's Videos).
5. Geen modus waarin een 3–6-jarige alleen verder kan. Verlaat de ouder het scherm, dan kan de app hooguit vragen: "Is papa of mama er nog?" Dat is technisch niet af te dwingen; *afleiding*, communiceer het als afspraak naar ouders.

---

## 10. Kleur, geluid en visuele stijl

- **[ZWAK]** Er zijn geen sterke empirische kleurnormen voor kinderen gevonden. De belangrijkste harde eisen zijn toegankelijkheidseisen (contrast ≥ 4,5:1 voor tekst, WCAG 1.4.3) en: **geef nooit alleen met kleur een toestand aan** (WCAG 1.4.1); combineer met vorm en beweging. https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced (WCAG-familie)
- **[STERK, regelgeving]** Het ICO noemt het uitbuiten van kleur- en beeldassociaties als ongewenste nudge. Gebruik dus geen felrode "ga door"- en grijze "stop"-knoppen. https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/age-appropriate-design-a-code-of-practice-for-online-services/13-nudge-techniques/
- *Afleiding:* een rustig, warm palet met één accentkleur voor de microfoonknop. Geen confetti of beloningsanimaties (verschuift de motivatie van nieuwsgierigheid naar beloning). Kleine, zachte geluidjes voor statuswisselingen; volume en geluid uitschakelbaar door de ouder. Respecteer `prefers-reduced-motion`.

---

## 11. Overzicht van onzekerheden en lacunes

1. **Push-to-talk versus altijd-luisteren bij kinderen** is niet direct onderzocht. De keuze voor tik-om-te-praten rust op privacy, voorspelbaarheid en kosten, niet op UX-bewijs.
2. **Kinderen en AI-latency** (3–5 s) is niet specifiek onderzocht. De adviezen zijn afgeleid van NN/g-normen voor volwassenen en van onderzoek naar kleuters bij haperende spraak.
3. **Spraakherkenning voor 3–6-jarigen in het Nederlands** heeft vrijwel zeker een hoog foutpercentage, maar er zijn geen cijfers gevonden. Bevestigingsstap en ouder-ondersteuning zijn daarom extra belangrijk. Test dit vroeg.
4. **Lettergrootte**: het onderzoek gaat over gedrukte tekst. Pixelwaarden voor tablets zijn afgeleid.
5. **Ondertitels of woordmarkering** als leeshulp: gemengd bewijs. De meest rigoureuze recente studie vond geen extra effect.
6. **Antropomorfisme**: brede consensus dat het beperkt moet worden, maar langetermijnbewijs ontbreekt. Een niet-menselijk uiterlijk alleen beschermt beperkt; taal en gedrag tellen meer.
7. **Juridische toepasselijkheid** van de DSA-richtsnoeren en de ICO-code op Waarom (een NL-app, geen platform, niet gericht op het VK) is onzeker. Ze zijn hier gebruikt als ontwerpnorm, niet als juridisch oordeel.
8. Een aantal bronnen kon ik niet volledig lezen (EUR-Lex-tekst, de JAMA Pediatrics-PDF, de Stanford-notitie); daarvoor is op secundaire samenvattingen gesteund. Dat is per bewering aangegeven.
9. Het **tikdoel van 2 cm** komt uit NN/g-gebruikerstests (kwalitatief, niet experimenteel gemeten), maar is de best beschikbare norm en consistent met de motorische ontwikkeling.
