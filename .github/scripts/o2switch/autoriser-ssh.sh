#!/usr/bin/env bash
# Autorisation SSH temporaire du runner chez O2Switch, par jeton d'API cPanel (compatible avec la
# double authentification ; le mot de passe est refusé en HTTP 401 depuis son activation).
# Usage : autoriser-ssh.sh add|remove
# Reprise du script éprouvé de Vision (architecture-v1/avereo-app-vision/deploiement/autoriser-ssh.sh) :
# port 22, connexion entrante.
set -euo pipefail
action="${1:-}"
: "${CPANEL_USERNAME:?}" "${CPANEL_SERVER:?}" "${CPANEL_API_TOKEN:?}" "${RUNNER_IPV4:?}"
port="${O2SWITCH_PORT:-22}"
[[ "$RUNNER_IPV4" =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}$ ]] || { echo "Adresse du runner invalide." >&2; exit 1; }
[[ "$port" =~ ^[0-9]+$ ]] || { echo "Port SSH invalide." >&2; exit 1; }

appel() { # appel <fonction> <paramètres> -> code de sortie 0 si status = 1
  local reponse
  reponse="$(curl -sS -m 45 -H "Authorization: cpanel ${CPANEL_USERNAME}:${CPANEL_API_TOKEN}" \
    "https://${CPANEL_SERVER}:2083/execute/SshWhitelist/$1?$2")"
  python3 - "$1" "$reponse" <<'PY'
import json, sys
fonction, brut = sys.argv[1], sys.argv[2]
try:
    data = json.loads(brut)
except ValueError:
    print(f"SshWhitelist/{fonction} : réponse illisible.", file=sys.stderr); sys.exit(1)
resultat = data.get("result") if isinstance(data.get("result"), dict) else data
if resultat.get("status") in (1, "1", True):
    sys.exit(0)
details = "; ".join(str(e) for e in (resultat.get("errors") or resultat.get("messages") or [])) or "sans détail"
absent = fonction == "remove" and any(m in details.lower() for m in ("n'existe pas", "does not exist", "not exist"))
print(("Déjà absente : " if absent else f"SshWhitelist/{fonction} refusé : ") + details, file=sys.stderr)
sys.exit(0 if absent else 1)
PY
}

# Liste pleine (O2Switch limite à 5 adresses). Le dépôt est public, ses journaux aussi : aucune
# adresse lue dans la liste n'est affichée.
api_github() { # api_github <url>
  curl -fsS -m 30 -H "Authorization: Bearer ${GH_TOKEN}" -H "Accept: application/vnd.github+json" "$1"
}

autres_livraisons() { # nombre d'autres lancements de livraison en cours ; échoue si inconnu
  [ -n "${GH_TOKEN:-}" ] && [ -n "${GITHUB_REPOSITORY:-}" ] && [ -n "${GITHUB_RUN_ID:-}" ] || return 1
  local reponse
  reponse="$(api_github "https://api.github.com/repos/${GITHUB_REPOSITORY}/actions/runs?status=in_progress&per_page=100")" || return 1
  # Réponses GitHub lues sur l'entrée standard : trop longues pour un argument de commande.
  python3 -c '
import json, sys
runs = json.load(sys.stdin)["workflow_runs"]
print(sum(1 for r in runs
          if str(r["id"]) != sys.argv[1] and r.get("path", "").startswith(".github/workflows/deploy-")))
' "$GITHUB_RUN_ID" <<< "$reponse"
}

retirer_restes() { # retire les adresses de runners GitHub de la liste ; affiche leur nombre
  local plages liste adresses adresse p sens n=0
  plages="$(api_github https://api.github.com/meta)" || return 1
  liste="$(curl -sS -m 45 -H "Authorization: cpanel ${CPANEL_USERNAME}:${CPANEL_API_TOKEN}" \
    "https://${CPANEL_SERVER}:2083/execute/SshWhitelist/list")" || return 1
  adresses="$(python3 -c '
import ipaddress, json, re, sys
plages = [ipaddress.ip_network(p) for p in json.load(sys.stdin)["actions"] if ":" not in p]
vues = set()
for texte in re.findall(r"(?<![\d.])(?:\d{1,3}\.){3}\d{1,3}(?![\d.])", sys.argv[1]):
    try:
        ip = ipaddress.ip_address(texte)
    except ValueError:
        continue
    if texte != sys.argv[2] and any(ip in p for p in plages):
        vues.add(texte)
print("\n".join(sorted(vues)))
' "$liste" "$RUNNER_IPV4" <<< "$plages")" || return 1
  for adresse in $adresses; do
    # 8888 : port utilisé par les anciens workflows.
    for p in 22 8888; do
      for sens in in out; do
        appel remove "address=${adresse}&port=${p}&direction=${sens}" 2>/dev/null || true
      done
    done
    n=$((n + 1))
  done
  echo "$n"
}

autoriser() {
  local erreur autres retires nettoye=0 debut=$SECONDS
  local pas="${ATTENTE_PAS:-30}" max="${ATTENTE_MAX:-600}"
  while true; do
    if erreur="$(appel add "address=${RUNNER_IPV4}&port=${port}&direction=in" 2>&1)"; then
      return 0
    fi
    case "$erreur" in
      *"limite d'exceptions"*) ;;
      *) printf '%s\n' "$erreur" >&2; return 1 ;;
    esac
    if ! autres="$(autres_livraisons)"; then
      printf '%s\n' "$erreur" >&2
      echo "Liste SSH pleine et livraisons en cours impossibles à vérifier : rien n'a été retiré. Libérer une place dans cPanel > Autorisation SSH, puis relancer." >&2
      return 1
    fi
    if [ "$autres" -gt 0 ]; then
      if [ $((SECONDS - debut)) -ge "$max" ]; then
        echo "Liste SSH toujours pleine après ${max} s, une autre livraison est en cours. Attendre sa fin, puis relancer." >&2
        return 1
      fi
      echo "Liste SSH pleine, autre livraison en cours : nouvel essai dans ${pas} s."
      sleep "$pas"
      continue
    fi
    if [ "$nettoye" = 0 ]; then
      nettoye=1
      retires="$(retirer_restes)" || retires=0
      if [ "$retires" -gt 0 ]; then
        echo "Liste SSH pleine : ${retires} ancienne(s) autorisation(s) de runner GitHub retirée(s)."
        continue
      fi
    fi
    echo "Liste SSH pleine, sans autorisation de runner GitHub à retirer. Supprimer une adresse dans cPanel > Autorisation SSH, puis relancer." >&2
    return 1
  done
}

case "$action" in
  add)
    autoriser
    echo "Autorisation SSH entrante ajoutée pour le runner (port ${port})."
    ;;
  remove)
    # Les deux sens, pour nettoyer aussi une autorisation créée par l'ancien script.
    statut=0
    for sens in in out; do appel remove "address=${RUNNER_IPV4}&port=${port}&direction=${sens}" || statut=1; done
    echo "Autorisation SSH du runner retirée (port ${port})."
    exit "$statut"
    ;;
  *) echo "Usage : autoriser-ssh.sh add|remove" >&2; exit 2 ;;
esac
