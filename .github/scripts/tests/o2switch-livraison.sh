#!/usr/bin/env bash
# Tests des scripts de livraison O2Switch (.github/scripts/o2switch/), sans réseau ni serveur :
# rsync vers des dossiers locaux, curl simulé pour l'API cPanel.
set -euo pipefail
export LC_ALL=C
racine_depot="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
S="$racine_depot/.github/scripts/o2switch"
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
export HOME="$T/home"; mkdir -p "$HOME"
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
# .htaccess du serveur sans ligne propre : mêmes directives, en fins de ligne Windows, avec un commentaire.
printf '# ajoute a la main\r\n  RewriteEngine On\r\n' > "$distant/.htaccess"

copie="$HOME/private/sauvegardes-livraison/rapport.avereo.fr/100-1"
bash "$S/publier.sh" sauvegarder rapport 100-1 "$distant" > "$T/sauv.txt"
verifier "sauvegarde : conservée côté serveur" '[ "$(cat "$copie/racine/index.html")" = ancien ] && [ -s "$copie/COMPLETE" ]'
verifier "sauvegarde : droits privés" '[ "$(stat -c %a "$copie")" = 700 ] && [ "$(stat -c %a "$copie/racine/index.html")" = 600 ]'
verifier "sauvegarde : fichiers du serveur exclus" '[ ! -e "$copie/racine/.well-known" ] && [ ! -e "$copie/racine/.user.ini" ]'
verifier "sauvegarde : sortie sans contenu de fichier" '[ "$(wc -l < "$T/sauv.txt")" = 1 ]'
verifier "sauvegarde : identifiant déjà utilisé refusé" '! bash "$S/publier.sh" sauvegarder rapport 100-1 "$distant" >/dev/null 2>&1'
verifier "sauvegarde : identifiant invalide refusé" '! bash "$S/publier.sh" sauvegarder rapport "../x" "$distant" >/dev/null 2>&1'

code=0; bash "$S/publier.sh" simuler rapport "$paquet" "$distant" > "$T/sim.txt" 2>&1 || code=$?
verifier "simulation : suppression hors assets/ bloquante (code 3)" '[ "$code" = 3 ]'
verifier "simulation : error_log d'un sous-dossier jamais proposé à la suppression" '! grep -q error_log "$T/sim.txt"'
verifier "simulation : suppression listée" 'grep -q "SUPPRESSION À VALIDER : connect/retire.php" "$T/sim.txt"'
verifier "simulation : assets/ attendus" 'grep -q "suppression attendue : assets/index-ANCIEN.js" "$T/sim.txt"'
verifier "simulation : rien n'a changé" '[ "$(cat "$distant/index.html")" = ancien ]'
verifier "simulation : .htaccess équivalent (commentaire, CRLF) non signalé" 'grep -q "perdant des lignes du serveur : 0" "$T/sim.txt"'
AUTORISER_SUPPRESSIONS=true bash "$S/publier.sh" simuler rapport "$paquet" "$distant" >/dev/null
ok "simulation : suppressions acceptées si autorisées"

bash "$S/publier.sh" publier rapport "$paquet" "$distant" >/dev/null
verifier "publication : fichiers à jour" '[ "$(cat "$distant/index.html")" = nouveau ] && [ -f "$distant/connect/gate.php" ] && [ -f "$distant/.htaccess" ]'
verifier "publication : anciens fichiers retirés" '[ ! -e "$distant/connect/retire.php" ] && [ ! -e "$distant/assets/index-ANCIEN.js" ]'
verifier "publication : error_log d'un sous-dossier conservé" '[ -f "$distant/connect/error_log" ]'
verifier "publication : .well-known, cgi-bin et .user.ini conservés" '[ -f "$distant/.well-known/acme-challenge/x" ] && [ -d "$distant/cgi-bin" ] && [ -f "$distant/.user.ini" ]'
verifier "publication : droits 644 / 755" '[ "$(stat -c %a "$distant/index.html")" = 644 ] && [ "$(stat -c %a "$distant/connect")" = 755 ]'
verifier "publication : aucun dossier temporaire de rsync restant" '[ -z "$(find "$distant" -name "~tmp~" -o -name ".~tmp~")" ]'

# Retour arrière : la sauvegarde du serveur rétablit l'état antérieur.
bash "$S/publier.sh" sauvegarder rapport 100-2 "$distant" >/dev/null
bash "$S/publier.sh" restaurer rapport 100 "$distant" >/dev/null
verifier "retour arrière : état d'avant la 1re tentative rétabli" '[ "$(cat "$distant/index.html")" = ancien ] && [ -f "$distant/connect/retire.php" ] && [ ! -e "$distant/connect/gate.php" ]'
verifier "retour arrière : fichiers du serveur toujours présents" '[ -f "$distant/.well-known/acme-challenge/x" ] && [ -f "$distant/.user.ini" ]'
verifier "retour arrière : droits web rétablis" '[ "$(stat -c %a "$distant/index.html")" = 644 ]'
verifier "retour arrière : lancement inconnu refusé" '! bash "$S/publier.sh" restaurer rapport 999 "$distant" >/dev/null 2>&1'
for n in $(seq 201 212); do bash "$S/publier.sh" sauvegarder rapport "$n-1" "$distant" >/dev/null; sleep 0.02; done
verifier "sauvegarde : dix copies conservées" '[ "$(ls "$HOME/private/sauvegardes-livraison/rapport.avereo.fr" | wc -l)" = 10 ] && [ -d "$HOME/private/sauvegardes-livraison/rapport.avereo.fr/212-1" ]'

# ---------------------------------------------------------------- .htaccess durci sur le serveur
dur="$T/durci/site.test"; mkdir -p "$dur/sous"
printf 'Options -Indexes\nSetEnv AVEREO_PRIVATE_CONFIG /chemin\nSSLRequireSSL\n<RequireAny>\nRequire ip 203.0.113.9\n</RequireAny>\n' > "$dur/.htaccess"
printf 'Require all denied\n' > "$dur/sous/.htaccess"
echo x > "$dur/index.html.bak-login-203-0-113-9"
pq="$T/durci/paquet"; mkdir -p "$pq/racine/sous"; echo 'Options -Indexes' > "$pq/racine/.htaccess"; echo 'Require all denied' > "$pq/racine/sous/.htaccess"
code=0; AUTORISER_SUPPRESSIONS=true bash "$S/publier.sh" simuler rapport "$pq" "$dur" > "$T/dur.txt" 2>&1 || code=$?
verifier ".htaccess : perte de lignes bloquante même si les suppressions sont autorisées" '[ "$code" = 3 ] && grep -q "autoriser_remplacements=true" "$T/dur.txt"'
verifier ".htaccess : fichier et directives perdues signalés" 'grep -q "REMPLACEMENT À VALIDER : .htaccess : 5 ligne(s)" "$T/dur.txt" && grep -q "SSLRequireSSL" "$T/dur.txt" && grep -q "SetEnv" "$T/dur.txt"'
verifier ".htaccess : sous-dossier inchangé non signalé" '! grep -q "sous/.htaccess" "$T/dur.txt"'
verifier "journaux : aucune adresse IP (contenu et noms de fichiers)" '! grep -Eq "203[._-]0[._-]113" "$T/dur.txt" && grep -q "<IP>" "$T/dur.txt"'
verifier ".htaccess : simulation sans écriture" 'grep -q SSLRequireSSL "$dur/.htaccess"'
AUTORISER_SUPPRESSIONS=true AUTORISER_REMPLACEMENTS=true bash "$S/publier.sh" simuler rapport "$pq" "$dur" >/dev/null
ok ".htaccess : perte acceptée si autorisée explicitement"

# ---------------------------------------------------------------- mode distant (SSH simulé)
cat > "$T/faux-ssh" <<'MOCK'
#!/usr/bin/env bash
while [ "$#" -gt 0 ]; do case "$1" in -o|-p|-l) shift 2 ;; -*) shift ;; *) break ;; esac; done
shift
cd "$HOME" && exec bash -c "$*"
MOCK
chmod +x "$T/faux-ssh"
mkdir -p "$HOME/coupe.avereo.fr"; echo avant > "$HOME/coupe.avereo.fr/index.html"
pd="$T/distant/paquet"; mkdir -p "$pd/racine"; echo apres-publication > "$pd/racine/index.html"
export RSYNC_RSH="$T/faux-ssh -o BatchMode=yes"
bash "$S/publier.sh" sauvegarder coupe 300-1 u@serveur:coupe.avereo.fr/ >/dev/null
bash "$S/publier.sh" simuler coupe "$pd" u@serveur:coupe.avereo.fr/ >/dev/null
bash "$S/publier.sh" publier coupe "$pd" u@serveur:coupe.avereo.fr/ >/dev/null
verifier "SSH : sauvegarde sur le serveur puis publication" '[ "$(cat "$HOME/private/sauvegardes-livraison/coupe.avereo.fr/300-1/racine/index.html")" = avant ] && [ "$(cat "$HOME/coupe.avereo.fr/index.html")" = apres-publication ]'
bash "$S/publier.sh" restaurer coupe 300 u@serveur:coupe.avereo.fr/ >/dev/null
verifier "SSH : retour arrière sur le serveur" '[ "$(cat "$HOME/coupe.avereo.fr/index.html")" = avant ]'
unset RSYNC_RSH

# ---------------------------------------------------------------- publier.sh : CONNECT (plusieurs dossiers)
site="$T/connect.avereo.fr"
mkdir -p "$site/public/.well-known" "$site/src" "$site/tests"
echo garde > "$site/tests/run.php"; echo acme > "$site/public/.well-known/a"
pc="$T/connect/paquet"; mkdir -p "$pc/public" "$pc/src" "$pc/bin" "$pc/database/migrations"
echo '<?php' > "$pc/public/index.php"; echo '<?php' > "$pc/src/autoload.php"; echo '<?php' > "$pc/bin/migrate.php"; echo doc > "$pc/database/README.md"
bash "$S/publier.sh" sauvegarder connect 400-1 "$site" >/dev/null
sc="$HOME/private/sauvegardes-livraison/connect.avereo.fr/400-1"
verifier "CONNECT : dossiers absents repérés à la sauvegarde" '[ -e "$sc/bin.absent" ] && [ -e "$sc/database.absent" ]'
bash "$S/publier.sh" publier connect "$pc" "$site" >/dev/null
verifier "CONNECT : public, src, bin, database publiés" '[ -f "$site/public/index.php" ] && [ -f "$site/src/autoload.php" ] && [ -f "$site/bin/migrate.php" ] && [ -f "$site/database/README.md" ]'
verifier "CONNECT : dossier non publié (tests/) intact" '[ "$(cat "$site/tests/run.php")" = garde ] && [ -f "$site/public/.well-known/a" ]'
verifier "CONNECT : sources en 640, public en 644" '[ "$(stat -c %a "$site/src/autoload.php")" = 640 ] && [ "$(stat -c %a "$site/public/index.php")" = 644 ]'
bash "$S/publier.sh" restaurer connect 400 "$site" > "$T/rc.txt"
verifier "CONNECT : un dossier absent à la sauvegarde n'efface rien au retour" '[ -f "$site/bin/migrate.php" ] && grep -q "Ignoré (absent à la sauvegarde) : bin/" "$T/rc.txt"'

# ---------------------------------------------------------------- publier.sh : Passeport Immo
pi="$T/passeport-immo.avereo.fr"
mkdir -p "$pi/public/.well-known"
echo acme > "$pi/public/.well-known/a"
printf 'upload_max_filesize=64M\nmemory_limit=512M\n' > "$pi/public/.user.ini"
pp="$T/passeport/paquet"; mkdir -p "$pp/public" "$pp/outils"
printf '; limites\nupload_max_filesize=500M\n' > "$pp/public/.user.ini"
echo nouveau > "$pp/public/index.html"; echo '<?php' > "$pp/outils/migrate-report-reviews.php"
code=0; bash "$S/publier.sh" simuler passeport-immo "$pp" "$pi" > "$T/pi.txt" 2>&1 || code=$?
verifier "Passeport : réglage .user.ini retiré du serveur bloquant (code 3)" '[ "$code" = 3 ] && grep -q "REMPLACEMENT À VALIDER : public/.user.ini : 2 ligne(s)" "$T/pi.txt" && grep -q "memory_limit" "$T/pi.txt"'
verifier "Passeport : valeurs de .user.ini absentes du journal" '! grep -Eq "512M|64M" "$T/pi.txt"'
AUTORISER_REMPLACEMENTS=true bash "$S/publier.sh" simuler passeport-immo "$pp" "$pi" >/dev/null
bash "$S/publier.sh" sauvegarder passeport-immo 500-1 "$pi" >/dev/null
bash "$S/publier.sh" publier passeport-immo "$pp" "$pi" >/dev/null
verifier "Passeport : .user.ini livré, .well-known conservé" 'grep -q "upload_max_filesize=500M" "$pi/public/.user.ini" && [ -f "$pi/public/.well-known/a" ]'
verifier "Passeport : outils de migration hors racine web, en 640" '[ "$(stat -c %a "$pi/outils/migrate-report-reviews.php")" = 640 ] && [ ! -e "$pi/public/outils" ]'
bash "$S/publier.sh" restaurer passeport-immo 500 "$pi" >/dev/null
verifier "Passeport : retour arrière rétablit le .user.ini du serveur" 'grep -q "memory_limit=512M" "$pi/public/.user.ini"'

# ---------------------------------------------------------------- publier.sh : applications statiques et Projet
for a in thermo drone recherche projet; do
  st="$T/$a.avereo.fr"; pa="$T/$a-paquet"; mkdir -p "$st/developpements" "$pa/racine"
  echo cockpit > "$st/developpements/api.php"; echo ancien > "$st/vieux.txt"; echo neuf > "$pa/racine/index.html"
  code=0; bash "$S/publier.sh" simuler "$a" "$pa" "$st" > "$T/$a.txt" 2>&1 || code=$?
  verifier "$a : suppression hors assets/ bloquante" '[ "$code" = 3 ] && grep -q "SUPPRESSION À VALIDER : vieux.txt" "$T/$a.txt"'
  AUTORISER_SUPPRESSIONS=true bash "$S/publier.sh" publier "$a" "$pa" "$st" >/dev/null
  verifier "$a : paquet publié" '[ "$(cat "$st/index.html")" = neuf ] && [ ! -e "$st/vieux.txt" ]'
  if [ "$a" = projet ]; then
    verifier "projet : cockpit developpements/ jamais retiré" '[ "$(cat "$st/developpements/api.php")" = cockpit ] && ! grep -q "developpements" "$T/$a.txt"'
  else
    verifier "$a : aucune exclusion propre à Projet" '[ ! -e "$st/developpements/api.php" ]'
  fi
done

# Filtre commun avant dépôt de l'artefact. Aucun secret ni service externe.
lot="$T/paquet vision"
chargeur="$lot/racine/api/lib/config.php"
source_vision="$racine_depot/architecture-v1/avereo-app-vision/frontend/public/api/lib/config.php"
mkdir -p "$(dirname "$chargeur")"
controler_paquet() { bash "$S/verifier-paquet.sh" "$1" "$lot" > "$T/filtre.log" 2>&1; }

verifier "Vision : chargeur manquant refusé" '! controler_paquet vision'
cp "$source_vision" "$chargeur"
verifier "Vision : chargeur versionné accepté" 'controler_paquet vision'
verifier "Autre application : même fichier refusé" '! controler_paquet rapport'
verifier "Vision : référence Git absente refusée" '! GITHUB_SHA=0000000000000000000000000000000000000000 controler_paquet vision'
echo 'valeur-fictive-a-ne-pas-afficher' >> "$chargeur"
verifier "Vision : chargeur modifié refusé sans afficher son contenu" \
  '! controler_paquet vision && ! grep -Fq valeur-fictive-a-ne-pas-afficher "$T/filtre.log"'
rm "$chargeur"
ln -s "$source_vision" "$chargeur"
verifier "Vision : lien vers le vrai chargeur refusé" '! controler_paquet vision'
rm "$chargeur"
cp "$source_vision" "$chargeur"
for nom in config.php api/config.php api/lib/Config.php .env .env.local cle.key certificat.pem; do
  cp "$source_vision" "$lot/racine/$nom"
  verifier "Vision : fichier supplémentaire $nom refusé" '! controler_paquet vision'
  rm "$lot/racine/$nom"
done
verifier "Vision : paquet intact accepté après les refus" 'controler_paquet vision'
rm "$chargeur"
verifier "Autre application : aucune dépendance au chargeur Vision" 'controler_paquet rapport'
ln -s "$T" "$lot/racine/lien"
verifier "Autre application : lien vers un dossier refusé" '! controler_paquet rapport'
rm "$lot/racine/lien"
touch "$lot/racine/.env"
verifier "Autre application : fichier d’environnement refusé" '! controler_paquet rapport'

# CONNECT embarque une classe publique dont la casse et le contenu sont imposés.
lot="$T/paquet connect"
classe="$lot/src/Config.php"
source_connect="$racine_depot/architecture-v1/avereo-app-connect/backend/src/Config.php"
mkdir -p "$lot/src" "$lot/public"
verifier "CONNECT : classe absente refusée" '! controler_paquet connect'
cp "$source_connect" "$classe"
verifier "CONNECT : classe versionnée acceptée" 'controler_paquet connect'
verifier "Autre application : classe CONNECT refusée" '! controler_paquet rapport'
verifier "CONNECT : référence Git absente refusée" '! GITHUB_SHA=0000000000000000000000000000000000000000 controler_paquet connect'
echo 'valeur-fictive-a-ne-pas-afficher' >> "$classe"
verifier "CONNECT : classe modifiée refusée sans afficher son contenu" \
  '! controler_paquet connect && ! grep -Fq valeur-fictive-a-ne-pas-afficher "$T/filtre.log"'
rm "$classe"
ln -s "$source_connect" "$classe"
verifier "CONNECT : lien vers la classe refusé" '! controler_paquet connect'
rm "$classe"
cp "$source_connect" "$classe"
for nom in src/config.php public/Config.php public/CONFIG.PHP .env .env.local cle.key certificat.pem; do
  cp "$source_connect" "$lot/$nom"
  verifier "CONNECT : fichier supplémentaire $nom refusé" '! controler_paquet connect'
  rm "$lot/$nom"
done
cp "$source_vision" "$classe"
verifier "CONNECT : chargeur Vision à la place de la classe refusé" '! controler_paquet connect'
cp "$source_connect" "$classe"
verifier "CONNECT : paquet intact accepté après les refus" 'controler_paquet connect'
mkfifo "$lot/src/tube"
verifier "CONNECT : fichier spécial refusé" '! controler_paquet connect'
rm "$lot/src/tube"
: > "$classe"
verifier "CONNECT : classe vide refusée" '! controler_paquet connect'

# Le fichier UNI privé n'entre jamais dans la CI.
lot="$T/paquet uni"
mkdir -p "$lot"
verifier "UNI : fichier absent refusé" '! controler_paquet uni'
echo '<html>Version générique</html>' > "$lot/index.html"
verifier "UNI : fichier générique accepté" 'controler_paquet uni'
for marqueur in TEMPLATES LOCAL; do
  echo "<script>window.__AVEREO_UNI_${marqueur}__={};</script>" > "$lot/index.html"
  verifier "UNI : injection $marqueur refusée" '! controler_paquet uni'
done

# Vision reprend les protections de la chaîne, y compris au retour arrière.
vision="$T/vision-preprod.avereo.fr"
mkdir -p "$vision/api"
echo ancien > "$vision/index.html"
echo journal > "$vision/api/error_log"
echo local > "$vision/.user.ini"
bash "$S/publier.sh" sauvegarder vision 560-1 "$vision" >/dev/null
bash "$S/publier.sh" publier vision "$pa" "$vision" >/dev/null
verifier "Vision : journal préservé et exclu de la sauvegarde" '[ -f "$vision/api/error_log" ] && [ ! -e "$HOME/private/sauvegardes-livraison/vision-preprod.avereo.fr/560-1/racine/api/error_log" ]'
bash "$S/publier.sh" restaurer vision 560 "$vision" >/dev/null
verifier "Vision : restauration et conservation des réglages" '[ "$(cat "$vision/index.html")" = ancien ] && [ "$(cat "$vision/.user.ini")" = local ] && [ "$(cat "$vision/api/error_log")" = journal ]'

# UNI : fichier fictif dans un HOME isolé. Aucun vrai modèle, aucun accès SSH.
sha="$(printf 'a%.0s' {1..40})"
site_uni="$HOME/uni-preprod.avereo.fr"
candidat="$HOME/private/candidats-livraison/uni-preprod/$sha/app.html"
mkdir -p "$site_uni/public" "$site_uni/private" "$(dirname "$candidat")"
echo public > "$site_uni/public/index.php"
echo portail > "$site_uni/private/gate.php"
echo ancien > "$site_uni/private/app.html"
echo '<meta name="avereo-version" content="2026.12.17-V2.2.0">' > "$candidat"
chmod 600 "$candidat"
hash_uni() { sha256sum < "$candidat" | cut -d' ' -f1; }
essai_uni() { bash "$S/publier-uni.sh" "$1" "$2" "$sha" "$3" "$4" "${5:-preproduction}" > "$T/uni.log" 2>&1; }
verifier "UNI : candidat générique refusé" '! essai_uni publier 600-1 "$(hash_uni)" 2.2.0'
# Comme dans le HTML assemblé, un script sur une très longue ligne relit la balise.
printf '%s%2097152s%s\n' '<script>window.__AVEREO_UNI_TEMPLATES__={"test":"exemple-fictif"};' '' \
  'document.querySelector(`meta[name="avereo-version"]`);</script>' > "$T/uni-script"
cat "$T/uni-script" > "$candidat"
verifier "UNI : version absente refusée" '! essai_uni publier 600-1 "$(hash_uni)" 2.2.0 && grep -Fq "version inattendue" "$T/uni.log"'
echo '<meta name="avereo-version" content="2026.12.17-V2.2.00">' > "$candidat"
cat "$T/uni-script" >> "$candidat"
verifier "UNI : préfixe de version refusé" '! essai_uni publier 600-1 "$(hash_uni)" 2.2.0 && grep -Fq "version inattendue" "$T/uni.log"'
echo '<meta name="avereo-version" content="2026.12.17-V2.2.0">' > "$candidat"
cat "$T/uni-script" >> "$candidat"
h="$(hash_uni)"
verifier "UNI : mauvaise version refusée" '! essai_uni publier 600-1 "$h" 2.1.0'
verifier "UNI : mauvaise empreinte refusée" '! essai_uni publier 600-1 "$(printf "b%.0s" {1..64})" 2.2.0'
verifier "UNI : pas de modification en cas de refus" '[ "$(cat "$site_uni/private/app.html")" = ancien ]'
verifier "UNI : version exacte acceptée malgré la longue ligne du script" 'essai_uni publier 600-1 "$h" 2.2.0'
verifier "UNI : seul le fichier privé change" 'cmp -s "$site_uni/private/app.html" "$candidat" && [ "$(stat -c %a "$site_uni/private/app.html")" = 600 ] && [ "$(cat "$site_uni/private/gate.php")" = portail ] && [ "$(cat "$site_uni/public/index.php")" = public ]'
verifier "UNI : contenu absent du journal" '! grep -q exemple-fictif "$T/uni.log"'
verifier "UNI : pas de réutilisation de la sauvegarde" '! essai_uni publier 600-1 "$h" 2.2.0'
# La production utilise le fichier effectivement installé, même si le candidat a changé.
prod_uni="$HOME/uni.avereo.fr"
mkdir -p "$prod_uni/public" "$prod_uni/private"
echo portail-prod > "$prod_uni/private/gate.php"
echo public-prod > "$prod_uni/public/index.php"
echo ancien-prod > "$prod_uni/private/app.html"
verifier "UNI : environnement arbitraire refusé" '! essai_uni publier 610-1 "$h" 2.2.0 inconnu'
verifier "UNI : pas de restauration croisée" '! essai_uni restaurer 610-1 600 2.2.0 production'
echo alteration >> "$site_uni/private/app.html"
verifier "UNI : préproduction altérée après recette" '! essai_uni publier 610-1 "$h" 2.2.0 production && grep -qx ancien-prod "$prod_uni/private/app.html"'
cp "$candidat" "$site_uni/private/app.html"
chmod 600 "$site_uni/private/app.html"
mv "$candidat" "$candidat.hors-ligne"
essai_uni publier 610-1 "$h" 2.2.0 production
verifier "UNI : promotion privée conforme et portail préservé" 'cmp -s "$prod_uni/private/app.html" "$site_uni/private/app.html" && grep -qx portail-prod "$prod_uni/private/gate.php" && grep -qx public-prod "$prod_uni/public/index.php" && ! grep -q exemple-fictif "$T/uni.log"'
verifier "UNI : la préproduction ne restaure pas une sauvegarde de production" '! essai_uni restaurer 612-1 610 2.2.0'
essai_uni restaurer 611-1 610 2.2.0 production
verifier "UNI : retour en production indépendant" 'grep -qx ancien-prod "$prod_uni/private/app.html" && cmp -s "$candidat.hors-ligne" "$site_uni/private/app.html"'
mv "$candidat.hors-ligne" "$candidat"
essai_uni restaurer 601-1 600 2.2.0
verifier "UNI : restauration exacte" '[ "$(cat "$site_uni/private/app.html")" = ancien ]'
echo corrompu > "$HOME/private/sauvegardes-livraison/uni-preprod.avereo.fr/601-1/app.html"
verifier "UNI : restauration altérée refusée" '! essai_uni restaurer 602-1 601 2.2.0'
mv "$candidat" "$candidat.test"
ln -s "$candidat.test" "$candidat"
verifier "UNI : candidat lié refusé" '! essai_uni publier 603-1 "$h" 2.2.0'

# Entrées HTTPS de Rapport, Light, RGA et UNI sur des réponses de démonstration.
mkdir -p "$T/https"
cat > "$T/https/curl" <<'HTTP'
#!/usr/bin/env bash
while [ "$#" -gt 1 ]; do
  if [ "$1" = -D ]; then shift; echo "Location: https://connect${SUFFIXE--preprod}.avereo.fr/" > "$1"; fi
  shift
done
case "$1" in
  */rga/carte.php) printf '%s' "${CARTE:-403}" ;;
  */light/) printf '%s' "${LIGHT:-403}" ;;
  */rga/|*/entry.php) printf 403 ;;
  */api/health.php) echo '{"authConfigured":true,"databaseConfigured":true}' ;;
  https://rapport-preprod.avereo.fr/|https://rapport.avereo.fr/|https://uni-preprod.avereo.fr/|https://uni.avereo.fr/) printf 303 ;;
  *) exit 1 ;;
esac
HTTP
chmod +x "$T/https/curl"
public() { PATH="$T/https:$PATH" CARTE="$2" bash "$S/verifier-public.sh" "$1" preproduction > "$T/https/test" 2>&1; }
verifier "Rapport : protection des entrées Light et RGA" 'public rapport 403 && grep -q "Light et RGA" "$T/https/test"'
verifier "RGA : accès direct ouvert refusé" '! public rapport 200'
verifier "UNI : retour CONNECT et refus sans ticket" 'public uni 403'
public_production() { PATH="$T/https:$PATH" SUFFIXE='' LIGHT="$1" bash "$S/verifier-public.sh" rapport production > "$T/https/test" 2>&1; }
verifier "Rapport en production : Light configuré refuse sans session" 'public_production 403 && grep -q "Light refuse" "$T/https/test"'
verifier "Rapport en production : Light non configuré reste fermé" 'public_production 503'
verifier "Rapport en production : Light ouvert sans session refusé" '! public_production 200'

# 503 passager juste après la publication : vrai curl, serveur local, délais réduits.
cat > "$T/https/serveur.py" <<'PY'
import http.server, sys
restants = {"passager": 2, "durable": 10**9}
class S(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        cle = self.path.strip("/")
        code = 503 if restants.get(cle, 0) > 0 else 303
        restants[cle] = restants.get(cle, 0) - 1
        self.send_response(code); self.send_header("Content-Length", "0"); self.end_headers()
    def log_message(self, *a): pass
s = http.server.HTTPServer(("127.0.0.1", 0), S)
open(sys.argv[1], "w").write(str(s.server_port)); s.serve_forever()
PY
python3 "$T/https/serveur.py" "$T/https/port" & serveur=$!
for _ in $(seq 50); do [ -s "$T/https/port" ] && break; sleep 0.1; done
code_final() { # options de reprise réellement écrites dans verifier-public.sh
  local reprise; reprise="$(sed -nE 's/^reprise=\((.*)\)$/\1/p' "$S/verifier-public.sh" | sed 's/--retry-delay [0-9]*/--retry-delay 1/; s/--retry [0-9]*/--retry 3/')"
  # shellcheck disable=SC2086
  curl -sS $reprise -o /dev/null -w '%{http_code}' "http://127.0.0.1:$(cat "$T/https/port")/$1" 2>/dev/null
}
verifier "contrôle HTTPS : 503 passager toléré" '[ "$(code_final passager)" = 303 ]'
verifier "contrôle HTTPS : 503 durable toujours refusé" '[ "$(code_final durable)" = 503 ]'
kill "$serveur"
mkdir -p "$T/vision"
for outil in curl node; do printf '#!/usr/bin/env bash\necho "%s $*" >> "%s/appels"\n[ "%s" != "${EN_PANNE:-}" ]\n' "$outil" "$T/vision" "$outil" > "$T/vision/$outil"; chmod +x "$T/vision/$outil"; done
verifier "Vision : reprise sur 503, puis contrôles stricts" 'PATH="$T/vision:$PATH" bash "$S/verifier-public.sh" vision preproduction && head -1 "$T/vision/appels" | grep -Fq -- "--retry 6" && tail -1 "$T/vision/appels" | grep -Fq "verifier-public.mjs vision-preprod.avereo.fr"'
verifier "Vision : échec des contrôles stricts bloquant" '! EN_PANNE=node PATH="$T/vision:$PATH" bash "$S/verifier-public.sh" vision preproduction'
verifier "contrôle HTTPS : reprise appliquée à tous les appels" 'grep -Fq "curl_strict=(curl -sS \"\${reprise[@]}\"" "$S/verifier-public.sh"'

verifier "UNI : retour CONNECT de production" 'PATH="$T/https:$PATH" SUFFIXE="" bash "$S/verifier-public.sh" uni production >/dev/null 2>&1'
verifier "UNI : rejet du portail de préproduction en production" '! PATH="$T/https:$PATH" bash "$S/verifier-public.sh" uni production >/dev/null 2>&1'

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
verifier "entrées : application inconnue refusée" '! entrees APPLICATION=inconnue CIBLE=preproduction GITHUB_REF=refs/heads/x'
for a in thermo drone recherche projet; do
  verifier "entrées : $a en préproduction" "entrees APPLICATION=$a CIBLE=preproduction GITHUB_REF=refs/heads/x"
done
verifier "entrées : Vision en préproduction" 'entrees APPLICATION=vision CIBLE=preproduction GITHUB_REF=refs/heads/main'
verifier "entrées : Vision ne migre jamais au retour" '! entrees APPLICATION=vision CIBLE=preproduction MIGRATIONS=true RETOUR_RUN_ID=15 GITHUB_REF=refs/heads/main'
verifier "entrées : UNI exige une empreinte" '! entrees APPLICATION=uni CIBLE=preproduction GITHUB_REF=refs/heads/main'
verifier "entrées : UNI en préproduction" 'entrees APPLICATION=uni UNI_SHA256="$h" CIBLE=preproduction GITHUB_REF=refs/heads/main'
verifier "entrées : UNI sans confirmation refusée" '! entrees APPLICATION=uni UNI_SHA256="$h" CIBLE=production GITHUB_REF=refs/heads/main'
verifier "entrées : UNI hors main refusée" '! entrees APPLICATION=uni UNI_SHA256="$h" CIBLE=production GITHUB_REF=refs/heads/test CONFIRMATION="DEPLOYER UNI EN PRODUCTION"'
verifier "entrées : UNI ne peut contourner la promotion" '! entrees APPLICATION=uni UNI_SHA256="$h" ETAPE=livraison CIBLE=production GITHUB_REF=refs/heads/main CONFIRMATION="DEPLOYER UNI EN PRODUCTION"'
verifier "entrées : retour UNI avec empreinte refusé" '! entrees APPLICATION=uni UNI_SHA256="$h" RETOUR_RUN_ID=600 CIBLE=production GITHUB_REF=refs/heads/main CONFIRMATION="DEPLOYER UNI EN PRODUCTION"'
verifier "entrées : retour UNI en production" 'entrees APPLICATION=uni RETOUR_RUN_ID=600 CIBLE=production GITHUB_REF=refs/heads/main CONFIRMATION="DEPLOYER UNI EN PRODUCTION"'
verifier "entrées : UNI en production confirmée" 'entrees APPLICATION=uni UNI_SHA256="$h" CIBLE=production GITHUB_REF=refs/heads/main CONFIRMATION="DEPLOYER UNI EN PRODUCTION"'
verifier "entrées : phrase de production de Projet" 'entrees APPLICATION=projet CIBLE=production GITHUB_REF=refs/heads/main CONFIRMATION="DEPLOYER PROJET EN PRODUCTION"'
verifier "entrées : retour_run_id non numérique refusé" '! entrees APPLICATION=rapport CIBLE=preproduction GITHUB_REF=refs/heads/x RETOUR_RUN_ID="1;rm"'

lot_prod=(ETAPE=paquet CIBLE=production GITHUB_REF=refs/heads/main)
verifier "entrées : lot de production avec sa phrase" 'entrees APPLICATION=rapport "${lot_prod[@]}" CONFIRMATION="DEPLOYER LE LOT EN PRODUCTION"'
verifier "entrées : la phrase d’une application ne vaut pas pour le lot" '! entrees APPLICATION=rapport "${lot_prod[@]}" CONFIRMATION="DEPLOYER RAPPORT EN PRODUCTION"'
verifier "entrées : la phrase du lot ne publie pas une application seule" '! entrees APPLICATION=rapport CIBLE=production GITHUB_REF=refs/heads/main CONFIRMATION="DEPLOYER LE LOT EN PRODUCTION"'
verifier "entrées : lot de production refusé hors main" '! entrees APPLICATION=rapport "${lot_prod[@]}" GITHUB_REF=refs/heads/x CONFIRMATION="DEPLOYER LE LOT EN PRODUCTION"'
verifier "entrées : phrase de production de Passeport Immo" 'entrees APPLICATION=passeport-immo CIBLE=production GITHUB_REF=refs/heads/main CONFIRMATION="DEPLOYER PASSEPORT-IMMO EN PRODUCTION"'

# Les protections GitHub communes sont testées avec des réponses simulées dans o2switch-global.test.mjs.
mkdir -p "$T/bin"
# ---------------------------------------------------------------- autoriser-ssh.sh (curl simulé)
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

# ---------------------------------------------------------------- autoriser-ssh.sh : liste pleine
# cPanel et GitHub simulés. Adresses de documentation uniquement : 198.51.100.0/24 tient lieu de plage
# des runners GitHub, 203.0.113.50 d'une adresse personnelle qui ne doit jamais être retirée ni affichée.
cat > "$T/bin/curl" <<'MOCK'
#!/usr/bin/env bash
url="${!#}"
printf '%s\n' "$url" >> "$MOCK_CURL_LOG"
plein='{"result":{"status":0,"errors":["Vous avez atteint la limite d'"'"'exceptions autorisées. Veuillez en supprimer."]}}'
reussi='{"result":{"status":1,"errors":null}}'
case "$url" in
  */SshWhitelist/add\?*)
    n=$(( $(cat "$MOCK_ETAT/adds" 2>/dev/null || echo 0) + 1 )); echo "$n" > "$MOCK_ETAT/adds"
    if [ -n "${MOCK_ERREUR:-}" ]; then printf '{"result":{"status":0,"errors":["%s"]}}\n' "$MOCK_ERREUR"
    elif [ "$n" -gt "${MOCK_ADDS_PLEINS:-0}" ]; then printf '%s\n' "$reussi"
    else printf '%s\n' "$plein"; fi ;;
  */SshWhitelist/list)
    printf '{"result":{"status":1,"data":{"list":[%s]}}}\n' "${MOCK_LISTE:-}" ;;
  */SshWhitelist/remove\?*) printf '%s\n' "$reussi" ;;
  https://api.github.com/meta)
    # La vraie réponse dépasse la taille maximale d'un argument de commande (128 Ko).
    printf '{"actions":["198.51.100.0/24","2001:db8::/32"],"web":["%s"]}\n' "$(printf '%*s' "${MOCK_REMPLISSAGE:-0}" '')" ;;
  */actions/runs\?*)
    [ -z "${MOCK_GITHUB_KO:-}" ] || exit 22
    n=$(( $(cat "$MOCK_ETAT/runs" 2>/dev/null || echo 0) + 1 )); echo "$n" > "$MOCK_ETAT/runs"
    autre=''
    if [ "$n" -le "${MOCK_AUTRES_APPELS:-0}" ]; then autre=',{"id":778,"path":".github/workflows/deploy-coupe-o2switch.yml"}'; fi
    printf '{"workflow_runs":[{"id":777,"path":".github/workflows/deploy-rapport-o2switch.yml"},{"id":779,"path":".github/workflows/ci.yml"}%s],"x":"%s"}\n' \
      "$autre" "$(printf '%*s' "${MOCK_REMPLISSAGE:-0}" '')" ;;
  *) echo "appel inattendu : $url" >&2; exit 99 ;;
esac
MOCK
chmod +x "$T/bin/curl"
export MOCK_ETAT="$T/etat-liste"
autoriser() { # autoriser VAR=valeur... -> sortie dans $T/liste.txt, appels dans $T/curl.log
  rm -rf "$MOCK_ETAT"; mkdir -p "$MOCK_ETAT"; : > "$T/curl.log"
  env "PATH=$T/bin:$PATH" CPANEL_USERNAME=u CPANEL_SERVER=serveur.test CPANEL_API_TOKEN=jeton \
    RUNNER_IPV4=203.0.113.7 GH_TOKEN=jeton-gh GITHUB_REPOSITORY=o/r GITHUB_RUN_ID=777 \
    ATTENTE_PAS=1 ATTENTE_MAX=3 "$@" bash "$S/autoriser-ssh.sh" add > "$T/liste.txt" 2>&1
}
perso='{"address":"203.0.113.50","port":22}'
restes='{"address":"198.51.100.9","port":22},{"address":"198.51.100.10","port":8888}'

verifier "liste pleine : restes GitHub retirés puis autorisation obtenue" \
  'autoriser MOCK_ADDS_PLEINS=1 "MOCK_LISTE=$perso,$restes" && [ "$(cat "$MOCK_ETAT/adds")" = 2 ]'
verifier "liste pleine : le premier reste est retiré" 'grep -Fq "remove?address=198.51.100.9&port=22&direction=in" "$T/curl.log"'
verifier "liste pleine : un reste sur l’ancien port est retiré" 'grep -Fq "remove?address=198.51.100.10&port=8888&direction=in" "$T/curl.log"'
verifier "liste pleine : l’adresse personnelle n’est jamais retirée" '! grep -F "remove" "$T/curl.log" | grep -Fq "203.0.113.50"'
verifier "liste pleine : aucune adresse de la liste dans le journal" '! grep -Eq "203[.]0[.]113[.]50|198[.]51[.]100[.]" "$T/liste.txt"'
verifier "liste pleine : le nombre de retraits est annoncé" 'grep -Fq "2 ancienne(s) autorisation(s)" "$T/liste.txt"'

verifier "liste pleine : réponses GitHub volumineuses acceptées" \
  'autoriser MOCK_ADDS_PLEINS=1 MOCK_REMPLISSAGE=300000 "MOCK_LISTE=$perso,$restes" && grep -Fq "2 ancienne(s) autorisation(s)" "$T/liste.txt"'

verifier "liste pleine d’adresses personnelles : échec" '! autoriser MOCK_ADDS_PLEINS=99 "MOCK_LISTE=$perso"'
verifier "liste pleine d’adresses personnelles : rien n’est retiré" '! grep -Fq "SshWhitelist/remove" "$T/curl.log"'
verifier "liste pleine d’adresses personnelles : message actionnable" 'grep -Fq "Autorisation SSH" "$T/liste.txt"'
verifier "liste pleine d’adresses personnelles : adresse non affichée" '! grep -Fq "203.0.113.50" "$T/liste.txt"'

verifier "autre livraison en cours : attente puis succès" \
  'autoriser MOCK_ADDS_PLEINS=1 MOCK_AUTRES_APPELS=1 "MOCK_LISTE=$perso" && [ "$(cat "$MOCK_ETAT/adds")" = 2 ]'
verifier "autre livraison en cours : aucune lecture de la liste ni retrait" '! grep -Eq "SshWhitelist/(list|remove)" "$T/curl.log"'
verifier "autre livraison qui dure : échec après le délai" '! autoriser MOCK_ADDS_PLEINS=99 MOCK_AUTRES_APPELS=99 "MOCK_LISTE=$restes"'
verifier "autre livraison qui dure : ses autorisations sont préservées" '! grep -Fq "SshWhitelist/remove" "$T/curl.log"'

verifier "GitHub injoignable : échec sans rien retirer" \
  '! autoriser MOCK_ADDS_PLEINS=99 MOCK_GITHUB_KO=1 "MOCK_LISTE=$restes" && ! grep -Fq "SshWhitelist/remove" "$T/curl.log"'
verifier "sans jeton GitHub : échec sans rien retirer" \
  '! autoriser MOCK_ADDS_PLEINS=99 GH_TOKEN= "MOCK_LISTE=$restes" && ! grep -Fq "SshWhitelist/remove" "$T/curl.log"'
verifier "autre refus de cPanel : échec immédiat, sans attente ni retrait" \
  '! autoriser "MOCK_ERREUR=Jeton invalide" "MOCK_LISTE=$restes" && [ "$(cat "$MOCK_ETAT/adds")" = 1 ] && ! grep -Fq "SshWhitelist/remove" "$T/curl.log"'
verifier "place libre : aucun appel supplémentaire" \
  'autoriser "MOCK_LISTE=$restes" && [ "$(wc -l < "$T/curl.log")" = 1 ]'

# ---------------------------------------------------------------- lot.sh : lot de préproduction, puis de production
# Serveur simulé par un dossier personnel local ; ssh, curl et l'API cPanel sont remplacés.
L="$T/lot"; mkdir -p "$L/bin" "$L/serveur" "$L/livraisons"
cat > "$L/bin/faux-ssh" <<'FAUX'
#!/usr/bin/env bash
if [ "$1" = -l ]; then shift 2; fi
shift
cd "$SERVEUR" && HOME="$SERVEUR" exec bash -c "$*"
FAUX
cat > "$L/bin/python3" <<'FAUX'
#!/usr/bin/env bash
case "$1" in
  */cpanel-domain-docroot.py) case "$2" in connect[.-]*|passeport-immo[.-]*|uni[.-]*) echo "$2/public" ;; *) echo "${RACINE:-$2}" ;; esac ;;
  *) exec /usr/bin/env -S PATH=/usr/local/bin:/usr/bin:/bin python3 "$@" ;;
esac
FAUX
cat > "$L/bin/curl" <<'FAUX'
#!/usr/bin/env bash
url="${!#}"; entetes=/dev/null
while [ "$#" -gt 1 ]; do if [ "$1" = -D ]; then entetes="$2"; fi; shift; done
[ "$url" != "https://${EN_PANNE:-aucun}-preprod.avereo.fr/" ] || { printf 503; exit 0; }
case "$url" in
  */connect/entry.php) printf 403 ;;
  */api/health.php) echo '{"authConfigured":true}' ;;
  *-preprod.avereo.fr/) echo 'Location: https://connect-preprod.avereo.fr/' > "$entetes"; printf 303 ;;
  *) echo 'Location: https://connect.avereo.fr/' > "$entetes"; printf 303 ;;
esac
FAUX
chmod +x "$L/bin/"*
for app in coupe thermo drone; do
  site="$L/serveur/$app-preprod.avereo.fr"; mkdir -p "$site" "$L/serveur/.avereo/$app-preprod" "$L/livraisons/paquet-$app/paquet/racine"
  echo ancien > "$site/index.html"; echo '<?php' > "$L/serveur/.avereo/$app-preprod/config.php"
  echo "nouveau $app" > "$L/livraisons/paquet-$app/paquet/racine/index.html"
  bash "$S/publier.sh" empreinte "$L/livraisons/paquet-$app/paquet" > "$L/livraisons/paquet-$app/empreinte.txt"
  echo "$sha" > "$L/livraisons/paquet-$app/source.txt"
done
version_uni="$(node -p "require('$racine_depot/architecture-v1/avereo-platform/data/versions.json')['saisie-unique']")"
site_lot="$L/serveur/uni-preprod.avereo.fr"; candidat_lot="$L/serveur/private/candidats-livraison/uni-preprod/$sha/app.html"
mkdir -p "$site_lot/private" "$site_lot/public" "$L/serveur/.avereo/uni-preprod" "$(dirname "$candidat_lot")"
echo '<?php' | tee "$L/serveur/.avereo/uni-preprod/config.php" "$site_lot/private/gate.php" > "$site_lot/public/index.php"
echo ancien > "$site_lot/private/app.html"
printf '<meta name="avereo-version" content="2026.12.18-V%s">\n<script>window.__AVEREO_UNI_TEMPLATES__={};</script>\n' "$version_uni" > "$candidat_lot"
chmod 600 "$candidat_lot"; h_lot="$(sha256sum < "$candidat_lot" | cut -c1-64)"
lot() { # lot <mode> <lancement> <liste JSON> VAR=valeur...
  local mode="$1" lancement="$2" liste="$3"; shift 3
  env PATH="$L/bin:$PATH" SERVEUR="$L/serveur" CIBLE=preproduction LOT="$liste" LIVRAISONS="$L/livraisons" RESULTATS="$L/resultats-$lancement" \
    O2SWITCH_HOST=serveur.test O2SWITCH_USER=u RSYNC_RSH="$L/bin/faux-ssh" CPANEL_USERNAME=u CPANEL_SERVER=s CPANEL_API_TOKEN=j \
    UNI_SHA256="$h_lot" GITHUB_SHA="$sha" GITHUB_RUN_ID="$lancement" GITHUB_RUN_ATTEMPT=1 GITHUB_STEP_SUMMARY="$L/resume-$lancement" \
    "$@" bash "$S/lot.sh" "$mode" > "$L/journal" 2>&1
}
index() { cat "$L/serveur/$1-preprod.avereo.fr/index.html"; }
etat() { cat "$L/resultats-$1/$2.etat" 2>/dev/null || echo absent; }

verifier "lot : contrôle conforme sans rien publier" 'lot controler 700 "[\"coupe\",\"thermo\",\"uni\"]" && [ "$(index coupe)" = ancien ] && [ "$(etat 700 coupe)" = absent ]'
mv "$L/serveur/.avereo/thermo-preprod/config.php" "$L/config"; echo x > "$L/serveur/drone-preprod.avereo.fr/ajout.php"
verifier "lot : toutes les anomalies listées avant publication" '! lot controler 701 "[\"coupe\",\"thermo\",\"drone\"]" && grep -Fq "décocher : thermo drone." "$L/resume-701" && [ "$(index coupe)" = ancien ]'
verifier "lot : suppression inattendue nommée" 'grep -Fq "SUPPRESSION À VALIDER : ajout.php" "$L/resume-701"'
mv "$L/config" "$L/serveur/.avereo/thermo-preprod/config.php"; rm "$L/serveur/drone-preprod.avereo.fr/ajout.php"
verifier "lot : racine web inattendue refusée" '! lot controler 702 "[\"coupe\"]" RACINE=public_html'
verifier "lot : empreinte UNI différente refusée" '! lot controler 702 "[\"uni\"]" UNI_SHA256="$(printf "b%.0s" {1..64})" && grep -Fq "empreinte différente" "$L/journal"'
echo altere >> "$L/livraisons/paquet-coupe/paquet/racine/index.html"
verifier "lot : paquet altéré refusé" '! lot controler 702 "[\"coupe\"]" && grep -Fq "altéré" "$L/journal"'
echo "nouveau coupe" > "$L/livraisons/paquet-coupe/paquet/racine/index.html"
verifier "lot : connexion SSH refusée, rien de publié" '! lot controler 702 "[\"coupe\"]" RSYNC_RSH=false'

# Délais de reprise du 503 supprimés : le curl simulé les ignore.
verifier "lot : arrêt au premier échec" '! lot publier 703 "[\"coupe\",\"thermo\",\"drone\"]" EN_PANNE=thermo && grep -Fq "Lot arrêté sur thermo" "$L/resume-703"'
verifier "lot : état exact de chaque application" '[ "$(etat 703 coupe)/$(etat 703 thermo)/$(etat 703 drone)" = livree/commencee/absent ] && [ "$(index drone)" = ancien ]'
verifier "lot : reçu pour la seule application livrée" '[ -s "$L/resultats-703/coupe/recu.json" ] && [ ! -e "$L/resultats-703/thermo" ]'
verifier "lot : reprise des applications restantes, UNI comprise" 'lot publier 704 "[\"thermo\",\"drone\",\"uni\"]" && [ "$(index drone)" = "nouveau drone" ] && cmp -s "$candidat_lot" "$site_lot/private/app.html"'
verifier "lot : reçu UNI lié au commit et à l’empreinte" 'grep -Fq "$h_lot" "$L/resultats-704/uni/recu.json" && grep -Fq "$sha" "$L/resultats-704/uni/recu.json"'
verifier "lot : sauvegarde utilisable par le retour arrière individuel" '(cd "$L/serveur" && HOME="$L/serveur" bash "$S/publier.sh" restaurer coupe 703 "$L/serveur/coupe-preprod.avereo.fr" >/dev/null) && [ "$(index coupe)" = ancien ]'
# Production : sites et configurations distincts, UNI promue depuis le fichier installé en préproduction.
for app in coupe uni; do mkdir -p "$L/serveur/.avereo/$app"; echo '<?php' > "$L/serveur/.avereo/$app/config.php"; done
mkdir -p "$L/serveur/coupe.avereo.fr" "$L/serveur/uni.avereo.fr/private" "$L/serveur/uni.avereo.fr/public"
echo ancien | tee "$L/serveur/coupe.avereo.fr/index.html" "$L/serveur/uni.avereo.fr/private/app.html" >/dev/null
cp "$site_lot/private/gate.php" "$L/serveur/uni.avereo.fr/private/"; cp "$site_lot/public/index.php" "$L/serveur/uni.avereo.fr/public/"
mv "$candidat_lot" "$candidat_lot.hors-ligne"
mv "$L/serveur/.avereo/coupe/config.php" "$L/config"
verifier "lot : pas de repli sur la configuration de préproduction" '! lot controler 710 "[\"coupe\"]" CIBLE=production && grep -Fq "~/.avereo/coupe/config.php" "$L/journal"'
mv "$L/config" "$L/serveur/.avereo/coupe/config.php"
verifier "lot : production contrôlée sans rien publier" 'lot controler 710 "[\"coupe\",\"uni\"]" CIBLE=production && [ "$(cat "$L/serveur/coupe.avereo.fr/index.html")" = ancien ]'
verifier "lot : production publiée, préproduction intacte" 'lot publier 710 "[\"coupe\",\"uni\"]" CIBLE=production && [ "$(cat "$L/serveur/coupe.avereo.fr/index.html")" = "nouveau coupe" ] && [ "$(index coupe)" = ancien ]'
verifier "lot : UNI de production identique à la préproduction installée" 'cmp -s "$site_lot/private/app.html" "$L/serveur/uni.avereo.fr/private/app.html"'
verifier "lot : reçus de production" 'grep -Fq "\"cible\": \"production\"" "$L/resultats-710/coupe/recu.json" && grep -Fq "\"cible\": \"production\"" "$L/resultats-710/uni/recu.json"'
verifier "lot : cible inconnue refusée" '! lot controler 711 "[\"coupe\"]" CIBLE=autre'
verifier "lot : liste vide refusée" '! lot publier 705 "[]"'
echo
if [ "$echecs" -eq 0 ]; then echo "Livraison O2Switch : tous les tests réussis"; else echo "Livraison O2Switch : $echecs échec(s)"; exit 1; fi
