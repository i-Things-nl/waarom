# Installatie- en beheerhandleiding voor de partner

*Sjabloon, versie 0.2, 4 december 2026. Voor een beheerder (ICT). Statuslabels: zie [`README.md`](README.md).*

*Wat er nu is: `deploy/docker-compose.partner.yml` met Caddy als reverse proxy (M7) **[gebouwd]**: gestart op amd64 met de lokale CA van Caddy, `/api/gezondheid` via HTTPS gecontroleerd. Niet getest: een echte domeinnaam met Let's Encrypt, arm64 en een EU-VPS. Waar nog `[PLACEHOLDER: …]` staat, ontbreekt iets van de stichting (een gepubliceerd image).*

## 1. Wat u nodig hebt

| Onderdeel | Eis | Opmerking |
|---|---|---|
| Server | EU-VPS (Linux), 2 vCPU, 4 GB geheugen, 80 GB opslag | Aanname: **niet gemeten** met 100 of 670 gezinnen. Grenzen in het geheugen: crisistoestand van hooguit 50.000 kinderen tegelijk (daarboven valt de oudste weg), 10.000 open relais (20 per gezin); ruim genoeg voor een partner |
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

`deploy/docker-compose.partner.yml` (twee diensten: `server` en `proxy`). Instellingen in `deploy/.env`; begin met het voorbeeld:

```bash
cp deploy/.env.example deploy/.env      # invullen
docker compose -p waarom-partner -f deploy/docker-compose.partner.yml up -d
```

De belangrijkste regels:

```
WAAROM_BEHEER_EMAILS=beheer@bibliotheek.nl      # verplicht; zonder start de compose niet
WAAROM_DOMEIN=waarom.bibliotheek.nl
WAAROM_TLS=beheer@bibliotheek.nl                # e-mailadres = Let's Encrypt; "internal" = eigen lokale CA (proef)
WAAROM_SMTP_URL=smtps://gebruiker:wachtwoord@smtp.bibliotheek.nl:465
WAAROM_MAIL_VAN=noreply@bibliotheek.nl          # of SMTP later in het beheerscherm
```

Draait u een **demo** in plaats van een dienst voor gezinnen? Zet dan `WAAROM_DEMO=1`. De beginpagina van de ouder-app zegt dan dat het een demo is: gebruik op eigen risico, geen rechten, en Waarom is bedoeld om zelf te installeren. Met `WAAROM_BRON_URL=https://…` linkt de beginpagina naar de broncode en de installatie-uitleg.

Wat het bestand al doet:

- `WAAROM_MODUS=partner`. **Zonder deze variabele start de server niet**; er is bewust geen standaard.
- de data in een volume (`waarom-data` op `/data`: de serversleutel `/data/secret` en de database);
- beide containers **read-only**, `cap_drop: ALL` en `no-new-privileges` (de proxy alleen `NET_BIND_SERVICE`);
- de server publiceert **geen** poort; alleen de proxy (80 en 443) is van buiten bereikbaar;
- de proxy (Caddy) staat op een vaste versie met digest; http gaat met 308 naar `WAAROM_ORIGIN` (gebruikt u een andere poort dan 443, zet die dan in `WAAROM_ORIGIN`, bijvoorbeeld `https://waarom.localhost:8443`);
- alleen het vaste IP-adres van de proxy mag `X-Forwarded-For` zetten (`WAAROM_VERTROUWDE_PROXIES`); bestaat het net `172.31.77.0/24` al op uw server, zet dan `WAAROM_PARTNER_SUBNET`, `WAAROM_PROXY_IP` en `WAAROM_SERVER_IP`.

### 2.4 Eerste start

```bash
docker compose -p waarom-partner -f deploy/docker-compose.partner.yml up -d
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

De compose gebruikt `deploy/partner/Caddyfile` **[gebouwd]**: HTTPS (Let's Encrypt, of de lokale CA van Caddy bij `WAAROM_TLS=internal`), HSTS, geen toegangslog (`output discard`), direct doorgeven van stromende antwoorden (`flush_interval -1`), en http → https. Bij een proef met de lokale CA: haal het root-certificaat op met
`docker compose -p waarom-partner -f deploy/docker-compose.partner.yml cp proxy:/data/caddy/pki/authorities/local/root.crt ./root.crt`
en importeer het alleen op testtoestellen, nooit op toestellen van gezinnen.

## 4. Eerste inrichting

1. **Maak een beheerder.** Zet uw e-mailadres in `WAAROM_BEHEER_EMAILS`, open `https://[waarom.voorbeeld.nl]/beheer/`, vraag een inloglink aan en maak daarna een passkey. Alleen adressen uit die lijst krijgen een link (een ander adres krijgt hetzelfde antwoord, maar geen mail). Beheer gaat per **passkey of inloglink**, geen wachtwoord.
2. Stel in welke **AI-koppelingen** u toestaat (alleen OpenRouter, of ook andere). **[ontwerp]**
3. Stel `[partnernaam]` in; die verschijnt in de app.
4. Zet de **versiecheck uit** tot J4 is beantwoord (zie §7).
5. Controleer dat de privacyverklaring op uw eigen domein staat en klopt.

**Wat de beheerder kan en niet kan (beheerscherm, `/beheer/`)**: gezinnen tellen, blokkeren en verwijderen; "wis alle sleutels" (alle ouders waarschuwen en laten intrekken); incident-actie "waarschuw alle ouders" (typ `WAARSCHUW`). De beheerder ziet **nooit** gesprekken, kinderen, namen van kinderen of AI-sleutels; e-mailadressen zijn gemaskeerd en onthullen komt in een auditlog. Schermen, serverkant en auditlog zijn gebouwd en getest. Het domein in "Huisstijl" is alleen-lezen: het komt uit `WAAROM_DOMEIN`/`WAAROM_ORIGIN`.

**Eén grens die u moet kennen: wie de SMTP-server beheert, kan inloglinks lezen.** Een inloglink is een login. Wie de mail van Waarom kan lezen (de beheerder die de SMTP in het beheerscherm zet, of de mailaanbieder), kan dus als een ouder inloggen en bijvoorbeeld een eigen AI-account koppelen. Daarom (review-r2 B1):
- krijgt het hele gezin bij elke login met een e-maillink en elke nieuwe AI-koppeling een **pushbericht** (niet per e-mail) en een melding op het dashboard: "Was jij dit? Zo niet: sleutel intrekken";
- kan een ouder met een passkey **inloggen met een e-maillink uitzetten**;
- hoort wie de SMTP beheert bij de **vertrouwde partij**: leg in de verwerkersovereenkomst en uw eigen afspraken vast wie dat is. Strenger (SMTP alleen via de hoster, beheerscherm alleen-lezen) staat als keuze open (`docs/beslissingen.md`, V37).

## 5. E-mail

- Geef SMTP-gegevens op via `WAAROM_SMTP_URL` en `WAAROM_MAIL_VAN` in `deploy/.env`, of later in het beheerscherm (het wachtwoord staat daar versleuteld; het beheerscherm wint).
- **Alleen met TLS.** In het beheerscherm: poort 465 is meteen TLS; op elke andere poort eist de server STARTTLS (behalve een relay op de server zelf, `localhost`). In `WAAROM_SMTP_URL`: gebruik `smtps://` (465), of zet `?requireTLS=true` achter een `smtp://`-adres.
- **Wie de SMTP-server beheert, kan inloglinks lezen** (zie hoofdstuk 4).
- **Microsoft 365 (Exchange Online)** staat SMTP met een wachtwoord niet meer toe. Gebruik dan OAuth2 met een app-registratie **[gebouwd]**:
  1. Entra-beheercentrum → App-registraties → Nieuw (één tenant). Noteer tenant-id en client-id; maak een clientgeheim (kort geldig, zet de verloopdatum in uw agenda).
  2. API-machtigingen → *Office 365 Exchange Online* → toepassingsmachtiging `SMTP.SendAsApp` → beheerderstoestemming geven.
  3. Exchange Online PowerShell: `New-ServicePrincipal -AppId <client-id> -ObjectId <object-id van de Enterprise-app>` en `Add-MailboxPermission -Identity noreply@uwdomein.nl -User <object-id> -AccessRights FullAccess`. Zo mag de app alleen als die ene mailbox sturen.
  4. Zet SMTP AUTH aan voor die mailbox: `Set-CASMailbox -Identity noreply@uwdomein.nl -SmtpClientAuthenticationDisabled $false`.
  5. In `deploy/.env`: `WAAROM_SMTP_URL=smtp://noreply%40uwdomein.nl@smtp.office365.com:587` (geen wachtwoord), `WAAROM_MAIL_VAN=noreply@uwdomein.nl`, `WAAROM_SMTP_OAUTH_TENANT`, `WAAROM_SMTP_OAUTH_CLIENT_ID` en `WAAROM_SMTP_OAUTH_SECRET`. STARTTLS is dan altijd verplicht. Het token haalt de server zelf bij Entra en bewaart het alleen in het geheugen.
  Wie het clientgeheim heeft, kan als die mailbox mail versturen (bijvoorbeeld een nep-inloglink). Bewaar het zoals een wachtwoord (rechten 600 op `.env`) en vervang het vóór de verloopdatum; een verlopen geheim betekent: geen inloglinks.
- **Microsoft 365 via Graph** **[gebouwd]**: werkt SMTP niet, zet dan `WAAROM_MAIL_VIA=graph` en laat `WAAROM_SMTP_URL` leeg; `WAAROM_MAIL_VAN` is het adres van de mailbox. Dezelfde app en `WAAROM_SMTP_OAUTH_*`. Beperk de app tot die ene mailbox met RBAC for Applications in Exchange, zonder toestemming in Entra:
  `New-ManagementScope -Name "Waarom noreply" -RecipientRestrictionFilter "PrimarySmtpAddress -eq 'noreply@uwdomein.nl'"` en
  `New-ManagementRoleAssignment -Name "Waarom Mail.Send" -Role "Application Mail.Send" -App <object-id> -CustomResourceScope "Waarom noreply"`;
  controleer met `Test-ServicePrincipalAuthorization -Identity <object-id> -Resource noreply@uwdomein.nl`. Er blijft geen kopie in Verzonden items. Wijzigingen in deze rollen kunnen tot twee uur duren.
- Iemand kan de inloglinks van een adres opgebruiken (hooguit 3 per 15 minuten per adres). Dat hoort bij inloggen per e-mail; een ouder met een passkey merkt er niets van.
- Stel SPF, DKIM en DMARC in voor uw domein, anders komen inloglinks in de spam.
- Inloglinks en meldingen bevatten **nooit gespreksinhoud**. Een link staat in het `#fragment`, is 15 minuten geldig en eenmaal te gebruiken.
- **Test:** vraag een link aan met een adres dat niet bestaat en met een dat wel bestaat; het antwoord moet **identiek** zijn ("Als dit adres bekend is, ontvang je een link"). Getest met een eigen SMTP-sink (QA); een echte aanbieder met SPF/DKIM/DMARC nog niet.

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
