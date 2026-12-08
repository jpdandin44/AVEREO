#!/usr/bin/env bash
# Refuse une livraison vers un environnement GitHub absent ou sans relecteur obligatoire. GitHub
# créerait sinon l'environnement à la volée, sans protection, et les secrets de dépôt de même nom
# suffiraient à publier sans aucune approbation.
# Usage : GH_TOKEN=… GITHUB_REPOSITORY=… verifier-environnement.sh <environnement>
set -euo pipefail
environnement="${1:?environnement}"
relecteurs="$(gh api "repos/${GITHUB_REPOSITORY:?}/environments/$environnement" \
  --jq '[.protection_rules[] | select(.type == "required_reviewers")] | length' 2>/dev/null)" || {
  echo "Environnement GitHub « $environnement » absent ou illisible : le créer avec un relecteur obligatoire." >&2
  exit 1
}
[[ "$relecteurs" =~ ^[1-9][0-9]*$ ]] || {
  echo "Environnement GitHub « $environnement » sans relecteur obligatoire : l'ajouter avant de livrer." >&2
  exit 1
}
echo "Environnement « $environnement » protégé par un relecteur obligatoire."
