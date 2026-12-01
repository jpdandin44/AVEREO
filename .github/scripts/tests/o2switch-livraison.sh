#!/usr/bin/env bash
# Tests des scripts de livraison O2Switch (.github/scripts/o2switch/), sans réseau ni serveur :
# rsync vers des dossiers locaux, curl simulé pour l'API cPanel.
set -euo pipefail
export LC_ALL=C
racine_depot="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
S="$racine_depot/.github/scripts/o2switch"
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
echecs=0
ok() { echo "OK    $*"; }
ko() { echo "ÉCHEC $*"; echecs=$((echecs + 1)); }
verifier() { if eval "$2"; then ok "$1"; else ko "$1"; fi; }

# ---------------------------------------------------------------- publier.sh : Rapport / Coupe
distant="$T/rapport.avereo.fr"
mkdir -p "$distant/.well-known/acme-challenge" "$distant/assets" "$distant/cgi-bin" "$distant/connect"
echo jeton > "$distant/.well-known/acme-challenge/x"
echo 'memory_limit=256M' > "$distant/.user.ini"
echo ancien > "$distant/assets/index-ANCIEN.js"
echo ancien > "$distant/index.html"
echo '<?php // ancien' > "$distant/connect/retire.php"
echo 'PHP Warning' > "$distant/connect/error_log"
paquet="$T/livraison/paquet"
mkdir -p "$paquet/racine/assets" "$paquet/racine/connect"
echo nouveau > "$paquet/racine/index.html"
echo nouveau > "$paquet/racine/assets/index-NOUVEAU.js"
echo '<?php // gate' > "$paquet/racine/connect/gate.php"
echo 'RewriteEngine On' > "$paquet/racine/.htaccess"

bash "$S/publier.sh" sauvegarder rapport "$T/sauvegarde" "$distant" >/dev/null
verifier "sauvegarde : contenu distant copié" '[ "$(cat "$T/sauvegarde/racine/index.html")" = ancien ]'
verifier "sauvegarde : fichiers du serveur exclus" '[ ! -e "$T/sauvegarde/racine/.well-known" ] && [ ! -e "$T/sauvegarde/racine/.user.ini" ]'

code=0; bash "$S/publier.sh" simuler rapport "$paquet" "$distant" > "$T/sim.txt" 2>&1 || code=$?
verifier "simulation : suppression hors assets/ bloquante (code 3)" '[ "$code" = 3 ]'
verifier "simulation : error_log d'un sous-dossier jamais proposé à la suppression" '! grep -q error_log "$T/sim.txt"'
verifier "simulation : suppression listée" 'grep -q "SUPPRESSION À VALIDER : connect/retire.php" "$T/sim.txt"'
verifier "simulation : assets/ attendus" 'grep -q "suppression attendue : assets/index-ANCIEN.js" "$T/sim.txt"'
verifier "simulation : rien n'a changé" '[ "$(cat "$distant/index.html")" = ancien ]'
AUTORISER_SUPPRESSIONS=true bash "$S/publier.sh" simuler rapport "$paquet" "$distant" >/dev/null
ok "simulation : suppressions acceptées si autorisées"

bash "$S/publier.sh" publier rapport "$paquet" "$distant" >/dev/null
verifier "publication : fichiers à jour" '[ "$(cat "$distant/index.html")" = nouveau ] && [ -f "$distant/connect/gate.php" ] && [ -f "$distant/.htaccess" ]'
verifier "publication : anciens fichiers retirés" '[ ! -e "$distant/connect/retire.php" ] && [ ! -e "$distant/assets/index-ANCIEN.js" ]'
verifier "publication : error_log d'un sous-dossier conservé" '[ -f "$distant/connect/error_log" ]'
verifier "publication : .well-known, cgi-bin et .user.ini conservés" '[ -f "$distant/.well-known/acme-challenge/x" ] && [ -d "$distant/cgi-bin" ] && [ -f "$distant/.user.ini" ]'
verifier "publication : droits 644 / 755" '[ "$(stat -c %a "$distant/index.html")" = 644 ] && [ "$(stat -c %a "$distant/connect")" = 755 ]'
verifier "publication : aucun dossier temporaire de rsync restant" '[ -z "$(find "$distant" -name "~tmp~" -o -name ".~tmp~")" ]'

# Retour arrière : republier la sauvegarde rétablit l'état antérieur.
AUTORISER_SUPPRESSIONS=true bash "$S/publier.sh" simuler rapport "$T/sauvegarde" "$distant" >/dev/null
bash "$S/publier.sh" publier rapport "$T/sauvegarde" "$distant" >/dev/null
verifier "retour arrière : état antérieur rétabli" '[ "$(cat "$distant/index.html")" = ancien ] && [ -f "$distant/connect/retire.php" ] && [ ! -e "$distant/connect/gate.php" ]'
verifier "retour arrière : fichiers du serveur toujours présents" '[ -f "$distant/.well-known/acme-challenge/x" ] && [ -f "$distant/.user.ini" ]'

# ---------------------------------------------------------------- publier.sh : CONNECT (plusieurs dossiers)
site="$T/connect.avereo.fr"
mkdir -p "$site/public/.well-known" "$site/src" "$site/tests"
echo garde > "$site/tests/run.php"; echo acme > "$site/public/.well-known/a"
pc="$T/connect/paquet"; mkdir -p "$pc/public" "$pc/src" "$pc/bin" "$pc/database/migrations"
echo '<?php' > "$pc/public/index.php"; echo '<?php' > "$pc/src/autoload.php"; echo '<?php' > "$pc/bin/migrate.php"; echo doc > "$pc/database/README.md"
bash "$S/publier.sh" sauvegarder connect "$T/sauv-connect" "$site" >/dev/null
verifier "CONNECT : sauvegarde d'un dossier distant absent sans erreur" '[ -d "$T/sauv-connect/bin" ] && [ -d "$T/sauv-connect/database" ]'
bash "$S/publier.sh" publier connect "$pc" "$site" >/dev/null
verifier "CONNECT : public, src, bin, database publiés" '[ -f "$site/public/index.php" ] && [ -f "$site/src/autoload.php" ] && [ -f "$site/bin/migrate.php" ] && [ -f "$site/database/README.md" ]'
verifier "CONNECT : dossier non publié (tests/) intact" '[ "$(cat "$site/tests/run.php")" = garde ] && [ -f "$site/public/.well-known/a" ]'
verifier "CONNECT : sources en 640, public en 644" '[ "$(stat -c %a "$site/src/autoload.php")" = 640 ] && [ "$(stat -c %a "$site/public/index.php")" = 644 ]'

# ---------------------------------------------------------------- empreinte
e1="$(bash "$S/publier.sh" empreinte "$paquet")"; e2="$(bash "$S/publier.sh" empreinte "$paquet")"
verifier "empreinte : déterministe" '[ "$e1" = "$e2" ] && [[ "$e1" =~ ^[0-9a-f]{64}$ ]]'
echo x >> "$paquet/racine/index.html"
verifier "empreinte : change si un fichier change" '[ "$(bash "$S/publier.sh" empreinte "$paquet")" != "$e1" ]'

# ---------------------------------------------------------------- controler-entrees.sh
entrees() { env -i PATH="$PATH" "$@" bash "$S/controler-entrees.sh" >/dev/null 2>&1; }
verifier "entrées : préproduction depuis une branche" 'entrees APPLICATION=rapport CIBLE=preproduction GITHUB_REF=refs/heads/ma-branche'
verifier "entrées : production refusée hors main" '! entrees APPLICATION=rapport CIBLE=production GITHUB_REF=refs/heads/ma-branche CONFIRMATION="DEPLOYER RAPPORT EN PRODUCTION"'
verifier "entrées : production refusée sans la phrase exacte" '! entrees APPLICATION=coupe CIBLE=production GITHUB_REF=refs/heads/main CONFIRMATION="deployer coupe en production"'
verifier "entrées : production acceptée avec main et la phrase" 'entrees APPLICATION=connect CIBLE=production GITHUB_REF=refs/heads/main CONFIRMATION="DEPLOYER CONNECT EN PRODUCTION"'
verifier "entrées : application inconnue refusée" '! entrees APPLICATION=projet CIBLE=preproduction GITHUB_REF=refs/heads/x'
verifier "entrées : retour_run_id non numérique refusé" '! entrees APPLICATION=rapport CIBLE=preproduction GITHUB_REF=refs/heads/x RETOUR_RUN_ID="1;rm"'

# ---------------------------------------------------------------- autoriser-ssh.sh (curl simulé)
mkdir -p "$T/bin"
cat > "$T/bin/curl" <<'MOCK'
#!/usr/bin/env bash
printf '%s\n' "$*" >> "$MOCK_CURL_LOG"
printf '%s\n' '{"result":{"status":1,"errors":null}}'
MOCK
chmod +x "$T/bin/curl"
export MOCK_CURL_LOG="$T/curl.log"
PATH="$T/bin:$PATH" CPANEL_USERNAME=u CPANEL_SERVER=serveur.test CPANEL_API_TOKEN=jeton CPANEL_PASSWORD=mot-de-passe-a-ignorer \
  RUNNER_IPV4=203.0.113.7 bash "$S/autoriser-ssh.sh" add >/dev/null
PATH="$T/bin:$PATH" CPANEL_USERNAME=u CPANEL_SERVER=serveur.test CPANEL_API_TOKEN=jeton RUNNER_IPV4=203.0.113.7 bash "$S/autoriser-ssh.sh" remove >/dev/null
verifier "liste blanche : jeton d'API utilisé" 'grep -Fq "Authorization: cpanel u:jeton" "$T/curl.log"'
verifier "liste blanche : jamais le mot de passe" '! grep -Fq "mot-de-passe-a-ignorer" "$T/curl.log"'
verifier "liste blanche : port 22, connexion entrante" 'grep -Fq "SshWhitelist/add?address=203.0.113.7&port=22&direction=in" "$T/curl.log"'
verifier "liste blanche : sans jeton, refus" '! (PATH="$T/bin:$PATH" CPANEL_USERNAME=u CPANEL_SERVER=s RUNNER_IPV4=203.0.113.7 bash "$S/autoriser-ssh.sh" add >/dev/null 2>&1)'

echo
if [ "$echecs" -eq 0 ]; then echo "Livraison O2Switch : tous les tests réussis"; else echo "Livraison O2Switch : $echecs échec(s)"; exit 1; fi
