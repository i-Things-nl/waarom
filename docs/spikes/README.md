# Spikes M0

Korte proeven die vóór de bouw van M1–M3 antwoord geven op technische vragen (BOUWPLAN §10, M0).
Elke spike heeft een script of testpagina en een instructie. Wat een mens, hardware of een
sleutel nodig heeft, staat onder "Wacht op ouder" in `../voortgang.md`.

| Spike | Vraag | Instructie | Status |
|---|---|---|---|
| (a) | Microfoon en afspelen in iPad-PWA op beginscherm | [a-microfoon.md](a-microfoon.md) | wacht op ouder (iPad) |
| (b) | Passkeys in geïnstalleerde PWA, iOS en Android | [b-passkeys.md](b-passkeys.md) | wacht op ouder (telefoons) |
| (c) | Whisper via OpenRouter op Nederlandse zinnen | [c-whisper.md](c-whisper.md) | wacht op ouder (sleutel, opnames) |
| (d) | Piper NL-stem op Pi 5 | [d-piper.md](d-piper.md) | pc gemeten; Pi 5 wacht op ouder |
| (e) | Latentie keten < 3 s | [e-latentie.md](e-latentie.md) | wacht op ouder (sleutel) |

Gedeeld:
- `serveer.mjs`: statische server voor de testpagina's (a) en (b), alleen op 127.0.0.1.
- `lib/openrouter.mjs`: aanroepen naar OpenRouter voor (c) en (e), altijd met
  `provider: { zdr: true, data_collection: "deny" }`, plus een nepserver voor `--nep`.

Alle scripts draaien met alleen Node 24, zonder extra pakketten. Downloads en opnames komen in
mappen die in `.gitignore` staan.
