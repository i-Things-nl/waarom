# Installatie- en beheerhandleiding voor de partner

*Sjabloon, versie 0.1, 3 december 2026. Voor een beheerder (ICT). **Het compose-bestand voor partners bestaat nog niet.** Waar dit document ernaar verwijst, staat een **placeholder** `[PLACEHOLDER: …]`: vul die in zodra `deploy/docker-compose.partner.yml` is opgeleverd (M7) en pas deze handleiding erop aan. Alles wat hier staat is bedoeld, niet bewezen op een echte server. Statuslabels: zie [`README.md`](README.md).*

*Wat er nu wel is: `deploy/Dockerfile` en `docker-compose.yml` (Thuis), getest op amd64 **[gebouwd]**. Het image is nog niet op arm64 gebouwd en niet op een EU-VPS getest.*

## 1. Wat u nodig hebt

| Onderdeel | Eis | Opmerking |
|---|---|---|
| Server | EU-VPS (Linux), 2 vCPU, 4 GB geheugen, 80 GB opslag | Aanname: **niet gemeten** met 100 of 670 gezinnen |
| Besturingssysteem | Een ondersteunde Linux (bijvoorbeeld Debian of Ubuntu LTS) met Docker en Docker Compose | |
| Domeinnaam | Een domein van **de partner** (niet van de stichting) | De webapp moet van uw domein komen |
| HTTPS | Een certificaat (Let's Encrypt) op een reverse proxy | Zie §3 |
| E-mail | SMTP-aanbieder in de EU, verwerkersovereenkomst | Zie §5 |
| Back-upopslag | Een tweede plek (andere aanbieder of locatie), versleuteld | Zie §6 |
| Verwerkersovereenkomst met de hoster | Door de partner afgesloten | Zie `verwerkersketen.md` |
| Een beheerder en een back-up-beheerder | Minstens twee personen | |

**Niet gebruiken:** een CDN of tunnel van een derde die het verkeer kan lezen (bijvoorbeeld Cloudflare Tunnel): die ziet de gesprekken van kinderen (*Twee sporen* §2).

## 2. Installeren

### 2.1 Voorbereiding

1. Maak een EU-VPS; zet een firewall aan (alleen 22 voor beheer, 80 en 443).
2. Zet SSH op sleutels, geen wachtwoord. Zet automatische beveiligingsupdates van het besturingssysteem aan.
3. Installeer Docker en Compose.
4. Maak een DNS-record `[waarom.voorbeeld.nl]` naar de server.

### 2.2 Het image

```bash
docker pull [PLACEHOLDER: gepubliceerd image van de stichting, op digest vastgezet]
```

*De stichting publiceert een image als nieuwe versie; er is nog geen release. Zet het image bij voorkeur op **digest** vast (`docs/beslissingen.md`, regel voor M6).*

### 2.3 Compose-bestand

```
[PLACEHOLDER: deploy/docker-compose.partner.yml — komt van dev-build in M7]
```

Het moet minimaal:

- `WAAROM_MODUS=partner` zetten. **Zonder deze variabele start de server niet**; er is bewust geen standaard.
- de data in een volume `/data` bewaren (de serversleutel `/data/secret`, de database);
- de container **read-only** draaien met `cap_drop: ALL` en `no-new-privileges`, zoals `docker-compose.yml` (Thuis) nu doet;
- poort 8080 alleen op `127.0.0.1` publiceren: `"127.0.0.1:8080:8080"`, **niet** `"8080:8080"` (Docker omzeilt anders de firewall);
- de reverse proxy erbij zetten (§3).

### 2.4 Eerste start

```bash
[PLACEHOLDER: docker compose -f deploy/docker-compose.partner.yml up -d]
curl https://[waarom.voorbeeld.nl]/api/gezondheid
# verwacht: {"status":"ok","modus":"partner"}
```

Wat u zou moeten zien en controleren (gedrag van de **huidige** M0-software):

- `/api/gezondheid` geeft status en modus, **geen versienummer** zonder login.
- `/beheer/` geeft in partnermodus de beheerpagina; in Thuis 404.
- De server maakt `/data/secret` aan met rechten 600. **Is het bestand te ruim leesbaar, een symbolische link of de verkeerde lengte, dan start de server niet** en zegt wat te doen. Zo ook bij een datamap met meer dan 700 of een database met meer dan 600 (bijvoorbeeld na het terugzetten van een back-up): de server meldt het `chmod`-commando.
- Start dezelfde data in een andere modus, dan **weigert** de server.

## 3. HTTPS en reverse proxy

Een webapp op het beginscherm, pushmeldingen en offline werken vereisen HTTPS. Zonder HTTPS werkt Waarom niet goed.

- Gebruik een reverse proxy **op uw eigen server** (bijvoorbeeld Caddy of nginx) met Let's Encrypt.
- Zet de proxy **niet** op een derde.
- **Log nooit tokens, queries en bodies in de proxy.** De server logt alleen het routepatroon, maar een proxy doet dat standaard niet. In de pagina-URL's staan tokens alleen in het `#fragment` of de POST-body, nooit in het pad; controleer toch uw proxy-logs, bijvoorbeeld door de toegangslog uit te zetten of het querypad af te kappen.
- Zet de volgende headers niet uit die de server meestuurt: `Content-Security-Policy`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, `Cache-Control: no-store` op API-antwoorden.
- Zet WebSockets/streaming aan: antwoorden komen als stroom.

```
[PLACEHOLDER: Caddyfile of nginx-voorbeeld, getest met de partnerserver]
```

## 4. Eerste inrichting

1. **Maak een beheerder.** `[PLACEHOLDER: hoe de eerste beheerder wordt aangemaakt in partnermodus; M7.]` Beheer gaat per **passkey of inloglink**, geen wachtwoord.
2. Stel in welke **AI-koppelingen** u toestaat (alleen OpenRouter, of ook andere). **[ontwerp]**
3. Stel `[partnernaam]` in; die verschijnt in de app.
4. Zet de **versiecheck uit** tot J4 is beantwoord (zie §7).
5. Controleer dat de privacyverklaring op uw eigen domein staat en klopt.

**Wat de beheerder kan en niet kan (beheerscherm, `/beheer/`)**: gezinnen tellen, blokkeren en verwijderen; "wis alle sleutels" (alle ouders waarschuwen en laten intrekken); incident-actie "waarschuw alle ouders" (typ `WAARSCHUW`). De beheerder ziet **nooit** gesprekken, kinderen, namen van kinderen of AI-sleutels; e-mailadressen zijn gemaskeerd en onthullen komt in een auditlog. De schermen zijn **[UI klaar]**; de serverkant en het auditlog zijn **[ontwerp]**.

## 5. E-mail

- Geef SMTP-gegevens op via `[PLACEHOLDER: omgevingsvariabelen of bestand]`.
- Stel SPF, DKIM en DMARC in voor uw domein, anders komen inloglinks in de spam.
- Inloglinks en meldingen bevatten **nooit gespreksinhoud**. Een link staat in het `#fragment`, is 15 minuten geldig en eenmaal te gebruiken.
- **Test:** vraag een link aan met een adres dat niet bestaat en met een dat wel bestaat; het antwoord moet **identiek** zijn ("Als dit adres bekend is, ontvang je een link"). **[ontwerp]**: SMTP is nog niet getest.

## 6. Back-ups, herstel en wissen

| Wat | Hoe |
|---|---|
| Wat back-uppen | De database en `/data/secret` (de serversleutel). **Zonder `secret` zijn de versleutelde AI-sleutels onleesbaar.** |
| Hoe | Dagelijks, versleuteld, naar een andere plek. `[PLACEHOLDER: backupscript, M7]` |
| Waar | Niet op dezelfde server. Rechten 600/700 behouden. |
| Herstel testen | **Minstens elk kwartaal** een herstel op een testserver |
| Bewaartermijn back-ups | `[bepaal; ten hoogste zo lang als de privacyverklaring zegt]` |
| Wissen | Een gezin dat is verwijderd staat tot `[x dagen]` nog in back-ups. Zeg dat in de privacyverklaring. Na wissen draait de server `PRAGMA wal_checkpoint(TRUNCATE)` **[ontwerp]**. |

**Wat de partner niet kan terughalen:** gesprekken. Die staan versleuteld op de tablet. Een ouder zonder herstelkaart verliest ze, ook als u de server herstelt.

**Back-up van pushsleutels:** nieuwe VAPID-sleutels maken alle pushabonnementen ongeldig; bewaar ze mee.

## 7. Updates

- De stichting publiceert een nieuwe versie; **er is geen update op afstand**. U haalt het zelf op, leest de release notes en test eerst.
- Proces: back-up → nieuwe image op een testserver → controle (§9) → productie → controle.
- **Geen automatische updates** met Watchtower (sinds december 2025 niet meer onderhouden).
- Zet het image op een digest.
- **Versiecheck:** de software kan het openbare versienummer van de stichting opvragen. Dat geeft de stichting een IP-contact [jurist J4]. In dit pakket staat de check **uit**. **[ontwerp]**: de schakelaar bestaat nog niet; de software belt nu nergens heen.
- Beveiligingsupdates van het besturingssysteem en Docker: beheerder, minstens maandelijks.

## 8. Incidenten

| Situatie | Handeling |
|---|---|
| Vermoeden van een lek van AI-sleutels | 1. Beheerscherm: **"wis alle sleutels"** en **waarschuw alle ouders** (actie 1). 2. Ouders trekken de sleutel in bij OpenRouter. 3. FG informeren; **meldplicht binnen 72 uur bij de AP** beoordelen `[jurist]`. 4. Serversleutel vervangen. |
| Server gehackt of vermoed | Server van het netwerk, forensische kopie bewaren, FG, AP-melding beoordelen, ouders informeren |
| Gesprekken lijken leesbaar op de server | **Stop de dienst.** FG en jurist. Meld het bij de stichting (zonder gegevens). Dit is een stopcriterium in `pilotvoorstel.md` |
| Een zorgsignaal werd niet geholpen | Zie `protocol-zorgsignalen.md` §7 |
| Hoster storing | Waarom werkt niet (fail-closed). Kinderen zien een vriendelijke tekst. Geen terugval naar rechtstreekse AI. |
| Ouder meldt privacyverzoek | Verwijs naar de app (export, verwijderen); verzoek anders afhandelen binnen een maand |

**Logboek van incidenten:** zonder inhoud van gesprekken.

## 9. Controlelijst na installatie en na elke update

- [ ] `/api/gezondheid` toont `modus: partner`.
- [ ] `/` en `/kind/`, `/ouder/` laden zonder externe verzoeken; het browsertabblad toont geen certificaatwaarschuwing.
- [ ] `/beheer/` vraagt om inloggen.
- [ ] `docker compose logs` bevat **geen** tokens, e-mailadressen of tekst van een gesprek. Doe een testgesprek met een herkenbare geheime zin en zoek erop in de logs van server **én** proxy. *Dit moet in M7 een geautomatiseerde test worden; nu is het handwerk.*
- [ ] De database bevat geen tabellen `gesprek` of `bericht` (partnermodus).
- [ ] Bestandsrechten: `/data` 700, `secret` en `waarom.db` 600.
- [ ] Een back-up is gemaakt en een herstel is getest.
- [ ] Pushmelding, spraak en passkey werken op een **echte** iPad en iPhone **[niet getest]**: doe dit handmatig.
- [ ] De privacyverklaring is actueel.

## 10. Wat de beheerder niet moet doen

- De gegevens in de database openen om te kijken naar kinderen of gezinnen.
- Een CDN, tunnel of logdienst van een derde voor het verkeer zetten.
- Zelf de veiligheidskern wijzigen (`prompts/kern.md`): die is niet bedoeld om aangepast te worden.
- Een gratis AI-model aanbevelen aan ouders.
- Beloven dat Waarom "veilig" is zonder dat de scan-test, de security-review en de pilot zijn gedaan.
