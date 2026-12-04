# Partnermodus: cryptografie (ontwerp, ter review)

Status: **ontwerp voor review-r2**, nog niet gebouwd. Hoort bij OPENRIG-OPDRACHT M7 punt 4 en 5.
Doel: de partnerserver bewaart geen leesbare gesprekken, en wat hij bewaart kan hij zelf niet openen.

## 1. Sleutels

| Sleutel | Wat | Ontstaat | Staat | Server ziet |
|---|---|---|---|---|
| **Gezinsgeheim S** | 160 bits willekeur (de herstelkaart: 8 groepen van 4 Crockford-tekens) | Op de **eerste tablet**, bij het koppelen (`randombytes_buf`) | Tablets en telefoons van het gezin (IndexedDB), en op papier | Nooit |
| Hoofdsleutel M | `crypto_generichash(32, "waarom-gezin-v1" ‖ S)` | Afgeleid | Alleen in het geheugen | Nooit |
| **Gesprekssleutel G** | `crypto_kdf_derive_from_key(32, 1, "waaromgs", M)` | Afgeleid | Op de apparaten | Nooit |
| **Gezinssleutelpaar (pk, sk)** | X25519, `crypto_box_seed_keypair(kdf(M, 2))` | Afgeleid | sk op de apparaten; **pk op de server** | pk (publiek, ook als vingerafdruk: "heeft dit gezin al een sleutel") |
| **Relaissleutel R** | 100 bits, eenmalig per overdracht (5 Crockford-groepen) | Op het apparaat dat S afgeeft | Alleen in de QR, 5 minuten | Alleen `id = generichash(R, "waarom-relais-id")` en de ciphertekst |
| **Beurtsleutel** | `HKDF(serversleutel, "waarom-beurt-v1")` | Server | Alleen server | Ja (eigen sleutel) |
| AI-sleutel ouder | OpenRouter-sleutel, versleuteld met `HKDF(serversleutel, "waarom-ai-sleutel-v1")` | OAuth PKCE vanaf de telefoon | Server, aparte kolom | Ja, maar alleen bij een aanroep ontsleuteld |

Geen sleutelpaar per apparaat: elk apparaat heeft S, en S reist alleen via een QR die je met je eigen ogen
ziet (zie 2). Een openbare sleutel per apparaat zou de server laten bepalen bij wie S terechtkomt.

**Primitieven (libsodium-wrappers):** `crypto_aead_xchacha20poly1305_ietf` (willekeurige nonce van 24
bytes, AAD = context), `crypto_box_seal` / `_open` (X25519 + XSalsa20-Poly1305), `crypto_generichash`
(BLAKE2b), `crypto_kdf_derive_from_key`, `randombytes_buf`. Op de server alleen `crypto_box_seal` met pk
(zie 4); de server kan geen enkele sealed box openen.

## 2. De sleutel van tablet naar telefoon (en naar een volgende tablet)

1. De ouder vraagt op de **telefoon** een poortcode (6 cijfers, 5 minuten, eenmalig, server bewaart de
   hash). Die typt hij op de tablet in het oudersscherm. De tablet vraagt de server of de code klopt.
   Zo laat de tablet de QR alleen aan iemand met een ingelogde ouder-telefoon zien, niet aan het kind.
2. De tablet maakt R, berekent `id`, en stuurt `{id, c = aead(kdf(R), S, AAD "waarom-relais-v1|"+gezinId)}`
   naar de server (met zijn apparaattoken). De server bewaart `c` **5 minuten, één keer leesbaar**.
3. De tablet toont een QR met alleen **R** (`waarom1:<R>`; ook als 20 tekens om over te typen).
4. De telefoon (ingelogde ouder) scant, berekent `id`, haalt `c` op (daarna is het weg), opent `c`, en
   controleert dat `pk(S)` gelijk is aan de pk die de server voor dit gezin heeft. Pas dan bewaart hij S.

Een **volgende tablet** krijgt S andersom: de telefoon doet stap 2–3 en zet R in het `#fragment` van de
koppellink in de QR (het fragment gaat niet naar de server en wordt na lezen uit de adresbalk gehaald).
Heeft het gezin al een pk en heeft de nieuwe tablet geen S, dan weigert de koppeling: geen tweede S.

Een foto van de QR is na 5 minuten of na één keer ophalen niets meer waard. De server heeft `c` maar niet R;
raden van R (100 bits) tegen `id` of `c` is buiten bereik.

## 3. Wat de tablet meestuurt, en wat de server vergeet

- De tablet bewaart gesprekken **alleen lokaal**, per beurt versleuteld met G
  (AAD `"waarom-beurt-lokaal-v1|"+kindId+"|"+gesprekId+"|"+volgnummer`).
- Bij een vraag stuurt de tablet de vraag plus de **laatste beurten** (hooguit 10 beurten / 4.000 tekens)
  leesbaar mee (via HTTPS). Elke Waarom-beurt heeft een handtekening:
  `HMAC(beurtsleutel, gezinId‖kindId‖gesprekId‖volgnummer‖tekst)`. Een Waarom-beurt zonder geldige
  handtekening laat de server weg (niet als kindtekst behandelen).
- De server filtert, roept het model aan (`zdr: true`, `data_collection: "deny"`, geen fallbacks), geeft
  het antwoord met handtekening terug, en **schrijft niets weg**: geen tabel, geen log (het log heeft alleen
  route, status en duur), geen tijdelijk bestand. Getest met een log- en DB-scan na een gesprek.
- **Verborgen beurten** (crisis/hulplijn, review-r1 B1): de server zegt `verborgen: true`; de tablet bewaart
  ze niet en neemt ze nooit op in een back-up. Een ouder kan ze dus nergens zien.

## 4. Wat de server wel bewaart (punt 5)

Login (ouder, passkeys, hashes van magic links en sessies), de versleutelde AI-sleutel, budgetten en
verbruik (aantallen en bedragen), tijden, instellingen (ook de bijnaam van het kind), pushabonnementen, pk,
apparaten (hash van het token), en **meldingen**: id, kind, tijd, ernst, en een **sealed box** (naar pk) met
de categorie en het onderwerp. De server weet de categorie alleen op het moment zelf (daar maakt hij de
pushmelding van, met vaste tekst zonder naam of categorie) en kan hem daarna niet meer lezen. Alleen de
telefoon opent de box.

**Back-up / ouderoverzicht (optioneel, uit standaard):** de tablet maakt dagelijks
`crypto_box_seal(gesprekken van deze tablet, pk)` en zet dat op de server (hooguit 1 per tablet, max. 5 MB).
De telefoon haalt het op en opent het met sk; zo leest de ouder gesprekken volgens de leeftijdsregels. Staat
de back-up uit, dan verlaat geen gesprek de tablet en ziet de ouder op de telefoon alleen meldingen en
verbruik. Let op: de leeftijdsregels (wat de ouder van een kind van 9–12 ziet) zijn in Partner **app-regels**,
geen cryptografie: wie S heeft, kan alles van dat gezin lezen.

## 5. Herstelkaart: kwijt is kwijt

De kaart is S. Nieuwe telefoon: inloggen (passkey of magic link), kaart intypen, de app controleert
`pk(S)` tegen de server en bewaart S. Nieuwe tablet: koppelen vanaf de telefoon (2). Zijn alle apparaten
**én** de kaart weg, dan zijn de gesprekken en back-ups voor iedereen onleesbaar, ook voor de partner. Dit
staat vóór de kaart op het scherm (vinkje). Let op: Safari kan de opslag van een website wissen die je 7
dagen niet opende (niet als PWA op het beginscherm). Daarom: kaart verplicht bevestigen, en de app vraagt
de telefoon om "blijvende opslag".

## 6. Gestolen apparaat

- **Tablet:** de dief heeft S en de lokale gesprekken (als het toestel ontgrendeld is). De ouder trekt het
  apparaat in: het token werkt niet meer, dus geen vragen en geen back-ups ophalen. Gesprekken die al op de
  tablet stonden, kan de dief lezen. **S vernieuwen** (nieuwe kaart, oude back-ups weg) is v1 niet gebouwd:
  Voorleggen. Advies: toegangscode op de tablet.
- **Telefoon:** idem met de passkey; sessies intrekken kan vanaf een ander apparaat of via een magic link.

## 7. Wat dit NIET beschermt

- **Een partner (of indringer met schrijfrechten op de server) die kwaad wil.** De server levert de
  JavaScript van de app. Een aangepaste versie kan S van een apparaat aflezen en doorsturen, of vragen
  bewaren. Versleuteling helpt alleen tegen een **lek van de database of de back-ups** en tegen een
  **nieuwsgierige beheerder** die alleen het beheerscherm en de database heeft. Dit moet zo in de
  privacyverklaring staan.
- Wat de server **op het moment zelf** ziet: elke vraag, de recente beurten en het antwoord (anders kan hij
  niet filteren). Een server die logt, of een geheugendump, ziet dat. Daarom: geen logs met inhoud, getest.
- De AI-sleutels: wie de server en `/data/secret` heeft, kan ze ontsleutelen. Daarom de incidentknop
  "alle ouders waarschuwen om de sleutel in te trekken".
- Verkeersgegevens: wanneer, hoe vaak en hoe lang een kind vraagt, ziet de server (budget, tijden).

## 8. Open voor review

1. 160 bits voor S (8 groepen, net als Thuis) of 256 bits (13 groepen)?
2. R van 100 bits om over te typen, of alleen scannen met 256 bits?
3. Categorie van een melding in de sealed box: zo, of ook de ernst? (Ernst bepaalt nu hoe snel de push gaat.)
4. Back-up standaard uit: goed, of standaard aan omdat de ouder anders geen gesprekken kan teruglezen?
