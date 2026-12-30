---
project: avereo-app-rapport
document_type: functional-contract
title: Sauvegarde et reprise du brouillon local — correctif APP11-03
status: active
version: git
created: 2026-12-12
updated: 2026-12-12
owner: jpdandin
tags: [rapport, app11-03, brouillon, sauvegarde, reprise, revue-locale]
---

# Sauvegarde et reprise du brouillon local

## État et périmètre

Correctif local **Rapport 2.0.2**, autorisé par le responsable le 12 décembre après le [diagnostic APP11-03](diagnostic-reprise-quota.md). La branche `fix/rapport-brouillon-reprise` conserve le checkout existant et reprend `main` observé à `527880be5481f88293bc58ba3c24968a6747ccca`. Revue humaine locale à faire ; aucun déploiement, droit, base serveur ou dossier réel de Philippe modifié. La nouvelle version prépare un candidat, pas une livraison.

Le suivi canonique est `rapportV2Technique20261124.app11DraftFix20261212` dans le [suivi de chantier](<C:/Users/examg/OneDrive/Documents/AVEREO_2/preprod-acces-local/outillage/acces-preproduction/suivi-chantier.json>). Le bloc du diagnostic, les anciennes autorisations et réserves restent historiques. Ce correctif traite les mécanismes reproduits ; il n'attribue pas la cause de l'incident réel.

## Comportement attendu

| Situation | Comportement |
| --- | --- |
| Enregistrement ou lecture lente | Attente visible avec indicateur indéterminé, jusqu'au résultat réel. Aucun échec ou repli déclenché par le seul délai de 800 ms. |
| Écriture principale confirmée | « Brouillon enregistré sur cet appareil », pour la version concernée. Les nouvelles saisies sont distinguées d'une ancienne version confirmée. |
| Écriture principale réellement refusée | Une seule écriture de secours ; si elle réussit, message explicite de copie de secours. |
| Tous les stockages refusent l'écriture | Erreur visible, dossier maintenu à l'écran, export JSON conseillé et action de nouvel essai. Import non confirmé ; anciennes copies non effacées. |
| Une lecture échoue | Les autres emplacements sont examinés indépendamment. Une copie récupérable reste accessible avec avertissement de lecture partielle. |
| Lecture non vérifiable | Message d'erreur explicite et « Vérifier de nouveau le brouillon ». L'absence de réponse n'est pas assimilée à la disparition des données. |
| Nouvelle copie chargée pendant d'anciennes sauvegardes | Écritures sérialisées ; anciens travaux en attente ou arrivant tardivement écartés. Le changement de dossier est appliqué après confirmation de sa persistance. |

Dans les deux parcours, l'état du brouillon est affiché dans la barre des commandes en bas de l'écran. Il reste visible après défilement. Les messages statiques de mode hors ligne/préversion ne prétendent plus que l'enregistrement a déjà réussi. La confirmation d'une sauvegarde en ligne et un éventuel échec local restent distincts.

## Conservation et compatibilité

[draftStorage.js](../frontend/src/draftStorage.js) réutilise la base IndexedDB et `idb-keyval` installés. Les clés `avereo-rapport-draft-v2` et `draftReport`, dans IndexedDB et dans `localStorage`, restent lisibles. Chaque copie est normalisée séparément ; une copie mal formée ne masque pas une autre copie valide. Le choix reste celui de l'horodatage `updatedAt` le plus récent parmi les copies lisibles.

Les nouvelles sauvegardes mettent à jour **une seule clé active**, `avereo-rapport-draft-v2`, dans IndexedDB, ou dans `localStorage` après un refus réel du premier. Pas de double copie du dossier complet, de purge, de suppression de clé ni de migration automatique. Les anciennes copies de secours ne sont pas rafraîchies ni supprimées. Le remplacement explicite du dossier actif met à jour cette clé après écriture confirmée ; il ne constitue pas un archivage illimité de toutes ses révisions. L'export préalable proposé à l'utilisateur reste nécessaire s'il veut garder chaque dossier.

Une file d'écriture et un identifiant de contexte éphémère empêchent les anciennes sauvegardes d'une même session d'application de prendre le relais après un nouvel import. Ces informations restent hors JSON/SQL. Aucun champ métier ajouté, aucune réduction ou recompression d'image, aucun retrait de texte, de plan, d'annotation ou de métadonnée. La protection de fermeture tient aussi compte des écritures locales encore en cours ; un travail devenu obsolète ne déclenche pas une fausse alerte de sauvegarde.

Le bouton « Nouveau rapport » en présence d'un brouillon attend désormais l'enregistrement du nouveau dossier avant de changer d'écran. Il n'efface plus toutes les clés au préalable. La confirmation décrit le remplacement de la copie active et propose toujours son export.

## Vérifications techniques

- **314 tests Rapport réussis**, dont 12 tests spécifiques de stockage : attente réelle, refus/quota, conservation, lecture partielle et reprise, normalisation isolée, sérialisation des écritures et protection lors du remplacement de dossier. Contrôle du contrat de volume inclus dans `npm test`.
- **Huit scénarios navigateur aboutis** avec Chrome réel sur profils neufs : import de 90 Mo avec écriture retardée, lecture retardée sans rechargement, quota plein avec quatre anciennes copies intactes, nouvel essai d'import, lecture partielle puis nouvel essai, secours en une seule clé, Analyse globale et Rapport Technique au format mobile 390 × 844 avec état visible et confirmation de fermeture.
- Le grand JSON généré contient 14 observations, 28 photos et leurs versions préparées, 12 plans et les associations. Contenu normalisé sauvegardé **et relu** identique par SHA-256 hors seul horodatage renouvelé : `b04cb885d03fd6dd3b941151e6f7af789210425471c2fb37d82a9828f3f908a4`. Les trois emplacements historiques déjà remplis restent identiques lors d'une nouvelle écriture principale.
- Builds locaux réussis ; l'avertissement de taille des blocs JavaScript Vite reste présent. Aucun nouveau découpage ou changement de dépendances dans ce correctif.
- Aucun appel à une API applicative pendant ces scénarios ; aucun ancien profil de navigateur ou fichier réel utilisé. Les délais et refus du banc d'essai sont explicitement simulés ; le quota de secours et la persistance IndexedDB sont ceux du navigateur.

Le premier passage mobile a rencontré la section « Mission et coordonnées » repliée ; le scénario a été ajusté pour l'ouvrir par sa commande native. Un passage complémentaire a échoué avant l'application pendant l'initialisation IndexedDB d'un profil temporaire dans un chemin long. La qualification finale utilise des profils neufs sous un chemin court, sans supprimer les précédents. Ces traces restent conservées ; elles ne sont pas présentées comme des erreurs corrigées dans le produit.

[Résultat final des huit scénarios et empreintes des sources](<C:/Users/examg/OneDrive/Documents/AVEREO_2/preprod-acces-local/outillage/acces-preproduction/archives/rapport-app11-brouillon-correctif-20261212/recette-navigateur-finale.json>) ; [tests](<C:/Users/examg/OneDrive/Documents/AVEREO_2/preprod-acces-local/outillage/acces-preproduction/archives/rapport-app11-brouillon-correctif-20261212/tests-rapport-final.txt>) ; [build](<C:/Users/examg/OneDrive/Documents/AVEREO_2/preprod-acces-local/outillage/acces-preproduction/archives/rapport-app11-brouillon-correctif-20261212/build-rapport-final.txt>).

## Revue locale humaine

Une fenêtre Chrome de revue est préparée avec **un profil neuf**, un dossier fictif et les sauvegardes serveur désactivées. Son [reçu local](<C:/Users/examg/OneDrive/Documents/AVEREO_2/preprod-acces-local/outillage/acces-preproduction/archives/rapport-app11-brouillon-correctif-20261212/revue-locale-active.json>) indique l'adresse effective et le candidat. Cette fenêtre sert à la revue ; ne pas y connecter un compte ou importer un dossier réel. Les opérations sont volontairement ralenties de 1,5 seconde pour voir les états, sans provoquer de refus artificiel.

1. Dans la page « Revue locale du correctif de brouillon », télécharger les trois copies fictives proposées. Ouvrir Rapport puis cliquer **Reprendre** lorsque la lecture est terminée.
2. En Analyse globale, déplier **Mission et coordonnées**, modifier la référence du dossier. Vérifier « Enregistrement du brouillon en cours… », puis « Brouillon enregistré sur cet appareil ». Faire défiler : l'état doit rester visible en bas.
3. Recharger la page. Attendre la lecture ; vérifier que **Reprendre** devient disponible sans nouveau rechargement, puis retrouver la référence modifiée.
4. Depuis **Mon compte → Mes projets**, revenir à l'accueil. Charger la **copie fictive Rapport Technique** : confirmer son inventaire, puis modifier la référence dans **Mission**. Refaire le contrôle de sauvegarde, de défilement et de reprise. Les trois étapes restent Mission → Constats → Rapport.
5. Revenir à l'accueil et charger le **dossier volumineux fictif de 90 Mo**. La confirmation doit annoncer **14 observations, 28 photos, 12 plans**. Pendant le chargement, l'interface doit rester en cours sans message de quota lié au seul délai. Après succès, revenir à l'accueil/recharger puis reprendre ce dossier.
6. Après une modification sans copie JSON confirmée, tenter de recharger/fermer : le navigateur doit prévenir. **Annuler** pour rester dans le dossier. Enregistrer une copie JSON locale, vérifier sa présence, puis confirmer **J'ai récupéré la copie JSON**. Le contrôle automatisé couvre l'avertissement ; la récupération réelle de votre fichier se vérifie humainement.
7. Donner séparément le résultat d'Analyse globale, de Technique, du volume et de la fermeture. Une réussite ne vaut ni validation Word ni accord de déploiement.

Le téléphone Android physique n'a pas été utilisé dans cette qualification locale. Le format mobile est simulé dans Chrome ; une future recette Android/PWA sur candidat installé reste distincte. La relecture des Word, leur pagination et le dossier réel ne font pas partie de cette revue de brouillon.

Pour relancer cette revue après fermeture, exécuter avec Node le [lanceur local](<C:/Users/examg/OneDrive/Documents/AVEREO_2/preprod-acces-local/outillage/acces-preproduction/archives/rapport-app11-brouillon-correctif-20261212/revue-locale.mjs>). Il crée un nouveau profil et un nouveau port ; il ne réutilise ni n'efface les précédents. Fermer complètement la fenêtre de revue arrête ce serveur local.

## Phases et réserves

| Phase | État |
| --- | --- |
| Cadrage | Correctif autorisé, diagnostic et critères conservés. |
| Développement local | Correctif développé, contrôles et revue fictive préparés ; décision humaine attendue. |
| Préproduction | Non engagée pour ce candidat ; aucun déploiement autorisé par cette demande. |
| Mise en production | Non engagée pour ce candidat ; anciens accords limités à leurs versions et effets. |

Restent à qualifier : incident réel de Philippe, navigateur/OS et taille réels, mémoire Android/PWA, capacité générale de 100 Mo, édition concurrente depuis plusieurs onglets/anciens clients et recettes antérieures. Le correctif ne crée pas de verrou entre navigateurs, n'augmente aucun quota et ne garantit pas une durée de sauvegarde. R12-18 n'est pas clos.

Word expert/client exacts → relecture/corrections → validation → conversion manuelle du Word client approuvé → contrôle PDF → publication distincte demeure inchangé ; auteur possible, second expert facultatif. Aucun Word généré/modifié ni validation créée dans ce lot.
