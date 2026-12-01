#!/usr/bin/env bash
# Construit et teste le paquet d'une application, sans aucun secret.
# Usage : construire.sh <connect|rapport|coupe> <dossier-sortie>
# Sortie : <dossier-sortie>/paquet/<dossier>/… selon le plan de publier.sh (public, src, bin,
# database pour CONNECT ; racine pour Rapport et Coupe).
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
    for d in public src bin; do cp -a "$A/avereo-app-connect/backend/$d" "$paquet/$d"; done
    cp -a "$A/avereo-app-connect/database" "$paquet/database"
    for f in public/index.php src/autoload.php bin/migrate.php database/README.md; do
      test -s "$paquet/$f" || { echo "Paquet CONNECT incomplet : $f" >&2; exit 1; }
    done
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
    cp -a "$front/dist" "$paquet/racine"
    ;;
  *) echo "Application inconnue : $application" >&2; exit 2 ;;
esac

# Aucune configuration privée ni fichier d'environnement ne doit partir dans un paquet publié.
interdits="$(find "$paquet" -type f \( -name 'config.php' -o -name '.env' -o -name '.env.*' -o -name '*.key' -o -name '*.pem' \) ! -name '*.example*' -print)"
if [ -n "$interdits" ]; then
  printf 'Fichiers interdits dans le paquet :\n%s\n' "$interdits" >&2
  exit 1
fi
echo "Paquet $application prêt : $(find "$paquet" -type f | wc -l) fichiers"
