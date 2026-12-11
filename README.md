# Waarom

> [!WARNING]
> **Waarom is nog lang niet af en nog niet getest.**
>
> We zitten in de allereerste stappen. De code verandert nog flink, er zitten fouten in en er is nog
> niet getest met gezinnen of kinderen. Gebruik Waarom nog niet als echte, veilige oplossing voor je
> kind. Aan deze code en aan de demo op [waarom.i-things.ai](https://waarom.i-things.ai) kun je
> geen rechten ontlenen.

> [!TIP]
> **Ontwikkelaars: doe mee.** Wil je helpen om Waarom sneller van de grond te krijgen? Je bent van
> harte welkom. Lees [`BIJDRAGEN.md`](BIJDRAGEN.md) en open een issue of een pull request.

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
