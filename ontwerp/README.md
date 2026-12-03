# Ontwerp Waarom-webapp: overdracht voor het bouwteam

*3 december 2026. Dit is het visuele en interactieontwerp van de Waarom-webapp: de kind-app (tablet) en de ouderomgeving (telefoon en desktop). Bouw de app hiernaar.*

**Bron:** het ontwerpcanvas [Waarom – ontwerp kind-app en ouderomgeving](https://claude.ai/artifact/Sravr6rqV57gAERyXegsKW) (privé, van de eigenaar). De bestanden in deze map zijn een kopie daarvan.

**Achtergrond:** lees eerst `../reports/Kindvriendelijk ontwerp en ouderomgeving.md` (waarom het zo is ontworpen) en `../reports/Waarom in twee sporen - zelf hosten en partnerserver.md` (architectuur).

---

## 1. Bestanden in deze map

| Bestand | Wat | Interactief |
|---|---|---|
| `Main.dc.html` | Kind-app: beginscherm, luisteren, "Ik hoorde", denken, antwoord, "Hoe weet je dat?", werelden kiezen, eigen kleuren, "Wat zien papa en mama?" | **Ja**: hier staat ook de logica voor de werelden en het kleurcontrast |
| `Intro.dc.html` | Eerste keer: "Hoi! Ik ben een computerprogramma." | Nee |
| `Samen.dc.html` | Profiel 3–6 jaar: antwoord samen met een ouder, met een tip voor de ouder | Nee |
| `Klaar.dc.html` | De vragen van vandaag zijn op: zachte afronding met een opdracht voor de echte wereld | Nee |
| `Ouder-dashboard.dc.html` | Ouder-dashboard (responsieve pagina, desktop en telefoon) | Nee |
| `Ouder-start.dc.html` | Instellen op de telefoon, stap 2 van 5 (vragen per dag, maximum per maand) | Nee |
| `Ouder-melding.dc.html` | Zorgmelding op de telefoon | Nee |
| `thema-tokens.json` | Alle kleuren van de werelden, eigen-kleurpaletten, maten en ouderkleuren | — |
| `canvas.json` | Indeling van het canvas (niet nodig om te bouwen) | — |

**Over het formaat `.dc.html`:** dit zijn ontwerpbestanden van de ontwerptool, geen productiecode.
- `{{naam}}` is een waarde uit `renderVals()`.
- `<sc-if>` en `<sc-for>` zijn een voorwaarde en een herhaling.
- `class Component extends DCLogic` bevat de schermlogica.
- `support.js` bestaat niet in deze map: de bestanden draaien alleen in de ontwerptool.

**Gebruik ze als exacte referentie** voor opbouw, maten, teksten en kleuren, en bouw ze na in de eigen stack. Neem de kleurlogica (§4) letterlijk over.

---

## 2. Harde eisen uit het onderzoek (niet onderhandelbaar)

1. **Eén pagina, geen hash-routing** in de kind-app. iOS vraagt anders opnieuw om microfoontoestemming in een PWA op het beginscherm. Schermwissels gaan via state.
2. **Spraak:** opnemen met `getUserMedia` + `MediaRecorder`; de server transcribeert. Gebruik **niet** de Web Speech API: die werkt niet in een iOS-PWA. Ontgrendel de AudioContext bij de eerste tik op de microfoonknop.
3. **Tikdoelen ≥ 112 px**, met 16–24 px ruimte ertussen. Alleen tikken: geen vasthouden, slepen of vegen.
4. **Vier standen van de microfoonknop**, te herkennen aan vorm en beweging, niet alleen aan kleur:
   - klaar: microfoonicoon en een rustig "ademende" ring;
   - luistert: vijf bewegende balkjes en een pulserende ring;
   - denkt na: drie draaiende stippen, en de vraag wordt herhaald;
   - praat: op het antwoordscherm het label "Ik lees voor".

   Respecteer `prefers-reduced-motion`.
5. **"Ik hoorde: …" met Ja / Nog eens** voordat een vraag naar de AI gaat.
6. **Reactietijd:** binnen 0,1 s een zichtbare reactie op een tik, binnen 1 s de stand "denkt na". Het antwoord wordt gestreamd en voorgelezen vanaf de eerste zin. Geen spelletjes of beloningen tijdens het wachten.
7. **Een computer, geen vriend:**
   - een vast label "computer" in de bovenbalk;
   - een abstract symbool (een vraagteken in een cirkel), nooit een mascotte met gezicht of naam;
   - geen vleierij of vriendschapstaal in de AI-teksten.
8. **Stoppen met vragen-bolletjes** (standaard 5 per dag), nooit met een afteltimer.
   - Is de laatste vraag gebruikt, dan wordt het lopende antwoord afgemaakt en volgt `Klaar`.
   - Verlengen kan alleen via de ouder.
   - Geen streaks, badges, pushmeldingen naar het kind of automatische vervolgvragen.
9. **Werelden en kleuren zijn nooit een beloning.** Alles is meteen beschikbaar; niets hoeft te worden vrijgespeeld.
10. **"Wat zien papa en mama?"** is altijd bereikbaar via het oog-icoon. Het toont precies wat de ouder ziet, met een knop "Lees voor" en het nummer van de Kindertelefoon (0800-0432). Dat nummer wordt nooit geblokkeerd en nooit aan de ouder gemeld.
11. **Leermodus:** elk antwoord eindigt met een vraag terug aan het kind. "Hoe weet je dat?" toont drie kaarten: wie zegt dit, hoe weten zij dat, wat zeggen anderen.

---

## 3. De kind-app per scherm (`Main.dc.html`)

**Bovenbalk** (op het beginscherm, bij "Ik hoorde" en bij het antwoord):
- links: een pil met het symbool, "Waarom" en het label "computer";
- midden: vijf vragen-bolletjes en de tekst "Nog N vragen";
- rechts: twee tegels van 112×112: **Wereld** (palet-icoon) en **Ouders** (oog-icoon).

**Beginscherm:**
- **Midden:** een microfoonknop van 240 px met een glanskleurige ring van 300 px, met daaronder de titel ("Tik en vraag maar", "Ik luister…" of "Even denken…").
- **Linksonder:** de werelden-wisselaar, alleen bij meer dan één gekozen wereld en alleen in de stand klaar. Ronde knoppen van 88 px; de actieve heeft een ring.

**Verloop:** klaar → tik → luistert → tik (in de echte app ook automatisch na 1,5–2 s stilte) → "Ik hoorde".
- **Ja:** er gaat één bolletje af, de stand wordt "denkt na", en dan volgt het antwoord.
- **Nog eens:** terug naar luistert.

**Antwoord:**
- **Kaart van 1000 px breed** met:
  - "Jij vroeg: …" en een label "Ik lees voor";
  - de antwoordtekst op 30 px, regelafstand 1,45, met iets extra letter- en woordafstand;
  - een leervraag in een glanskleurig vak.
- **Knoppen** (196×116): Nog eens, Langzamer (aan/uit), Hoe weet je dat? (aan/uit), en Nieuwe vraag. Zijn de vragen op, dan wordt de laatste knop "Klaar voor vandaag" en gaat die naar `Klaar`.

**Werelden kiezen:**
- **Indeling:** een raster van 3×2 kaarten met een voorbeeld en de naam.
- **Tik** zet een wereld aan of uit. **Meerdere tegelijk mag**, maar minstens één blijft gekozen. Een nieuw gekozen wereld wordt meteen actief.
- **Onderaan:** "Eigen kleuren maken" en "Klaar".

**Eigen kleuren** (per wereld):
- **Links:** een live voorbeeld.
- **Rechts:** drie rijen (Lucht, Knop, Glans) van zeven kleurvlakken van 92 px. Het eerste vlak is de originele kleur van de wereld.
- **Knoppen:** "Zoals eerst" zet de wereld terug; "Klaar".
- **Is een gekozen combinatie slecht leesbaar**, dan past de app de kleur zelf aan en zegt dat erbij (zie §4).

**Wat zien papa en mama?** (voorbeeld voor profiel 6–8):
- **"Dit zien ze wel":** onderwerpen, een korte samenvatting, het aantal vragen.
- **"Als ze een heel gesprek lezen":** "dan zie je dat hier", met een voorbeeldregel.
- **Onderaan:** een uitleg over zorgmeldingen en het blok van de Kindertelefoon.

**Opslag:** de keuze van werelden en eigen kleuren hoort bij het kindprofiel, en wordt bewaard op de server en lokaal op het apparaat. Het is geen persoonsgegeven, maar sla het wel per kind op.

---

## 4. Kleurregels (letterlijk overnemen)

Kinderen kiezen zelf kleuren. De app garandeert de leesbaarheid; het kind hoeft daar niets voor te doen.

```js
// relatieve luminantie en contrast volgens WCAG
lum(hex)            // 0.2126 R + 0.7152 G + 0.0722 B, sRGB-gelineariseerd
contrast(a, b)      // (L1 + 0.05) / (L2 + 0.05)
textOn(bg)          // #16181D of #FFFFFF, wat het hoogste contrast geeft
ensure(fg, bg, 3.0) // als contrast < 3: meng fg in stappen van 6% richting
                    // zwart (lichte lucht, lum > 0.35) of wit (donkere lucht)
                    // tot het ≥ 3 is; meld dan "fixed" + "donkerder"/"lichter"
```

- **Knop:** `ensure(gekozenKnop, lucht, 3.0)`. Is de kleur aangepast, toon dan: "Die kleuren lijken veel op elkaar. Ik heb de knop iets donkerder/lichter gemaakt, zodat je hem goed ziet."
- **Tekst op lucht, knop, kaart en glansvak:** altijd `textOn(...)`. Een kind kiest nooit een tekstkleur.
- **Kaart (surface):** bij een donkere lucht (lum < 0,2) de lucht 13% gemengd met wit, anders `#FFFFFF`.
- **Glansvak:** de glanskleur 45% gemengd met wit (lichte lucht) of met de lucht (donkere lucht).
- **Knopschaduw:** de knopkleur 30% gemengd met zwart.

De werkende code staat in `Main.dc.html`, in de methodes `lum`, `contrast`, `mix`, `textOn`, `ensure` en `palette`. De kleuren staan in `thema-tokens.json`.

---

## 5. Overige kindschermen

- **Intro** (eerste keer, wordt voorgelezen, ± 20 s): het symbool groot, en drie regels: "Ik ben geen mens en geen vriendje", "Ik weet veel, maar ik maak ook fouten", "Vraag het ook aan een grote mens". Knoppen: "Luister nog eens" en "Ik snap het".
- **Samen (3–6):**
  - niets hoeft gelezen te worden;
  - een plaatje plus een kort antwoord op 36 px;
  - een **tip voor de ouder** in een apart vak (Inter, kleiner, gestippelde rand), zodat duidelijk is dat die voor de volwassene is;
  - alleen de knoppen Nog eens (150 px) en Vraag (190 px).
- **Klaar:** lege bolletjes; "Je vragen zijn op voor vandaag"; de onderwerpen van vandaag als labels; een opdracht ("Teken hoe een vulkaan er van binnen uitziet"); een knop "Tot morgen"; de regel "Meer vragen? Dat beslissen papa en mama." Er is **geen** knop om zelf te verlengen.

---

## 6. Ouderomgeving

**Stijl:** rustig en zakelijk, Inter, kleuren uit `thema-tokens.json` → `ouder`.

**Dashboard** (`Ouder-dashboard.dc.html`, responsief):
- **Kopbalk:** tabbladen per kind, met een stip bij een melding.
- **Meldingsbanner** bovenaan, met een link naar de melding.
- **Hoofdkolom** (`flex: 999 1 560px`):
  - "Deze week": onderwerpen met aantallen, en een gespreksopener;
  - "Gesprekken": samenvattingen, elk met de link "Heel gesprek". Een uitleg zegt dat het kind ziet wanneer een ouder een heel gesprek opent.
- **Zijkolom** (`flex: 1 1 320px`):
  - Vandaag: bolletjes en de knop "Eén vraag extra geven";
  - AI-kosten deze maand: met een balk en de koppelstatus van OpenRouter;
  - Wanneer werkt Waarom;
  - Apparaten: intrekken, en per ouderapparaat of meldingen werken;
  - Wijzigingen: wie wat veranderde; bij onenigheid geldt de strengste instelling.

**Wat de ouder ziet, per leeftijd:**

| Leeftijd | Ziet | Heel gesprek |
|---|---|---|
| 3–5 | Hele gesprekken | Ja |
| 6–8 | Samenvatting en onderwerpen | Ja, en het kind ziet dat |
| 9–12 | Onderwerpen en weekoverzicht | Alleen als het kind het deelt; daarnaast een privéhoekje met alleen zorgmeldingen |

**Instellen** (`Ouder-start.dc.html`): vijf stappen: bijnaam en leeftijdsgroep → vragen per dag en maximum per maand → tijden → stem → tablet koppelen met QR. Er is een voortgangsbalk, keuzes staan als radiokaarten, en er is één hoofdknop onderaan.

**Zorgmelding** (`Ouder-melding.dc.html`):
- het onderwerp en wat Waarom deed, **nooit de letterlijke tekst**;
- een gesprekstip;
- uitleg wat de ouder wel en niet ziet, passend bij de leeftijd;
- "Was deze melding nuttig?" Ja / Nee.

**Pushmelding** op het vergrendelscherm: alleen "Er is iets om naar te kijken bij <bijnaam>". De melding gaat naar alle ouders.

---

## 7. Nog niet getest

- **Het ontwerp zelf:** nog niet op een echte iPad bekeken, en niet getest met kinderen.
- **Eerst te testen:** de microfoon in een iPad-PWA, spraakherkenning op kinderstemmen, de vertraging van de hele keten (doel: onder 3 s tot de eerste voorgelezen zin) en passkeys in een PWA.
- **Open punt:** de regels voor zorgmeldingen moeten nog worden voorgelegd aan de Kindertelefoon of 113, en aan een jurist.
