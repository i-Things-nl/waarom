# Partnermodus: cryptografie

Status: **ontwerp v2, na review-r2** (qitem-20261204063046: goedgekeurd met wijzigingen A, B, D en kleinere
punten; alles overgenomen). Punt C (crisisvervolg) ligt nog bij r1. Hoort bij OPENRIG-OPDRACHT M7 punt 4 en 5.
Doel: de partnerserver bewaart geen leesbare gesprekken, en wat hij bewaart kan hij zelf niet openen.

## 1. Sleutels

| Sleutel | Wat | Ontstaat | Staat | Server ziet |
|---|---|---|---|---|
| **Gezinsgeheim S** | 160 bits (de herstelkaart: 8 groepen van 4 Crockford-tekens) | Op de **telefoon van de beheerder**, bij het aanmaken van het gezin | Telefoons van ouders (IndexedDB), en op papier. **Nooit op een tablet.** | Nooit |
| Hoofdsleutel M | `crypto_generichash(32, "waarom-gezin-v1" ‖ S)` | Afgeleid | Alleen in het geheugen van de telefoon | Nooit |
| Gezinssleutelpaar (pk, sk) | X25519, `crypto_box_seed_keypair(kdf(M, 1, "waarompk"))` | Afgeleid | sk alleen op telefoons; **pk op de server, write-once** | pk |
| **Tabletsleutels G_t, B_t** | `G_t = kdf(M, "waaromgt", tabletId‖kindId)`, `B_t = kdf(M, "waaromba", tabletId)` | De telefoon leidt af | Alleen G_t en B_t op tablet t | Nooit |
| Relaissleutel R | 100 bits, eenmalig (20 Crockford-tekens) | Op de telefoon die iets afgeeft | Alleen in de QR / het `#fragment`, 5 minuten | Alleen `id` en de ciphertekst |
| Beurtsleutel | `HKDF(serversleutel, "waarom-beurt-v1")` | Server | Alleen server | Ja (eigen sleutel) |
| AI-sleutel ouder | OpenRouter-sleutel, versleuteld met `HKDF(serversleutel, "waarom-ai-sleutel-v1")` | OAuth PKCE vanaf de telefoon | Server, aparte kolom | Alleen bij een aanroep ontsleuteld |

`kdf(M, ctx, x)` = `crypto_generichash(32, x, key = crypto_kdf_derive_from_key(32, 1, ctx, M))`.
G_t is per tablet **en per kind**: kinderen die één tablet delen, lezen elkaars lokale gesprekken niet via de
app. (Wie de tablet zelf uitleest, heeft de sleutels van alle kinderen op die tablet; zo staat het in de
handleiding.)

**Primitieven (libsodium-wrappers):** `crypto_aead_xchacha20poly1305_ietf` (nonce 24 bytes willekeurig),
`crypto_box_seal` / `_open`, `crypto_generichash` (BLAKE2b), `crypto_kdf_derive_from_key`,
`randombytes_buf`, `crypto_verify_32` / `timingSafeEqual` voor alle vergelijkingen van MAC's.

## 2. Waar S en de tabletsleutels heen gaan (alleen vanaf een telefoon)

- **Eerste keer:** de beheerder maakt het gezin aan op de telefoon. De telefoon maakt S, toont de herstelkaart
  ("kwijt is kwijt", vinkje, groep 3 en 6 overtypen) en zet pk op de server.
- **pk is write-once (review-r2 D):** `UPDATE … SET pk = ? WHERE gezin_id = ? AND pk IS NULL`, alleen met een
  sessie van de beheerder. Daarna kan geen route pk meer veranderen; alleen een latere, eigen flow "S vernieuwen".
- **Relais (één richting: telefoon → apparaat):** de telefoon maakt R, `id = generichash(R, key "waarom-relais-id")`,
  `c = aead(generichash(R, key "waarom-relais-sl"), inhoud, AAD "waarom-relais-v1|"+gezinId+"|"+doel)`, en zet
  `{id, c}` op de server. De server bewaart c **5 minuten, één keer leesbaar**, maximaal één open relais per
  doel-apparaat en maximaal 256 bytes. Ophalen kan alleen een ingelogde ouder of een tablet **van hetzelfde
  gezin** (de server weigert een ander gezin, ook al zou de AAD dat ook tegenhouden).
  - **Nieuwe tablet:** de koppellink in de QR krijgt R in het `#fragment`. De tablet koppelt (apparaattoken,
    zoals Thuis), haalt c op en krijgt {G_t, B_t}. Het fragment gaat niet naar de server en wordt na lezen uit
    de adresbalk gehaald.
  - **Tweede telefoon:** idem met S als inhoud, of de ouder typt de herstelkaart in.
  - Elke telefoon controleert na ontvangst `pk(S) == pk van de server`. Dat vangt een verkeerde of verminkte S;
    het beschermt niet tegen de server zelf (die levert ook de code van de controle).
- **De poortcode (tablet → telefoon) vervalt.** Een tablet toont nooit een sleutel; het kind ziet er niets van.

## 3. Wat de tablet meestuurt, en wat de server vergeet

- De tablet bewaart gesprekken alleen lokaal, per beurt versleuteld met G_t
  (AAD `"waarom-beurt-lokaal-v1|"+kindId+"|"+gesprekId+"|"+volgnummer`).
- Bij een vraag stuurt de tablet de vraag plus de laatste beurten (hooguit 10 beurten / 4.000 tekens) leesbaar
  mee via HTTPS. Elke Waarom-beurt heeft `HMAC(beurtsleutel, gezinId‖kindId‖gesprekId‖volgnummer‖tekst)`.
  De server controleert: één gesprekId, strikt oplopende volgnummers, elke Waarom-beurt geldig (constant-time
  vergeleken). Een ongeldige of ontbrekende handtekening: die beurt valt weg (nooit als kindtekst).
- De server filtert, roept het model aan (`zdr: true`, `data_collection: "deny"`, geen fallbacks), geeft het
  antwoord met handtekening terug en **schrijft niets weg**: geen tabel, geen log (alleen route, status en duur),
  geen tijdelijk bestand. Getest met een log- en DB-scan na een gesprek.
- Verborgen beurten (crisis/hulplijn): de server zegt `verborgen: true`; de tablet toont ze, maar bewaart ze niet
  en zet ze nooit in een back-up. **Crisisvervolg (review-r2 C, ligt bij r1):** de server geeft dan een kort
  crisis-token terug, `HMAC(beurtsleutel, gezinId|kindId|gesprekId|"crisis"|tot)`, enkele uren geldig, zonder
  inhoud; de tablet stuurt het bij de volgende vraag mee (niet in de back-up), zodat crisis_vervolg blijft werken.

## 4. Wat de server wel bewaart (punt 5)

Login (ouder, passkeys, hashes van magic links en sessies), de versleutelde AI-sleutel, budgetten en verbruik,
tijden, instellingen (ook de bijnaam van het kind), pushabonnementen, pk, apparaten (hash van het token), open
relais (5 minuten), back-ups (zie onder) en **meldingen**: id, kind, tijd en ernst leesbaar; categorie en
onderwerp in een **sealed box** naar pk. De server kent de categorie alleen op het moment zelf (de pushmelding
heeft een vaste tekst zonder naam of categorie). De privacyverklaring zegt precies dit: kind, tijd en ernst van
een melding staan leesbaar op de server; categorie en onderwerp niet.

**Back-up / ouderoverzicht (review-r2 B):** de tablet maakt dagelijks
`xchacha20poly1305(B_t, inhoud, AAD "waarom-backup-v1|"+gezinId+"|"+tabletId+"|"+tijdstip)` (geen sealed box:
die is anoniem, dan kan wie alleen in de DB kan schrijven een nep-back-up maken). Het tijdstip staat ook
leesbaar in de kop; de telefoon weigert een back-up die ouder is dan de vorige (geen rollback). In de inhoud
staat **alleen wat de ouder volgens de leeftijdsregel mag zien**: 3–8 hele gesprekken; 9–12 en 12+ de
onderwerpen plus alleen de gesprekken die het kind deelde; nooit verborgen beurten. Wat niet gedeeld is,
verlaat de tablet niet. Standaard **aan**, per kind uit te zetten; hooguit één per tablet, max. 5 MB.

**Een tablet kan met zijn apparaattoken alleen uploaden** (vragen, back-up, relais ophalen bij het koppelen).
Nooit meldingen, back-ups (ook niet de eigen) of pk ophalen. Getest.

## 5. Herstelkaart: kwijt is kwijt

De kaart is S. Nieuwe telefoon: inloggen (passkey of magic link), kaart intypen of relais van een andere
telefoon; de app controleert pk(S) en bewaart S. Nieuwe tablet: koppelen vanaf een telefoon. Zijn alle
telefoons **én** de kaart weg, dan zijn back-ups en meldingsboxen voor iedereen onleesbaar, ook voor de
partner; de gesprekken op de tablets zelf blijven op die tablets. Dit staat vóór de kaart op het scherm
(vinkje). Safari kan de opslag van een site wissen die 7 dagen niet geopend is (niet als PWA): daarom kaart
verplicht bevestigen, en de app vraagt om "blijvende opslag".

## 6. Gestolen apparaat

- **Tablet:** de dief heeft G_t en B_t van die tablet, dus alleen de gesprekken die er al op stonden. Intrekken
  is genoeg: het token werkt niet meer en de tablet kon toch al geen back-up of melding ophalen. Geen S.
- **Telefoon:** die heeft S. Sessies intrekken (vanaf een ander apparaat of via een magic link) stopt de toegang
  tot nieuwe meldingen en back-ups op de server; wat al op de telefoon stond, is leesbaar voor wie hem ontgrendelt.
  **S vernieuwen** (nieuwe kaart, nieuwe pk, oude back-ups weg) is niet in v1: Voorleggen.

## 7. Wat dit NIET beschermt

- **Een partner (of indringer met schrijfrechten op de server) die kwaad wil.** De server levert de JavaScript
  van de app. Een aangepaste versie kan S van een telefoon aflezen en doorsturen, of vragen bewaren. Ook de
  pk-controle zit in die code. Versleuteling helpt tegen een **lek van de database of de back-ups**, een
  **nieuwsgierige beheerder** met alleen het beheerscherm en de database, en (met B) tegen nep-back-ups van wie
  alleen in de database kan schrijven. Dit staat zo in de privacyverklaring.
- Wat de server op het moment zelf ziet: elke vraag, de recente beurten en het antwoord (anders kan hij niet
  filteren). Een server die logt, of een geheugendump, ziet dat. Daarom: geen logs met inhoud, getest.
- De AI-sleutels: wie de server en `/data/secret` heeft, kan ze ontsleutelen. Daarom de incidentknop "alle
  ouders waarschuwen om de sleutel in te trekken".
- Verkeersgegevens: wanneer, hoe vaak en hoe lang een kind vraagt (budget, tijden), en kind/tijd/ernst van
  meldingen.
