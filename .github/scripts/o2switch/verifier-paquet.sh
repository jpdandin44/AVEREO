#!/usr/bin/env bash
# Contrôle commun du paquet avant calcul de son empreinte et envoi à GitHub.
set -euo pipefail
export LC_ALL=C
application="${1:?application}"
paquet="${2:?paquet}"
depot="$(cd "$(dirname "$0")/../../.." && pwd)"
[[ -d "$paquet" && ! -L "$paquet" ]] || { echo 'Répertoire de paquet invalide' >&2; exit 1; }
cd -- "$paquet"

# Refuser aussi les liens, même vers le bon fichier, et les fichiers spéciaux.
# Le chemin est relatif à la racine du paquet, sans motif fourni par l'appelant.
chargeur=''
case "$application" in
  connect)
    chargeur='src/Config.php'
    source_git='architecture-v1/avereo-app-connect/backend/src/Config.php'
    ;;
  vision)
    chargeur='racine/api/lib/config.php'
    source_git='architecture-v1/avereo-app-vision/frontend/public/api/lib/config.php'
    ;;
esac
exception=()
if [[ -n "$chargeur" ]]; then
  exception=(! -path "./$chargeur")
fi
interdits="$(find . \( ! -type d ! -type f \) -o \( -type f \
  \( -iname 'config.php' -o -iname '.env' -o -iname '.env.*' -o -iname '*.key' -o -iname '*.pem' \) \
  ! -name '*.example*' "${exception[@]}" \))"
if [ -n "$interdits" ]; then
  printf 'Fichiers interdits dans le paquet :\n%s\n' "$interdits" >&2
  exit 1
fi

if [[ -n "$chargeur" ]]; then
  # Comparer au commit, jamais à une copie de travail modifiable pendant le build.
  revision="${GITHUB_SHA:-HEAD}"
  entree="$(git -C "$depot" ls-tree "$revision" -- "$source_git")"
  if [[ ! -f "$chargeur" || ! -s "$chargeur" || "$entree" != "100644 blob "* ]] ||
     ! git -C "$depot" cat-file blob "$revision:$source_git" | cmp -s - "$chargeur"; then
    echo "$application : $chargeur absent ou différent du commit" >&2
    exit 1
  fi
fi

if [[ "$application" = uni ]]; then
  # Le paquet de CI doit provenir du build générique, sans injection du poste privé.
  [[ -f index.html && -s index.html ]] || { echo 'UNI : index.html absent ou vide' >&2; exit 1; }
  code=0
  grep -F -e 'window.__AVEREO_UNI_TEMPLATES__=' -e 'window.__AVEREO_UNI_LOCAL__=' index.html >/dev/null || code=$?
  if [[ "$code" != 1 ]]; then
    echo 'UNI : impossible de confirmer le caractère générique du paquet' >&2
    exit 1
  fi
fi
