#!/usr/bin/env bash
# Publication rsync d'une application AVEREO sur O2Switch (CONNECT, Rapport, Coupe, Passeport Immo,
# Thermo, Drone, Recherche, Projet, Vision).
#
#   publier.sh sauvegarder <application> <identifiant> <distant>
#       copie l'état en ligne dans ~/private/sauvegardes-livraison/<site>/<identifiant>/, SUR LE
#       SERVEUR, hors racine web. Rien n'est rapatrié : le dépôt est public, les artefacts aussi.
#   publier.sh restaurer <application> <numéro-de-lancement> <distant>
#       republie, sur le serveur, la sauvegarde prise par ce lancement (retour arrière)
#   publier.sh simuler <application> <paquet> <distant>
#       liste ce que la publication supprimerait et les lignes de .htaccess (et de .user.ini quand
#       l'application le publie) du serveur qu'elle retirerait ; code 3 si l'un n'est pas autorisé
#       (AUTORISER_SUPPRESSIONS=true, AUTORISER_REMPLACEMENTS=true, après relecture). Les adresses IP
#       sont masquées.
#   publier.sh publier <application> <paquet> <distant>
#       publie le paquet ; les fichiers modifiés sont mis en place ensemble à la fin (--delay-updates)
#   publier.sh empreinte <paquet>
#       empreinte SHA-256 déterministe du paquet (noms triés et contenus)
#
# <distant> : « utilisateur@hôte:chemin/ » (SSH, avec RSYNC_RSH) ou un chemin local (essais).
# Le chemin distant est la racine du site : le dossier parent de public/ pour CONNECT et Passeport
# Immo, la racine web pour les autres. Les fichiers propres au serveur ne sont jamais supprimés
# ni remplacés : .well-known/ (Let's Encrypt), cgi-bin/ (cPanel), .user.ini, php.ini, et error_log à
# tous les niveaux. Exception : Passeport Immo livre son propre .user.ini (limites d'envoi).
# Projet : developpements/ (cockpit installé à part en préproduction) n'est jamais touché.

set -euo pipefail
export LC_ALL=C

erreur() { printf 'ERREUR : %s\n' "$*" >&2; exit 1; }

# Dossiers publiés et droits, par application : « dossier-du-paquet|chemin-distant|droits ».
plan() {
  case "$1" in
    connect)
      printf '%s\n' \
        'public|public/|D755,F644' \
        'src|src/|D750,F640' \
        'bin|bin/|D750,F640' \
        'database|database/|D750,F640'
      ;;
    rapport|coupe|thermo|drone|recherche|projet|vision) printf '%s\n' 'racine||D755,F644' ;;
    # outils/ : scripts de migration en ligne de commande, hors racine web.
    passeport-immo) printf '%s\n' 'public|public/|D755,F644' 'outils|outils/|D750,F640' ;;
    *) erreur "application inconnue : $1" ;;
  esac
}

# error_log sans « / » initial : le journal PHP est créé par le serveur dans chaque dossier où une
# erreur survient (constat : connect/error_log en préproduction Coupe, 01/12/2026).
EXCLUSIONS=(--exclude=/.well-known/ --exclude=/cgi-bin/ --exclude=/.user.ini --exclude=/php.ini --exclude=error_log)

# Les journaux GitHub d'un dépôt public sont lisibles par tous : aucune adresse IP n'y figure.
masquer() { sed -E 's/([0-9]{1,3}\\?[._-]){3}[0-9]{1,3}/<IP>/g'; }

empreinte() {
  local paquet="$1"
  [ -d "$paquet" ] || erreur "paquet introuvable : $paquet"
  ( cd "$paquet" && find . -type f -print0 | sort -z | xargs -0 -r sha256sum ) | sha256sum | cut -c1-64
}

mode="${1:-}"
[ "$mode" = empreinte ] && { empreinte "${2:?paquet}"; exit 0; }
case "$mode" in sauvegarder|restaurer|simuler|publier) ;; *) sed -n '2,21p' "$0"; exit 2 ;; esac
application="${2:?application}"; argument="${3:?paquet ou identifiant}"; distant="${4:?distant}"
case "$distant" in */) ;; *) distant="$distant/" ;; esac
plan "$application" >/dev/null
rsync_base=(rsync -rlt)
if [ "$application" = passeport-immo ]; then
  EXCLUSIONS=(--exclude=/.well-known/ --exclude=/cgi-bin/ --exclude=/php.ini --exclude=error_log)
fi
if [ "$application" = projet ]; then EXCLUSIONS+=(--exclude=/developpements/); fi

# Exécute sur la cible le script lu sur l'entrée standard. Les arguments sont limités à des
# caractères sûrs, car SSH les réassemble en une ligne de commande.
sur_cible() {
  local a
  for a in "$@"; do [[ "$a" =~ ^[A-Za-z0-9._/-]+$ ]] || erreur "argument refusé : $a"; done
  if [[ "$distant" == *:* ]]; then
    # shellcheck disable=SC2086
    ${RSYNC_RSH:?RSYNC_RSH requis} "${distant%%:*}" bash -s -- "$@"
  else
    bash -s -- "$@"
  fi
}

# Début commun des scripts exécutés sur le serveur. Pas de substitution de processus « <(…) » :
# CloudLinux (O2Switch) ne fournit pas /dev/fd.
prologue() {
  printf '%s\n' 'set -euo pipefail' 'umask 077' 'export LC_ALL=C'
  declare -f erreur plan
  declare -p EXCLUSIONS
  cat <<'DISTANT'
application="$1"; identifiant="$2"; site="${3%/}"
case "$site" in /*) ;; *) site="$HOME/$site" ;; esac
[ -d "$site" ] || erreur "racine du site absente : $site"
depot="$HOME/private/sauvegardes-livraison"
racine="$depot/$(basename "$site")"
DISTANT
}

case "$mode" in
  sauvegarder)
    [[ "$argument" =~ ^[0-9]+-[0-9]+$ ]] || erreur "identifiant de sauvegarde invalide : $argument"
    chemin_distant="${distant#*:}"
    { prologue; cat <<'DISTANT'; } | sur_cible "$application" "$argument" "$chemin_distant"
copie="$racine/$identifiant"
[ -e "$copie" ] && erreur "la sauvegarde $identifiant existe déjà"
mkdir -p "$copie"; chmod 700 "$depot" "$racine" "$copie"
parties="$(plan "$application")"
while IFS='|' read -r nom chemin droits; do
  mkdir -p "$copie/$nom"
  if [ -d "$site/$chemin" ]; then
    rsync -rlt "${EXCLUSIONS[@]}" "$site/$chemin" "$copie/$nom/"
  else
    : > "$copie/$nom.absent"
  fi
done <<< "$parties"
date -u +%Y-%m-%dT%H:%M:%SZ > "$copie/COMPLETE"
# Dix sauvegardes conservées par site ; seules les copies créées par la chaîne sont retirées.
ls -1t "$racine" | sed -n '11,$p' | while read -r ancienne; do
  if [[ "$ancienne" =~ ^[0-9]+-[0-9]+$ ]]; then rm -rf -- "$racine/$ancienne"; fi
done
echo "Sauvegarde sur le serveur : ~/private/sauvegardes-livraison/$(basename "$site")/$identifiant ($(find "$copie" -type f | wc -l) fichiers)"
DISTANT
    ;;
  restaurer)
    [[ "$argument" =~ ^[0-9]+$ ]] || erreur "numéro de lancement invalide : $argument"
    chemin_distant="${distant#*:}"
    { prologue; cat <<'DISTANT'; } | sur_cible "$application" "$argument" "$chemin_distant"
# Première tentative du lancement : l'état d'avant toute publication de ce lancement.
source=""
for essai in $(seq 1 50); do
  if [ -f "$racine/$identifiant-$essai/COMPLETE" ]; then source="$racine/$identifiant-$essai"; break; fi
done
[ -n "$source" ] || erreur "aucune sauvegarde complète du lancement $identifiant pour ce site"
parties="$(plan "$application")"
while IFS='|' read -r nom chemin droits; do
  # Un dossier absent ou vide à la sauvegarde n'est jamais utilisé pour effacer le site.
  if [ -e "$source/$nom.absent" ] || [ -z "$(find "$source/$nom" -type f -print -quit)" ]; then
    echo "Ignoré (absent à la sauvegarde) : $nom/"; continue
  fi
  rsync -rlt --delete-delay --delay-updates --chmod="$droits" "${EXCLUSIONS[@]}" "$source/$nom/" "$site/$chemin"
  echo "Restauré : $nom/"
done <<< "$parties"
echo "Retour arrière terminé depuis la sauvegarde $(basename "$source")"
DISTANT
    ;;
  simuler)
    travail="$(mktemp -d)"; trap 'rm -rf "$travail"' EXIT
    total=0; bloquantes=0; remplacements=0
    normaliser() { tr -d '\r' < "$1" | sed -E 's/^[[:space:]]+//; s/[[:space:]]+$//' | { grep -vE '^(#|;|$)' || true; }; }
    plan "$application" > "$travail/plan.txt"
    while IFS='|' read -r nom chemin droits; do
      [ -d "$argument/$nom" ] || erreur "paquet incomplet : $nom/ absent"
      "${rsync_base[@]}" -n -i --delete "${EXCLUSIONS[@]}" "$argument/$nom/" "$distant$chemin" > "$travail/essai.txt" < /dev/null
      while IFS= read -r ligne; do
        case "$ligne" in '*deleting '*) ;; *) continue ;; esac
        fichier="${ligne#\*deleting }"; fichier="${fichier#"${fichier%%[![:space:]]*}"}"
        total=$((total + 1))
        affiche="$(printf '%s%s' "$chemin" "$fichier" | masquer)"
        case "/$fichier" in
          */assets/*) printf '  suppression attendue : %s\n' "$affiche" ;;
          *) bloquantes=$((bloquantes + 1)); printf '  SUPPRESSION À VALIDER : %s\n' "$affiche" ;;
        esac
      done < "$travail/essai.txt"

      # .htaccess : des protections ajoutées à la main sur le serveur ne doivent pas disparaître
      # sans relecture (constat CONNECT préproduction, 05/12/2026). Même règle pour .user.ini quand
      # il est publié (les exclusions l'écartent pour les autres applications).
      mkdir -p "$travail/$nom"
      if ! "${rsync_base[@]}" --prune-empty-dirs "${EXCLUSIONS[@]}" --include='*/' --include='.htaccess' --include='.user.ini' --exclude='*' \
           "$distant$chemin" "$travail/$nom/" 2>"$travail/erreur.txt" < /dev/null; then
        if ! grep -qiE 'No such file|change_dir' "$travail/erreur.txt"; then
          masquer < "$travail/erreur.txt" >&2; erreur "lecture des .htaccess de $nom/ impossible"
        fi
      fi
      find "$travail/$nom" -type f \( -name .htaccess -o -name .user.ini \) | sort > "$travail/liste.txt"
      while IFS= read -r enligne; do
        relatif="${enligne#"$travail/$nom/"}"
        normaliser "$enligne" > "$travail/serveur.txt"
        if [ -f "$argument/$nom/$relatif" ]; then normaliser "$argument/$nom/$relatif" > "$travail/paquet.txt"; else : > "$travail/paquet.txt"; fi
        grep -Fxv -f "$travail/paquet.txt" "$travail/serveur.txt" > "$travail/pertes.txt" || true
        if [ -s "$travail/pertes.txt" ]; then
          remplacements=$((remplacements + 1))
          # Noms de réglages seulement : le journal est public, les valeurs de .user.ini n'y vont pas.
          directives="$(awk '{sub(/=.*/, "", $1); print $1}' "$travail/pertes.txt" | sort -u | tr '\n' ' ')"
          printf '  REMPLACEMENT À VALIDER : %s%s : %s ligne(s) du serveur absentes du paquet (%s)\n' \
            "$chemin" "$relatif" "$(grep -c . "$travail/pertes.txt")" "${directives% }" | masquer
        fi
      done < "$travail/liste.txt"
    done < "$travail/plan.txt"
    printf 'Suppressions prévues : %s (dont %s hors assets/)\n' "$total" "$bloquantes"
    printf 'Fichiers de réglage (.htaccess, .user.ini) perdant des lignes du serveur : %s\n' "$remplacements"
    refus=""
    if [ "$bloquantes" -gt 0 ] && [ "${AUTORISER_SUPPRESSIONS:-false}" != true ]; then refus="autoriser_suppressions=true"; fi
    if [ "$remplacements" -gt 0 ] && [ "${AUTORISER_REMPLACEMENTS:-false}" != true ]; then refus="$refus${refus:+ et }autoriser_remplacements=true"; fi
    if [ -n "$refus" ]; then
      echo "Publication refusée : comparer sur le serveur les fichiers ci-dessus, puis relancer avec $refus." >&2
      exit 3
    fi
    ;;
  publier)
    plan "$application" | while IFS='|' read -r nom chemin droits; do
      [ -d "$argument/$nom" ] || erreur "paquet incomplet : $nom/ absent"
      # --delete-delay : les anciens fichiers ne disparaissent qu'une fois les nouveaux en place.
      "${rsync_base[@]}" --delete-delay --delay-updates --chmod="$droits" "${EXCLUSIONS[@]}" \
        "$argument/$nom/" "$distant$chemin" < /dev/null
      printf 'Publié : %s -> %s\n' "$nom/" "${chemin:-./}"
    done
    ;;
esac
