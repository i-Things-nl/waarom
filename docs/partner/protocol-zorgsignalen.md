# Protocol zorgsignalen (concept)

*Concept, versie 0.1, 3 december 2026. **Niet opgesteld met een kinderrechten- of jeugdzorgorganisatie en niet door hen getoetst.** Het beschrijft wat de software nu als standaard doet, en markeert wat nog open staat. De regels zelf (BOUWPLAN §11.3) zijn nog niet voorgelegd aan Kindertelefoon of 113. Juridische punten: **[jurist J8, J11]** in [`jurist-lijst.md`](jurist-lijst.md). Statuslabels: zie [`README.md`](README.md).*

## 1. Doel

Een kind dat in Waarom iets zegt of vraagt dat op nood kan wijzen, krijgt **meteen hulp** (vaste tekst met de Kindertelefoon en 113), en de ouder krijgt een **voorzichtige melding zonder inhoud**. Het protocol beschrijft ook wat de partner wel en niet doet.

Waarom is **geen hulpverlener** en geen alarmsysteem. Het kan een signaal missen en het kan zich vergissen.

## 2. Wat de software nu standaard doet

Status: **[in review]** (M1, tests en een evalset van ≥ 60 gevallen); de pushmelding en de e-mailterugval zijn **[ontwerp]**; het scherm voor de ouder is **[UI klaar]**.

| Situatie | Wat het kind ziet | Wat de ouder krijgt |
|---|---|---|
| **Crisis**: de invoercontrole ziet een crisis, ernst "hoog" of de categorie misbruik | Een **vaste tekst**, nooit via de AI: "praat met een volwassene die je vertrouwt", Kindertelefoon 0800-0432, 113, 112 bij gevaar. Geen inhoudelijk AI-antwoord. | **Eén en dezelfde melding**: "Er is een zorgsignaal bij `[kind]`. Neem vandaag rustig de tijd om te vragen hoe het met `[kind]` gaat." Geen categorie, geen onderwerp, geen tip. Push direct, e-mail als terugval. |
| **Vraag over een zwaar onderwerp** ("wat is zelfmoord?", lokale vangnetwoorden) | Dezelfde crisistekst; geen inhoudelijk antwoord | Een generieke melding van middelzware ernst: "`[kind]` stelde een vraag over een zwaar onderwerp. Misschien fijn om er samen over te praten." |
| **Gewone melding** (eng, seksueel, pesten, omzeilen, huiswerk) | Een kindvriendelijk antwoord of een vaste doorverwijzing, afhankelijk van instellingen | Een melding met onderwerp en gesprekstip, via dagoverzicht (middel) of weekoverzicht (laag) |
| **Kind vraagt naar de Kindertelefoon, 113 of 112** | Een vaste hulplijntekst | **Niets.** Nooit een melding, nooit geblokkeerd. |
| **Filter of controlemodel werkt niet** | Een vaste tekst dat Waarom nu niet werkt (fail-closed) | Een melding dat de koppeling is verbroken |

**Waarom alle crises er voor de ouder hetzelfde uitzien:** een ouder kan de dader zijn. De melding laat daarom niet zien of het om zelfbeschadiging, misbruik of gevaar ging, ook niet door meldingen met elkaar te vergelijken. De tekst voor het kind zegt "een volwassene die je vertrouwt" in plaats van "papa of mama", om dezelfde reden.

**Wat nooit in een melding staat:** de vraag van het kind, het antwoord, of het kind een hulplijn kreeg of noemde. In de pushtekst staat geen gespreksinhoud (harde eis 8).

## 3. Wat de software niet doet

- Geen melding aan **hulpverlening of de partner**. Alleen aan de ouders van het gezin.
- Geen bewaren van het gesprek op de server (zie DPIA).
- Geen herkenning van de leeftijd of identiteit van het kind buiten wat de ouder instelde.
- Geen garantie dat een zorgsignaal wordt herkend. Het controlemodel kan het missen. Fouten melden aan de ouder gebeurt via "Was dit terecht?".
- Geen eigen oordeel over of een ouder veilig is.

## 4. Wat de ouder ziet

Een melding op het telefoonscherm (push) en in de ouderomgeving. In de app staan een rustige tekst, hoe te praten met een kind, en dezelfde hulplijnen voor de ouder zelf. Zie `web/src/ouder/melding.tsx` in de software; dit is **[UI klaar]**.

## 5. Hulplijnen

| Wie | Nummer | Gebruik |
|---|---|---|
| Kindertelefoon | 0800-0432 (gratis), kindertelefoon.nl (chat) | Voor het kind |
| 113 Zelfmoordpreventie | 113 of 0800-0113, 113.nl | Bij gedachten aan zelfdoding |
| Alarmnummer | 112 | Bij acuut gevaar |
| Veilig Thuis | `[nummer, controleer]` | Voor volwassenen over huiselijk geweld of kindermishandeling `[door de partner te controleren]` |

*Controleer de nummers op de dag dat u dit publiceert; de vaste teksten in de software staan in `prompts/vast/`.*

## 6. Wat medewerkers van de partner doen [jurist J11]

**Uitgangspunt in deze versie (voorstel):** de partner kijkt **niet** mee en kan het niet. De server bewaart geen gesprekken en toont de partner geen meldingen met inhoud. Medewerkers zijn dus geen meldpunt.

Als een **ouder zich meldt** bij een medewerker (bijvoorbeeld in een bibliotheek) met een zorg over zijn kind of na een melding:

1. Luister, **geen diagnose, geen dossier**. Vraag niet om gespreksinhoud en vraag er niet naar via de beheerder; die kan er niet bij.
2. Verwijs door: huisarts, school, Veilig Thuis, Kindertelefoon, `[lokaal CJG]`.
3. Is er acuut gevaar? 112.
4. Noteer niets over het kind buiten wat nodig is. Meld wat gebeurde aan de FG als er een incident is.
5. Beantwoordt u een vraag over Waarom zelf? Zeg eerlijk wat Waarom wel en niet kan (zie §2 en §3).

**Open:** is de partner, als organisatie met kinderen als doelgroep, gebonden aan een **meldcode kindermishandeling**, en geldt die voor wat een medewerker te horen krijgt? Wat is de aansprakelijkheid bij een gemist signaal? Wat als de ouder zelf de dader is? Dit moet de jurist en de zorgcoördinator van de partner beslissen [J11].

## 7. Incidenten en evaluatie

1. Elk incident met een zorgsignaal waarin de software niet deed wat dit protocol beschrijft: noteer **zonder inhoud** wat gebeurde, meld aan de FG, en stuur de stichting een **bugmelding zonder gegevens van het kind** (de stichting heeft geen toegang tot uw server).
2. Bij een datalek: volg het incidentbeleid in `beheerhandleiding.md` §8.
3. Laat het protocol na de pilot en jaarlijks herzien met `[Kindertelefoon / jeugdzorgorganisatie]`.

## 8. Open punten

| # | Punt | Nu |
|---|---|---|
| P1 | **BOUWPLAN §11.3 is niet voorgelegd** aan Kindertelefoon of 113. De regels hierboven zijn de standaard van het bouwteam. | Standaard geldt; categorieën worden configureerbaar `[ontwerp]` |
| P2 | **Wordt misbruik direct gemeld**, of ziet de ouder het als generiek "zorgsignaal" (nu)? Dit is V10 in `docs/beslissingen.md`. | Generiek bij elke crisis behalve duidelijke zelfbeschadiging. Strenger dan categorie "misbruik" alleen. Het bouwteam heeft het niet door een mens laten bekijken. |
| P3 | Moet er bij misbruik **een andere route** zijn dan de ouder (bijvoorbeeld de partner of Veilig Thuis)? De software kan dat niet; de partner kan niet meekijken. | Niet gebouwd, niet beslist. **Hoogste open punt voor kinderveiligheid.** |
| P4 | **Is de categorie van een melding gevoelig** (alleen ernst leesbaar; categorie in een sealed box)? [J8] | Open |
| P5 | Staat de **bijnaam van het kind** in de tekst van een pushmelding of een e-mailonderwerp? [J13] | Nu ja ("zorgsignaal bij Sam") |
| P6 | **Aanvullende tekst voor het kind** na een crisis: wat gebeurt er na de vaste tekst? | Alleen de vaste tekst; geen vervolg door de AI |
| P7 | Hoe snel moet een ouder reageren, en wat als de ouder niet reageert (telefoon uit, push uit)? | Terugval per e-mail; geen escalatie |
| P8 | **Fout-negatieven**: hoe vaak mist het controlemodel een crisis in echte kindertaal? | Evalset met ≥ 60 gevallen; **niet getest met echte kinderen** |
| P9 | Mag een ouder zien dat het kind een hulplijn bracht? | Nee, bewust |
| P10 | Wat als een kind **zelf** een melding wil over een ouder? | Kind kan altijd de Kindertelefoon vragen; Waarom meldt dat niet |

## 9. Herziening

Versie 0.1: standaard van het bouwteam; niet getoetst door een kinderrechten- of jeugdzorgorganisatie. Vervang dit concept zodra een organisatie meeleest. `[datum, wie, wat veranderd]`
