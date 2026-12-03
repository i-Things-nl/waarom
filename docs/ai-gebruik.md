# AI-gebruik bij het bouwen van Waarom

De code, tests en documentatie van Waarom zijn geschreven **met hulp van AI**. Dat vermelden we
eerlijk, ook richting subsidiegevers zoals NLnet.

## Hoe

- Het bouwteam bestaat uit AI-agents (Claude, van Anthropic) die samenwerken via OpenRig: een
  orchestrator, een bouwer, een ontwerper, QA en twee reviewers. Elke agent heeft een eigen rol.
- Een mens stelt het doel en de eisen vast (`BOUWPLAN.md`, `OPENRIG-OPDRACHT.md`) en neemt de open
  beslissingen (zie "Voorleggen" in `beslissingen.md`).
- Elke mijlpaal wordt vóór de merge door een tweede agent gereviewd. Tests (unit en end-to-end)
  moeten groen zijn.
- Commits waaraan een AI-agent heeft gewerkt, hebben een regel `Co-Authored-By` met het model.

## Wat AI níét doet

- AI-agents nemen geen beslissingen over veiligheid van kinderen, privacy of juridische punten
  zonder dat een mens ze heeft gezien: die staan onder "Voorleggen" of zijn gemarkeerd
  **[jurist]**.
- Er gaan geen echte kinderdata en geen echte API-sleutels naar de agents of in de repo.

## Bekende beperkingen

- AI-gegenereerde code kan fouten bevatten die tests en review missen. Daarom is er vóór de proef
  met gezinnen een security-review (M6).
