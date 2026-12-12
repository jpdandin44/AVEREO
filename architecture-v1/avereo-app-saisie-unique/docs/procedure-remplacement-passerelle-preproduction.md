---
project: avereo-app-saisie-unique
document_type: procedure
title: Procédure de remplacement de la passerelle CONNECT de UNI en préproduction
status: active
version: git
created: 2026-12-12
updated: 2026-12-12
owner: jpdandin
tags: [avereo, uni, preproduction, connect, securite]
---

# Remplacement de la passerelle CONNECT de UNI en préproduction

**Sans objet : le remplacement avait déjà été fait le 30 novembre 2026** ([reçu des livraisons](../../avereo-platform/docs/livraisons-20261127-20261204.md)). La procédure a été
rédigée le 12 décembre sans ce reçu et sans lire le fichier sur la cible. Elle n'a modifié aucun fichier ; la lecture du
12 décembre est au §8. Les §1 à §7 restent comme référence pour un futur remplacement.

## 1. Objet et périmètre

Remplacer le seul fichier `~/uni-preprod.avereo.fr/private/gate.php` par la passerelle corrigée par la PR #224 (un ticket
de lancement n'est plus accepté comme cookie de session ; constat A1 de l'[audit](02-etat-des-lieux-audit.md)).

Non modifiés : `private/app.html`, `public/`, `~/.avereo/uni-preprod/config.php`, le secret, le répertoire de nonces,
CONNECT et son catalogue. Hors périmètre : la production et les autres applications dont la passerelle a changé.

Effets attendus :

- les tickets émis par CONNECT restent acceptés : CONNECT n'a pas à changer ;
- les sessions UNI ouvertes avec l'ancien fichier sont refusées : l'utilisateur repasse par CONNECT, sans nouvelle
  authentification si sa session CONNECT est encore ouverte ;
- les dossiers du navigateur ne sont pas touchés.

## 2. Essai local

Le 12 décembre 2026, avec les trois entrées PHP de UNI (`index.php`, `connect/entry.php`, `connect/logout.php`), PHP 8.4,
un secret fictif et un serveur local :

| Parcours | Ancienne passerelle (`171f711`) | Nouvelle (`main`) |
|---|---|---|
| Accès sans cookie | 303 vers CONNECT | 303 vers CONNECT |
| Échange d'un ticket puis accès | application servie | application servie |
| Ticket rejoué | 403 | 403 |
| **Ticket placé comme cookie** | **application servie** | **refusé (303 vers CONNECT)** |
| Cookie présenté comme ticket | 403 | 403 |
| Cookie posé par l'ancienne passerelle | sans objet | refusé (303 vers CONNECT) |
| Déconnexion | cookie effacé | cookie effacé |

Cet essai ne remplace pas la vérification sur la cible (configuration, version de PHP et droits réels).

## 3. Fichiers et empreintes

| Fichier | Taille | SHA-256 |
|---|---|---|
| Candidat `gate_nouveau` (`connect-gate.php` de `main`, dernier changement `e2c81bb`) | 11 523 octets | `e57a86c94c932b4b098c969fa829d4d71e03cb5659d4acda49721f39d3819b90` |
| Relevé du 21 novembre, remplacé depuis le 30 novembre | 11 231 octets | `895abf0230651dcc43e43acb691ac3aef4449e6b47b53824f2a495d9ad8c99d7` |

L'empreinte attendue de l'installé est celle du fichier de `171f711` suivi d'un saut de ligne : cela explique l'octet
d'écart relevé (constat A12). Le [plan d'installation](plan-installation-preproduction.md) note `…b58824…` à la place de
`…b53824…`, probablement une erreur de recopie. **Si l'empreinte lue sur la cible diffère de la valeur ci-dessus,
s'arrêter** et comparer le contenu avant de continuer.

Le candidat est extrait tel quel du dépôt (fins de ligne LF) :

```sh
git show origin/main:architecture-v1/avereo-platform/shared/connect-gate.php > gate_nouveau
```

Ne pas déposer la copie de travail Windows du fichier (fins de ligne CRLF, empreinte différente). Si `main` a modifié la
passerelle depuis `e2c81bb`, recalculer l'empreinte et redemander l'accord.

## 4. Accords et accès

1. Accord exact du responsable : « installer `gate.php` d'empreinte `e57a86c9…9b90` sur `uni-preprod.avereo.fr` ».
2. Accès au Terminal cPanel et au gestionnaire de fichiers, ouverts par le responsable.
3. Dépôt de `gate_nouveau` dans le dossier `private` de la cible.

## 5. Remplacement

```sh
cd ~/uni-preprod.avereo.fr/private
sha256sum gate.php                      # attendu : 895abf02…99d7, sinon arrêter
cp -p gate.php gate_php_avant_20261212  # sauvegarde, même dossier privé
# déposer gate_nouveau dans ce dossier
sha256sum gate_nouveau                  # attendu : e57a86c9…9b90
php -l gate_nouveau                     # aucune erreur de syntaxe
chmod --reference=gate.php gate_nouveau
mv -f gate_nouveau gate.php
sha256sum gate.php                      # attendu : e57a86c9…9b90
```

Si le terminal est piloté depuis le navigateur intégré, les touches point et barre oblique ne passent pas : remplacer le
point par `?` et changer de dossier un niveau à la fois.

## 6. Vérification

| Contrôle | Attendu | Qui |
|---|---|---|
| `https://uni-preprod.avereo.fr/` sans session | 303 vers CONNECT | requête anonyme |
| `connect/entry.php` sans ticket | 403 | requête anonyme |
| Ouverture depuis la tuile CONNECT (R2) | UNI s'affiche, dossiers présents | responsable |
| Déconnexion UNI (R6) | retour à CONNECT | responsable |
| Cookie `AVEREO_UNI_GATE` (outils de développement) | la première partie, décodée en base64url, contient `"kind":"gate"` | responsable |
| Ticket placé comme cookie dans une fenêtre privée, dans les 5 minutes (facultatif) | renvoi vers CONNECT | responsable |

Ne jamais coller un ticket ou un cookie dans une conversation, une PR ou une capture.

## 7. Retour arrière

```sh
cd ~/uni-preprod.avereo.fr/private
mv -f gate_php_avant_20261212 gate.php
sha256sum gate.php                      # doit redonner 895abf02…99d7
```

À utiliser si UNI répond en erreur ou si l'ouverture depuis CONNECT échoue. **Le retour arrière remet le défaut A1.**
Conserver la sauvegarde jusqu'à la fin de la vérification ; la supprimer seulement après accord.

## 8. Reçu

Lecture du 12 décembre 2026, avec l'accord du responsable d'installer l'empreinte `e57a86c9…9b90` :

| Contrôle | Résultat |
|---|---|
| `sha256sum private/gate.php` | `e57a86c94c932b4b098c969fa829d4d71e03cb5659d4acda49721f39d3819b90` (11 523 octets, daté du 30 novembre) |
| Remplacement | aucun : le fichier installé est déjà le candidat |
| Droits de `private/gate.php` | passés de `666` à `644` avec l'accord du responsable ; empreinte relue inchangée |
| `/` sans session | 303 vers CONNECT |
| `connect/entry.php` sans ticket | 403 |
| `private/app.html`, `private/gate.php` | 404 |
| Ouverture depuis CONNECT (R2), déconnexion (R6), contenu du cookie | non refaits le 12 décembre ; ouverture connectée consignée le 30 novembre |

## 9. Limites

- Les §2 à §4 décrivent l'état supposé avant la lecture du §8.
- Les cibles des autres applications modifiées par la PR #224 ne sont pas couvertes par cette procédure.
