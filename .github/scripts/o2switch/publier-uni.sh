#!/usr/bin/env bash
# Exécuté sur le serveur par SSH. Aucun transfert du fichier privé vers le runner.
# Arguments : action, lancement-tentative, commit, empreinte ou lancement antérieur, version, cible.
set -euo pipefail
umask 077
refuser() { echo "UNI : $1" >&2; exit 1; }
action="$1"; id="$2"; commit="$3"; valeur="$4"; version="$5"
[[ "$id" =~ ^[0-9]{1,20}-[0-9]{1,6}$ && "$commit" =~ ^[a-f0-9]{40}$ && "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || refuser 'référence invalide'
home="$(realpath -e "$HOME")"
case "${6:-}" in
  preproduction) domaine=uni-preprod.avereo.fr ;;
  production) domaine=uni.avereo.fr ;;
  *) refuser 'cible invalide' ;;
esac
site="$home/$domaine"
fichier="$site/private/app.html"
depot="$home/private/sauvegardes-livraison/$domaine"

# Tous les chemins sont imposés, sans lien symbolique ni résolution vers une autre cible.
verifier_fichier() {
  [[ -f "$1" && -s "$1" && "$(stat -c %h "$1")" == 1 && "$(realpath -e "$1")" == "$1" ]] || refuser 'fichier absent ou chemin inattendu'
}
empreinte() { sha256sum < "$1" | cut -d' ' -f1; }
verifier_fichier "$fichier"
verifier_fichier "$site/private/gate.php"
verifier_fichier "$site/public/index.php"
[[ "$(realpath -m "$depot")" == "$depot" ]] || refuser 'répertoire de sauvegarde inattendu'
case "$action" in
  publier)
    [[ "$valeur" =~ ^[a-f0-9]{64}$ ]] || refuser 'empreinte invalide'
    if [[ "$6" == production ]]; then
      # Aucun candidat libre en production, uniquement le fichier effectivement installé.
      source="$home/uni-preprod.avereo.fr/private/app.html"
    else
      source="$home/private/candidats-livraison/uni-preprod/$commit/app.html"
    fi
    attendu="$valeur"
    verifier_fichier "$source"
    [[ "$(stat -c %a "$source")" == 600 ]] || refuser 'le candidat doit être privé (600)'
    ;;
  restaurer)
    [[ "$valeur" =~ ^[0-9]{1,20}$ ]] || refuser 'lancement invalide'
    source=''
    for essai in $(seq 1 50); do
      dossier="$depot/$valeur-$essai"
      if [[ -f "$dossier/COMPLETE" ]]; then
        verifier_fichier "$dossier/COMPLETE"
        source="$dossier/app.html"
        attendu="$(cat "$dossier/COMPLETE")"
        break
      fi
    done
    [[ -n "$source" ]] || refuser 'sauvegarde complète absente'
    verifier_fichier "$source"
    ;;
  *) refuser 'opération inconnue' ;;
esac

temporaire="$(mktemp "$site/private/.uni-XXXXXXXX")"
trap 'rm -f -- "$temporaire"' EXIT
cat "$source" > "$temporaire"
[[ "$(empreinte "$temporaire")" == "$attendu" ]] || refuser 'empreinte différente'
if [[ "$action" == publier ]]; then
  grep -Fq 'window.__AVEREO_UNI_TEMPLATES__=' "$temporaire" || refuser 'modèles privés absents'
  # Lire directement la balise générée. Un second grep -q fermait le tube pendant
  # l’écriture de la longue ligne JavaScript qui référence aussi avereo-version.
  motif_version="${version//./\\.}"
  grep -Ex "[[:space:]]*<meta name=\"avereo-version\" content=\"[0-9]{4}\.[0-9]{2}\.[0-9]{2}-V$motif_version\">[[:space:]]*" \
    "$temporaire" >/dev/null || refuser 'version inattendue'
fi
# Le retour arrière est lui-même réversible. Ne jamais écraser une sauvegarde précédente.
mkdir -p "$depot"
mkdir "$depot/$id"
avant="$(empreinte "$fichier")"
cat "$fichier" > "$depot/$id/app.html"
[[ "$(empreinte "$depot/$id/app.html")" == "$avant" ]] || refuser 'copie de retour invalide'
printf '%s\n' "$avant" > "$depot/$id/COMPLETE"
[[ "$(empreinte "$fichier")" == "$avant" ]] || refuser 'modification concurrente'
mv -fT -- "$temporaire" "$fichier"
[[ "$(empreinte "$fichier")" == "$attendu" ]] || refuser 'contrôle après remplacement en échec'
echo 'UNI : sauvegarde privée et empreinte du fichier installé vérifiées.'
