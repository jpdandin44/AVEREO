#!/usr/bin/env bash
# Contrôles HTTPS publics après livraison. Certificat strictement vérifié (aucun repli -k) ;
# échec si la configuration indispensable est incomplète (sonde de santé lue, pas seulement HTTP 200).
# Usage : verifier-public.sh <application> <preproduction|production>
set -euo pipefail
application="${1:?application}"; cible="${2:?cible}"
case "$cible" in
  production) suffixe='' ;;
  preproduction) suffixe='-preprod' ;;
  *) echo "Cible invalide : $cible" >&2; exit 2 ;;
esac
site="https://${application}${suffixe}.avereo.fr"
portail="https://connect${suffixe}.avereo.fr/"
# Juste après la publication, l'hébergement peut répondre 503 quelques secondes (Vision puis Rapport,
# 18/12/2026) : jusqu'à six reprises espacées de 5 s. Un 503 durable reste un échec.
reprise=(--retry 6 --retry-delay 5)
curl_strict=(curl -sS "${reprise[@]}" --max-time 20 --proto '=https' --tlsv1.2)

echec() { echo "ÉCHEC : $*" >&2; exit 1; }
ok() { echo "OK   $*"; }

case "$application" in
  connect)
    page="$("${curl_strict[@]}" -f "$site/")" || echec "$site/ injoignable"
    grep -q 'AVEREO CONNECT' <<<"$page" || echec "$site/ ne sert pas le portail CONNECT"
    ok "$site/ sert le portail"
    sante="$("${curl_strict[@]}" -f "$site/api/v1/health")" || echec "sonde de santé injoignable"
    grep -q '"service":"avereo-connect-api"' <<<"$sante" || echec "sonde de santé inattendue"
    grep -q '"status":"ok"' <<<"$sante" || echec "CONNECT n'est pas en état ok : $sante"
    ok "sonde de santé : status ok"
    ;;
  vision)
    # Attend la fin d'un éventuel 503 passager ; les contrôles stricts suivent.
    "${curl_strict[@]}" -o /dev/null "$site/" || echec "$site/ injoignable"
    node "$(dirname "$0")/../../../architecture-v1/avereo-app-vision/deploiement/verifier-public.mjs" "${site#https://}"
    ;;
  rapport|coupe|thermo|drone|recherche|projet|uni)
    entetes="$(mktemp)"; trap 'rm -f "$entetes"' EXIT
    code="$("${curl_strict[@]}" -D "$entetes" -o /dev/null -w '%{http_code}' "$site/")" || echec "$site/ injoignable"
    [ "$code" = 303 ] || echec "$site/ répond $code au lieu de 303 vers CONNECT"
    grep -qiF "location: $portail" "$entetes" || echec "$site/ ne renvoie pas vers $portail"
    ok "$site/ renvoie vers $portail"
    code="$("${curl_strict[@]}" -o /dev/null -w '%{http_code}' "$site/connect/entry.php")" || echec "entrée injoignable"
    [ "$code" = 403 ] || echec "$site/connect/entry.php répond $code sans ticket (403 attendu)"
    ok "entrée sans ticket refusée (403)"
    if [ "$application" = rapport ] && [ "$cible" = preproduction ]; then
      for route in light/ light/entry.php rga/ rga/carte.php rga/entry.php; do
        code="$("${curl_strict[@]}" -o /dev/null -w '%{http_code}' "$site/$route")" || echec "entrée $route injoignable"
        [ "$code" = 403 ] || echec "$route répond $code sans session (403 attendu)"
      done
      ok "Light et RGA refusent les accès directs sans session"
    fi
    # En production, Light répond 503 tant que sa configuration privée n'est pas posée, puis 403 sans session.
    # Pas de reprise ici : ce 503 est un refus normal.
    if [ "$application" = rapport ] && [ "$cible" = production ]; then
      for route in light/ light/entry.php; do
        code="$("${curl_strict[@]}" --retry 0 -o /dev/null -w '%{http_code}' "$site/$route")" || echec "entrée $route injoignable"
        case "$code" in 403|503) ;; *) echec "$route répond $code sans session (403 ou 503 attendu)" ;; esac
      done
      ok "Light refuse les accès directs en production"
    fi
    # Thermo, Drone, Recherche et Projet n'ont pas de sonde de santé : le secret de lancement ne se
    # vérifie qu'en ouvrant l'application depuis CONNECT, pendant la recette.
    case "$application" in rapport|coupe) ;; *) exit 0 ;; esac
    sante="$("${curl_strict[@]}" -f "$site/api/health.php")" || echec "sonde de santé injoignable"
    grep -q '"authConfigured":true' <<<"$sante" || echec "authentification CONNECT non configurée : $sante"
    # Rapport stocke ses dossiers côté serveur ; Coupe fonctionne aujourd'hui sans base en production (constat E2).
    if [ "$application" = rapport ]; then
      grep -q '"databaseConfigured":true' <<<"$sante" || echec "base Rapport non configurée : $sante"
    fi
    ok "sonde de santé : configuration complète"
    ;;
  passeport-immo)
    entetes="$(mktemp)"; trap 'rm -f "$entetes"' EXIT
    code="$("${curl_strict[@]}" -D "$entetes" -o /dev/null -w '%{http_code}' "$site/")" || echec "$site/ injoignable"
    [ "$code" = 303 ] || echec "$site/ répond $code au lieu de 303 vers CONNECT"
    grep -qiF "location: $portail" "$entetes" || echec "$site/ ne renvoie pas vers $portail"
    ok "$site/ renvoie vers $portail"
    code="$("${curl_strict[@]}" -o /dev/null -w '%{http_code}' "$site/connect/entry.php")" || echec "entrée injoignable"
    [ "$code" = 403 ] || echec "$site/connect/entry.php répond $code sans ticket (403 attendu)"
    ok "entrée sans ticket refusée (403)"
    # Pas de sonde de santé : l'API sans session répond 401 si le stockage est configuré, 503 sinon.
    code="$("${curl_strict[@]}" -o /dev/null -w '%{http_code}' "$site/api/session")" || echec "API injoignable"
    [ "$code" = 401 ] || echec "$site/api/session répond $code sans session (401 attendu ; 503 : stockage non configuré)"
    ok "API : stockage configuré, accès anonyme refusé (401)"
    ;;
  *) echo "Application inconnue : $application" >&2; exit 2 ;;
esac
