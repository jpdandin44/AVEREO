#!/usr/bin/env bash
# Lot de préproduction ou de production (deploy-global-o2switch.yml) : une seule tâche, une seule approbation.
#   lot.sh controler    contrôle toutes les applications du lot sans rien publier ; liste toutes les
#                       anomalies, puis échoue s'il y en a une
#   lot.sh publier      sauvegarde, publie et contrôle chaque application ; s'arrête au premier échec
# Variables : CIBLE (preproduction|production), LOT (liste JSON), LIVRAISONS (dossier des paquet-<application>/), RESULTATS (dossier
# des reçus et de l'état), UNI_SHA256, O2SWITCH_HOST, O2SWITCH_USER, RSYNC_RSH, CPANEL_*, GITHUB_*.
# Les mêmes scripts que les livraisons individuelles font le travail ; les règles par application
# (racine, configuration privée) sont celles de _livraison-o2switch.yml.
set -euo pipefail
S="$(cd "$(dirname "$0")" && pwd)"
depot="$(cd "$S/../../.." && pwd)"
: "${CIBLE:?}" "${LOT:?}" "${LIVRAISONS:?}" "${RESULTATS:?}" "${O2SWITCH_HOST:?}" "${O2SWITCH_USER:?}" "${RSYNC_RSH:?}"
resume() { tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}"; }
# shellcheck disable=SC2086
serveur() { $RSYNC_RSH "$O2SWITCH_USER@$O2SWITCH_HOST" "$@"; }

mode="${1:-}"; application="${2:-}"
case "$CIBLE" in
  preproduction) suffixe=-preprod ;;
  production) suffixe='' ;;
  *) echo "Cible invalide : $CIBLE" >&2; exit 2 ;;
esac
domaine="$application$suffixe.avereo.fr"
distant="$O2SWITCH_USER@$O2SWITCH_HOST:$domaine/"
livraison="$LIVRAISONS/paquet-$application"

case "$mode" in
  controler|publier)
    mapfile -t lot < <(node -p 'JSON.parse(process.env.LOT).join("\n")')
    [ -n "${lot[0]:-}" ] || { echo 'Lot vide.' >&2; exit 1; }
    mkdir -p "$RESULTATS"
    anomalies=()
    for app in "${lot[@]}"; do
      echo "::group::$mode $app"
      code=0; bash "$0" "$mode-un" "$app" || code=$?
      echo '::endgroup::'
      if [ "$code" != 0 ]; then
        anomalies+=("$app")
        # Après un échec de publication, les applications suivantes ne sont pas touchées.
        if [ "$mode" = publier ]; then break; fi
      fi
    done
    if [ "${#anomalies[@]}" != 0 ]; then
      if [ "$mode" = controler ]; then echo "Rien n'a été publié. À corriger ou à décocher : ${anomalies[*]}." | resume >&2
      else echo "Lot arrêté sur ${anomalies[*]} : vérifier ce site." | resume >&2; fi
      exit 1
    fi
    ;;

  controler-un)
    racine="$(python3 "$S/../cpanel-domain-docroot.py" "$domaine")"
    racine="${racine#/}"; racine="${racine%/}"
    case "$application" in connect|passeport-immo|uni) attendu="$domaine/public" ;; *) attendu="$domaine" ;; esac
    [ "$racine" = "$attendu" ] || { echo "$application : racine web inattendue : $racine (attendu : $attendu)." >&2; exit 1; }

    # Chaque cible a sa propre configuration : pas de repli de l'une sur l'autre (N03).
    prive=".avereo/$application$suffixe"
    if [ "$application" = connect ]; then prive="private/connect${suffixe:--production}"; fi
    serveur "test -s \"\$HOME/$prive/config.php\"" || { echo "$application : configuration privée absente ou illisible : ~/$prive/config.php" >&2; exit 1; }
    if [ "$application" = vision ]; then
      serveur "php /dev/stdin \"\$HOME/$prive\" '$CIBLE' \"\$HOME/$domaine\"" \
        < "$depot/architecture-v1/avereo-app-vision/deploiement/verifier-prive.php"
    fi

    if [ "$application" = uni ]; then
      [[ "${UNI_SHA256:-}" =~ ^[a-f0-9]{64}$ && "$GITHUB_SHA" =~ ^[0-9a-f]{40}$ ]] || { echo 'uni : empreinte ou commit invalide.' >&2; exit 1; }
      # Mêmes sources que publier-uni.sh : en production, le fichier installé en préproduction.
      source="private/candidats-livraison/uni-preprod/$GITHUB_SHA/app.html"
      if [ "$CIBLE" = production ]; then source=uni-preprod.avereo.fr/private/app.html; fi
      valeur="$(serveur "sha256sum < \"\$HOME/$source\"" | cut -c1-64)" || valeur=''
      [ "$valeur" = "$UNI_SHA256" ] || { echo "uni : fichier privé absent, ou empreinte différente." >&2; exit 1; }
      echo 'uni : fichier privé conforme.'; exit 0
    fi
    valeur="$(bash "$S/publier.sh" empreinte "$livraison/paquet")"
    [ "$valeur" = "$(cat "$livraison/empreinte.txt")" ] || { echo "$application : paquet altéré entre les deux étapes." >&2; exit 1; }
    # Une exception se décide application par application, dans son workflow individuel.
    { echo "### Simulation : $application"; echo '```'
      code=0; AUTORISER_SUPPRESSIONS=false AUTORISER_REMPLACEMENTS=false \
        bash "$S/publier.sh" simuler "$application" "$livraison/paquet" "$distant" 2>&1 || code=$?
      echo '```'; exit "$code"; } | resume
    ;;

  publier-un)
    id="$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT"
    # Écrit avant toute modification : une interruption laisse « commencee » dans le bilan.
    echo commencee > "$RESULTATS/$application.etat"
    if [ "$application" = uni ]; then
      version="$(node -p "require('$depot/architecture-v1/avereo-platform/data/versions.json')['saisie-unique']")"
      [[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]
      serveur "bash -s -- publier $id $GITHUB_SHA $UNI_SHA256 $version $CIBLE" < "$S/publier-uni.sh"
      mkdir -p "$livraison"
      printf '%s\n' "$UNI_SHA256" > "$livraison/empreinte.txt"
      printf '%s\n' "$GITHUB_SHA" > "$livraison/source.txt"
    else
      bash "$S/publier.sh" sauvegarder "$application" "$id" "$distant"
      bash "$S/publier.sh" publier "$application" "$livraison/paquet" "$distant"
    fi
    bash "$S/verifier-public.sh" "$application" "$CIBLE"
    echo livree > "$RESULTATS/$application.etat"
    # Un reçu manqué ne fait pas échouer une livraison faite.
    APPLICATION="$application" node "$S/recu.mjs" produire "$livraison" "$RESULTATS/$application/recu.json" \
      || echo "::warning::$application : livrée, mais reçu non rédigé."
    ;;
  *) echo 'Usage : lot.sh controler | publier' >&2; exit 2 ;;
esac
