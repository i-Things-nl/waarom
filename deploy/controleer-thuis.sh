#!/bin/sh
# Controles voor Waarom Thuis op een Raspberry Pi 5 of NAS (docs/installatie-thuis.md, "Testlijst").
#   sh deploy/controleer-thuis.sh            vóór het starten
#   sh deploy/controleer-thuis.sh na-start   na `docker compose -p waarom up -d`
# Verandert niets. Elke regel zegt OK of FOUT; het script eindigt met 1 als er iets FOUT is.

poort="${WAAROM_LAN_POORT:-8080}"
fout=0
ok() { printf 'OK    %s\n' "$1"; }
mis() { printf 'FOUT  %s\n' "$1"; fout=1; }
let_op() { printf 'LET OP %s\n' "$1"; }

if [ "${1:-}" != "na-start" ]; then
  command -v docker >/dev/null 2>&1 && ok "docker: $(docker --version)" || mis "docker ontbreekt (zie docs/installatie-thuis.md)"
  docker compose version >/dev/null 2>&1 && ok "compose: $(docker compose version --short)" || mis "docker compose ontbreekt"
  case "$(uname -m)" in
    aarch64|arm64|x86_64|amd64) ok "architectuur: $(uname -m)" ;;
    *) mis "architectuur $(uname -m) wordt niet ondersteund (64-bit ARM of x86 nodig)" ;;
  esac
  vrij=$(df -Pm . | awk 'NR==2 {print $4}')
  [ "${vrij:-0}" -ge 3000 ] && ok "vrije ruimte: ${vrij} MB" || mis "te weinig vrije ruimte: ${vrij:-?} MB (3000 MB nodig voor de eerste build)"
  if command -v ss >/dev/null 2>&1 && ss -ltn 2>/dev/null | grep -q ":${poort} "; then
    mis "poort ${poort} is al in gebruik (zet WAAROM_LAN_POORT in .env)"
  else
    ok "poort ${poort} is vrij"
  fi
  mem=$(awk '/MemTotal/ {print int($2/1024)}' /proc/meminfo 2>/dev/null)
  [ -n "$mem" ] && { [ "$mem" -ge 3500 ] && ok "geheugen: ${mem} MB" || let_op "geheugen ${mem} MB; 4 GB of meer aanbevolen"; }
  [ -f .env ] && grep -q '^WAAROM_BACKUP_MAP=' .env && ok "back-upmap ingesteld in .env" || let_op "geen WAAROM_BACKUP_MAP in .env: back-up komt op dezelfde schijf"
  exit $fout
fi

# Na het starten
status() { docker inspect -f '{{.State.Status}} {{if .State.Health}}{{.State.Health.Status}}{{end}}' "$1" 2>/dev/null; }
s=$(status waarom-server-1);  case "$s" in "running healthy") ok "server: $s" ;; "running starting") let_op "server start nog op; probeer het over een minuut opnieuw" ;; *) mis "server: ${s:-ontbreekt} (docker compose -p waarom logs server)" ;; esac
t=$(status waarom-tailscale-1); case "$t" in running*) ok "tailscale: $t" ;; *) mis "tailscale: ${t:-ontbreekt} (docker compose -p waarom logs tailscale)" ;; esac
# QA-F2: een container in een herstartlus is ook "running".
for c in waarom-tailscale-1 waarom-server-1; do
  n=$(docker inspect -f '{{.RestartCount}}' "$c" 2>/dev/null)
  [ "${n:-0}" -le 1 ] && ok "$c: ${n:-0} keer herstart" || mis "$c is al ${n} keer herstart (docker compose -p waarom logs ${c#waarom-})"
done
v=$(docker inspect -f '{{.State.ExitCode}}' waarom-voorbereiden-1 2>/dev/null)
[ "$v" = "0" ] && ok "voorbereiden: klaar" || mis "voorbereiden: exitcode ${v:-onbekend}"

haal() { if command -v curl >/dev/null 2>&1; then curl -s -o /dev/null -w '%{http_code}' "$1"; else wget -q -S -O /dev/null "$1" 2>&1 | awk '/HTTP\// {c=$2} END {print c}'; fi; }
g0=$(haal "http://127.0.0.1:${poort}/api/gezondheid")
case "$g0" in 200) ok "gezondheid via het LAN" ;; 000|"") mis "niet bereikbaar op poort ${poort} (draait alles? docker compose -p waarom ps)"; exit 1 ;; *) mis "gezondheid: HTTP $g0" ;; esac
w=$(haal "http://127.0.0.1:${poort}/wizard/")
case "$w" in 200) ok "wizard bereikbaar (installatie nog niet klaar)" ;; 302) ok "wizard dicht: doorverwijzing naar het veilige adres (installatie klaar)" ;; *) mis "wizard: HTTP ${w:-geen antwoord}" ;; esac
[ "$(haal "http://127.0.0.1:${poort}/api/ouder/gezin")" = "403" ] && ok "ouder-API niet open op het LAN" || mis "ouder-API antwoordt op het LAN (hoort 403)"
g=$(docker exec waarom-server-1 node -e "fetch('http://127.0.0.1:8080/api/gezondheid').then(r=>r.json()).then(j=>console.log(j.backup||''),()=>console.log(''))" 2>/dev/null)
case "$g" in ok) ok "back-up: ok" ;; uit) let_op "back-up staat uit (nog niet ingesteld of overgeslagen)" ;; probleem) mis "back-up mislukt of blijft uit: Instellingen → Back-up beheren" ;; *) mis "back-upstand onbekend" ;; esac
docker exec waarom-server-1 sh -c 'touch /backup/.proef && rm /backup/.proef' 2>/dev/null && ok "back-upmap schrijfbaar" || mis "back-upmap niet schrijfbaar voor de server"
exit $fout
