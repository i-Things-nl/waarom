# Pilotvoorstel: 1 regio, 100 gezinnen, 3 maanden

*Sjabloon, versie 0.1, 3 december 2026. Een voorstel om op te richten, geen toezegging. Velden `[ … ]` vult de partner in. Statuslabels: zie [`README.md`](README.md).*

## 1. Waarom een pilot

Waarom is nog niet getest met echte gezinnen en echte toestellen. Een pilot moet laten zien of het veilig, begrijpelijk en betaalbaar is, vóór een bredere start. **Doel is leren, niet opschalen.**

## 2. Voorwaarden om te mogen starten (stopcriteria vóór dag 1)

Niet starten zolang een van deze punten niet is afgerond:

1. De jurist heeft **J1 tot en met J5** van [`jurist-lijst.md`](jurist-lijst.md) beantwoord, of de partner heeft het restrisico schriftelijk geaccepteerd.
2. De DPIA is ingevuld en vastgesteld, met de open punten R3, R6, R10, R12, R15 en R17 opgelost of expliciet geaccepteerd.
3. De **scan-test** (acceptatiecriterium M7 4: na een gesprek staat niets leesbaars op de server of in de logs) is gedraaid en het rapport is gelezen.
4. **Security-review** (M6) en bij voorkeur een penetratietest zijn afgerond.
5. Het protocol zorgsignalen is door de zorgcoördinator gelezen en bij voorkeur met Kindertelefoon of een jeugdzorgorganisatie besproken.
6. De software draait op een **echte** server met HTTPS, en **spraak, passkey en push** zijn op de toestellen van de pilot **handmatig** getest (iPad, iPhone, Android). Dat is nu **[niet getest]**.
7. De privacyverklaring is getoetst (deel A én deel B).
8. De partner kan binnen een dag antwoorden op een ouder met een privacyverzoek.

## 3. Opzet

| Onderdeel | Voorstel |
|---|---|
| Regio | 1 bibliotheekregio `[naam]` |
| Gezinnen | 100, via `[bibliotheekleden, Digicafé, school]`. Kinderen van ± 6 tot 12; 3 tot 6 alleen samen met een ouder |
| Duur | 3 maanden: 2 weken voorbereiding, 10 weken gebruik, 2 weken afronding |
| Start | `[datum]`, in fasen: week 1 tot 2 met 10 gezinnen, daarna 40, daarna 100 |
| Wie helpt ouders | Een inloopmoment per week `[locatie, tijd]` voor het OpenRouter-account en de koppeling |
| AI-kosten | De ouder zelf. Een gezin dat niet wil betalen, doet niet mee. De partner betaalt geen AI. |
| Team | `[projectleider, beheerder (ICT), FG, zorgcoördinator]` |
| Contactpersoon bij de stichting | `[naam]` (alleen voor de software, geen toegang tot de server) |

**Eerlijkheid naar deelnemers:** zeg vooraf dat het een proef is, dat het kan mislukken, dat Waarom fouten kan maken, dat een filter niet perfect is, en dat gesprekken niet terug te halen zijn bij een kwijtgeraakte herstelkaart.

## 4. Doelen en meetpunten

*Meet alleen wat Waarom al niet bewaart, of vraag het deelnemers zelf. **Voeg geen telemetrie toe om te meten**: dat zou het uitgangspunt van het project schenden.*

| # | Doel | Meetpunt | Hoe gemeten | Drempel voor "geslaagd" `[partner kiest]` |
|---|---|---|---|---|
| D1 | Ouders kunnen het zelf instellen | Aandeel gezinnen dat zonder hulp klaar is; tijd tot het eerste gesprek | Observatie op het inloopmoment, korte vragenlijst | `[bijv. 70% binnen 30 minuten]` |
| D2 | Het OpenRouter-account is haalbaar | Aandeel dat afhaakt bij het koppelen | Telling op het inloopmoment, vragenlijst | `[ … ]` |
| D3 | Kinderen snappen wat Waarom is | "Wie praat er met je?" aan kinderen | Korte vragen, met toestemming | `[bijv. 90% zegt computer]` |
| D4 | Het is veilig | Aantal zorgsignalen en wat ouders ermee deden; aantal incidenten; rode-teamgevallen die doorkomen | Ouder-enquête en logboek van de partner (geen inhoud) | `[bijv. 0 incidenten met schade]` |
| D5 | De meldingen zijn nuttig en geen paniek | Was dit terecht? (knop in de app, bestaat alleen als de ouder hem gebruikt); gesprek met ouders | Vragenlijst, interviews | `[ … ]` |
| D6 | Het werkt technisch | Beschikbaarheid server; fouten bij spraak, push en inloggen | Eigen monitoring van de partner op de server (zonder inhoud), meldingen van ouders | `[bijv. 99% over 10 weken]` |
| D7 | De kosten kloppen | Supporturen per gezin per maand; infrastructuurkosten | Urenregistratie door de partner | Vergelijk met [`kostenraming.md`](kostenraming.md) |
| D8 | De privacyverklaring is te begrijpen | Begrip van deel A en B | Gesprek met ± 10 ouders en ± 10 kinderen | `[ … ]` |
| D9 | Ouders vertrouwen het | Vertrouwen en bezwaren | Interviews | `[ … ]` |

**Onbekend, nu al te noemen:** hoe vaak het filter in de praktijk fout zit, hoe goed Nederlands werkt bij kindstemmen via Whisper, en hoe iOS het beginscherm-gebruik behandelt. Registreer fouten die ouders melden, zonder inhoud te verzamelen.

## 5. Ritme

| Wanneer | Wat |
|---|---|
| Wekelijks | Korte check team: incidenten, supporturen, storingen |
| Week 2, 6, 10 | Tussentijdse meting en **besluit door te gaan** |
| Elke melding van een zorgsignaal | Volgens protocol (§6 daar); bij een incident ook meteen contact met de FG |
| Einde | Eindrapport met meetpunten, kosten, open punten |

## 6. Stoppen: stopcriteria tijdens de pilot

Stop of pauzeer direct, en waarschuw alle ouders (beheerscherm, actie 1), bij:

- een datalek of vermoeden daarvan, ook een lek van AI-sleutels;
- een vastgestelde situatie waarin de server leesbare gesprekken bewaart;
- een zorgsignaal waarbij de software een kind in nood **niet** hielp (geen crisistekst);
- een schadelijk antwoord aan een kind dat niet is opgevangen en niet snel te herstellen is;
- een besluit van de FG, de jurist of een toezichthouder.

## 7. Exit

1. **Einde van de pilot:** de partner kiest `[doorgaan met een bredere start / pauzeren / stoppen]`.
2. **Gezinnen verlaten:** per gezin kan de ouder alles verwijderen; de partner verwijdert wat is blijven staan (zie handleiding §6).
3. **Alles stoppen:** in het beheerscherm "wis alle sleutels" (ouders waarschuwen en laten intrekken); daarna de database en back-ups wissen volgens bewaartermijn; server uitzetten.
4. **Naar Waarom Thuis:** een gezin kan overstappen naar een eigen server (Raspberry Pi of NAS). **[ontwerp]**: een export van instellingen bestaat; het meenemen van gesprekken moet de ouder vanaf de tablet doen met de herstelkaart.
5. **OpenRouter-koppeling:** de ouder trekt de sleutel in bij OpenRouter (of met één knop in het ouder-overzicht).
6. Aan het einde krijgen ouders bericht over wat wordt gewist en wanneer.

## 8. Wat er van de stichting nodig is

Software, documentatie en antwoord op vragen over de software. **Niet:** toegang tot de server, tot gegevens of tot support aan gezinnen.

## 9. Risico's van de pilot zelf

| Risico | Mitigatie |
|---|---|
| Een kind of ouder raakt teleurgesteld of onzeker door AI | Eerlijke uitleg vooraf; geen "vriendje"-ontwerp |
| Gezin haakt af door het OpenRouter-account | Inloopmoment; stappenplan; D2 meten |
| Partner onderschat supporturen | D7; stopbesluit bij week 6 |
| Juridisch niet klaar | Voorwaarden §2 |
| Mediaaandacht bij een incident | Communicatieplan van de partner `[ … ]` |
