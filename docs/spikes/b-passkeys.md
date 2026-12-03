# Spike (b): passkeys in een geïnstalleerde PWA op iOS en Android

**Vraag:** kan een ouder binnen de PWA op het beginscherm een passkey aanmaken en daarmee
inloggen, op iOS én Android? Werkt de PRF-extensie (mogelijke extra herstelroute voor de
gezinssleutel in M7; volgens het onderzoek pas betrouwbaar vanaf ongeveer iOS 18.4)?

**Status:** wacht op ouder (telefoons nodig). De testpagina laadt zonder fouten in Chromium
(gecontroleerd op 3 december 2026); op echte toestellen is hij nog niet geprobeerd.

**Grens van deze spike:** er is geen server die de handtekening controleert. De vraag is alleen
of het besturingssysteem de passkey-dialoog toont en afrondt binnen een geïnstalleerde PWA. De
echte controle komt in M2 (SimpleWebAuthn).

## Wat de ouder doet (± 10 minuten per toestel)

Nodig: een iPhone en (als beschikbaar) een Android-telefoon, een computer met de repo en
Tailscale op alle toestellen. Passkeys werken alleen via HTTPS en met een domeinnaam, niet met een
IP-adres.

1. Op de computer, in de hoofdmap van de repo:
   ```bash
   node docs/spikes/serveer.mjs docs/spikes 8090
   tailscale serve --bg 8090
   ```
2. Open op de telefoon `https://<adres>/b-passkeys/` in Safari (iOS) of Chrome (Android).
3. Zet de pagina op het beginscherm en open hem vanaf daar.
4. Tik "1. Passkey aanmaken", rond de dialoog af. Tik "2. Inloggen met passkey".
5. Herhaal stap 4 nog eens in gewone Safari/Chrome (niet vanaf het beginscherm), ter vergelijking.
6. Kopieer het logboek en plak het hieronder. Vul de tabel in.
7. Verwijder daarna de testpasskey ("Waarom spike") in de wachtwoordinstellingen van de telefoon.

| Toestel en versie | In PWA: aanmaken | In PWA: inloggen | In browser: beide | PRF |
|---|---|---|---|---|
| iPhone, iOS … | | | | |
| Android …, Chrome … | | | | |

## Logboek

*Nog niet gedaan.*
