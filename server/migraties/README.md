# Migraties

SQL-migraties voor SQLite. De server past ze bij het starten toe, in volgorde van het
nummer vooraan de bestandsnaam, over alle mappen heen.

| Map | Wanneer |
|---|---|
| `gemeen/` | Altijd, in beide modi. |
| `thuis/` | Alleen bij `WAAROM_MODUS=thuis`. Hier staan de tabellen met (versleutelde) gespreksinhoud. |
| `partner/` | Alleen bij `WAAROM_MODUS=partner`. |

Regels:

- Nummers zijn uniek over alle mappen heen (`0001_…`, `0002_…`).
- Een toegepaste migratie verander je nooit meer: de server bewaart een SHA-256 per migratie en
  weigert te starten als een bestand achteraf is gewijzigd. Maak een nieuwe migratie.
- Elke tabel met gezinsgegevens heeft `gezin_id`. Koppelingen tussen tabellen lopen via
  samengestelde sleutels `(id, gezin_id)`, zodat de database zelf een verwijzing naar een rij
  van een ander gezin weigert.
- In partnermodus bestaan de tabellen `gesprek` en `bericht` niet: daar staat geen
  gespreksinhoud op de server (OPENRIG-OPDRACHT M7.4).
