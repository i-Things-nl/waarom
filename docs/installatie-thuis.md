# Waarom Thuis installeren

Waarom Thuis draait op een computer bij jou thuis: een Raspberry Pi 5, een Synology-NAS of een andere
computer die altijd aan staat. Je kind praat met Waarom op een tablet; jij beheert het met je telefoon.
De gesprekken blijven op jouw computer.

Je hebt één keer een terminal nodig (voor het commando dat Waarom start). Daarna doet de wizard in je
browser de rest.

> **Status (december 2026):** de installatie is getest op een Linux-pc (x86-64) met Docker, met de echte
> Tailscale-container tot aan het inloggen. **Nog niet getest:** een Raspberry Pi 5, een Synology-NAS,
> een echt Tailscale-account met Funnel, en een passkey op een echte telefoon. Zie
> [Testlijst voor Pi 5 en NAS](#testlijst-voor-pi-5-en-nas).

## Wat je nodig hebt

- **Een computer die altijd aan staat**, met Docker en Docker Compose:
  - Raspberry Pi 5 (4 GB of meer), met Raspberry Pi OS 64-bit;
  - of een Synology-NAS met Container Manager (DSM 7.2 of nieuwer);
  - of een andere computer met Linux, 64-bit (x86-64 of ARM64).
- **Een gratis Tailscale-account** (tailscale.com). Daarmee krijgt Waarom een veilig adres
  (bijvoorbeeld `https://waarom.tail1234.ts.net`; het deel `tail1234` is de naam van jouw Tailscale-netwerk, dat zie je zelf). Dat heb je nodig voor inloggen met je vingerafdruk,
  meldingen op je telefoon en de app op het beginscherm.
- **Aanbevolen:** een USB-stick of NAS-map voor de dagelijkse back-up.
- **Een printer of pdf** voor je herstelkaart.

## 1. Tailscale klaarzetten (één keer, in je browser)

1. Maak een account op tailscale.com.
2. Ga naar het beheerscherm (login.tailscale.com/admin):
   - **DNS**: zet *MagicDNS* aan en daaronder *HTTPS Certificates*.
   - **Access controls**: Funnel moet mogen. In een nieuw account staat dit er meestal al in:
     `"nodeAttrs": [{"target": ["autogroup:member"], "attr": ["funnel"]}]`.
     Staat het er niet, zet het erbij en kies *Save*.

Zonder deze twee zegt de wizard "Funnel staat niet aan voor dit account".

## 2. Waarom starten

### Raspberry Pi 5 (of een andere Linux-computer)

In een terminal op de Pi (of via `ssh` vanaf je laptop):

```sh
# Docker installeren (alleen als het er nog niet is)
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker "$USER"   # daarna één keer uit- en weer inloggen

# Waarom ophalen en starten
git clone <adres-van-de-waarom-repository> waarom
cd waarom
docker compose -p waarom up -d
```

De eerste keer bouwt Docker Waarom zelf; reken op een kwartier of meer op een Pi 5 (nog niet gemeten, zie de testlijst).

### Synology-NAS

1. Installeer **Container Manager** via het Package Center.
2. Zet de map `waarom` (de hele repository) in een gedeelde map, bijvoorbeeld `docker/waarom`.
3. Container Manager → **Project** → **Create**: kies die map; hij vindt `docker-compose.yml`.
   Projectnaam: `waarom`. Kies *Build* en *Start*.
4. Back-up naar een andere schijf of een USB-schijf: zie [Back-up](#back-up).

### De wizard openen

Open op je telefoon of laptop, in **hetzelfde wifi**:

```
http://<naam-of-IP-van-de-computer>:8080
```

Op een Pi heet dat vaak `http://raspberrypi.local:8080`. Opent dat niet (vooral op Android lukt `.local` vaak niet), gebruik dan het IP-adres, bijvoorbeeld `http://192.168.1.20:8080`. Dat staat in je router of in de app van je NAS.

## 3. De wizard

| Stap | Wat er gebeurt |
|---|---|
| 1. Veilig adres | Log in bij Tailscale (de wizard geeft de knop). Waarom zet daarna zelf het veilige adres aan en controleert of het van buiten werkt. **Onthoud de installatiecode** die de wizard dan toont. |
| 2. Inloggen | Op het veilige adres: typ de installatiecode, je naam en de naam van je gezin, en maak een passkey. |
| 3. Herstelkaart | Print of bewaar je herstelkaart. Hij is je reserve-inlog **én de sleutel van je back-ups**. Kwijt is kwijt. |
| 4. AI koppelen | Toestemming, en je eigen OpenRouter-account koppelen. |
| 5. Eerste kind | Bijnaam, leeftijd, regels; koppel de tablet met de QR-code (of later). |
| 6. Back-up | Kies de map, het uur en hoeveel back-ups blijven staan; test meteen of terugzetten werkt. |

**Waarom die installatiecode?** Zodra het veilige adres aan staat, is Waarom via internet bereikbaar, en
staat het adres in een openbaar register van certificaten. De code staat alleen op het scherm in je
eigen wifi. Zo kan alleen iemand in je huis de eerste beheerder worden.

**Installeer niet via een gastnetwerk, en houd gasten uit je thuisnetwerk tijdens de installatie.** Zolang er
nog geen beheerder is, ziet elk apparaat in hetzelfde netwerk de installatiecode in de wizard. Een gastwifi
die apart staat van je thuisnetwerk is goed; een gast in je gewone wifi niet.

**Stuur poort 8080 nooit door in je router** (geen "port forwarding"). De wizard hoort alleen in je eigen
wifi; van buiten gaat alles via het veilige adres van Tailscale.

**Na de wizard** opent `http://<computer>:8080` niets meer behalve een doorverwijzing naar het veilige
adres. Alles gaat dan via `https://waarom.<jouw-netwerknaam>.ts.net`.

**Geef het adres nooit de naam van je kind.** De computer heet in Tailscale `waarom`; zo blijft het.

## Stemmen (optioneel: Google)

Waarom heeft tien voorleesstemmen: vijf mannen en vijf vrouwen. Zes draaien op je eigen computer (Piper). Vier
vrouwenstemmen komen van **Google Text-to-Speech**, omdat er geen andere goede Nederlandse vrouwenstemmen zijn
die lokaal draaien. Zonder Google-sleutel leest bij die vier Nathalie (lokaal) voor.

Wil je ze wel: maak in Google Cloud een project, zet de API **Cloud Text-to-Speech** aan, maak een API-sleutel
en beperk die tot die ene API. Zet in `.env` naast `docker-compose.yml`:

```
WAAROM_GOOGLE_TTS_SLEUTEL=jouw-sleutel
```

en start opnieuw (`docker compose -p waarom up -d`). Dan gaat de **voorleestekst** (het antwoord, na het filter)
naar Google, via het EU-adres; geen naam en geen opname. Google rekent per teken (zie hun prijslijst).

## Back-up

Elke dag (standaard om 03:00) maakt Waarom een versleutelde kopie van alle gegevens.

- **Waar:** zet in een bestand `.env` naast `docker-compose.yml`:
  ```
  WAAROM_BACKUP_MAP=/media/usb/waarom
  ```
  en start opnieuw (`docker compose -p waarom up -d`). Zonder deze regel komt de back-up in de map
  `backup` naast `docker-compose.yml`: op dezelfde schijf. Dat beschermt niet tegen een kapotte schijf;
  de wizard zegt het erbij.
- **USB-stick:** formatteer hem bij voorkeur als ext4. Op FAT/exFAT kan Waarom vaak niet schrijven
  (dan zegt de wizard "niet beschrijfbaar").
- **Instellen en controleren na de wizard:** in de ouderomgeving onder Instellingen → **Back-up beheren**
  (alleen de beheerder). Daar kun je de map en het uur wijzigen, nu een back-up maken, en "Controleer de
  laatste back-up" opent hem in een tijdelijke map en telt kinderen en gesprekken.

- **Als het misgaat:** mislukt de back-up (stick eruit, vol, alleen-lezen) of is er meer dan anderhalve
  dag geen gemaakt, dan krijgen de beheerder en de ouders een melding (push of e-mail), daarna hooguit één
  keer per dag zolang het zo blijft. Het dashboard blijft rood tot er weer een back-up gelukt is.

### Wat de versleuteling beschermt (eerlijk)

- Een **gestolen USB-stick of NAS-map** zonder je herstelkaart: niet te lezen.
- Wie **je herstelkaart én een back-up** heeft, kan alles lezen. Bewaar de kaart dus niet bij de stick.
- Wie **de draaiende computer** heeft (met de map `/data`), kan ook alles lezen. Zet de computer op een
  plek waar niet iedereen bij kan.
- Krijg je een **nieuwe herstelcode** (nadat je hem gebruikte om in te loggen), dan openen **oudere**
  back-ups alleen met de **oude** kaart; nieuwe back-ups met de nieuwe. Bewaar de oude kaart tot de
  oude back-ups zijn opgeruimd (standaard 14 dagen).

### Terugzetten op een nieuwe computer

Nog niet in de wizard (komt later). Met de herstelkaart:

```sh
# Op de nieuwe computer: Waarom ophalen zoals bij "Waarom starten", en de back-upmap koppelen (.env).
docker compose -p waarom up -d            # één keer starten mag; een lege installatie gaat opzij
docker compose -p waarom stop server
docker compose -p waarom run --rm --no-deps -it server node server/dist/terugzetten.js
#   → typ de herstelcode van je herstelkaart
docker compose -p waarom start server
```

Zonder bestandsnaam neemt het commando de nieuwste back-up; geef anders de naam
(`waarom-2026-12-04T02-00-00-000Z.waarom-backup`). Het weigert als er al een gezin op de computer staat.

Daarna:
1. Open `http://<computer>:8080` in je eigen wifi en maak het veilige adres opnieuw (stap 1 van de wizard).
   Er is geen installatiecode nodig: je gezin staat er al, en binnenkomen kan alleen met je herstelkaart.
2. Open het veilige adres `/ouder/` en log in met **je herstelkaart**; maak een nieuwe passkey. Je krijgt
   een nieuwe herstelkaart: print hem.
3. Zet de back-up opnieuw aan (stap 6 van de wizard) en rond de wizard af.
4. Zet meldingen op je telefoon opnieuw aan, en koppel de tablet(s) opnieuw.

## Bijwerken

```sh
cd waarom
git pull
docker compose -p waarom up -d --build
```

Je gegevens staan in Docker-volumes en blijven staan. Maak vooraf een back-up (Instellingen → Back-up beheren →
"Nu een back-up maken").

## Stoppen en verwijderen

- Stoppen: `docker compose -p waarom stop`
- Weer starten: `docker compose -p waarom start`
- **Alles verwijderen, ook je gegevens:** `docker compose -p waarom down -v`. Dit wist de gesprekken en
  instellingen voorgoed (back-ups op de USB-stick blijven staan).

## Problemen

| Wat je ziet | Wat je doet |
|---|---|
| De wizard gaf eerst wel antwoord en nu niet meer | Kijk of alles draait: `sh deploy/controleer-thuis.sh na-start`. Herstart een container steeds opnieuw, kijk dan in het log (`docker compose -p waarom logs tailscale`). |
| De wizard opent niet op `:8080` | Zit je in hetzelfde wifi? Draait alles? `docker compose -p waarom ps` (alle drie "running" of "exited (0)" voor *voorbereiden*). |
| "Tailscale is niet ingelogd" | Tik op "Inloggen bij Tailscale" en kom terug; tik "Opnieuw". |
| "Het veilige adres staat in Tailscale nog niet aan" | Zie stap 1: zet bij DNS *MagicDNS* en *HTTPS Certificates* aan. |
| "Funnel staat niet aan" | Zie stap 1: de Funnel-regel in Access controls. |
| "Tailscale wacht op goedkeuring van deze computer" | Open login.tailscale.com, pagina *Machines*, en kies bij deze computer *Approve*. Dat staat alleen aan als je netwerk dat eist. |
| "Het certificaat wordt gemaakt" | Wacht een paar minuten en tik "Opnieuw". |
| "Niet bereikbaar" na 10 minuten | Kijk in het log: `docker compose -p waarom logs server` (er staan geen gesprekken in). |
| Installatiecode klopt niet | Typ hem over van het scherm in je wifi (`http://<computer>:8080`); hoofdletters en het streepje maken niet uit. Na 10 pogingen: een kwartier wachten. |

## Testlijst voor Pi 5 en NAS

Nog niet gedaan (Wacht op ouder). Het script `deploy/controleer-thuis.sh` doet de controles die een
machine zelf kan; de rest is met de hand.

1. `sh deploy/controleer-thuis.sh` vóór het starten: Docker, Compose, architectuur, vrije ruimte, poort 8080.
2. `docker compose -p waarom up -d`; daarna `sh deploy/controleer-thuis.sh na-start`: drie containers,
   gezondheid, wizard bereikbaar op het LAN, alleen de wizard.
3. Wizard stap 1 met een echt Tailscale-account: inloggen, Funnel, "het werkt" binnen 10 minuten.
   Open het adres op je telefoon **zonder wifi** (4G/5G).
4. Stap 2 op je telefoon: passkey maken met vingerafdruk of gezicht (iPhone en Android).
5. Herstelkaart printen; AI koppelen; tablet koppelen met de QR-code; een vraag stellen op de tablet.
6. Back-up naar een USB-stick (ext4); "Controleer de laatste back-up".
7. Terugzetten op een tweede machine of een lege map volgens [Terugzetten](#terugzetten-op-een-nieuwe-computer).
8. `http://<computer>:8080` na de wizard: alleen een doorverwijzing.
9. Pi 5: duur van de eerste build, geheugen tijdens een vraag (`docker stats`), stem (Piper) hoorbaar.

**Multi-arch image:** op de bouwmachine was geen `docker buildx`; een image voor ARM64 is dus nog niet
gebouwd. Op de Pi bouwt `docker compose` hem zelf (dat is de bedoelde weg tot er een uitgave is).
