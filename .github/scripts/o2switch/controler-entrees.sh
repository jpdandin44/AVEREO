#!/usr/bin/env bash
# Contrôle des entrées d'une livraison O2Switch (variables APPLICATION, CIBLE, CONFIRMATION,
# RETOUR_RUN_ID, GITHUB_REF). La production exige main et la phrase exacte de confirmation.
set -euo pipefail
case "${APPLICATION:-}" in connect|rapport|coupe|passeport-immo|thermo|drone|recherche|projet|vision|uni) ;; *) echo "Application invalide : ${APPLICATION:-}" >&2; exit 1 ;; esac
if [ -n "${RETOUR_RUN_ID:-}" ] && ! [[ "$RETOUR_RUN_ID" =~ ^[0-9]{1,20}$ ]]; then
  echo "retour_run_id doit être le numéro d'un lancement précédent." >&2; exit 1
fi
if [ "$APPLICATION" = uni ]; then
  if [ -n "${RETOUR_RUN_ID:-}" ]; then
    [ -z "${UNI_SHA256:-}" ] || { echo 'Retour UNI et empreinte incompatibles.' >&2; exit 1; }
  else
    [[ "${UNI_SHA256:-}" =~ ^[a-f0-9]{64}$ ]] || { echo 'Empreinte UNI absente ou invalide.' >&2; exit 1; }
  fi
elif [ -n "${UNI_SHA256:-}" ]; then
  echo 'Empreinte réservée à UNI.' >&2; exit 1
fi
if [ "${MIGRATIONS:-false}" = true ]; then
  [[ "$APPLICATION" == vision && -z "${RETOUR_RUN_ID:-}" ]] || { echo 'Migration hors périmètre.' >&2; exit 1; }
fi
case "${CIBLE:-}" in
  preproduction)
    [[ "${GITHUB_REF:-}" == refs/heads/* ]] || { echo 'La préproduction se livre depuis une branche.' >&2; exit 1; }
    ;;
  production)
    [ "${GITHUB_REF:-}" = refs/heads/main ] || { echo 'La production se livre uniquement depuis main.' >&2; exit 1; }
    case "${ETAPE:-complet}" in
      complet) attendu="DEPLOYER $(printf '%s' "$APPLICATION" | tr '[:lower:]' '[:upper:]') EN PRODUCTION" ;;
      # Livraison globale : une phrase pour tout le lot, déjà contrôlée par global.mjs.
      paquet) attendu='DEPLOYER LE LOT EN PRODUCTION' ;;
      *) echo "Étape invalide : $ETAPE" >&2; exit 1 ;;
    esac
    [ "${CONFIRMATION:-}" = "$attendu" ] || { echo "Confirmation attendue : $attendu" >&2; exit 1; }
    ;;
  *) echo "Cible invalide : ${CIBLE:-}" >&2; exit 1 ;;
esac
echo "Entrées valides : $APPLICATION, $CIBLE${RETOUR_RUN_ID:+, retour arrière depuis le lancement $RETOUR_RUN_ID}"
