#!/usr/bin/env bash
# Construit et teste le paquet d'une application, sans aucun secret.
# Usage : construire.sh <connect|rapport|coupe|passeport-immo|thermo|drone|recherche|projet|vision|uni> <dossier-sortie>
# Sortie : <dossier-sortie>/paquet/<dossier>/… selon le plan de publier.sh (public, src, bin,
# database pour CONNECT ; racine pour Rapport, Coupe, Thermo, Drone, Recherche et Projet ; public et outils pour Passeport Immo).
set -euo pipefail
export LC_ALL=C
application="${1:?application}"; sortie="${2:?dossier de sortie}"
depot="$(cd "$(dirname "$0")/../../.." && pwd)"
A="$depot/architecture-v1"
paquet="$sortie/paquet"
rm -rf "$paquet"; mkdir -p "$paquet"

lint_php() { find "$@" -type f -name '*.php' -print0 | xargs -0 -r -n1 php -l >/dev/null; }

case "$application" in
  connect)
    lint_php "$A/avereo-app-connect/backend"
    php "$A/avereo-app-connect/backend/tests/run.php"
    test -s "$A/avereo-app-connect/backend/src/Security/LightAccess.php"
    for d in public src bin; do cp -a "$A/avereo-app-connect/backend/$d" "$paquet/$d"; done
    cp -a "$A/avereo-app-connect/database" "$paquet/database"
    node "$depot/.github/scripts/prepare-version.mjs" connect "$paquet/public"
    for f in public/index.php src/autoload.php bin/migrate.php database/README.md; do
      test -s "$paquet/$f" || { echo "Paquet CONNECT incomplet : $f" >&2; exit 1; }
    done
    ;;
  vision)
    # La vérification complète inclut la base jetable, les médias et la validation du paquet.
    bash "$A/avereo-app-vision/deploiement/verifier-candidat.sh"
    cp -a "$A/avereo-app-vision/frontend/dist" "$paquet/racine"
    ;;
  uni)
    # Aucun modèle privé sur GitHub. Vérifier la construction générique uniquement.
    ( cd "$A/avereo-app-saisie-unique/frontend"
      if [ -f package-lock.json ]; then npm ci; else npm install; fi
      npm test
      npm run build )
    node "$depot/.github/scripts/check-account-menu.mjs" saisie-unique
    cp -a "$A/avereo-app-saisie-unique/frontend/dist/index.html" "$paquet/index.html"
    echo 'UNI : tests génériques réussis. Le fichier privé sera vérifié sur le serveur.'
    ;;
  rapport|coupe)
    front="$A/avereo-app-$application/frontend"
    ( cd "$front"
      if [ -f package-lock.json ]; then npm ci; else npm install; fi
      if [ "$application" = rapport ]; then VITE_ENABLE_ONLINE_SYNC=true npm run build; else npm run build; fi )
    lint_php "$front/public/connect"
    php "$A/avereo-app-$application/tests/connect-gate.php"
    for f in index.html index.php .htaccess connect/entry.php connect/gate.php api/health.php; do
      test -s "$front/dist/$f" || { echo "Construction $application incomplète : $f" >&2; exit 1; }
    done
    if [ "$application" = rapport ]; then
      lint_php "$front/dist/light" "$front/dist/rga"
      for f in index.php carte.php entry.php gate.php guard.php connect-gate.php logout.php; do
        test -s "$front/dist/rga/$f" || { echo "Construction RGA incomplète : $f" >&2; exit 1; }
      done
      for f in index.php carte.php; do
        grep -Fq "require __DIR__ . '/guard.php'" "$front/dist/rga/$f" || { echo "Protection RGA absente : $f" >&2; exit 1; }
      done
      php "$A/avereo-app-rapport/tests/trial-access.php" rga
      for f in light/index.php light/entry.php light/session.php light/building.php light/connect-gate.php light/guard.php light/exit.php api/building.php api/building-service.php; do
        test -s "$front/dist/$f" || { echo "Construction Rapport Light incomplète : $f" >&2; exit 1; }
      done
      test ! -e "$front/dist/light.html"
      php "$A/avereo-app-rapport/tests/light-building.php"
    fi
    cp -a "$front/dist" "$paquet/racine"
    ;;
  thermo|drone|recherche|projet)
    front="$A/avereo-app-$application/frontend"
    # Le build copie le sas CONNECT partagé dans public/ ; Projet y lance aussi ses tests.
    ( cd "$front"
      npm ci
      if [ "$application" = recherche ]; then npm test; fi
      npm run build )
    lint_php "$front/public"
    php "$A/avereo-platform/tests/connect-gate.php"
    fichiers=(index.html index.php .htaccess connect/entry.php connect/gate.php connect/logout.php)
    if [ "$application" = projet ]; then fichiers+=(legacy-app.html api/planning.php api/workspace.php); fi
    if [ "$application" = recherche ]; then fichiers+=(api/index.php api/lib.php); fi
    for f in "${fichiers[@]}"; do
      test -s "$front/dist/$f" || { echo "Construction $application incomplète : $f" >&2; exit 1; }
    done
    cp -a "$front/dist" "$paquet/racine"
    ;;
  passeport-immo)
    app="$A/avereo-app-passeport-immo"
    ( cd "$app/frontend"; npm ci; npm test; npm run build )
    lint_php "$app/frontend/public" "$app/workflows"
    php "$app/tests/connect-gate.php"
    # Le paquet public est le candidat contrôlé par la CI de Passeport : inventaire autorisé et
    # fins de ligne LF.
    python3 "$app/workflows/package-candidate.py" --output "$sortie/candidat.zip"
    mkdir -p "$paquet/public" "$paquet/outils"
    python3 -m zipfile -e "$sortie/candidat.zip" "$paquet/public"
    rm -f "$sortie/candidat.zip" "$sortie/candidat.manifest.json"
    for f in index.html index.php .htaccess .user.ini connect/entry.php connect/gate.php connect/session.php api/index.php; do
      test -s "$paquet/public/$f" || { echo "Construction passeport-immo incomplète : $f" >&2; exit 1; }
    done
    for f in organisation sharing; do cp "$app/workflows/migrate-document-$f.php" "$paquet/outils/"; done
    for f in publications reviews; do cp "$app/workflows/migrate-report-$f.php" "$paquet/outils/"; done
    ;;
  *) echo "Application inconnue : $application" >&2; exit 2 ;;
esac

bash "$depot/.github/scripts/o2switch/verifier-paquet.sh" "$application" "$paquet"
# Finaliser les pages seulement après le refus des liens et fichiers interdits.
case "$application" in
  connect|passeport-immo) web="$paquet/public" ;;
  uni) web="$paquet" ;;
  *) web="$paquet/racine" ;;
esac
node "$depot/.github/scripts/o2switch/preparer-menu.mjs" "$application" "$web"
echo "Paquet $application prêt : $(find "$paquet" -type f | wc -l) fichiers"
