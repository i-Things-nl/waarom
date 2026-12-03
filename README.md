# Waarom

Een open-source server met een webapp waarmee kinderen gesproken vragen stellen aan AI, via het
**eigen AI-account van de ouder**. Alle veiligheid zit in de server. Eén Docker-image, twee modi:
**Thuis** (de ouder draait het zelf) en **Partner** (een bibliotheek of gemeente draait het voor
veel gezinnen).

- Wat en waarom: [`BOUWPLAN.md`](BOUWPLAN.md)
- Voortgang en wat er nog wacht: [`docs/voortgang.md`](docs/voortgang.md)
- Gemaakte en open beslissingen: [`docs/beslissingen.md`](docs/beslissingen.md)

## Starten (Thuis)

```bash
docker compose up -d --build
```

Daarna op `http://localhost:8080`. Gegevens staan in het Docker-volume `waarom_waarom-data`.

## Ontwikkelen

Node 24 nodig.

```bash
npm ci
npm run ci        # lint, typecheck, unittests, build, end-to-end
```

| Map | Inhoud |
|---|---|
| `server/` | API, opslag, (later) AI-laag en veiligheidspijplijn |
| `web/` | PWA: `/kind/`, `/ouder/`, `/beheer/` (alleen partner) |
| `prompts/` | Veiligheidskern, leeftijdsprofielen, vaste teksten |
| `evals/` | Rode-teamset en testscripts |
| `deploy/` | Dockerfile en installatie |
| `docs/` | Beslissingen, voortgang, spikes |

## Licentie

[EUPL-1.2](LICENSE). Geschreven met hulp van AI: zie [`docs/ai-gebruik.md`](docs/ai-gebruik.md).
