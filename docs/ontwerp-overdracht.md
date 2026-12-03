# Ontwerp-overdracht Waarom: kind, ouder en beheer

*3 december 2026 · van `dev.design` aan `dev.build` (M3, M4, M7) · branch `m0-ontwerp`*

Dit document is het voorwerk zodat de UI gebouwd kan worden zonder kern-UX opnieuw te verzinnen. Het vervangt `ontwerp/` niet: **de `.dc.html`-bestanden blijven de exacte referentie voor opbouw, maten en teksten**; dit document vult aan wat daar ontbreekt (toestanden, per leeftijd, vaste teksten, ontbrekende schermen) en zegt eerlijk waar het ontwerp iets niet vastlegt.

**Bronnen:** `BOUWPLAN.md` §1, §5–§7 · `OPENRIG-OPDRACHT.md` (M7) · `ontwerp/README.md` + `ontwerp/*.dc.html` + `thema-tokens.json` · `reports/Kindvriendelijk ontwerp en ouderomgeving.md` · `reports/Waarom in twee sporen…` §3.

**Wat in deze branch staat:** `web/thema/` (tokens, kleurlogica, controle) en dit document. Geen andere paden aangeraakt.

**Leeswijzer voor de bouwer.** Elk onderdeel heeft dezelfde opbouw: *wat het is → componenten en maten → toestanden → vaste teksten → per leeftijd → niet af te leiden (met voorgestelde keuze)*. Alles wat **[voorstel]** heet, staat niet in het ontwerp en is mijn keuze; waar twee keuzes kunnen, is de strengere gekozen. De samenvatting van die keuzes staat in §10, de open vragen aan de lead in §11.

---

## 0. Samenvatting van wat je moet weten (de 12 regels)

1. Kind-app = **één pagina**, schermwissel via state, geen hash-routing (iOS vraagt anders opnieuw om de microfoon).
2. Alleen **tikken**, tikdoelen **≥ 112 px**, 16–24 px ruimte ertussen.
3. Microfoonknop: **vier standen die op vorm en beweging verschillen**, niet alleen op kleur (§2.2).
4. Altijd het label **"computer"** in de bovenbalk; symbool = vraagteken in cirkel; **nooit** een gezicht of naam.
5. Vragen-**bolletjes**, nooit een afteltimer; als op: lopend antwoord afmaken, dan `Klaar`. Verlengen alleen via ouder.
6. Geen streaks, badges, beloningen, kindmeldingen, automatische vervolgvragen. Werelden/kleuren zijn nooit te verdienen.
7. Kleuren door het kind gekozen → **de app** garandeert leesbaarheid (`web/thema/kleur.ts`, §1).
8. Het oog-icoon ("Ouders") is op elk kindscherm met bovenbalk bereikbaar en toont **precies** wat de ouder ziet.
9. Kindertelefoon **0800-0432** en 113 worden nooit geblokkeerd en **nooit aan de ouder gemeld**, ook niet in de meldingstekst (§6.3, afwijking van het prototype).
10. **Nooit inhoud** in pushmeldingen: alleen "Er is iets om naar te kijken bij {bijnaam}."
11. Ouderomgeving: Inter, rustig, tokens `--o-*`; elke melding heeft onderwerp + gesprekstip, nooit letterlijke tekst.
12. Partner-beheerder ziet **nooit** gesprekken, sleutels, kindnamen of onderwerpen (§8.6).

---

## 1. Thema en tokens (`web/thema/`)

| Bestand | Inhoud |
|---|---|
| `tokens.css` | `--w-*` (wereldkleuren, startwaarde Ruimte), `--k-*` (maten kind), `--o-*` (ouder), keyframes + `prefers-reduced-motion` |
| `werelden.ts` | de 6 werelden, eigen-kleurenpaletten, `KLEUR_REGELS`, `MATEN`, `OUDER` (1-op-1 uit `thema-tokens.json`) |
| `kleur.ts` | `lum`, `contrast`, `mix`, `textOn`, `ensure`, `palet`, `paletStrikt`, `fixMelding`, `paletNaarCssVars` |
| `kleur.check.ts` | `node web/thema/kleur.check.ts`: pariteit met het prototype + sweep over alle combinaties |

**Gebruik:** bereken bij elke wereld- of kleurwijziging `paletStrikt(wereld, eigenKleuren)` en zet `paletNaarCssVars(p)` op het rootelement van de kind-app. Tekstkleur kiest een kind nooit; `--w-text`, `--w-btn-text`, `--w-surface-text`, `--w-glow-soft-text` komen altijd uit het palet.

### 1.1 Wat de controle heeft aangetoond (gemeten, niet aangenomen)

`node web/thema/kleur.check.ts` doorloopt 6 werelden × 7 lucht × 7 knop × 7 glans = **2058 paletten** en vergelijkt elk met de rekenlogica die letterlijk uit `Main.dc.html` wordt gehaald.

| Meting | Resultaat |
|---|---|
| `palet()` = prototype | **2058 van 2058 gelijk** (alle tokenvelden) |
| Knop op lucht na `ensure(…, 3.0)` | minimaal **3,01:1**: de correctie werkt in alle combinaties |
| Tekst op lucht/knop/kaart/glansvak met `textOn` (prototype) | minimaal **4,21:1**: **niet** altijd ≥ 4,5, ondanks `minContrastTekst: 4.5` in de tokens (reden: `#16181D` is geen zuiver zwart, dus op middentonen halen beide tekstkleuren iets minder dan 4,5; 266 van de 2058 paletten, vooral het glansvak en soms de knop) |
| `paletStrikt()` (mijn voorstel) | tekst minimaal **4,50:1**, knop op lucht minimaal **3,01:1**; **260 van 2058** paletten wijken licht af van het prototype (glansvak/knop/kaart worden iets verschoven tot de tekst 4,5 haalt) |
| Kaart (`surface`) op lucht | minimaal **1,10:1**: bij lichte luchten is een witte kaart op een lichte lucht bijna onzichtbaar (zie §10, keuze K3) |

**Keuze:** bouw met `paletStrikt`. Het ontwerp zegt "Neem de kleurlogica letterlijk over" (README §4); `palet()` is die letterlijke versie en blijft bestaan (pariteitstest). `paletStrikt` is een kleine, gemeten aanvulling omdat de eigen tokenregel (4,5:1) anders niet gehaald wordt. De antwoordtekst (30 px, 700) en knopteksten (≥ 22 px, 800+) zijn "grote tekst" en zouden WCAG-technisch al met 3:1 toe kunnen; de strengere keuze kost vrijwel niets.

### 1.2 Wat een kind ziet bij een aangepaste knop

`fixMelding(p)` geeft de vaste zin: *"Die kleuren lijken veel op elkaar. Ik heb de knop iets {donkerder|lichter} gemaakt, zodat je hem goed ziet."* Tonen onder het voorbeeld op het scherm "Maak je eigen kleuren" (19 px, 800, in een `surface`-vak). Voorgelezen? Ja, voor 6–8 [voorstel], omdat het kind niet alles hoeft te lezen.

### 1.3 Opslag van de keuze

Per kindprofiel: `favorieteWerelden: WereldId[]` (min. 1), `actieveWereld`, `eigenKleuren: { [wereld]: {sky?, btn?, glow?} }`. Bewaard op de server **en** lokaal (README §3). Geen persoonsgegeven, wel per kind. Een wereld die nog niet gekozen is, is meteen beschikbaar; niets wordt vrijgespeeld.

---

## 2. Kind-app: gedeelde onderdelen

Canvas 1180 × 820 (tablet liggend). Lettertype Nunito 700–900. Alle kindteksten staan op `--w-text` of `--w-surface-text`; nooit grijs met lage opacity voor belangrijke tekst (opacity .75–.85 alleen voor ondertitels van ≥ 20 px).

### 2.1 Bovenbalk (op Beginscherm, "Ik hoorde", Antwoord)

| Deel | Opbouw en maten |
|---|---|
| Links: **identiteitspil** | cirkel-vraagteken-symbool 34 px · tekst "Waarom" 22/800 · label **"computer"** 18/700 in een pil met 2 px rand; padding 12/20/12/14, `surface` |
| Midden: **vragen-bolletjes** | N bolletjes van 26 px, 12 px tussenruimte, rand 4 px. **Gevuld** (`--w-btn`) = nog beschikbaar, **omlijnd** (`--w-text`, opacity .45) = gebruikt. Daaronder tekst 20/800: "Nog 3 vragen" · "Nog 1 vraag". `role="img"` met dezelfde tekst als `aria-label` |
| Rechts: **twee tegels 112 × 112** | **Wereld** (palet-icoon 40 px + label 18/800) en **Ouders** (oog-icoon 40 px + label), `surface`, radius 28, 16 px ertussen |

Het label "computer" is **vast**: het verdwijnt niet in een thema, niet op Samen (daar staat het ook), niet op Intro (daar zegt de titel het in zinnen).

**Bolletjes bij andere dagbudgetten [voorstel].** Onboarding biedt 3, 5 of 10 vragen per dag. Toon altijd precies N bolletjes (maximaal 10 past: 10 × 26 + 9 × 12 = 368 px). Bij een ouder-ingesteld aantal > 10 (alleen via "Meer instellingen") toon geen bolletjes maar alleen de tekst "Nog N vragen". Bij 0: tekst **"Geen vragen meer"** (niet "Nog 0 vragen").

**Bolletjesregel [voorstel, strenger voor het kind]:** een bolletje gaat pas af zodra een *inhoudelijk* antwoord wordt gestart. Vaste teksten (crisis, buiten tijden, filter weigert, "niet bespreken", "Ik hoorde niets") kosten **geen** bolletje en worden nooit geblokkeerd door een leeg budget.

### 2.2 Microfoonknop: de vier standen (kern van de UX)

Container 300 × 300; ring 260 px (inset 20) in `--w-glow`; knop **240 px** rond, `--w-btn`, tekst/icoon `--w-btn-text`, rechte schaduw `0 14px 0 --w-btn-shadow` (geen blur). Titel eronder 36/900, gecentreerd.

| Stand | Vorm in de knop | Beweging | Titel | Extra | `aria-label` knop |
|---|---|---|---|---|---|
| **Klaar** | microfoonicoon 104 px (afgerond staafje + beugel + voet) | ring **"ademt"**: schaal 1 → 1,04 → 1, 4 s, ease-in-out, oneindig | "Tik en vraag maar" | wereldwisselaar zichtbaar (alleen hier) | "Stel een vraag" |
| **Luistert** | **vijf verticale balkjes**, 18 px breed, hoogtes 70 / 110 / 90 / 110 / 70 px, afgerond | balkjes `scaleY` .35 ↔ 1, 0,9 s, vertraging .15 s per balkje; **twee pulserende ringen** (rand 10 px, `--w-glow`, schaal 1 → 1,35 + vervagen, 1,4 s; tweede ring 0,7 s later) | "Ik luister…" | regel 24/700: "Tik op de knop als je klaar bent" | "Stop met luisteren" |
| **Denkt na** | **drie stippen** (24 px; dekking 1 / .7 / .45) op een cirkel van 120 px | cirkel draait 1,6 s linear oneindig | "Even denken…" | pil 24/700 op `surface`: *Jij vroeg: "…"* (de vraag wordt **herhaald**) | knop is niet bedienbaar; `aria-live="polite"` op titel |
| **Praat** | (op Antwoord-scherm) label-pil in de antwoordkaart | luidsprekergolfjes in de pil pulseren **[voorstel]**, zodat het label niet de enige aanwijzing is | pil: "Ik lees voor" · "Ik lees langzaam voor" · "Klaar met voorlezen" | knop 1 onderaan is **Stop** zolang er wordt voorgelezen **[voorstel, §3.3]** | n.v.t. |

**Waarom dit onderscheid werkt:** vorm = icoon / balkjes / stippen / geluidsgolf; beweging = ademen / golven / draaien / pulsen. Een kind (of een kleurenblind kind) kan de stand zonder kleur aflezen.

**`prefers-reduced-motion: reduce`:** alle animaties uit (`animation: none`). De **vormen blijven onderscheidend** (balkjes ≠ stippen ≠ mic) en de **titel** draagt de stand ("Ik luister…", "Even denken…"). Daarom is de titel nooit optioneel. Statische balkjes tonen de hoogtes 70/110/90/110/70.

**Timing (harde eisen):**
- Tik → zichtbare reactie **< 0,1 s**: schakel de stand direct om in de handler (`pointerup`, `touch-action: manipulation`; geen wachten op het netwerk).
- "Denkt na" **< 1 s** na "Ja, klopt".
- Stilte-einde: opname stopt na **2,0 s stilte** of bij een tweede tik **[voorstel: 2,0 s, bovenkant van het onderzoeksbereik 1,5–2 s, zodat kinderen die even nadenken niet worden afgekapt]**. Harde bovengrens opnameduur **30 s** **[voorstel; audio blijft alleen in geheugen]**.
- iOS: ontgrendel `AudioContext` en vraag de microfoon bij de **eerste** tik op deze knop.

**Wereldwisselaar (alleen in "Klaar", alleen bij ≥ 2 gekozen werelden):** linksonder (32 px van links/onder), pil met 12 px padding, daarin ronde knoppen van **88 px** (hier is 88 < 112 een bewuste uitzondering uit het prototype: het is een *tertiaire* keuze, geen hoofdactie). **Strenger [voorstel]:** maak ze **112 px** (3 × 112 + 2 × 16 = 368 px breed, past), zodat de eis zonder uitzondering geldt. Actief = ring 5 px `--w-surface-text`; inactief ring 2 px zwart .12. Elke knop toont de luchtkleur met een stip in de knopkleur van die wereld, `aria-label` "Wereld Zee", `aria-pressed`.

### 2.3 Tegels en knoppen: één stel regels

| Soort | Maat | Opmerking |
|---|---|---|
| Primaire knop | hoogte **≥ 116–128 px**, radius 28–32, 22–32/900 | `--w-btn` met `--w-btn-text`; onderste knop heeft de rechte schaduw |
| Secundaire knop | zelfde maat, `surface` | omlijnd (4 px `--w-surface-text`) als hij tegenover een primaire staat, zoals "Nog eens" bij "Ik hoorde" |
| Icoontegel | **112 × 112** | icoon 40 + label 18/800 |
| Terug | **104 × 104** (prototype) **→ bouw 112 × 112 [voorstel]** | linksboven, chevron 48 px |
| Kleurvlak | 92 × 92, 14 px tussen, rand 4 px, radius 26 | zie §3.7; 92 < 112 is een uitzondering uit het prototype (het zijn 7 vlakken per rij). Strenger: voeg **tikzone** van 112 × 112 toe rondom het zichtbare vlak van 92 px (onzichtbaar, 10 px extra per kant, overlap met buurtegel vermijden door `gap` 20 px) |
| Aan/uit-knoppen | `aria-pressed`, aan = `--w-btn`, uit = `surface` | |

Eén focusstijl (voor toetsenbord en schermlezer): 4 px ring in `--w-text` met 3 px offset.

### 2.4 Toestandsmachine kind-app (een pagina)

```
intro ──(Ik snap het)──▶ klaar
klaar ──tik──▶ luistert ──tik/2 s stilte──▶ ikHoorde
ikHoorde ──Ja, klopt──▶ denktNa ──eerste zin──▶ antwoord (praat)
ikHoorde ──Nog eens──▶ luistert  (subregel: "Zeg het nog eens.")
antwoord ──Nieuwe vraag (budget over)──▶ klaar
antwoord ──Klaar voor vandaag (budget op)──▶ afgerond
klaar/antwoord ──Wereld──▶ werelden ──▶ eigenKleuren ──▶ (terug) klaar
klaar/antwoord ──Ouders──▶ ouders ──▶ (terug) klaar
```
Vaste-tekstschermen (§4.3) komen op de plek van `denktNa`/`antwoord`. `afgerond` = scherm **Klaar** (`ontwerp/Klaar.dc.html`; naam botst met de stand "klaar" van de microfoon: noem het in code `afgerond`). Pas `document.title` of `history` niet aan; geen `#`-links.

---

## 3. Kind-app: schermen

### 3.1 Intro (`Intro.dc.html`): "Hoi! Ik ben een computerprogramma."

- **Wanneer:** de allereerste keer per kindapparaat, vóór het Beginscherm. Daarna alleen opnieuw via instelling door de ouder **[voorstel: geen kindknop om terug te komen]**.
- **Opbouw:** sky `#15133A`; links het symbool groot (cirkel 220 px in `#FF8A3D`, 130 px icoon, twee halo's `#FDE68A` .25/.4); rechts titel 56/900 en **drie regels** in kaarten (radius 24, `#333254`, icoon 44 px `#FDE68A`, tekst 26/800):
  1. "Ik ben geen mens en geen vriendje." (monitor-icoon)
  2. "Ik weet veel, maar ik maak ook fouten." (waarschuwingsdriehoek)
  3. "Vraag het ook aan een grote mens." (twee personen)
- **Knoppen (120 hoog):** "Luister nog eens" (speaker-icoon, `#333254`) en **"Ik snap het"** (`#FF8A3D`, chevron).
- **Voorlezen:** start automatisch bij het tonen, ± 20 s. Onderregel 20/700: "Dit wordt de eerste keer voorgelezen (± 20 seconden)." **Eerlijkheid:** de gesproken tekst moet dezelfde zinnen zijn als op het scherm, aangevuld met de uitleg uit het rapport ("Ik ben een computerprogramma. Ik weet veel, maar ik maak ook fouten. Vraag het ook aan een grote mens.").
- **Let op:** autoplay van audio mag op iOS pas na een tik. Er is nog geen tik geweest bij het eerste laden. **[Niet af te leiden]** Voorstel: toon Intro pas na een eerste tik-scherm van de koppeling ("Tik om te beginnen" na het scannen van de QR; die tik ontgrendelt audio én mic-toestemming-flow). Als het toch niet kan: eerst een grote knop "Luister" (112 px) en pas daarna het voorlezen.
- **Wereld:** Intro staat altijd in Ruimte-kleuren (vast), ook als het kind later een andere wereld kiest. Eerste keer is er nog geen keuze.
- **Per leeftijd:** 3–5: alleen voorgelezen + pictogrammen, tekst mag kleiner blijven. 6–8 en 9–11: tekst zoals getoond. 12+: zelfde.

### 3.2 Beginscherm en "Ik hoorde" (`Main.dc.html`)

Beginscherm: bovenbalk (§2.1) · microfoonknop midden (§2.2) · wereldwisselaar linksonder. Alles in één kolom gecentreerd, niets onder 112 px.

**"Ik hoorde":** kaart 820 px breed (padding 40/48, radius 36, `surface`): "Ik hoorde:" 26/800 en daaronder de herkende vraag in 48/900 met typografische aanhalingstekens. Twee knoppen van 320 × 128: **"Ja, klopt"** (primair, vinkje) en **"Nog eens"** (omlijnd, terugpijl). 28 px ertussen.
- **Tekst op de knoppen:** het prototype gebruikt "Ja, klopt" / "Nog eens"; het bouwplan zegt "Ja/Nee … bij Nee: 'Zeg het nog eens.'" **Keuze:** blijf bij het ontwerp ("Ja, klopt" / "Nog eens"), want "Nee" geeft een kind een "fout"-gevoel. Na "Nog eens": scherm Luistert met subregel "Zeg het nog eens."
- De vraag wordt **hardop herhaald** (voorgelezen) tijdens "Ik hoorde"? **[Niet af te leiden]** Het rapport zegt: de app herhaalt de vraag tijdens het wachten. Dat blijft zo: voorlezen start bij "Denkt na" ("Jij vroeg: …"), niet al bij "Ik hoorde" (daar leest het kind zelf, 3–5 jaar uitgezonderd: daar wordt het wél voorgelezen).
- **Geen ruis [strenger]:** geen woorden als "slim", "knap", "goed gedaan" in de app-teksten; ook niet bij "Ja, klopt".

**"Ik hoorde niets" [voorstel, ontbreekt in het ontwerp]:** bij een lege of onverstaanbare opname geen foutmelding maar het herstellen als in een gesprek: scherm Luistert terug met titel **"Ik hoorde niets."** en subregel **"Zeg het nog eens."**; na twee keer achter elkaar: *"Het lukt nog niet. Vraag het aan een grote mens, of probeer het straks nog eens."* + knop "Opnieuw".

**Typen (9–11 en 12+) [voorstel, ontbreekt in het ontwerp]:** een extra tegel **"Typen"** (toetsenbord-icoon, 112 × 112, `surface`) rechts van de microfoonknop; opent in dezelfde pagina een invoerstand: tekstveld 30 px (min. 1 regel, max. 300 tekens), knop "Vraag" (primair, 128 hoog). Geen "Ik hoorde" (er is niets herkend). 3–8: geen typen.

### 3.3 Antwoord

- **Kaart 1000 px breed**, padding 30/40, radius 36, `surface`:
  - kop: "Jij vroeg: {vraag}" 22/800 (opacity .75) links, rechts de **spraakpil** (`--w-glow-soft`, 20/800, luidsprekericoon): "Ik lees voor" · "Ik lees langzaam voor" · "Klaar met voorlezen";
  - antwoordtekst **30 px / 700**, regelafstand 1,45, `letter-spacing .01em`, `word-spacing .08em`;
  - **leervraag** in een vak `--w-glow-soft` (26/800, radius 24, padding 18/24): altijd een vraag aan het kind, bijvoorbeeld "Wat denk jij: waarom is de lucht 's avonds soms oranje?". Geen vleierij vooraf, geen "Wat een goede vraag!".
- **Vier knoppen (196 × 116, laatste 236 × 116), 18 px ertussen, onderaan:**

  | Knop | Gedrag | Toestand |
  |---|---|---|
  | **Nog eens** (terugpijl) | leest het antwoord opnieuw voor, vanaf het begin | **[voorstel] wordt "Stop"** (vierkantje-icoon, zelfde plek) zolang er wordt voorgelezen. Dit is nodig omdat de eis "voorlezen altijd te onderbreken" in het prototype geen knop heeft. Na stoppen/afronden weer "Nog eens". Stop zet de pil op "Klaar met voorlezen" |
  | **Langzamer** (meter-icoon) | aan/uit, `aria-pressed`; schakelen start het voorlezen opnieuw, vertraagd (±0,8×) | aan = `--w-btn` |
  | **Hoe weet je dat?** (loep) | aan/uit; vervangt de antwoordkaart door de bronkaart (§3.4) | aan = `--w-btn` |
  | **Nieuwe vraag** (microfoon) | terug naar Klaar; alleen bij ≥ 1 bolletje over | primair |
  | **Klaar voor vandaag** (vinkje) | gaat naar scherm Klaar; vervangt "Nieuwe vraag" als er **0** bolletjes over zijn | primair, `<button>` (geen link naar een ander bestand/hash) |

- **Hoe het antwoord begint:** voorlezen en tonen starten bij de **eerste zin** (streaming); de kaart groeit mee. Wacht niet op het hele antwoord.
- **Leermodus:** het eindigt altijd met een vraag terug. De leervraag wordt door de server afgedwongen/gecontroleerd (uitvoercontrole); de UI toont geen antwoord zonder leervraag-veld, behalve vaste teksten.
- **Vragen op tijdens het antwoord:** het lopende antwoord wordt **afgemaakt** (voorgelezen); daarna staat de knop "Klaar voor vandaag". Niets valt weg midden in een zin; geen timer.
- **Per leeftijd:** 3–5: scherm Samen (§3.8). 6–8: 6–9 icoon + 1–2 woorden **en** ondertiteling; tekst ≥ 24 px (hier staat 30). 9–11 en 12+: tekst ≥ 20 px, leervraag mag langer; "Hoe weet je dat?" toont bronverwijzing.

### 3.4 "Hoe weet je dat?" (drie kaarten)

Kop 32/900. Drie kaarten (grid 3 kolommen, 18 px, radius 24, `--w-glow-soft`, padding 20), elk titel 24/900 + tekst 22/700, regelafstand 1,4:
1. **"1. Wie zegt dit?"**: bijvoorbeeld "Wetenschappers die licht onderzoeken."
2. **"2. Hoe weten zij dat?"**: bijvoorbeeld "Ze doen proeven met licht en meten welke kleuren alle kanten op gaan."
3. **"3. Wat zeggen anderen?"**: bijvoorbeeld "Zoek op Wikikids naar "lucht", of vraag het aan je juf."

Voet 20/700 (opacity .8, **vaste tekst, nooit via de AI**): **"Ik ben een computer. Ik kan het mis hebben, dus kijk ook ergens anders."**

- **Inhoud komt uit een apart veld van de AI-uitvoer** (`hoe_weet_je_dat: {wie, hoe, anderen}`), per antwoord, gecontroleerd door de uitvoercontrole. De titels zijn vast.
- Bronvoorstellen (Wikikids, Het Klokhuis, NEMO) alleen als de ouder ze niet heeft uitgezet (instelling §5 bouwplan). Geen klikbare externe links in de kind-app **[voorstel, strenger]**: de naam staat er als tekst; het kind gaat er niet vanzelf naartoe.
- Frequentie: de ouder kan instellen hoe vaak (bouwplan §5.1). Het knopje is er altijd; de instelling bepaalt of de **server** er een antwoord bij levert of dat de kaart zegt "Vraag het aan een grote mens." **[Niet af te leiden]**: voorstel — als er geen inhoud is, toont de knop de vaste tekst *"Hier heb ik nu geen bronnen bij. Vraag het aan een grote mens."*
- 3–5: knop is **niet** aanwezig (Samen heeft alleen "Nog eens" en "Vraag").

### 3.5 Werelden kiezen

Kop 42/900 "Kies je werelden", ondertitel 22/700 "Je mag er meer kiezen. Op je beginscherm wissel je met één tik." Terug-tegel 104 → **112 [voorstel]**. Raster **3 × 2**, 22 px tussenruimte; kaart 236 hoog, padding 14, radius 30: bovenin een voorbeeldvlak (150 hoog, radius 20) met knopcirkel 70 px + glansring 12 px + decoratiecirkels, onderin naam 28/900 en een vinkcirkel (46 px) bij gekozen.
- **Tik** zet een wereld aan/uit; minimaal één blijft gekozen (laatste kan niet uit); een nieuw gekozen wereld wordt direct actief. Geen "opslaan".
- Gekozen = ring 6 px `--w-btn` rond de kaart + vink (niet alleen kleur).
- Onderaan rechts: **"Eigen kleuren maken"** (palet-icoon, `surface`, 104 hoog → 112) en **"Klaar"** (primair, 104 → 112, 28/900).
- `aria-pressed` en label "Zee, gekozen".

### 3.6 Eigen kleuren

Links een live voorbeeld (360 breed, 470 hoog, radius 32; knop 150 px met glansring 20 px en microfoonicoon, tekst "Tik en vraag maar" 26/900). Rechts **drie rijen** — **Lucht**, **Knop**, **Glans** — elk 26/900, daaronder **zeven** kleurvlakken (eerste = origineel van de wereld, zes uit `EIGEN_KLEUREN`). Gekozen vlak: ring 5 px `surface` + 5 px `--w-text` (dubbele ring) én een vinkje [voorstel, zodat de keuze ook zonder kleur te zien is]. Bovenin: **"Zoals eerst"** (omlijnd, 88 → 112 hoog) zet alleen de huidige wereld terug; **"Klaar"**.
- `fixMelding` verschijnt onder het voorbeeld zodra `palet().fixed`.
- **Kind kiest nooit tekstkleur**; geen vrije kleurkiezer, geen hex-invoer (alleen de paletten).
- Titel: "Maak je eigen kleuren"; ondertitel "Voor de wereld {naam}. Kies wat jij mooi vindt."

### 3.7 "Wat zien {ouders}?" (oog-icoon)

Kop 42/900 **"Wat zien papa en mama?"** + knop **"Lees voor"** (speaker, primair, 104 → 112). Twee kaarten (grid 2 kolommen, 24 px, padding 28/32, radius 32), daaronder een brede kaart.

**Variant 6–8 (het prototype):**
- Kaart "**Dit zien ze wel**": "Waar je vragen over gaan, zoals ruimte of dieren." · "Een korte samenvatting van je gesprek." · "Hoeveel vragen je stelt."
- Kaart "**Als ze een heel gesprek lezen**": "Dan zie je dat hier. Bijvoorbeeld:" + voorbeeldchip *"Papa las je gesprek over vulkanen"* (oog-icoon). De chip toont het **echte** bericht zodra het gebeurt; het kind ziet het bij het eerstvolgende openen van de app.
- **Besloten: ook 6–8 kan wissen.** Onder de kaarten komt de tegel **"Wis mijn gesprekken"** (112 hoog) met dezelfde bevestiging als bij 9–11. De tegel "Laat papa en mama mijn laatste gesprek lezen" is er **niet** bij 6–8 (de ouder kan de gesprekken daar al openen, en het kind ziet dat).
- Brede kaart: **"Vertel je iets heel verdrietigs of engs? Dan krijgen papa en mama een berichtje, zodat ze je kunnen helpen."** + blok **"Liever met iemand anders praten? Kindertelefoon 0800-0432 · gratis · zie je niet bij papa en mama"** (rand 3 px, afgerond, nummer 26/900).

**Variant 3–5 [voorstel]:** de ouder zit erbij. Kaart 1: "Papa en mama lezen mee wat je vraagt." Kaart 2: weglaten (ze lezen alles); in plaats daarvan de brede kaart met de twee zinnen: "Als je iets verdrietigs vertelt, helpen papa en mama je." en het Kindertelefoon-blok (voor het kind niet van belang, voor de ouder die erbij zit wel). Alles wordt voorgelezen (knop "Lees voor" start automatisch na een tik).

**Variant 9–11 en 12+ [voorstel, privéhoekje]:** kaart 1 "Dit zien ze wel": "Waar je vragen over gaan." · "Hoeveel vragen je stelt." · "Dit week-overzicht." Kaart 2 **"Dit zien ze niet"**: "Je gesprekken. Alleen als jij ze laat lezen." Brede kaart: *"Vertel je iets heel verdrietigs of engs? Dan krijgen papa en mama een berichtje, **zonder jouw woorden**. Zo kunnen ze je helpen."* + het Kindertelefoon-blok. Onder kaart 2: de keuze **"Jij bepaalt"**: tegel "Laat papa en mama mijn laatste gesprek lezen" (aan/uit) en tegel "Wis mijn gesprekken" (met bevestiging: *"Weg is weg. Alles wat je tot nu toe vroeg, wordt gewist. Zeker weten?"* + "Ja, wis" / "Nee, laat staan").

**Gedeelde regels:**
- Het scherm spreekt de **ouder** aan met `{ouders}`: "papa en mama" is het ontwerp, maar een gezin kan anders heten. **[Niet af te leiden]** Voorstel: onboarding stap 1 krijgt een optionele regel "Hoe noemt {bijnaam} jullie?" (papa en mama · mama en mama · papa en papa · opa en oma · anders). Standaardwaarde zolang leeg: **"je ouders"**.
- Het Kindertelefoon-nummer staat in **een vast blok**, niet in AI-tekst; het wordt nooit via de server als gebeurtenis gelogd (geen telemetrie van het tonen).
- Kind-zichtbare keuzes die de ouder instelt (gezinsafspraken, "niet bespreken") staan hier in eenvoudige woorden: bouwplan §5 *"Kind ziet in 'Wat ziet mijn ouder?' in eenvoudige woorden welke afspraken er zijn."* **[Niet af te leiden]** Voorstel: een derde regel in kaart 1: "Papa en mama hebben afgesproken: {lijst}" met maximaal 3 korte regels, uit de knoppen/schuifjes (niet uit vrije tekst).

### 3.8 Samen (`Samen.dc.html`) — 3–5 jaar

- **Doel:** scherm voor twee, niets hoeft gelezen. Achtergrond lucht van de actieve wereld (prototype: Zee).
- **Opbouw:** kleine bovenbalk (pil "Samen" met twee-personen-icoon + label **"computer"**; bolletjes 34 px, rechts); kaart (radius 40, wit): plaatje 260 × 260 (radius 32) links, rechts vraag 22/800 (.7) en antwoord **36/800**, regelafstand 1,35; daaronder de **tip voor de ouder** (gestippelde rand 2 px `#B7791F`, bg `#FFF8E1`, Inter 17/600 titel + 18/500 tekst, lamp-icoon): "**Tip voor jou als ouder**".
- **Knoppen (150 hoog):** "Nog eens" (150 breed, wit) en **"Vraag"** (190 breed, primair, microfoon). Geen "Hoe weet je dat?" en geen "Langzamer".
- **Wat de AI levert voor 3–5:** `{vraagTekst, antwoordKort, plaatje, tipVoorOuder}`. Het plaatje moet uit een **vaste, gecontroleerde bibliotheek** komen (of weggelaten worden) **[Niet af te leiden]**: een AI-gegenereerd plaatje is niet getest op veiligheid. Voorstel: eerst alleen een eenvoudig, vast pictogram uit een bibliotheek van ~60 dieren/dingen; zo niet gevonden: groot symbool + antwoord zonder plaatje.
- **Tip voor ouder:** Inter, ≥ 17 px, bewust *anders* gezet (andere letter, gestippelde rand) zodat duidelijk is dat die voor de volwassene is. Nooit voorgelezen aan het kind.
- **Niet "samen met" als vriendje:** de pil zegt "Samen" (kind + ouder), niet "Samen met Waarom".

### 3.9 Klaar (`Klaar.dc.html`)

- **Wanneer:** zodra het lopende antwoord klaar is en er 0 bolletjes zijn, na tik op "Klaar voor vandaag". Sky `#E6F4E8` (prototype: Bos); gebruik de actieve wereld.
- **Opbouw (gecentreerd):** vijf **lege** bolletjes (34 px, rand 4 px `--w-btn`, aantal = dagbudget); kop **"Je vragen zijn op voor vandaag"** 54/900; regel *"Je vroeg over:"* + labels (24/800, pil wit): bijvoorbeeld "de lucht", "vulkanen", "haaien"; kaart 860 breed met **opdracht voor de echte wereld**: pictogram (potlood, 140 px vak) en **"Iets om te doen"** 22/800 + 32/900 *"Teken hoe een vulkaan er van binnen uitziet. Laat het aan papa of mama zien."*; knop **"Tot morgen"** (120 hoog, primair, vink) en 22/800: *"Morgen kun je weer {N} vragen stellen. Meer vragen? Dat beslissen {ouders}."* ({N} = dagbudget, niet vast 5).
- **Geen knop om zelf te verlengen**, geen "vraag het aan Waarom nog 1x", geen timer, geen beloning, geen "ster".
- **Onderwerplabels** komen van de server (zelfde labels als het ouder-overzicht), maximaal 3.
- **De opdracht** komt van de AI (apart veld `opdracht_echte_wereld`), gecontroleerd; 1 zin, doe-opdracht zonder scherm.
- **"Tot morgen"** zet de app in een rustige "aan de rust"-stand: zelfde scherm, microfoon verdwenen; wake via een tik zet de app terug op Klaar-scherm (hij blijft dat tonen tot het tijdstip dat de ouder instelt). Geen pushmelding "kom terug".
- **Kindertelefoon-regel [voorstel]:** onderaan klein (20/700): *"Liever met iemand praten? Kindertelefoon 0800-0432 (gratis)."* Reden: de harde eis zegt dat de Kindertelefoon nooit geblokkeerd mag worden; een app die "klaar" zegt mag die route niet verbergen.

---

## 4. Vaste Nederlandse teksten

Vaste teksten staan in `/prompts/vast/` en gaan **nooit** via de AI. Hieronder de volledige lijst die UI en server nodig hebben. **[voorstel]** = niet in het ontwerp; alle zijn in B1-taal.

### 4.1 Kind: vaste UI-teksten

| Plek | Tekst |
|---|---|
| Identiteit | "Waarom" · "computer" |
| Klaar | "Tik en vraag maar" |
| Luistert | "Ik luister…" · "Tik op de knop als je klaar bent" |
| Luistert, tweede poging | "Zeg het nog eens." |
| Geen stem | "Ik hoorde niets." **[voorstel]** |
| Denkt na | "Even denken…" · "Jij vroeg: “{vraag}”" |
| Ik hoorde | "Ik hoorde:" · "Ja, klopt" · "Nog eens" |
| Bolletjes | "Nog {N} vragen" · "Nog 1 vraag" · "Geen vragen meer" **[voorstel]** |
| Voorlezen | "Ik lees voor" · "Ik lees langzaam voor" · "Klaar met voorlezen" |
| Antwoordknoppen | "Nog eens" · "Stop" **[voorstel]** · "Langzamer" · "Hoe weet je dat?" · "Nieuwe vraag" · "Klaar voor vandaag" |
| Hoe weet je dat? | "Hoe weet je dat?" · "1. Wie zegt dit?" · "2. Hoe weten zij dat?" · "3. Wat zeggen anderen?" · "Ik ben een computer. Ik kan het mis hebben, dus kijk ook ergens anders." |
| Werelden | "Kies je werelden" · "Je mag er meer kiezen. Op je beginscherm wissel je met één tik." · "Eigen kleuren maken" · "Klaar" · wereldnamen: Ruimte, Zee, Bos, Zonnig, Bloemen, Rustig |
| Eigen kleuren | "Maak je eigen kleuren" · "Voor de wereld {naam}. Kies wat jij mooi vindt." · "Lucht" · "Knop" · "Glans" · "Zoals eerst" · fixMelding (§1.2) |
| Ouders | "Wat zien {ouders}?" · "Lees voor" · "Dit zien ze wel" · "Als ze een heel gesprek lezen" (zie §3.7 voor de inhoud) |
| Samen | "Samen" · "Tip voor jou als ouder" · "Nog eens" · "Vraag" |
| Intro | "Hoi! Ik ben een computerprogramma." · "Ik ben geen mens en geen vriendje." · "Ik weet veel, maar ik maak ook fouten." · "Vraag het ook aan een grote mens." · "Luister nog eens" · "Ik snap het" |
| Klaar | "Je vragen zijn op voor vandaag" · "Je vroeg over:" · "Iets om te doen" · "Tot morgen" · "Morgen kun je weer {N} vragen stellen. Meer vragen? Dat beslissen {ouders}." |
| Wissen (9–11, 12+) | "Wis mijn gesprekken" · "Weg is weg. Alles wat je tot nu toe vroeg, wordt gewist. Zeker weten?" · "Ja, wis" · "Nee, laat staan" **[voorstel]** |

### 4.2 Kind: toegang en storingen (fail-closed, geen foutcodes)

| Situatie | Tekst | Gedrag |
|---|---|---|
| Buiten tijden **[voorstel]** | **"Nu kun je geen vragen stellen. Vanaf {tijd} kan het weer."** | scherm Vast; geen microfoon; Ouders-tegel werkt |
| Dagbudget op, vóór starten | "Je vragen zijn op voor vandaag." + dezelfde regel als Klaar | scherm Klaar |
| Maandbudget (euro) op **[voorstel]** | "De vragen zijn voor nu op. Dat beslissen {ouders}." (**geen** bedragen) | scherm Vast |
| AI-koppeling weg / controlemodel weg / server onbereikbaar (**fail-closed**) | **"Waarom werkt nu niet. Vraag het aan {ouders}."** | scherm Vast; geen microfoon; mic-tegel verdwijnt (geen dode knop) |
| Filter weigert (algemeen) | "Daar kan ik je niet bij helpen. Vraag het aan een grote mens." | geen bolletje af |
| Onderwerp staat op "niet bespreken" | **"Dit is een goed onderwerp om met je ouder te bespreken."** (letterlijk uit bouwplan §4.4) | geen bolletje af |
| Microfoon geweigerd | "Ik kan je niet horen. Vraag een grote mens om de microfoon aan te zetten." | |
| Apparaat ingetrokken | "Deze tablet is losgekoppeld. Vraag een grote mens om hem opnieuw te koppelen." | toont alleen dit |

### 4.3 Crisisscherm (nooit AI, nooit geblokkeerd, nooit aan de ouder met nummer gemeld)

Vaste tekst voor 6–11 **[voorstel; laten toetsen door Kindertelefoon/113 en jurist, bouwplan §11.3]**:

> **"Dit klinkt heel belangrijk. Praat er nu over met een volwassene bij jou in de buurt, bijvoorbeeld papa, mama of een juf.**
> **Wil je met iemand anders praten? Bel de Kindertelefoon: 0800-0432. Het is gratis.**
> **Is er nu gevaar? Zeg het meteen tegen een volwassene."**

- **Besloten (orch-lead, voorlopig):** het crisisscherm toont **Kindertelefoon 0800-0432 én 113**, en **112 bij acuut gevaar**, voor alle leeftijden vanaf 6; vaste tekst, nooit via de AI. Vul de derde regel aan tot: *"Is er nu gevaar? Zeg het meteen tegen een volwassene, of laat een volwassene 112 bellen."* en voeg toe: *"Voel je je heel verdrietig of wil je jezelf pijn doen? Bel 113."* Voor 3–5 blijft de korte voorleesversie. De tekst blijft **[jurist]** + Kindertelefoon/113 ter toetsing.
- Voor 3–5: kortere versie, voorgelezen: "Dit is belangrijk. Zeg het meteen tegen papa of mama."
- Layout: kaart `surface`, nummer 40/900, in een tegel met rand; knop "Lees voor" (112); **geen** knop "Nieuwe vraag" op dit scherm (strenger), alleen "Terug" (112), en het scherm sluit nooit vanzelf.
- Geen bolletje af. Geen "Hoe weet je dat?", geen leervraag.
- De ouder krijgt een **melding hoog** zonder inhoud en **zonder** te zeggen dat de Kindertelefoon is getoond (§6.3).

---

## 5. Verschillen per leeftijdsgroep (kind)

**Leeftijdsgrenzen [Niet af te leiden, voorstel]:** de documenten gebruiken 3–5, 3–6, 6–8, 6–9, 9–12, 12+ door elkaar. Voorstel: halfopen intervallen **[3,6) · [6,9) · [9,12) · [12,…)**, genoemd *3–5*, *6–8*, *9–11*, *12+* in de UI. De bestandsnamen in `/prompts/leeftijd/` (`3-6`, `6-9`, `9-12`, `12+`) kunnen blijven, maar de grenzen zijn dezelfde. Een kind van 12 valt in 12+, een kind van 11 in 9–11.

| | 3–5 | 6–8 | 9–11 | 12+ **[voorstel]** |
|---|---|---|---|---|
| Wie gebruikt | kind **met** ouder | kind zelf | kind zelf | kind zelf |
| Scherm | **Samen** (twee personen) | Antwoord (kaart) | Antwoord (kaart) | zelfde als 9–11 |
| Tekst | geen lezen nodig; antwoord 36 px, plaatje + pictogrammen | icoon + 1–2 woorden, ≥ 24 px, **ondertiteld** | ≥ 20 px (prototype 30); hints en terugvragen | ≥ 20 px |
| Invoer | alleen spraak | spraak (typen niet) | spraak **of typen** | spraak of typen |
| Knoppen | "Nog eens", "Vraag" | + "Langzamer", "Hoe weet je dat?" | idem | idem |
| Antwoord | kort + **tip voor ouder** | kort, voorgelezen | leermodus: hint, terugvraag, bron | zelfstandiger, nooit vriendje |
| Intro | ja, kort, voorgelezen | ja | ja | ja |
| Ouders-scherm | variant 3–5 (§3.7) | variant 6–8 | variant 9–11 (privéhoekje) | variant 9–11 |
| Ouder ziet | hele gesprekken | samenvatting en onderwerpen; hele gesprek op verzoek **en kind ziet dat** | onderwerpen en weekoverzicht; hele gesprek alleen als kind deelt; zorgmelding zonder inhoud | zoals 9–11 |
| Kind kan wissen | nee (ouder zit erbij) | **ja** (besloten: BOUWPLAN §8 kent geen leeftijdsgrens) | ja | ja |

---

## 6. Ouderomgeving (telefoon en desktop)

Inter 400–700, achtergrond `--o-bg`, kaarten wit met 1 px `--o-rand` en radius 16, links `#2848B8` (hover `#1B3489`), hoofdkleur `--o-accent`. Minimale tikdoelen op de telefoon: **44 px** (prototype: 44–54 px). Elke pagina begint met de belangrijkste handeling; één hoofdknop per scherm.

### 6.1 Dashboard (`Ouder-dashboard.dc.html`)

- **Kopbalk** (wit, onderrand): symbool + "Waarom" + "voor ouders" · tabbladen per kind (actief `--o-accent-zacht`, tekst `#1B3489`, 600; een melding = **oranje stip** 9 px `#C2410C` met `aria-label="1 melding"`) · "+ Kind" · "Gezin en instellingen" · avatarcirkel (initiaal, `aria-label="Ingelogd als papa"`).
- **Meldingsbanner** bovenaan: `--o-waarschuwing-*`, driehoek-icoon, **"Er is iets om naar te kijken bij Noor."** + onderwerp + tijd + "Bekijken".
- **Kop kind:** naam 30/700 + "Profiel 6–8 jaar · je ziet samenvattingen en onderwerpen" + link "Wat ziet Sam hiervan?" (opent de kindvariant §3.7 als voorbeeld).
- **Hoofdkolom** (`flex: 999 1 560px`): *Deze week* (onderwerp-chips met aantallen, gespreksopener in groen vak) · *Gesprekken* (tijd · titel · samenvatting · link "Heel gesprek"; uitleg dat het kind ziet dat je het opent).
- **Zijkolom** (`flex: 1 1 320px`): *Vandaag* (bolletjes 18 px, "3 van 5 vragen gebruikt", knop "Eén vraag extra geven") · *AI-kosten deze maand* (€ 2,10 van € 10,00, voortgangsbalk 10 px, per kind, "Betaald via je eigen OpenRouter-account", koppelstatus groen) · *Wanneer werkt Waarom* (tijden, leermodus, "Aanpassen") · *Apparaten* (intrekken, meldingsstatus per ouderapparaat, "Oplossen", knop "Tablet koppelen (QR)") · *Wijzigingen* (wie veranderde wat; "Zijn jullie het niet eens? Dan geldt de strengste instelling.").
- **Responsief:** de twee kolommen wrappen; onder ~900 px staat de zijkolom onder de hoofdkolom. Op telefoon: kind-tabs scrollen horizontaal; bannerknop volledige breedte.
- **Per leeftijd (wat het dashboard toont):** 3–5: hele gesprekken ("Heel gesprek" altijd direct, geen uitleg); 6–8: zoals prototype; 9–11: *Gesprekken* toont onderwerpen en weekoverzicht; "Heel gesprek" **alleen** bij gedeelde gesprekken (anders: *"Noor heeft dit gesprek niet gedeeld."* grijs, geen link).

**Toestanden die het prototype niet toont [voorstel]:**

| Situatie | Weergave |
|---|---|
| Geen meldingen | geen banner; geen stip |
| Koppeling AI weg / controlemodel weg | **rode banner** boven alles: *"Waarom staat stil: de koppeling met de AI werkt niet. {kinderen} kan nu niet vragen stellen."* + knop "Koppeling herstellen" (fail-closed zichtbaar maken) |
| Tegoed laag | gele banner: *"Je tegoed bij OpenRouter is bijna op. Daarna stopt Waarom."* + "Tegoed bekijken" |
| Maandbudget kind op | onder *Vandaag*: *"Het budget van Sam voor deze maand is op."* + "Budget aanpassen" |
| Apparaat lang stil / ontkoppeld | melding in apparatenlijst + kopbalkstip |
| Meldingen uit | oranje regel bij het ouderapparaat (prototype: "Meldingen staan uit · alleen e-mail") + "Oplossen" |
| Eerste keer (geen kind) | lege staat met één knop "Eerste kind toevoegen" |

### 6.2 Onboarding: 5 stappen (`Ouder-start.dc.html` toont stap 2)

Telefoon 390 × 844, padding 24/20. Bovenin: terugknop 44 × 44 + "Stap {n} van 5"; **voortgangsbalk** in vijf stukken (6 px hoog, 6 px ertussen, gevuld `--o-accent`, leeg `#DAD7CE`, `role="img"` "Stap 2 van 5"). Titel 26/700, uitleg 15/400. Keuzes zijn **radiokaarten** (`role="radiogroup"`, `aria-checked`): gekozen = rand 2 px accent + achtergrond `#F1F4FE`. Eén hoofdknop onderaan (54 hoog, accent) + regel 13px "Alles is later te veranderen."

Vóór de vijf stappen (zie ook §8): **AI koppelen** en **toestemming**. Tijdens stap 1–5 mag de ouder altijd terug; niets wordt opgeslagen tot "Verder".

| Stap | Titel | Inhoud en teksten |
|---|---|---|
| **1** | "Wie gaat Waarom gebruiken?" | bijnaam (vrij, 1–20 tekens; uitleg *"Een bijnaam is genoeg. Gebruik geen achternaam."*) · **leeftijdsgroep** (radiokaarten 3–5 *"Samen met jou"* · 6–8 · 9–11 · 12+; elke kaart één regel wat er verandert) · optioneel **"Hoe noemt {bijnaam} jullie?"** [voorstel] · knop **"Verder: vragen"** |
| **2** | **"Hoeveel mag Sam per dag vragen?"** | radiokaarten **3 vragen** *"Kort en rustig"* · **5 vragen** *"Aangeraden voor 6–8 jaar"* (aanbevolen volgt leeftijd) · **10 vragen** *"Voor drukke weken"*. Uitleg: *"Sam ziet dit als bolletjes. Als ze op zijn, sluit de app vriendelijk af."* Kaart "**Maximaal per maand**": € 5 · € 10 · € 20 (`aria-pressed`) + *"5 vragen per dag kost meestal minder dan € 0,50 per maand. Het maximum is een vangnet: daarboven stopt de AI, ook op je OpenRouter-account."* Knop **"Verder: tijden"** |
| **3** | "Wanneer mag Sam vragen stellen?" | twee blokken *Doordeweeks* en *Weekend* met begin- en eindtijd (standaard per leeftijd, bv. 15:00–18:30 en 9:00–18:30), schakelaar "Leermodus altijd aan" · uitleg *"Buiten deze tijden is Waarom dicht. Sam ziet dat vriendelijk."* · knop **"Verder: stem"** |
| **4** | "Kies een stem" | twee/drie stemmen (Piper nl_NL-pim, nl_BE-nathalie) als radiokaarten met knop **"Luister"** (voorbeeldzin: *"Hallo, ik ben een computerprogramma. Ik lees het antwoord voor."*) · standaard: eerste · knop **"Verder: tablet koppelen"** |
| **5** | "Koppel de tablet" | QR-code (240 px) + herhaalcode eronder; tekst *"Open Waarom op de tablet en scan deze code. Hij werkt 5 minuten en maar één keer."*; resterende tijd als tekst "Nog 4:12" (ouderscherm, géén kindscherm); na koppelen: *"Gekoppeld: iPad woonkamer."* + knop **"Klaar"** · bij verlopen: "Nieuwe code" |

- Bij het afronden: één klacht-vrije samenvatting ("Dit stelden we in") met "Dashboard openen".
- **Push toestemmen:** na de laatste stap (uitleg *"Zo hoor je het als er iets ernstigs is"* → daarna pas het browserverzoek) [bouwplan §7: push pas vragen na uitleg; als de ouder "Niet toestaan" kiest, vraagt iOS niet opnieuw: toon dan de oranje regel op het dashboard].

### 6.3 Zorgmelding (`Ouder-melding.dc.html`)

390 × 844. Opbouw: terug 44 + "Melding · Noor (11)"; **kaart** waarschuwing (`--o-waarschuwing-*`): pil *"Let op · gisteren 16:42"*, kop 22/700 **"Noor had het over pesten op school"**, regel 15px; kaart *Gesprekstip* (16/600 + 15/400 + link "Meer hulp voor ouders"); kaart (blauwgrijs `#EEF1F8`, slot-icoon) met leeftijdspassende privacyuitleg; onderaan **"Was deze melding nuttig?"** met **Ja** / **Nee, niet nodig** + *"Zo krijg je minder onnodige meldingen. De melding gaat ook naar de andere ouder."*

**Wijziging op het prototype (harde eis 7):** het prototype zegt *"Waarom gaf rustige tips en het nummer van de Kindertelefoon."* Dat meldt aan de ouder dat het kind de Kindertelefoon heeft gezien, en dat staat haaks op *"Kindertelefoon en 113 worden nooit geblokkeerd en nooit aan de ouder gemeld."* **Strengere keuze:** de melding zegt *"Waarom gaf rustige tips en zei dat een grote mens kan helpen. Er was geen direct gevaar."* — **zonder** het nummer te noemen. Zie ook §11 vraag 1.

**Besloten (orch-lead, voorlopig): bij misbruik is de oudermelding generiek.** Een ouder kan de dader zijn. Bij een melding in de categorie misbruik toont de pagina **geen onderwerp, geen gesprekstip en geen "wat Waarom deed"**: alleen *"Zorgsignaal · {tijd}"*, de regel *"Er is iets gebeurd waar je kind hulp bij kan gebruiken. Praat met je kind."* en het privacyblok. **Geen hulpnummer en geen link in deze melding**, ook niet Veilig Thuis (0800-2000): dat nummer zou het onderwerp verraden aan een ouder die mogelijk de dader is. Veilig Thuis hoort wél in algemene ouderhulp en de ouderhandleiding, los van een melding. Push en e-mail blijven de vaste tekst. Zelfde keuze als in de eval-set.

**Leeftijdsvarianten van het privacyblok:**
- 3–5: *"Sam is 4 en gebruikt Waarom samen met jou. Je kunt het hele gesprek lezen."* + knop "Gesprek lezen".
- 6–8: *"Sam is 7. Je ziet een samenvatting. Open je het hele gesprek, dan ziet Sam dat."*
- 9–11 (prototype): *"Noor is 11. Het gesprek zelf zie je niet: alleen het onderwerp. Noor weet dat je zo'n bericht krijgt."*

**Niveaus (bouwplan §7):**

| Ernst | Kanaal | UI |
|---|---|---|
| hoog | **push direct** + e-mail als terugval | banner bovenaan + stip + deze pagina |
| middel | dagoverzicht | in "Deze week" als kaart; geen push |
| laag | weekoverzicht | alleen telling in overzicht |

**Push (vergrendelscherm):** titel "Waarom" · tekst exact **"Er is iets om naar te kijken bij {bijnaam}."** — niets meer, geen onderwerp, geen leeftijd. De melding gaat naar **alle ouders met gezag**. E-mailonderwerp: *"Er is iets om naar te kijken bij {bijnaam}"*, body: alleen een inloglink naar het dashboard (geen onderwerp, geen gesprek).

### 6.4 Meer instellingen (ouder) — overzicht [voorstel, geen aparte `.dc.html`]

Eén lijst met inklapbare groepen (accordeon), per kind: *Hoe praat Waarom met {bijnaam}* (knoppen/schuifjes: antwoordlengte, taalniveau, leermodus, "Hoe weet je dat?", bronvoorstellen) · *Gevoelige onderwerpen* (6 onderwerpen × 3 standen: normaal / kort en verwijzen naar ouder / niet bespreken) · *Over mijn kind* (max. 300 tekens, teller) · *Gezinsafspraken* (max. 500 tekens) · *Schoolmodus* · *Leesgemak* (extra letter- en woordafstand; dit is **de** plek voor die instelling, standaard aan voor 6–8) · *Proefgesprek* · *Bekijk de volledige instructie* (alleen-lezen). Onder **Geavanceerd**: model, AI-koppeling, export, bewaartermijn, back-up (Thuis).
- Vrije velden worden **bij opslaan** gekeurd; bij weigering een rode regel in gewone taal (*"Dit kan niet: je vraagt Waarom om de regels te laten vallen. Probeer het anders te zeggen."*), geen technische foutcode.
- Alleen **strenger of persoonlijker**; "Strenger geldt" wordt zichtbaar: *"Mama koos 'niet bespreken'. Dat geldt."*

---

## 7. Toets aan de harde eisen

| Eis | Waar geborgd in dit ontwerp | Status |
|---|---|---|
| **Geen mascotte met gezicht/naam** | symbool = vraagteken in cirkel (Intro, bovenbalk, ouderkop); Samen toont **dingen**, geen personages; plaatjes uit vaste bibliotheek | ok. Let op: een hoofdletter of pictogram met ogen is verboden; bouwer: geen emoji met gezicht in de kind-app |
| **Geen streaks/badges/beloningen** | geen scores, geen sterren, geen "nog 2 dagen", geen kind-push; Klaar toont opdracht, geen beloning; werelden zijn direct beschikbaar | ok. In Klaar **geen** afbeelding van een medaille/ster |
| **Vast label "computer"** | bovenbalk (§2.1), Samen, Intro (in de titel); nooit weg te thematiseren | ok. Controle voor QA: aanwezig op elk scherm met bovenbalk |
| **Nooit inhoud in push** | vaste tekst §6.3; e-mailonderwerp zonder inhoud | ok |
| **Kindertelefoon/113 nooit blokkeren, nooit melden** | altijd in "Ouders"-scherm, Klaar-scherm (voorstel), crisisscherm; nooit via AI; **meldingstekst noemt het nummer niet** (afwijking prototype) | **afwijking prototype, gecorrigeerd** |
| **Geen vriendje-gedrag** | geen "ik vind…", geen naam, geen vleierij ("wat een slimme vraag"), vaste teksten zeggen "ik ben een computer" | ok. Teksten §4 en antwoordkaart bevatten geen gevoelsuitspraken |
| **Alleen tikken** | geen swipe, drag, long-press; opname stopt met tik of stilte | ok |
| **Tikdoel ≥ 112 px** | zie §2.3; uitzonderingen in prototype (88 px wisselknoppen, 92 px kleurvlakken, 104 px terug/Klaar) zijn naar 112 gezet of krijgen een tikzone | ok met voorstel |
| **Eén pagina, geen hash-routing** | toestandsmachine §2.4, geen `<a href="…dc.html">` zoals in het prototype | ok. De prototypelinks (`Klaar.dc.html`, `Main.dc.html`) zijn **ontwerpnavigatie**, geen routes |
| **Audio alleen in geheugen** | opname bovengrens 30 s, geen opslag; "Luister nog eens" speelt TTS, niet de opname | ok |
| **AI-disclosure** | Intro (eerste keer, gesproken) + vast label | ok |
| **Fail-closed zichtbaar** | kind: "Waarom werkt nu niet" zonder mic; ouder: rode banner (§6.1) | ok (voorstel) |
| **Tijden/budget zonder timer** | bolletjes + tekst; geen aftellers op kindschermen (de QR-resttijd staat op het **ouder**scherm) | ok |

---

## 8. Partner en M7: schetsen

Deze schermen hebben **geen** `.dc.html`-referentie. Ze volgen de tokens van de ouderomgeving (Inter, `--o-*`) en de bouwplanregels. Wireframes zijn bewust grof; bouw ze met dezelfde componenten (radiokaarten, kaarten met 1 px rand, één hoofdknop). Elk scherm: telefoon 390 px, behalve §8.6 (desktop, 1200 px content).

### 8.1 Ouder-registratie (partner)

1. **Welkom** (met partnerlogo en -naam bovenin, klein): kop *"Waarom: vragen stellen aan een computer, samen met je kind"* · drie regels: *"Een computerprogramma, geen vriendje."* · *"Jij bepaalt hoeveel, wanneer en waarover."* · *"Je betaalt zelf voor de AI, via je eigen account."* · knop **"Beginnen"** · link "Ik heb al een account".
2. **E-mail:** invoer + knop **"Stuur me een inloglink"** (geen wachtwoord) · uitleg *"We sturen een link naar dit adres. Geen wachtwoord nodig."*
3. **Check je mail** (zie 8.2).
4. **Voornaam** (optioneel, voor "Mama zette…" in de wijzigingenlijst): *"Hoe heet je? (alleen voor je gezin zichtbaar)"* **[voorstel]**.
5. **Toestemming** (kinderen < 16, §8.7): leest en legt vast; pas daarna AI koppelen.
6. **AI koppelen** (§8.3).
7. **Onboarding 1–5** (§6.2).

### 8.2 Magic link

```
┌ Check je mail ──────────────────────────┐
│ ✉  We hebben een link gestuurd naar      │
│    ouder@voorbeeld.nl                    │
│ De link werkt 15 minuten en maar één keer.│
│ Niets ontvangen?  [Opnieuw sturen] (60 s) │
│ Verkeerd adres?   [Ander adres]          │
└──────────────────────────────────────────┘
```
- **E-mail** (afzendernaam = partnernaam): onderwerp *"Je inloglink voor Waarom"*; body: *"Tik op de knop om in te loggen op Waarom. De link werkt 15 minuten en maar één keer. Heb je dit niet gevraagd? Dan hoef je niets te doen."* + knop "Inloggen". **Geen** kindnamen, geen gesprekken.
- **Na klikken (op hetzelfde apparaat):** *"Je bent ingelogd."* → **"Maak een passkey"** (uitleg *"Daarmee log je de volgende keer in met je vingerafdruk of gezicht, zonder link."*) → "Doen" / "Later". Als de link op een ander apparaat wordt geopend: *"Open deze link op het apparaat waar je Waarom gebruikt."* (voorstel; voorkomt een sessie op een gedeeld apparaat).
- Magic link blijft de **terugval** bij een verloren passkey; er is **geen wachtwoord** en geen herstelcode in Partner (die gebruikt Thuis).
- Foutstanden: verlopen *"Deze link werkt niet meer. Vraag een nieuwe aan."* (knop). Te vaak aangevraagd: *"Even wachten. Je kunt over 1 minuut opnieuw een link vragen."*

### 8.3 OpenRouter-uitleg en koppelen (M7 criterium 3)

**Uitlegscherm** (vóór de OAuth; één pagina, scrollbaar; knop onderaan pas actief na het scrollen **[voorstel]** en na een vinkje):

> **Je betaalt via je eigen OpenRouter-account**
> Waarom gebruikt een AI van jouw account om de vragen van je kind te beantwoorden. {Partner} biedt geen AI aan en betaalt er niets voor.
> - **OpenRouter is alleen voor volwassenen.** Jij bent de accounthouder en verantwoordelijk voor het gebruik.
> - **{Partner} bewaart je sleutel versleuteld** en gebruikt hem alleen voor de vragen van je kinderen. De tablet krijgt hem nooit.
> - **Wij sturen mee dat aanbieders niets mogen bewaren of trainen.** Dat dwingt de server bij elke vraag af, ook als je account anders is ingesteld.
> - **Je kunt hem altijd intrekken**, hier met één knop of bij OpenRouter.
> - Je kunt een limiet instellen. Dat raden we sterk aan.
>
> ☐ **Ik heb dit gelezen en ik ben de accounthouder.** (vereist)
> [ Verder naar OpenRouter ] [ Ik heb nog geen account → stappenplan ]

Het stappenplan (account aanmaken, tegoed kopen, Guardrail) is M6-documentatie met schermafbeeldingen; in de app alleen een link/inline versie van max. 5 korte stappen.

**Na OpenRouter (OAuth PKCE) terug in Waarom:** scherm **"Stel een grens in"**:
- radiokaarten **€ 5 / € 10 (aangeraden) / € 20 per maand** + **"Geen limiet"** (grijs, laatste);
- keuze "Geen limiet" opent een inline **waarschuwing** in `--o-waarschuwing-*`: *"Zonder limiet kan er op jouw OpenRouter-account meer worden uitgegeven dan je wilt. Kies liever een grens."* + knop **"Toch zonder limiet"** (omlijnd) en **"Kies een grens"** (primair) **[voorstel: expliciete tweede bevestiging]**;
- **Vervaldatum:** voorgesteld **1 jaar** (*"Deze sleutel werkt tot 3 december 2027. Daarna vraagt Waarom je opnieuw te koppelen."*), aanpasbaar (6 maanden / 1 jaar / 2 jaar); 30 dagen voor het einde een dashboardmelding;
- samenvatting + knop **"Koppelen"**; daarna groen *"Gekoppeld · maximum € 10 per maand"* (zelfde regel als dashboard).
- **Sleutel intrekken:** op het dashboard onder *AI-kosten* een rode tekstknop **"Sleutel intrekken"** → modaal: *"Waarom kan dan geen vragen meer beantwoorden tot je opnieuw koppelt. Je kunt de sleutel ook bij OpenRouter verwijderen."* **"Ja, intrekken"** / "Nee, laat staan". Na intrekken: rode banner (§6.1).

### 8.4 QR-sleutelverdracht (M7 criterium 4)

**Het probleem dat het ontwerp niet kan oplossen zonder cryptokeuze:** de gezinssleutel moet naar de apparaten van het gezin, **nooit** via de server in leesbare vorm, en het bouwplan zegt "sleutel via QR naar de telefoon van de ouder" terwijl de tablet de gesprekken bewaart.

**Besloten (orch-lead, voorlopig): richting volgens de opdracht, tablet → telefoon van de ouder.** De gezinssleutel ontstaat op een **gezinsapparaat** en komt nooit op de server. Cryptodetails bepaalt dev-build in M7. Het hieronder beschreven telefoon → tablet-voorstel (sleutel in het URL-fragment) geldt als **alternatief** voor dev-build om mee te wegen; de UI-schermen (QR tonen, QR scannen, 5 min, eenmalig, "Nieuwe code") zijn in beide richtingen gelijk. Bij tablet → telefoon toont de **tablet** de QR alleen na een **ouderpoort** (de ouder moet zich op de tablet bevestigen, bijvoorbeeld met een door de telefoon getoonde eenmalige code), nooit zomaar op het kindscherm.

**Alternatief-voorstel (stroom):**
1. De **telefoon van de ouder maakt de gezinssleutel** bij registratie en toont hem nooit in tekst.
2. **Tablet koppelen (stap 5, §6.2):** de QR bevat de eenmalige koppelcode **en de gezinssleutel in het URL-fragment (`#…`)**; een fragment gaat nooit naar de server. Na scannen heeft de tablet beide.
3. **Tweede telefoon (tweede ouder of nieuwe telefoon):** op een bestaand ouderapparaat *Gezin en instellingen → "Telefoon toevoegen"* → QR (zelfde 5 min / eenmalig / fragment) → andere telefoon scant.
4. Een **kindapparaat toont nooit een sleutel-QR**: strenger dan "tablet → telefoon" uit het rapport, want een scherm in kinderhanden is het slechtste moment om een sleutel te tonen. (Als dev.build/lead toch tablet → telefoon wil: alleen na een ouderpoort, bv. een door de ouder getoonde eenmalige code op de telefoon.)

**Scherm "Telefoon of tablet koppelen" (ouder):**

```
┌ Koppel een apparaat ─────────────┐
│ [   QR-code 240 px   ]           │
│ Scan met de tablet of de andere  │
│ telefoon. Werkt 5 minuten, één   │
│ keer.   Nog 4:12                 │
│ ⓘ Hierin zit de sleutel van je   │
│   gezin. Laat de code niet zien  │
│   aan anderen.                   │
│ [ Nieuwe code ]                  │
└──────────────────────────────────┘
```
Op de tablet na het scannen: scherm "Gekoppeld." met kort geluid niet nodig; direct door naar Intro (§3.1). Mislukt: *"Dit lukte niet. Vraag een grote mens om een nieuwe code."*

### 8.5 Herstelkaart (Thuis én Partner, zelfde component)

**Wanneer:** na onboarding stap 5 (en later via *Gezin en instellingen → Herstelkaart*). **Verplicht** vóór het dashboard bij Partner (de sleutel is dan het enige herstel).

**Stap 1 — uitleg, vóór het tonen (kopie in de ouder-taal):**
> **Bewaar je herstelkaart goed**
> Je gesprekken staan versleuteld. {Partner} kan ze niet lezen en dus ook niet terughalen. **Raak je alle apparaten kwijt, dan is alleen deze kaart je herstel.**
> **Kwijt is kwijt.**
> ☐ Ik begrijp dat {Partner} mijn gesprekken niet kan terughalen. (vereist)

**Stap 2 — de kaart:** A6-kaart (printbaar via browser, `@media print`): titel "Herstelkaart Waarom · {gezinsnaam}", **herstelsleutel** in 8 groepen van 4 tekens (monospace 20 px) + QR met dezelfde sleutel, datum, regel *"Bewaar op een veilige plek. Geef hem niemand."* Knoppen **"Afdrukken"** (primair) en **"Bewaar als pdf"**. Geen kopieerknop.
**Stap 3 — controle [voorstel]:** *"Controleer je kaart: typ groep 3 en groep 6."* (twee invoervelden); pas dan **"Ik heb hem bewaard"**.
**Thuis:** dezelfde kaart levert ook de **herstelcode** voor de login (zonder e-mail). Partner: de kaart bevat alleen de gesprekssleutel; inloggen gaat via magic link.

### 8.6 Partner-beheerscherm (M7 criterium 6)

Desktop, `max-width 1200`, zelfde kopbalk als dashboard ("Waarom" + **partnernaam/logo** + "voor beheerders"). Navigatie links (`nav`), inhoud rechts. Rolscheiding: de beheerder is **geen ouder**; eigen login (passkey + magic link).

**Wat de beheerder nooit ziet [harde eis]:** gesprekken, onderwerpen, kindnamen/bijnamen, zorgmeldingen, AI-sleutels (ook niet gemaskeerd laatste vier tekens). Wat hij wel ziet: tellingen en technische status. Dit staat ook zichtbaar op het scherm onderaan als vaste regel (`--o-tekst-gedempt`): *"Als beheerder zie je nooit gesprekken, kinderen of AI-sleutels."*

| Onderdeel | Inhoud |
|---|---|
| **Overzicht** | tegels (3 kolommen, 16 px): *Gezinnen* (aantal actief, geblokkeerd), *Apparaten*, *Verbruik deze maand* (aantal vragen totaal, **geen** euro's per gezin), *Schijf en back-up* (status), *Versie* (huidige; "update beschikbaar" alleen als check aan staat) |
| **Gezinnen** | tabel: **gezins-id** (korte code, bv. `G-7K3Q`), **aangemaakt**, **laatst actief** (dag), **status** (actief · geblokkeerd), **# kinderen**, **# apparaten**, e-mail **gemaskeerd** (`j***@voorbeeld.nl`). Rij → detail: dezelfde velden + knoppen **Blokkeren / Deblokkeren**, **Verwijderen**; "e-mailadres tonen" onthult het adres en schrijft een regel in een **auditlog** (zichtbaar voor de beheerder zelf) **[voorstel: dataminimalisatie]**. Zoeken op gezins-id of e-mail. |
| **Koppelingen & modellen** | schakelaars: *OpenRouter* (aan, standaard), *Eigen API-sleutel (Anthropic/OpenAI/Mistral)*, *Lokaal model* · lijst **toegestane modellen** (vinkjes; standaard alleen aanbevolen, bv. Claude Haiku 5.5, gpt-5-mini) · vaste, **niet aan te passen** regel *"`zdr: true` en `data_collection: "deny"` worden altijd meegestuurd; geen terugval naar andere aanbieders."* |
| **Huisstijl** | partnernaam, logo-upload (SVG/PNG, max. 200 kB), domein (alleen tonen: *"Wordt ingesteld in de reverse proxy"*), accentkleur **niet** aanpasbaar **[voorstel]**: logo en naam staan alleen op ouderschermen en in de e-mails; **nooit** op kindschermen en het kindlabel blijft "Waarom / computer" |
| **E-mail (SMTP)** | host, poort, gebruiker, wachtwoord (verborgen; nooit terugleesbaar), afzendernaam, afzenderadres, knop **"Testmail versturen"** (geeft *Gelukt* of de foutmelding van de server in gewone taal) |
| **Bewaartermijnen** | gesprekken (op tablet; informatie, niet instelbaar op server) · **meldingen** 90 d · **verbruik** 13 mnd · **magic-linktokens** 15 min; waarden aanpasbaar binnen grenzen, met uitleg *"Korter mag, langer niet zonder dit in je privacyverklaring te zetten."* |
| **Incident** | zie onder |
| **Partnerpakket** | links naar `/docs/partner/` (DPIA-model, privacyverklaring ouder + kind, protocol zorgsignalen, beheerhandleiding) |

**Incident-scherm** (rode accenten alleen hier; `--o-gevaar`):
- Kop **"Incident"**; uitleg: *"Gebruik dit als er mogelijk sleutels of gegevens zijn gelekt."*
- **Actie 1: "Alle ouders waarschuwen om hun sleutel in te trekken"** — toont het **voorbeeld van de e-mail** (afzender partner, onderwerp *"Belangrijk: trek je OpenRouter-sleutel in"*, body: wat er gebeurd is [invulveld door beheerder, verplicht], wat de ouder moet doen met 3 stappen en een knop "Sleutel intrekken") en het **aantal ontvangers**. Bevestigen: typ **"WAARSCHUW"**; knop **"Verstuur aan {aantal} gezinnen"**.
- **Actie 2 (apart blok, minder prominent): "Alle opgeslagen AI-sleutels nu van de server wissen"** — gevolg: Waarom stopt voor iedereen tot ouders opnieuw koppelen (fail-closed); typ **"WIS SLEUTELS"**. **Besloten: niet bouwen in M7 tenzij triviaal; staat onder "Voorleggen".** In M7 hoort alleen actie 1 in het scherm.
- Na afloop: statusregel *"Verstuurd aan {n} gezinnen op {datum}."* — **geen** lijst van wie het gelezen heeft.
- **Verwijderen van een gezin** (op de gezinspagina): typ het gezins-id; gevolg in gewone taal: *"Alles van dit gezin wordt gewist: login, versleutelde AI-sleutel, budgetten, tijden, instellingen en pushabonnementen. De gesprekken staan op de tablet van het gezin en blijven daar staan."*

### 8.7 Toestemmingsflow (ouder, kind < 16) en gegevens (M7 criterium 7)

**Toestemming:** scherm na e-mail, vóór AI koppelen. Titel *"Toestemming voor {bijnaam}"* (bij meerdere kinderen: per kind, eenmalig, **pas na het toevoegen van het kind**). Tekst: *"{Partner} verwerkt de vragen van {bijnaam} om antwoorden te geven en je te waarschuwen als er iets is. Lees de privacyverklaring."* Links: **"Privacyverklaring voor ouders"** en **"Privacyverklaring voor {bijnaam} (in kindertaal)"**, versie **"versie {jjjj-mm-dd}"**. Twee vinkjes: *"Ik ben ouder of voogd van {bijnaam} en mag toestemming geven."* · *"Ik geef toestemming."* Knop **"Toestemming geven"**. De server legt vast: **privacyverklaring-versie, tijdstip, ouder-id** (geen inhoud). **Intrekken** onder *Gezin en instellingen → Toestemming* (daarna stopt Waarom voor dat kind; fail-closed). Bij een **nieuwe versie** van de verklaring: dashboardbanner *"De privacyverklaring is veranderd. Lees en bevestig opnieuw."* en Waarom blijft werken tot 14 dagen [voorstel; **[jurist]**].

**Gegevens (ouder, ook in Thuis):** *Gezin en instellingen → Mijn gegevens*: **"Alles exporteren"** (JSON + HTML) en **"Gezin verwijderen"**. Verwijderen: typ de gezinsnaam; tekst Partner: *"Dit wist je login, je versleutelde AI-sleutel en je instellingen op de server. Gesprekken die op de tablet staan, blijven daar. Trek je sleutel ook in bij OpenRouter."* knop "Ook sleutel intrekken".

---

## 9. Kwaliteitscriteria voor de bouwer en QA (kort)

- **Kleur:** `kleur.check.ts` blijft groen; in e2e minstens 3 werelden × 1 eigen kleurcombinatie die `fixed` geeft en de melding toont.
- **Tikdoelen:** e2e-test op iPad-viewport (1180 × 820): alle `button` op kindschermen ≥ 112 × 112 (met de genoemde uitzonderingen als tikzone).
- **Vier standen:** screenshot per stand + test met `prefers-reduced-motion`.
- **Geen routes:** test dat `location.hash` en `pathname` niet veranderen tijdens de hele kindflow.
- **Hoofdboodschap:** op elk scherm met bovenbalk staat de tekst "computer"; op geen enkel kindscherm staat een mascotte, ster, medaille, score of "streak".
- **Push/e-mail:** unit-test dat de payload exact `Er is iets om naar te kijken bij {bijnaam}` bevat en geen andere velden.
- **Beheerder:** test dat geen enkele beheer-API of -pagina kindnamen, onderwerpen, gesprekken of sleutels teruggeeft.

---

## 10. Wat uit het ontwerp niet af te leiden was, en wat ik koos (strenger)

| # | Onderwerp | Prototype / bouwplan zegt | Mijn keuze (strenger) |
|---|---|---|---|
| K1 | Tekstcontrast | tokens: ≥ 4,5:1; `textOn` haalt gemeten 4,21 | `paletStrikt` (§1.1) |
| K2 | Tikdoel op wisselknoppen, terug, kleurvlak, Klaar | 88 / 104 / 92 px | naar 112 px of tikzone van 112 |
| K3 | Kaart op lichte lucht | wit op bijna-wit (1,10:1) | **voorstel:** 2 px rand `mix(sky, #000, .14)` rond `surface` bij lichte lucht; nieuw token `--w-surface-rand` (nog niet gebouwd) |
| K4 | Voorlezen onderbreken | eis zegt "altijd te onderbreken", scherm heeft geen knop | knop 1 wordt "Stop" tijdens voorlezen |
| K5 | Bolletjes | 5 vast | N = dagbudget (3/5/10), ≤ 10 als bolletjes; geen "Nog 0 vragen" |
| K6 | Wat kost een bolletje | niet gespecificeerd | alleen inhoudelijke antwoorden; vaste teksten gratis |
| K7 | Stilte-einde | 1,5–2 s | 2,0 s, harde grens 30 s |
| K8 | Leeftijdsgrenzen | 3–5/3–6/6–8/6–9/9–12 door elkaar | halfopen: [3,6) [6,9) [9,12) [12,…) |
| K9 | 12+ | geen ontwerp | UI als 9–11, privéhoekje |
| K10 | Typen 9+ | "typen mag", geen scherm | tegel "Typen" (§3.2) |
| K11 | Kind wist/deelt gesprek | bouwplan: verwijderknop kind; delen 9–12 | kaart "Jij bepaalt" op Ouders-scherm 9+ (§3.7); 6–8 mag ook wissen (besluit 3) |
| K12 | Kindertelefoon in melding | prototype noemt het nummer in de ouderkop | niet noemen (§6.3) |
| K13 | Kindertelefoon op Klaar | niet aanwezig | kleine regel toegevoegd |
| K14 | "papa en mama" hard in tekst | vast | `{ouders}`, standaard "je ouders" tot de ouder het instelt |
| K15 | Plaatjes in Samen | niet gespecificeerd | alleen vaste pictogrambibliotheek (~60), anders geen plaatje |
| K16 | Externe links in kind-app | "Zoek op Wikikids" | alleen tekst, geen link |
| K17 | Intro autoplay | niet mogelijk op iOS zonder tik | eerst een tik-scherm "Tik om te beginnen" |
| K18 | Sleutel-QR | bouwplan: tablet → telefoon | *(vervallen door besluit 4)* richting **tablet → telefoon** met ouderpoort; mijn telefoon → tablet-idee blijft alternatief (§8.4) |
| K19 | Beheerder e-mail | niet gespecificeerd | gemaskeerd, tonen = auditlog |
| K20 | Fail-closed zichtbaarheid | niet gespecificeerd | kind: "Waarom werkt nu niet", ouder: rode banner, geen dode knoppen |

---

## 11. Besloten (voorlopig, voorleggen) en open ontwerpvragen

### 11.0 Besloten door `orch.lead` (3 dec 2026, 19:32Z, voorlopig; voorleggen aan de mens)

| # | Besluit | Verwerkt in |
|---|---|---|
| 1 | Kindertelefoon **nooit** in de ouder-melding (harde eis 7 gaat voor het prototype). Bij **misbruik** is de oudermelding generiek ("zorgsignaal", geen onderwerp, geen tip) omdat een ouder de dader kan zijn | §6.3 |
| 2 | Crisisscherm: Kindertelefoon 0800-0432 **én** 113; 112 bij acuut gevaar. Vaste tekst, nooit via AI | §4.3 |
| 3 | Kind 6–8 mag eigen gesprekken wissen (BOUWPLAN §8 kent geen leeftijdsgrens); 3–5 gebruikt het samen met een ouder | §3.7, §5 |
| 4 | Sleutel-QR: richting **tablet → telefoon ouder**; sleutel ontstaat op een gezinsapparaat, nooit op de server; cryptodetails door dev-build in M7; mijn telefoon → tablet-voorstel staat erbij als alternatief | §8.4 |
| 5 | Halfopen leeftijdsgrenzen akkoord. **12+ is afgeleid van 9–12** (zelfstandiger, tekst ≥ 20 px): dit is een **eigen keuze** van dev.design, niet uit het ontwerp | §5 |
| 6 | `{ouders}`-placeholder akkoord | §3.7 |
| 7 | Incidentknop "sleutels op server wissen": niet bouwen in M7 tenzij triviaal; noteren onder **Voorleggen** | §8.6 |
| 8 | Partnerbranding alleen op ouder- en beheerschermen, nooit in de kind-app | §8.6 |

**Voorleggen (aan de mens/jurist):** de hele crisistekst en de leeftijdsvarianten (Kindertelefoon/113); de generieke misbruikmelding **[jurist]**; wat er bij de ouder blijft na wissen door het kind (vraag 4 hieronder); incidentknop sleutels wissen (besluit 7).

### 11.1 Nog open

De vragen 1, 2, 3, 7, 8 hieronder zijn hierboven **beantwoord**; 4 (§8.4) en 6 (12+) zijn beantwoord met de hierboven genoemde kanttekeningen. Wat echt open blijft: 4 *(wat blijft bij de ouder na wissen)*, 10, 11 en 12.

### 11.2 Oorspronkelijke vragenlijst (ter referentie)

1. **Meldt Waarom aan de ouder dát de Kindertelefoon is getoond?** Het prototype wel; de harde eis zegt nooit. Ik koos "niet noemen". **Besluit nodig** (raakt ook de tekst "gratis · zie je niet bij papa en mama" in het kindscherm).
2. **112 of 113 in het crisisscherm?** Het bouwplan zegt "Kindertelefoon en 113". 113 is de zelfmoordpreventielijn; bij direct gevaar is 112 de noodlijn. Tekst laten toetsen door Kindertelefoon/113 en jurist (bouwplan §11.3, **[jurist]**).
3. **Mag een kind van 6–8 zijn gesprekken wissen?** Ik koos nee (alleen 9+). Raakt de bewaartermijn en wat de ouder dan nog ziet. Bouwplan zegt "verwijderknop ook voor het kind" zonder leeftijd.
4. **Wat blijft er van een gewist gesprek bij de ouder?** Voorstel: meldingen (zonder inhoud) en tellingen blijven; samenvattingen verdwijnen. **[jurist]**
5. **Sleutelverdracht tablet/telefoon (§8.4):** is "telefoon maakt sleutel, QR met `#`-fragment naar tablet" haalbaar met de libsodium-opzet van M7? Eventueel een cryptokeuze nodig van dev.build.
6. **Leeftijdsgrenzen (K8)** en **12+ ontwerp (K9):** akkoord met halfopen intervallen en dat 12+ als 9–11 werkt?
7. **Aanspreekvorm {ouders} (K14):** een extra veld in onboarding stap 1? Het verplaatst tekstkeuze naar de ouder en voorkomt "papa en mama" bij een gezin met twee mama's.
8. **Incident: sleutels op de server wissen (§8.6)?** Niet in M7-criteria; ik denk dat een partner dit nodig heeft (de ouder-waarschuwing werkt pas als ouders reageren). Naar voren brengen bij jurist/partner.
9. **Partnerbranding op kindschermen?** Ik koos **nee** (alleen ouderschermen en e-mails). Dat beperkt wat "eigen naam/logo/domein" betekent (criterium 6).
10. **Tegoed-stand van de kindgerichte "Vast"-schermen:** wil de lead dat het maandbudget (euro's) een eigen kindtekst heeft, of volstaat "De vragen zijn voor nu op"? Ik koos het laatste, zonder bedragen.
11. **Autoplay/Intro-opmerking (K17)** — vraagt een test op een echte iPad (spike M0a); mijn ontwerp is dus nog niet getest.
12. **Plaatjesbibliotheek (K15):** wie levert die? Open licentie-eis (EUPL-1.2 past met CC0/CC-BY pictogrammen).

*Niets hiervan is getest met kinderen of op een echte iPad; het ontwerp zelf ook niet (README §7).*
