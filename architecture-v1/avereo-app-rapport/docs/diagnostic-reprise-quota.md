---
project: avereo-app-rapport
document_type: diagnostic
title: APP11-03 — Diagnostic de reprise et quota du brouillon local
status: active
version: git
created: 2026-12-12
updated: 2026-12-12
owner: jpdandin
tags: [rapport, app11-03, brouillon, quota, integrite, diagnostic]
---

## Suite autorisée après le diagnostic

Le responsable a ensuite autorisé le développement du [correctif et sa revue locale sur copies fictives](sauvegarde-reprise-brouillon.md). Les constats et états ci-dessous décrivent le diagnostic initial ; ils restent conservés comme preuves historiques, sans attribution de l’incident réel.

# Diagnostic APP11-03 sur copie fictive

## Résultat et portée

**Deux défauts locaux sont reproduits : le message de quota pendant un import et la reprise grisée malgré un brouillon conservé.** Leur mécanisme dépend du délai de 800 ms et du repli vers `localStorage`. Il est reproduit sans connexion à un serveur applicatif. **La cause de l'incident réel de Philippe reste à confirmer** : sa version, son navigateur, le message exact et les traces au moment de l'incident ne sont pas établis par ces essais.

Le responsable autorise le 12 décembre le diagnostic sur une copie de test, sans suppression ni intervention sur son dossier réel. Les essais utilisent exclusivement un dossier généré et des profils Chrome neufs. Aucun JSON, Word ou dossier réel de Philippe n'a été ouvert. Aucune purge, suppression de clé, de base ou de fichier de données n'a été exécutée. Les profils et toutes les copies fictives restent archivés. Aucun correctif applicatif, build de livraison, PR, merge ou déploiement n'est réalisé par ce diagnostic.

Le constat humain initial reste dans la [note Synchros du 11 décembre](<C:/Users/examg/Documents local/Habitologue/Opportunité_Connect/docs/synchros-philippe/suivi-2026-12-11.md#application>), APP11-03, temps relatif 00:24:37–00:30:08. Cette note n'est pas modifiée. Le JSON annoncé à environ 90 Mo n'est ni mesuré ni importé ici ; la reconnexion rapportée ne prouve pas une cause liée à la session.

## Source et environnement éprouvés

- Copie Git existante : `C:/Users/examg/Documents local/avereo-rapport-v2-technique`, branche `feat/rapport-suite-fiabilite`, source `94cf18f891f262489aeba72ecbf9a0063f866552` du candidat PR236. Ce n'est pas une observation actuelle de l'hébergement ni une identification de la version utilisée par Philippe.
- Chrome de test **158.0.8127.108**, moteur réel, profils persistants neufs dans l'archive, serveur Vite lié uniquement à une adresse locale avec port attribué automatiquement.
- Fonctions natives de `App.jsx`, normalisation et composants React existants. Des exports de diagnostic sont ajoutés uniquement en mémoire par Vite ; aucun fichier applicatif n'est modifié. Le module installé `idb-keyval` est réellement exécuté.
- Les défauts de délai sont injectés par un adaptateur de diagnostic : la lecture ou l'écriture IndexedDB démarre 1 200 ms plus tard. Le délai applicatif de 800 ms, les écritures `localStorage` et son quota natif sont conservés. Une autre variante injecte seulement un refus IndexedDB. Ces injections modélisent des situations dégradées ; elles ne mesurent pas les performances de l'appareil de Philippe.
- Synchronisation désactivée pour ces profils ; les API et les destinations externes sont bloquées. Aucun appel API, requête de mutation, accès à CONNECT, Passeport ou base serveur enregistré.

**Copie générée :** JSON brut exactement **90 000 000 octets UTF-8**, 14 observations, 28 photos PNG générées, 28 versions préparées avec commentaires et annotations, 12 plans et leurs repères. Un remplissage explicitement fictif complète la taille. Après normalisation native : **90 003 424 octets**. Ce cas ne qualifie ni une capacité générale de 100 Mo ni la mémoire Android. Il n'est pas une copie de structure issue d'un dossier réel.

## Essais et preuves

| Essai | Conditions | Résultat observé |
| --- | --- | --- |
| Grand dossier, sans injection | IndexedDB natif ; copie générée | Sauvegarde des deux clés et reprise après rechargement réussies. Durée totale d'une sauvegarde : 1 059,5 ms ; les deux écritures ont chacune leur délai de 800 ms, ce total n'est pas un seuil. Contenu conservé. |
| Lecture retardée | Départ de lecture retardé de 1 200 ms, brouillons déjà conservés | `Reprendre` grisé, même après l'achèvement de la lecture native. Deux clés toujours intactes. Rechargement sans retard : reprise disponible, sans connexion/déconnexion ni modification des contenus. |
| Écriture retardée du grand dossier | Départ d'écriture retardé de 1 200 ms | Repli `localStorage`, puis `QuotaExceededError` natif sur `avereo-rapport-draft-v2`. L'écriture IndexedDB continue et finit par conserver intégralement la copie principale ; l'écriture de la clé historique n'est pas atteinte. |
| Double copie de secours | IndexedDB refusé artificiellement, texte fictif de 3 000 000 caractères | Première clé `localStorage` enregistrée ; deuxième clé refusée avec `QuotaExceededError` sur `draftReport`. La fonction signale un échec alors qu'une copie exploitable existe. Reprise réussie depuis cette première copie après rechargement. |
| Import par l'interface native | Sélection du JSON, confirmation affichant 14 observations/28 photos/12 plans, écriture retardée | L'interface affiche le message de quota ci-dessous. Le dialogue reste ouvert ; IndexedDB finit pourtant par contenir le dossier intégral. Après rechargement, reprise disponible. Aucun serveur n'a participé. |

Message réellement affiché par le parcours d'import :

```text
Failed to execute 'setItem' on 'Storage': Setting the value of 'avereo-rapport-draft-v2' exceeded the quota.
```

Les contenus normalisés, hors seul `updatedAt` renouvelé par la sauvegarde, sont comparés par SHA-256, pas seulement par leurs compteurs :

```text
b04cb885d03fd6dd3b941151e6f7af789210425471c2fb37d82a9828f3f908a4
```

Cette égalité couvre également les textes, octets d'images, versions préparées, commentaires, métadonnées fictives, plans, repères, associations et champs supplémentaires du cas généré. La normalisation native précède la comparaison ; elle ajoute les valeurs par défaut prévues et n'est pas une comparaison octet pour octet avec le JSON brut.

**25 tests ciblés existants réussissent**, zéro échec : sélection du dernier brouillon, import/export de contenu, protection de copie locale, états de sauvegarde et identité hors ligne. Ces tests ne couvraient pas le scénario réel IndexedDB lent/repli/quota, d'où les essais navigateur distincts. Aucune modification de leur logique ou de leurs assertions.

Un premier lancement du harnais complémentaire d'import n'a pas atteint l'accueil dans son délai d'attente. Sa trace est conservée ; aucune cause applicative n'en est déduite. La reprise instrumentée dans un autre profil neuf aboutit, sans erreur JavaScript ou HTTP, et vérifie l'import par ses commandes natives. Aucun effacement de profil n'a servi à contourner cet échec de préparation.

Preuves :

- [Résultats des quatre scénarios de stockage](<C:/Users/examg/OneDrive/Documents/AVEREO_2/preprod-acces-local/outillage/acces-preproduction/archives/rapport-app11-quota-diagnostic-20261212/resultats.json>).
- [Résultat de l'import natif](<C:/Users/examg/OneDrive/Documents/AVEREO_2/preprod-acces-local/outillage/acces-preproduction/archives/rapport-app11-quota-diagnostic-20261212/resultat-import-natif.json>) et [premier lancement non qualifiant](<C:/Users/examg/OneDrive/Documents/AVEREO_2/preprod-acces-local/outillage/acces-preproduction/archives/rapport-app11-quota-diagnostic-20261212/resultat-import-natif-essai1.json>).
- [Capture du message de quota](<C:/Users/examg/OneDrive/Documents/AVEREO_2/preprod-acces-local/outillage/acces-preproduction/archives/rapport-app11-quota-diagnostic-20261212/import-message-quota.png>), [reprise grisée](<C:/Users/examg/OneDrive/Documents/AVEREO_2/preprod-acces-local/outillage/acces-preproduction/archives/rapport-app11-quota-diagnostic-20261212/reprise-grisee-delai-injecte.png>) et [reprise rétablie](<C:/Users/examg/OneDrive/Documents/AVEREO_2/preprod-acces-local/outillage/acces-preproduction/archives/rapport-app11-quota-diagnostic-20261212/reprise-retablie-sans-reconnexion.png>).
- [Sortie des 25 tests](<C:/Users/examg/OneDrive/Documents/AVEREO_2/preprod-acces-local/outillage/acces-preproduction/archives/rapport-app11-quota-diagnostic-20261212/tests-cibles.txt>) et [contrôle final de conservation](<C:/Users/examg/OneDrive/Documents/AVEREO_2/preprod-acces-local/outillage/acces-preproduction/archives/rapport-app11-quota-diagnostic-20261212/controle-final.json>).

## Mécanisme dans le code examiné

1. [App.jsx](../frontend/src/App.jsx), `saveDraft`, lignes 282–294 : les deux clés sont écrites successivement dans IndexedDB, chacune avec une attente de 800 ms. Tout refus ou dépassement déclenche deux sérialisations/écritures synchrones du dossier complet dans `localStorage`. Le repli ne distingue pas lenteur, indisponibilité et quota ; aucune transaction commune ne rend la double écriture indivisible.
2. `withTimeout`, ligne 320 : `Promise.race` rejette l'attente, sans annuler l'opération IndexedDB. Une écriture tardive peut donc réussir après le message d'échec. Le scénario d'import le prouve sur le profil fictif initialement vide. L'effet sur un ancien brouillon réel n'est pas testé ; on ne peut pas garantir sa préservation sur ce seul chemin d'erreur.
3. `loadDraft`, ligne 294 : les lectures IndexedDB partagent un même bloc `try`. Si la première dépasse le délai, la deuxième n'est pas examinée. Les copies `localStorage` vides donnent alors `null` ; la fin tardive de la lecture ne réactualise pas l'écran.
4. Chargement initial, ligne 2646, et `HomePage`, ligne 697 : la reprise dépend de `Boolean(draft)`. Un résultat nul rend donc le bouton grisé, sans signifier que les octets ont disparu. Ce chargement local ne dépend pas du retour de connexion.
5. Autosauvegarde, ligne 2267 : le rejet est absorbé. L'ouverture depuis un JSON ou le serveur attend, elle, `saveDraft` avant de passer au dossier, lignes 2830/2838. Le même défaut local peut ainsi bloquer une ouverture dont le fichier ou le téléchargement est pourtant complet.
6. La sauvegarde en ligne distingue déjà une confirmation du serveur et un échec d'actualisation locale, lignes 2309–2320. Ce comportement existant est à préserver ; le message local ne démontre ni échec d'envoi ni perte serveur.

## Diagnostic différentiel et inconnues

| Couche | Ce que les essais établissent | Ce qui reste à qualifier |
| --- | --- | --- |
| Brouillon local | Défauts reproduits avec quota natif et opérations IndexedDB retardées ; clé et message compatibles avec le fragment rapporté. | Situation réelle du navigateur de Philippe, temps d'accès, quota utilisé/disponible, état des deux clés. |
| Session / synchronisation | Les défauts reproduits n'exigent aucune session ni synchronisation. | Session réelle au moment de l'incident ; aucune conclusion sur CONNECT depuis ces tests hors connexion. |
| Transport / serveur | Aucun serveur applicatif requis pour ces symptômes. Le contrat JSON actuel contient une limite de 100 000 000 octets, distincte du stockage de brouillon. | Aucune requête, réponse, ligne SQL ou intégrité du dossier réel contrôlée. Pas de nouveau diagnostic du transport sur cette session. |

**Aucun lien établi avec l'ancien seuil de 50 Mio.** Augmenter une limite serveur ou conseiller une purge ne traiterait pas les mécanismes locaux démontrés. Le simple succès après reconnexion rapporté dans la réunion ne désigne pas le système responsable.

TBD — version/environnement exacts utilisés lors de l'incident, navigateur/OS, message complet et chronologie ; taille réellement mesurée du dossier de Philippe et inventaire attendu ; preuve d'intégrité de sa copie distante. Ces informations peuvent être relevées ultérieurement avec son accord, sans ouvrir son dossier dans ce diagnostic. Ne pas demander une purge ou une déconnexion comme préalable.

## Correctif autonome recommandé, non développé

Priorité : **fiabiliser la sauvegarde et la découverte du brouillon local**, en réutilisant l'existant.

- Ne plus assimiler une opération IndexedDB encore en cours à une indisponibilité définitive au bout de 800 ms. Présenter attente, réussite confirmée et erreur distinctes ; traiter les fins tardives de façon cohérente.
- Éviter la double copie complète de secours consommant le même quota. Préserver la lecture des deux clés existantes et leurs contenus, sans purge ni migration destructive ; un problème du repli ne doit pas masquer une persistance principale confirmée.
- Lire indépendamment les emplacements existants ; ne pas conclure « aucun brouillon » tant qu'une lecture est seulement en attente. Proposer une reprise/relecture explicite après erreur, avec la bonne version du dossier.
- Distinguer une tentative non confirmée d'un dossier réellement conservé. Préserver la dernière copie exploitable et la saisie courante lors d'un import ou de sauvegardes concurrentes/tardives ; permettre une copie JSON complète de secours.
- Conserver les protections de fermeture et d'export, le retour de sauvegarde mobile et la distinction confirmation serveur/échec local. Aucune réduction d'images, de plans ou de texte pour contourner le quota.

Critères de sortie du futur correctif : grand dossier fictif avec intégrité complète après réouverture ; IndexedDB lent/disponible/indisponible ; quota local épuisé ; une seule clé ancienne disponible ; fin tardive après erreur ; ancienne copie et nouvelle saisie distinctes ; états explicites sur les deux parcours ; puis qualification Android/PWA sur le candidat exact. Une hausse arbitraire du délai ne suffit pas à couvrir ces cas.

Ces critères sont une préparation du correctif, pas une autorisation de le développer ou livrer. Le suivi existant Q00/D01/R12-18 n'est pas clos.

## Phases et point de reprise

| Phase | État au 12 décembre |
| --- | --- |
| Cadrage | Diagnostic sur copie fictive autorisé, symptômes locaux reproduits et limites établies ; incident réel non attribué. |
| Développement local | Instrumentation de diagnostic isolée et tests exécutés ; aucun correctif applicatif développé. |
| Préproduction | Aucun nouveau passage ni essai serveur pour APP11-03 ; réserves et livraisons antérieures conservées. |
| Mise en production | Aucune nouvelle opération ; accord historique Rapport PR236 du 10 décembre conservé dans sa portée. |

Le suivi canonique est `rapportV2Technique20261124.app11QuotaDiagnostic20261212` dans [suivi-chantier.json](<C:/Users/examg/OneDrive/Documents/AVEREO_2/preprod-acces-local/outillage/acces-preproduction/suivi-chantier.json>). Il conserve le point de reprise précédent, les huit APP11, les autres blocs et les autorisations. Prochaine action recommandée : décider du correctif autonome ci-dessus ; préparer sa revue locale avant tout passage.

Word expert/client exacts → relecture/corrections → validation → conversion manuelle du Word client approuvé → contrôle PDF → publication distincte demeure inchangé ; auteur possible, second expert facultatif. Aucun Word généré/modifié ou décision de validation créée ici.

## Rejouer sans réutiliser un profil existant

Les harnais sont conservés hors du code applicatif dans [l'archive](<C:/Users/examg/OneDrive/Documents/AVEREO_2/preprod-acces-local/outillage/acces-preproduction/archives/rapport-app11-quota-diagnostic-20261212>). Ils refusent de réutiliser leurs noms de profils. Pour rejouer, créer une **nouvelle archive de diagnostic** et y copier seulement `diagnostic.mjs` et `diagnostic-import.mjs`, puis exécuter le premier et ensuite le second avec Node. Le premier régénère sa copie fictive et son adaptateur ; aucun profil ou stockage existant ne doit être effacé. Les chemins locaux Node/Chrome/Vite utilisés sont explicités dans les scripts et restent à requalifier sur une autre machine.

Commande des tests ciblés, depuis `frontend/` :

```powershell
node --test src/draftRecovery.test.js src/reportFiles.test.js src/localBackupProtection.test.js src/onlineSaveFeedback.test.js src/sessionHorsLigne.test.js
```
