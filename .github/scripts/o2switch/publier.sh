#!/usr/bin/env bash
# Publication rsync d'une application AVEREO sur O2Switch (CONNECT, Rapport, Coupe).
#
#   publier.sh sauvegarder <application> <dossier-local> <distant>
#       copie l'état distant de chaque dossier publié dans <dossier-local> (retour arrière)
#   publier.sh simuler <application> <paquet> <distant>
#       liste ce que la publication supprimerait ; code 3 si des suppressions hors assets/ ne sont
#       pas autorisées (AUTORISER_SUPPRESSIONS=true pour les accepter après relecture)
#   publier.sh publier <application> <paquet> <distant>
#       publie le paquet ; les fichiers modifiés sont mis en place ensemble à la fin (--delay-updates)
#   publier.sh empreinte <paquet>
#       empreinte SHA-256 déterministe du paquet (noms triés et contenus)
#
# <distant> : « utilisateur@hôte:chemin/ » (SSH, avec RSYNC_RSH) ou un chemin local (essais).
# Le chemin distant est la racine du site : le dossier parent de public/ pour CONNECT, la racine
# web pour Rapport et Coupe. Les fichiers propres au serveur ne sont jamais supprimés ni remplacés :
# .well-known/ (Let's Encrypt), cgi-bin/ (cPanel), .user.ini, php.ini, et error_log à tous les niveaux.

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
    rapport|coupe) printf '%s\n' 'racine||D755,F644' ;;
    *) erreur "application inconnue : $1" ;;
  esac
}

# error_log sans « / » initial : le journal PHP est créé par le serveur dans chaque dossier où une
# erreur survient (constat : connect/error_log en préproduction Coupe, 01/12/2026).
EXCLUSIONS=(--exclude=/.well-known/ --exclude=/cgi-bin/ --exclude=/.user.ini --exclude=/php.ini --exclude=error_log)

empreinte() {
  local paquet="$1"
  [ -d "$paquet" ] || erreur "paquet introuvable : $paquet"
  ( cd "$paquet" && find . -type f -print0 | sort -z | xargs -0 -r sha256sum ) | sha256sum | cut -c1-64
}

mode="${1:-}"
[ "$mode" = empreinte ] && { empreinte "${2:?paquet}"; exit 0; }
application="${2:?application}"; local_dir="${3:?dossier local}"; distant="${4:?distant}"
case "$distant" in */) ;; *) distant="$distant/" ;; esac
rsync_base=(rsync -rlt)

case "$mode" in
  sauvegarder)
    mkdir -p "$local_dir"
    while IFS='|' read -r nom chemin droits; do
      mkdir -p "$local_dir/$nom"
      # Un dossier distant absent (première livraison) donne une sauvegarde vide, pas une erreur.
      "${rsync_base[@]}" "${EXCLUSIONS[@]}" "$distant$chemin" "$local_dir/$nom/" 2>"$local_dir/.rsync-$nom.err" \
        || grep -qiE 'No such file|change_dir' "$local_dir/.rsync-$nom.err" \
        || { cat "$local_dir/.rsync-$nom.err" >&2; erreur "sauvegarde de $chemin impossible"; }
      rm -f "$local_dir/.rsync-$nom.err"
    done < <(plan "$application")
    ;;
  simuler)
    total=0; bloquantes=0
    while IFS='|' read -r nom chemin droits; do
      [ -d "$local_dir/$nom" ] || erreur "paquet incomplet : $nom/ absent"
      while IFS= read -r ligne; do
        [ -z "$ligne" ] && continue
        fichier="${ligne#\*deleting }"; fichier="${fichier#"${fichier%%[![:space:]]*}"}"
        total=$((total + 1))
        case "/$fichier" in
          */assets/*) printf '  suppression attendue : %s%s\n' "$chemin" "$fichier" ;;
          *) bloquantes=$((bloquantes + 1)); printf '  SUPPRESSION À VALIDER : %s%s\n' "$chemin" "$fichier" ;;
        esac
      done < <("${rsync_base[@]}" -n -i --delete "${EXCLUSIONS[@]}" "$local_dir/$nom/" "$distant$chemin" | grep '^\*deleting' || true)
    done < <(plan "$application")
    printf 'Suppressions prévues : %s (dont %s hors assets/)\n' "$total" "$bloquantes"
    if [ "$bloquantes" -gt 0 ] && [ "${AUTORISER_SUPPRESSIONS:-false}" != true ]; then
      echo "Publication refusée : relire les suppressions ci-dessus, puis relancer avec autoriser_suppressions=true." >&2
      exit 3
    fi
    ;;
  publier)
    while IFS='|' read -r nom chemin droits; do
      [ -d "$local_dir/$nom" ] || erreur "paquet incomplet : $nom/ absent"
      # --delete-delay : les anciens fichiers ne disparaissent qu'une fois les nouveaux en place.
      "${rsync_base[@]}" --delete-delay --delay-updates --chmod="$droits" "${EXCLUSIONS[@]}" \
        "$local_dir/$nom/" "$distant$chemin"
      printf 'Publié : %s -> %s\n' "$nom/" "${chemin:-./}"
    done < <(plan "$application")
    ;;
  *) sed -n '2,17p' "$0"; exit 2 ;;
esac
