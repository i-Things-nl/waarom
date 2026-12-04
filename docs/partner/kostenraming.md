# Kostenraming per 1.000 kinderen

*Sjabloon, versie 0.1, 3 december 2026. **Ruwe orde, niet doorgerekend, geen offerte.** De bronnen noemen "enkele tientallen euro's per maand voor duizenden gezinnen" voor hosting en noemen de beheerkosten "afhankelijk van de partner". Alle bedragen hieronder zijn **aannames die de partner zelf moet vervangen** door eigen cijfers en offertes. Statuslabels: zie [`README.md`](README.md).*

## 1. Wat de partner betaalt, en wat niet

| Post | Wie betaalt | Opmerking |
|---|---|---|
| Server (EU-VPS), back-upopslag | **Partner** | |
| E-mailversturing | **Partner** | Inloglinks en terugvalmeldingen |
| Domeinnaam en certificaat | **Partner** | Let's Encrypt is gratis |
| Beheer, support, privacy, jurist | **Partner** | **Grootste post** |
| Inloopmomenten voor ouders | **Partner** (optioneel) | Bijvoorbeeld in een Digicafé |
| **AI-gebruik** | **De ouder**, via het eigen OpenRouter-account | De partner koopt geen AI in |
| Software | Niemand | EUPL-1.2, gratis |

## 2. Aannames (vervang door uw eigen cijfers)

| # | Aanname | Waarde in deze berekening | Bron of reden |
|---|---|---|---|
| A1 | Kinderen per gezin | 1,5 (dus 1.000 kinderen = ± 670 gezinnen) | Aanname |
| A2 | Server | één VPS, 2 vCPU, 4 GB geheugen, 80 GB opslag | Aanname: de server is licht en bewaart geen gesprekken. **Niet gemeten** met 670 gezinnen. |
| A3 | Prijs VPS in de EU | € 15 tot € 40 per maand | Bron: "enkele tientallen euro's per maand" (*Twee sporen* §3). Niet nagekeken bij een aanbieder. |
| A4 | Back-upopslag | € 5 per maand | Aanname |
| A5 | E-mail | € 0 tot € 20 per maand | Aanname: enkele duizenden mails per maand. Hangt af van de aanbieder. |
| A6 | Reden tot e-mail per gezin per maand | ± 2 (inloglink bij nieuw toestel, melding) | Aanname |
| A7 | Beheeruren per maand, vast | 8 uur (updates, back-upcontrole, monitoring) | Aanname |
| A8 | Support per gezin per maand | 5 minuten gemiddeld | Aanname; de pilot moet dit meten |
| A9 | Uurtarief intern (volledig) | € 60 | **Placeholder**, vervang |
| A10 | Eenmalig: installatie en inregelen | 40 uur | Aanname |
| A11 | Eenmalig: DPIA, privacyverklaring, jurist | `[offerte nodig]` | **Niet geraamd**: dat bepaalt een jurist |
| A12 | Eenmalig: penetratietest | `[offerte nodig]` | Niet geraamd |

## 3. Berekening, 1.000 kinderen (≈ 670 gezinnen)

### Maandelijks

| Post | Berekening | Laag | Hoog |
|---|---|---|---|
| VPS | A3 | € 15 | € 40 |
| Back-up | A4 | € 5 | € 5 |
| E-mail | A5 | € 0 | € 20 |
| Beheer vast | 8 uur × € 60 | € 480 | € 480 |
| Support | 670 × 5 min = 56 uur × € 60 | € 3.350 | € 3.350 |
| **Totaal per maand** | | **≈ € 3.850** | **≈ € 3.900** |
| **Per kind per maand** | ÷ 1.000 | **≈ € 3,85** | **≈ € 3,90** |

**De uitkomst wordt door support bepaald, niet door techniek.** De infrastructuur is ± € 20 tot € 65 per maand; de personeelsuren zijn meer dan 98% van de kosten. Kloppen A8 en A9 niet, dan klopt de uitkomst niet. Meet dit in de pilot (zie `pilotvoorstel.md`). Een partner met vrijwilligers of een bestaand loket rekent anders.

### Eenmalig

| Post | Berekening | Bedrag |
|---|---|---|
| Installatie en inregelen | 40 uur × € 60 | € 2.400 |
| DPIA, privacyverklaring, jurist (A11) | | `[offerte]` |
| Penetratietest (A12) | | `[offerte]` |
| Opleiding medewerkers (AI-geletterdheid, art. 4) | `[ … ]` | `[ … ]` |

### Wat bij groei verandert

- Support schaalt grofweg mee met het aantal gezinnen; techniek niet.
- Bij een veelvoud van 670 gezinnen is meer dan één server nodig. **Niet getest, niet doorgerekend.** Er is nog geen belastingtest.

## 4. Kosten voor de ouder (niet voor de partner)

Voor de volledigheid: de partner moet dit wel kunnen zeggen.

- OpenRouter werkt met tegoed; minimaal ± $5, plus ± 5,5% kosten. iDEAL is **niet bevestigd**.
- Bron noemt ruwweg **€ 0,15 tot € 2 per kind per maand** bij normaal gebruik. Dat is een eerdere raming, niet gemeten met deze software.
- De app stelt € 10 per maand voor als maximum (verval over 1 jaar) en waarschuwt bij "geen limiet".
- Gebruik geen gratis modellen voor kinderen: die trainen vaak op de invoer.
- **Drempel:** een OpenRouter-account aanmaken en tegoed kopen is voor een niet-technische ouder lastig. Een inloopmoment kan helpen.

## 5. Gevoeligheid

| Als... | Dan... |
|---|---|
| Support 2 minuten per gezin in plaats van 5 | Support ≈ € 1.340 per maand; totaal ≈ € 1.900 per maand |
| Support 10 minuten per gezin | Support ≈ € 6.700; totaal ≈ € 7.250 |
| Vrijwilligers doen support | Alleen de infrastructuur (≈ € 20 tot € 65) en een deel van het beheer blijven |

## 6. Wat dit niet bevat

Jurist, DPIA en FG-uren; penetratietest; communicatie en werving; een eventuele inkoop van een tweede server; vervanging van personeel bij ziekte; aansprakelijkheidsverzekering `[ … ]`; subsidies (niet gevonden, niet geverifieerd).
