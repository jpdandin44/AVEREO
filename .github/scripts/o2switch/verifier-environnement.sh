#!/usr/bin/env bash
# Interface historique pour les contrôles locaux. Les deux workflows appellent le même contrôle Node.
set -euo pipefail
nom="${1:?environnement}"
case "$nom" in
  *-preprod) export APPLICATION="${nom%-preprod}" CIBLE=preproduction ;;
  *) export APPLICATION="$nom" CIBLE=production ;;
esac
: "${GH_TOKEN:?jeton de lecture requis}" "${GITHUB_REPOSITORY:?dépôt requis}" "${GITHUB_ACTOR:?compte requis}"
exec node "$(dirname "$0")/global.mjs" verifier
