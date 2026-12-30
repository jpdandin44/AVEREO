---
project: avereo-app-rapport
document_type: verification-locale
title: Rapport Light — Recherche libre et contrôle du bâtiment
status: active
version: git
created: 2026-12-16
updated: 2026-12-30
owner: jpdandin
tags: [rapport, slh, bdnb, dpe, localisation, georisques, rga]
---

# Vérifier le bâtiment à partir de l’adresse

Pour effectuer une consultation depuis CONNECT, voir le [manuel utilisateur illustré](manuel-utilisateur-light.md). Le présent document décrit les essais techniques.

## Cadrage

L’utilisateur saisit uniquement l’adresse. Les observations et la génération de rapports restent réservées à Rapport Full. La recherche libre du 16 décembre 2026 complète un premier essai sur deux lieux publiés, choisis avant la collecte, pour confronter la proposition de la Base Adresse Nationale (BAN), le contour du Référentiel national des bâtiments (RNB), le groupe BDNB et le périmètre des DPE. Il ne mesure aucun taux de réussite national. Le [parcours historique d’habitologie](habitologie-light-plan.md) conserve ses dossiers et sa synthèse de visite.

## Développement local

Depuis la version 2.2.0, l’essai utilise le [même démarrage](../frontend/src/main.jsx) et le [même générateur](../frontend/src/App.jsx). Le [mode Light](../frontend/src/light/LightMode.jsx) réutilise [CadastralMap](../frontend/src/LocationMap.jsx), [moveVisitPoint](../frontend/src/visitPoint.js) et [locationConfirmed](../frontend/src/locationMap.js). Il conserve les contours RNB, la recherche libre et les deux exemples. Tout déplacement impose de confirmer le lieu à nouveau.

### Essayer le paquet commun

Depuis la racine du dépôt, après installation des dépendances du générateur, avec PHP 8.4 (PDO SQLite et cURL), Python 3 et Node disponibles, exécuter les commandes suivantes en PowerShell.

```powershell
Push-Location architecture-v1/avereo-app-rapport/frontend
$env:VITE_ENABLE_ONLINE_SYNC = 'true'
npm.cmd run build
Pop-Location
php architecture-v1/avereo-app-rapport/tests/light-building.php
python -B architecture-v1/avereo-app-connect/backend/tests/light-http.py --package
python -B architecture-v1/avereo-app-connect/backend/tests/light-http.py --package --serve
```

Ouvrir le [portail membre](http://127.0.0.1:5203/fixture/profiles-account?actor=2), puis **Rapport Light**. Utiliser un autre profil de navigateur pour [l’administration fictive](http://127.0.0.1:5203/fixture/profiles-account?actor=1). Le test utilise le paquet PHP réel de Rapport sur le port 5199 et des identités temporaires. Fermer le serveur après la revue. Les simulations sur les ports 5196 à 5198 et 5202 décrites ci-dessous restent disponibles séparément.

Le 17 décembre, les contrôles locaux couvrent le lancement, les refus et le retrait sur le paquet, et la vérification d’organisation sur MariaDB. À Martres-Tolosane, le repère a permis de rapprocher le bâtiment RNB et la BDNB, sans DPE retourné. À Marseille, le point initial hors contour a laissé 57 DPE à l’adresse sans attribution au bâtiment. Ces observations dépendent de la date, de la position et des fournisseurs. Ne pas imposer ces nombres comme résultats attendus.

<a id="manuel-light"></a>
### Manuel utilisateur dans Mon compte

Le candidat local 1.2.0 utilise l’emplacement `items` du [menu de Light](../frontend/src/light/LightAccount.jsx). La [construction](../frontend/scripts/build-light.mjs) génère `light/manuel.php` depuis le [manuel](manuel-utilisateur-light.md) et ses captures recadrées. Modifier cette source puis reconstruire le paquet avec `npm run build` dans `frontend/`. Conserver les illustrations sous `docs/illustrations/light/` et exclure les données de compte, les outils de développement et le visuel privé du Club. La [page protégée](../frontend/public/light/manuel.php) obtient ce visuel auprès de Light uniquement quand la variante et le fichier privé le permettent.

Le [manifeste des entrées](../../avereo-platform/data/account-menu-applications.json) répertorie ce document dans `technicalPages`. Depuis la racine du dépôt, contrôler les sources avec `node .github/scripts/check-account-menu.mjs`, puis le paquet construit avec `node .github/scripts/check-account-menu.mjs rapport`.

1. Utiliser le portail membre fictif décrit plus haut. Sans session Light, l’accès direct à `/light/manuel.php` doit être refusé.
2. Saisir une adresse fictive sans envoyer la recherche. Ouvrir **Mon compte** puis **Manuel utilisateur**, au clavier et sur écran étroit. Vérifier l’ouverture dans un nouvel onglet du même site.
3. Vérifier les sept liens du sommaire, les onze agrandissements et la fermeture par **Fermer** ou **Échap**. Revenir à Light et retrouver la saisie.
4. Se déconnecter de Light, puis demander de nouveau le manuel. Vérifier le refus et la continuité de CONNECT. Le guide ne doit pas être ajouté au cache hors ligne.

Le [test du compte](../frontend/tests/rapport-light-account.test.mjs) vérifie le lien et le contenu généré. La vérification locale de cette entrée ne rouvre pas la recette visuelle de la version 1.1.0.

### Compte et informations de Light

Sur le candidat commun 2.5.0, ouvrir **Mon compte** en bas à gauche, puis **Mon compte** pour afficher le profil ou **Mes applications** pour le catalogue. Le portail provient de la session PHP. Les deux ports du test local utilisent les emplacements de liens du composant commun. **Se déconnecter de Light** demande confirmation, quitte la consultation et revient à CONNECT. La session du portail reste ouverte. Pour terminer aussi cette session, se déconnecter dans CONNECT.

Les mentions légales et la politique de confidentialité renvoient aux pages de préproduction utilisées par CONNECT. Le [menu partagé](../../avereo-platform/docs/fonctionnalites-communes.md#informations-dutilisation-dans-mon-compte) et le pied de page ouvrent la même notice **Conditions d’utilisation**. Elle précise la portée de l’adresse, du repère et des DPE ainsi que les échanges avec les fournisseurs. **CGU à publier** reste visible en attendant un texte validé. La notice ne recueille aucun consentement.

À rejouer sur chaque évolution du démarrage, du menu ou des droits de Rapport :

1. Lancer `npm test` et `npm run build` dans `frontend/`. Le [test automatique](../frontend/tests/rapport-light-account.test.mjs) parcourt les entrées HTML déclarées à Vite et contrôle les destinations autorisées. Le paquet doit contenir le script commun à l’identique. La CI Rapport exécute aussi les contrôles HTTP du paquet.
2. Depuis le répertoire de Rapport, exécuter `node --test tests/rapport-light-account.browser.mjs` après compilation avec Playwright Core et Chromium disponibles comme pour les autres tests navigateur. Au besoin, préciser le chemin de Chromium dans `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`. Ce [scénario sur ordinateur et mobile](../tests/rapport-light-account.browser.mjs) simule le portail et le retrait dans un navigateur sans contacter la préproduction.
3. Sur le paquet PHP local avec le membre fictif, ouvrir le profil, fermer la notice par Échap et par son bouton, annuler puis confirmer la sortie. Vérifier la fermeture de Light, la continuité de CONNECT et l’absence de sauvegarde, de Missions et d’accès aux dossiers Full. Les informations restent accessibles si la session expire dans un onglet ouvert.

Le 17 décembre, contrôles locaux réussis sur le paquet et dans Chrome, avec largeurs simulées de 360 et 1 280 pixels. La vérification du profil utilise le portail fictif. La vérification des liens ne valide pas les textes juridiques.

### Vérifier les deux parcours

**Avec CONNECT local** — À partir du candidat Rapport 2.3.0, suivre la [procédure du portail](../../avereo-app-connect/docs/administration-comptes.md). Le membre fictif démarre avec la seule application Rapport Light. Le même générateur s’ouvre sur le port 5198. La consultation ne dépend ni d’un métier, ni du choix d’habillage. Modifier le droit ne change pas les informations techniques affichées.

**Simulation sans CONNECT** — Depuis `frontend/`, avec les dépendances installées et PHP 8.4 accessible par `php`, lancer `node preview/light/serve.mjs`. Une compilation du générateur dessert deux combinaisons de droits sur des origines locales distinctes. Seules des données d’essai sont adaptées à ces adresses.

| Accès simulé | Résultat attendu |
| --- | --- |
| [Deux droits](http://127.0.0.1:5196/) | Choix Light ou Full. Retour à l’autre parcours depuis l’accueil Full ou l’en-tête Light, sans transfert du bien. |
| [SLH](http://127.0.0.1:5197/#club-slh) | Light directement. Aucun accès aux dossiers, aux observations, à la création Technique, aux rapports ou aux exports. L’habillage peut changer indépendamment. |

En Full, choisir **Nouveau rapport**, **Analyse globale**, renseigner l’adresse puis ouvrir **Site**, **Rechercher**. Dans **Cadastre / valider le bien**, corriger le repère au besoin et sélectionner **Confirmer ce bien**. Ouvrir **Bâtiment et DPE** puis **Consulter la BDNB et les DPE**. Après reprise, choisir si nécessaire une référence IGN. Cette opération ne repositionne pas le point. En cas d’annulation, de correction ou de sortie de l’onglet, le panneau abandonne la consultation.

La [requête commune](../frontend/src/building/inspection.js) de consultation ne contient que l’action, la référence BAN et les coordonnées confirmées. Les [résultats](../frontend/src/building/Findings.jsx) restent en mémoire. Aucun ajout aux dossiers, aux exports ou aux rapports produits. Les saisies habituelles de Full conservent leurs sauvegardes locales. Le mode de travail Full est hors synchronisation serveur.

Dans Chrome, même ID-RNB à Martres-Tolosane dans les deux parcours. Reprise d’un brouillon de démonstration et nouvelle sélection de la référence sans mouvement du point vérifiées dans Full. Après déplacement et confirmation, les nouvelles coordonnées ont bien remplacé les anciennes. Sur l’origine SLH, aucune lecture de brouillon au démarrage ni accès direct aux routes dossiers, photos et exports. Affichage mobile simulé à 390 pixels.

### Habillage et configuration

Le [choix du parcours](../frontend/src/ReportModes.jsx) remplace l’entrée indépendante de la première démonstration. La construction du 17 décembre comprend désormais une entrée Light protégée. Seule la simulation locale propose le sélecteur de parcours de démonstration.

Le [catalogue visuel](../frontend/src/light/appearance.js) propose deux choix fixes. Le logo officiel commun AVEREO et le nom de l’application restent en tête à gauche. Le menu **Aperçu local** permet de comparer les variantes en conservant la consultation en cours.

| Aperçu local | Affichage |
| --- | --- |
| [AVEREO](http://127.0.0.1:5197/) | Présentation par défaut, également utilisée si le choix est inconnu. |
| [AVEREO + Club SLH](http://127.0.0.1:5197/#club-slh) | Mention secondaire du Club Soigner l’Habitat, liseré vert lime, marine et accents décoratifs. Les boutons d’action principaux, états, légendes et couleurs de repérage restent identiques. |

Le [serveur local](../frontend/preview/light/serve.mjs) accepte uniquement le logo PNG prévu à l’emplacement ignoré `frontend/.cache/logo-club.png` si son empreinte correspond. Sans ce fichier, le nom du Club s’affiche en texte. Le dépôt ne contient ni le logo du Club, ni son archive, ni ses polices. La variante n’importe aucun script du kit. Le fragment de l’adresse de la page sélectionne seulement un aperçu. Aucun enregistrement de préférence, chargement de code libre, accès ou ouverture de compte.

Le réglage futur dans CONNECT reste à qualifier. Seul l’administrateur de l’organisation pourra choisir un habillage approuvé pour son organisation. La modification des applications et du catalogue restera réservée à `avereo_admin`. Ce candidat ne fournit pas ces autorisations et ne modifie aucune session hébergée.

Vérifications locales du 16 décembre avec [les tests du catalogue](../frontend/tests/rapport-light-appearance.test.mjs) et Chrome aux largeurs 1 280, 390 et 320 pixels. Le choix au clavier, le retour à AVEREO, la variante inconnue, le repli texte simulé sans logo du Club et le maintien des informations pendant le changement ont été contrôlés.

### Sécurité et données

Dans la démonstration, la consultation est réservée au poste local. Le serveur écoute sur la boucle locale aux ports 5196 et 5197 en démonstration. Les demandes de recherche d’adresse et de bâtiment utilisent un chemin fixe, le corps JSON de la requête et des fournisseurs prédéfinis. Ne pas exposer ce serveur de démonstration sur un réseau. Aucune mise en production ni mise à disposition du Club n’est prévue par cette branche. Les deux exemples conservent leur relevé bâtiment et DPE. Dans les exemples et la recherche libre de Light, la confirmation transmet en direct les coordonnées précises à Géorisques depuis le navigateur. Les règles de traitement et de journalisation du fournisseur s’appliquent. Light ne conserve pas les résultats de risques après changement du lieu. Les détails d’appartements et l’historique des recherches ne sont pas conservés. Une qualification du service hébergé, des habilitations, de la conservation des traces et des limites des fournisseurs reste nécessaire.

Le [service de contours](../frontend/preview/light/rgaData.mjs) accepte seulement des requêtes locales de scripts de même origine pour les fichiers de dessin prévus dans le [manifeste](../data/rga/interactive/provenance.json). Il relit et vérifie leur empreinte avant envoi. Aucun dossier de données n’est copié dans la compilation locale. Les contrôles de requête de l’aperçu ne constituent pas une habilitation. La carte autonome, ses transferts et ses routes de session restent hors de l’essai. Toute extension à un service hébergé nécessitera de qualifier les droits RGA et la distribution des données.

### Superposer le RGA sur la carte

La recherche libre et les exemples utilisent la même [carte Light](../frontend/src/light/LightMap.jsx). **Superposer le RGA** est coché à l’ouverture, sur la vue aérienne comme sur le plan cadastral. Régler **Intensité des couleurs** de 0 à 80 % (40 % au départ). Jaune, orange et rouge indiquent respectivement les niveaux faible, moyen et fort. Décocher la case pour retrouver le fond seul avec les parcelles et les bâtiments.

Choisir **Déplacer le point** et glisser la pointe ou cliquer sur la carte. La vue conserve le zoom pendant le déplacement. **Recentrer** ramène la carte sur le repère et permet de réessayer après une erreur de chargement. Le dessin est disponible avant validation. Seul **Confirmer le repère** déclenche la première consultation des risques en ligne. Un déplacement impose une nouvelle confirmation.

Les [contours 2026 de Rapport](../api/rga.md) sont simplifiés pour l’affichage en métropole hors Paris. L’absence de couleur ne permet pas de conclure à l’absence de risque. Les limites visibles ne définissent pas une limite de parcelle. La couleur sous le repère ne remplace jamais la réponse de Géorisques.

Contrôles du 16 décembre dans Chrome et [tests du service local](../frontend/tests/rapport-light-overlay.test.mjs). Sur le plan cadastral de Marseille, le glissement de l’entrée au toit fait passer la pointe de l’orange au rouge sans appel de risques. À Martres-Tolosane, le point de départ se trouve dans l’orange. Contrôle du zoom, de l’intensité, du changement de fond et d’habillage, des largeurs simulées de 320 et 390 pixels et de la reprise après une indisponibilité simulée des contours.

### Géorisques et RGA au repère confirmé

Après **Confirmer le repère**, lire sous la carte le zonage de retrait-gonflement des argiles (RGA), puis les statuts à l’adresse associée par Géorisques et sur la commune. Déplier les autres risques naturels et les risques technologiques pour comparer les deux périmètres. Le lien vers la synthèse officielle est proposé si son adresse web est validée et reprend les coordonnées demandées. Aucun rapport AVEREO généré.

Le [bloc de consultation](../frontend/src/light/PointRisks.jsx) et les [appels publics](../frontend/src/light/risks.js) sont communs aux exemples et à la recherche libre. Après confirmation, un point hors contour reste un lieu interrogeable sans permettre d’identifier la construction. Le changement de lieu, le début d’une correction ou le retour au point initial retire les résultats et annule les appels. **Actualiser les risques** relance uniquement ces deux sources. Une réponse manquante ou invalide laisse l’autre source exploitable. Le changement de fond ou d’habillage ne déclenche aucun appel de risques.

Contrôle dans Chrome le 16 décembre 2026 avec les deux exemples publics. Les valeurs sont des constats de consultation et peuvent évoluer.

| Lieu demandé | Zonage au repère | Synthèse à l’adresse | Sur la commune |
| --- | --- | --- | --- |
| Martres-Tolosane, point initial | Exposition moyenne | Risque modéré | Risque important |
| Marseille, entrée du 280 boulevard Michelet | Exposition moyenne | Risque modéré | Risque important |
| Marseille, repère déplacé sur la Cité radieuse | Exposition forte | Risque modéré | Risque important |

Pour le dernier point, Géorisques associe la voie d’accès aux espaces verts. La différence entre zonage et synthèse reste visible. Aucun millésime de carte, état du bâtiment ou diagnostic de sol ne peut être déduit de ces seules réponses. Voir le [contrat des deux appels](../api/georisques.md).

Les [sept tests de risques](../frontend/tests/rapport-light-risks.test.mjs) couvrent notamment la confirmation, l’ordre des coordonnées, les erreurs, les liens et l’annulation. Contrôle du déplacement au clic et par glissement, des deux variantes visuelles et des largeurs simulées de 390 et 320 pixels. Réponses retardées et pannes partielles ou totales simulées dans Chrome, avec maintien des données BDNB et DPE. Aucun essai de charge ni contrôle sur téléphone physique.

### Recherche libre en direct

Dans [Rapport Light local](http://127.0.0.1:5197/), choisir **Recherche libre**, saisir le numéro, la voie, le code postal et la commune puis cliquer sur **Rechercher**. Sélectionner une proposition de l’IGN. Sur la vue aérienne ou le plan, utiliser **Déplacer le point** puis cliquer ou glisser sur le toit. **Viser le bâtiment lié** propose un point RNB quand il existe. **Confirmer le repère** déclenche une nouvelle vérification. Corriger l’adresse ou le point invalide les résultats. **Effacer** vide la consultation. Les deux exemples prédéfinis restent disponibles séparément.

- [Interface](../frontend/src/light/FreeSearch.jsx) du mode Light. Aucun dossier, historique, export ou observation dans ce mode. Aucune adresse dans l’URL locale. Les appels au [service local](../frontend/src/building/sources.mjs) utilisent POST sur la boucle locale, avec contrôle d’origine et réponse sans mise en cache. Aucun journal d’adresses dans ce service.
- Saisie sans envoi à chaque touche. La demande explicite transmet la recherche à l’IGN. Le choix charge la carte IGN et les contours RNB proches. La confirmation envoie la position au RNB et à API Carto, puis interroge la BDNB et l’ADEME avec les identifiants disponibles. Les fournisseurs traitent ces requêtes selon leurs propres règles. La consultation nécessite un accès internet.
- Au plus cinq propositions. Les contours des constructions existantes sont cherchés autour du point. Une seconde zone plus petite complète une première page saturée, dans la limite de 100 constructions par requête RNB. Aucune sélection automatique par proximité. Les points hors contour, en limite, dans une cour, les chevauchements et les recherches partielles ne suffisent pas à attribuer un DPE. Un contour manquant reste possible.
- Le numéro de parcelle et l’identifiant bâtiment ne se substituent pas l’un à l’autre. Distinguer les résultats de l’adresse, la construction au point et les propriétés du groupe. Les informations BDNB sont déclaratives ou issues de rapprochements. Vérifier les incohérences avant emploi.
- [Sélection des diagnostics](../frontend/src/building/dpe.js) sur les logements existants depuis juillet 2021. Une classe exige un contour unique, des liens BAN, RNB et BDNB cohérents, un périmètre compatible, des dates recevables et une seule fiche concordante après dédoublonnage et exclusion des remplacements connus. La recherche ADEME est plafonnée à 200 lignes. En cas de troncature ou de doublons contradictoires, les décomptes sont partiels, aucune classe n’est affichée. Les appartements restent agrégés. Un groupe de plusieurs maisons ne permet pas de confirmer un seul logement. Une reprise RNB peut dépendre de l’adresse. Contrôler le document source et les attestations ultérieures.
- Cas de contrôle du 16 décembre. Chrome a rejoué les exemples par la recherche libre. À Toulouse, une maison dans un groupe de huit logements a donné lieu à une réserve. Une maison issue du jeu public ADEME, sélectionnée pour disposer des deux identifiants, a permis de comparer avec succès les deux étiquettes à la fiche source après repérage. Aucun enregistrement de cette adresse ni du diagnostic dans le projet. Ces exemples ne mesurent pas la couverture générale.
- La suite de Rapport passe avec 342 tests, dont 28 pour Light et les fonctions partagées, incluant [sept tests de recherche et d’attribution](../frontend/tests/rapport-light-live.test.mjs). Les deux compilations locales réussissent. Pour relancer les contrôles de Rapport, exécuter `npm.cmd test` puis `npm.cmd run build` dans `frontend/`. Dans Chrome, déplacement au clic et par glissement, changement de fond, affichage étroit simulé, effacement et absence de persistance applicative vérifiés. Avec réponses simulées, contrôle de la saisie sans requête, des résultats vides, des erreurs et des réponses tardives après modification du lieu.

### Relevé initial du 16 décembre 2026

Les [deux relevés publics condensés](../frontend/preview/light/cases.json) conservent les contours géographiques, les références de parcelles et les valeurs nécessaires à l’essai. Le [collecteur](../frontend/preview/light/collect.mjs) appelle les sources publiques sans jeton. Il vérifie la présence de la proposition d’adresse choisie pour chaque exemple parmi cinq réponses au maximum. Il interroge le RNB par clé BAN et la BDNB par groupe puis récupère les contours RNB des constructions réelles. API Carto renvoie les parcelles au point initial et au point témoin.

Les DPE proviennent du [jeu ADEME des logements existants depuis juillet 2021](https://data.ademe.fr/datasets/dpe03existant). Une requête par lieu réunit les références BAN et les identifiants RNB des constructions. Les numéros servent à dédoublonner en mémoire. Un résultat incomplet interrompt la collecte. Le fichier ne contient ni numéro de diagnostic ni fiche d’appartement. Les décomptes mesurent les diagnostics publiés, sans attester leur validité actuelle ou le nombre de logements distincts. Aucune étiquette individuelle n’est affectée automatiquement. La classe représentative du groupe est gardée uniquement pour vérifier son périmètre.

| Indice | Maison à Martres-Tolosane | Cité radieuse à Marseille |
| --- | --- | --- |
| Référence publique | [OPH31, 6 rue des Tilleuls](https://www.oph31.fr/nos-logements/achat/maison/martres-tolosane-31220/a-vendre-maison-t3-martrestolosane-ref-00930006/) | [Ville de Marseille, 280 boulevard Michelet](https://www.marseille.fr/epresse/documents/thesaurus/documents/35347/DOC.pdf#page=16) |
| Clé BAN sélectionnée | `31324_pfqfjy_00006`, « Impasse,des Tilleuls » dans la réponse | `13208_6045_00280` |
| Groupes et constructions BDNB | 1 groupe, 1 construction | 2 groupes, 5 constructions |
| Point initial | Dans le contour. Parcelle AP 0004 | Hors des cinq contours. Parcelle 0C 0030 |
| Repère d’essai | [GGGRPBEJXS16](https://rnb-api.beta.gouv.fr/api/alpha/buildings/GGGRPBEJXS16/), même parcelle et même clé BAN | [BMX1WNJAB5P1](https://rnb-api.beta.gouv.fr/api/alpha/buildings/BMX1WNJAB5P1/), environ 67 m vers l’ouest, parcelle 0C 0028. Le RNB indique le 39 voie Georges Moreau |
| Construction BDNB | 98 m² au sol, 3,6 m de haut | 2 919 m² au sol, 55,3 m de haut |
| Groupe BDNB | 1988, 1 logement, 1 niveau, briques, tuiles | Groupe principal de quatre constructions, 328 logements, 10 niveaux, béton, année 1900 et usage tertiaire à écarter comme description de l’immeuble |
| ADEME | Aucun résultat par clé BAN ou identifiant RNB. L’annonce indique 61 m² habitables et un DPE C du 18 octobre 2022 | 57 diagnostics d’appartements à la clé BAN, dont 3 avec cet ID-RNB et 54 sans ID-RNB. Aucun DPE d’immeuble retrouvé. La classe C représentative BDNB concerne un appartement |

Pour la maison, la construction associée à l’impasse est cohérente avec l’année publiée par le bailleur. La désignation de la voie reste à faire confirmer. Une recherche de contrôle par date, code postal et surface a renvoyé plusieurs maisons similaires. Une fiche portant le même numéro de voie et les mêmes caractéristiques désigne une autre voie et un autre ID-RNB. Elle est écartée. La surface au sol ne vaut pas surface habitable.

Pour l’immeuble, la [Fondation Le Corbusier](https://www.fondationlecorbusier.fr/oeuvre-architecture/realisations-unite-dhabitation-marseille-france-1945-1952/) indique 56 m de hauteur. L’[inventaire du ministère de la Culture](https://pop.culture.gouv.fr/notice/merimee/PA00081373) situe l’inauguration en 1952. La vue aérienne, le plan et la hauteur rendent le choix du grand bâtiment plausible. La clé BAN différente empêche de certifier le rattachement par adresse. Ce constat illustre aussi la limite des champs regroupés de la BDNB.

### Lancer la page et rejouer les exemples

Depuis `frontend/`, avec les dépendances du projet installées par `npm.cmd ci`, lancer `node preview/light/serve.mjs` avec PHP 8.4 disponible puis ouvrir [Light](http://127.0.0.1:5197/). Arrêt au clavier avec Ctrl+C dans le terminal de lancement. La [construction locale](../frontend/preview/light/serve.mjs) sert la page, ses ressources et le service de recherche sur la boucle locale. Les fonds de carte IGN restent en ligne. Les boutons choisissent les deux adresses prédéfinies. Le raccourci de chaque lieu utilise un contour témoin explicitement présélectionné pour l’exercice. La [vérification géométrique](../frontend/src/building/match.js) s’effectue sur les seuls contours obtenus pour ces adresses. Les exemples conservent les relevés de repérage, de bâtiment et de DPE. La couche cartographique est locale. La synthèse Géorisques et l’exposition RGA au point sont consultées en direct après confirmation. La recherche libre utilise les réponses courantes des fournisseurs.

1. Confirmer le point de la maison et vérifier la réserve sur le nom de voie. Déplacer le point à l’extérieur du bâtiment. Les informations disparaissent dès la correction.
2. Choisir Marseille et confirmer la position initiale. Vérifier le refus hors contour. Cliquer sur le grand bâtiment, glisser le repère ou utiliser le raccourci puis confirmer. Vérifier l’avertissement d’adresse et l’absence de classe collective.
3. Revenir au point initial ou changer d’adresse. Aucune confirmation antérieure ne doit subsister.

La commande facultative `node preview/light/collect.mjs` renouvelle les appels publics pour ces deux exemples exclusivement. Elle produit `cases.local` ignoré par Git. Comparer les tableaux `cases` avec le relevé de référence avant toute actualisation. Un nouveau relevé ne modifie pas la démonstration. La sélection des cas et les textes de comparaison doivent être revus en cas d’évolution.

### Vérifications et limites du premier essai

- Deux collectes à 17 h 55 et 17 h 59 UTC donnent des tableaux identiques. Une collecte complète effectue deux recherches IGN, quatre appels BDNB, huit appels RNB, quatre consultations de parcelle et deux appels ADEME, hors cartes et recherches exploratoires. Les [limites de BDNB Open](https://bdnb.io/services/services_api/) restent à prendre en compte.
- Les [six contrôles ciblés](../frontend/tests/rapport-light.test.mjs) passent avec `node --test tests/rapport-light.test.mjs`. La suite `npm.cmd test` réussit avec 320 tests, dont ces six. La compilation de Rapport par `npm.cmd run build` réussit avec les avertissements de taille et d’import mixte de Vite. La page séparée de cet essai initial a depuis été retirée.
- Chrome sur ordinateur et en largeur simulée de 390 pixels. Clic, glissement, changement de fond, correction, avertissements, absence de débordement horizontal et remise à zéro vérifiés. Pendant ce premier parcours antérieur à l’intégration de Géorisques, sans ouverture des liens, seules la boucle locale et les tuiles IGN ont été sollicitées. Aucune entrée observée dans localStorage, sessionStorage ou IndexedDB sur cette origine. Aucun appareil mobile physique ni contrôle de charge.
- Aucune identification d’appartement, vérification de validité d’un DPE individuel, recherche dans le neuf ou évaluation de l’état du bien. Le contrôle positif réalisé ensuite est documenté dans la section sur la recherche libre.

### Modes d’accès et limites de l’essai

Le [serveur](../frontend/preview/light/access.mjs) simule les droits de démonstration au lancement. Les arguments `slh`, `full` ou `both` isolent un seul scénario sur 5196. L’accès aux deux adresses de démonstration sur le même poste permet de tester les deux combinaisons de droits. Ce dispositif ne protège pas un poste partagé. Le service d’essai ne publie ni les API privées de Rapport, ni les fichiers PHP, ni la carte RGA autonome, ni le service worker. Les fichiers statiques de l’application sont communs.

Le mode `connect-light` exige l’ouverture depuis le portail local. Le [service de vérification](../../avereo-app-connect/backend/tests/light-review.php) contrôle le ticket signé puis la session, l’identité et les autorisations. L’accès aux services du port 5198 est refusé sans session valide. Le lancement reste limité à la consultation même lorsque le compte possède aussi Full.

Le mode distinct `connect` exige une configuration PHP privée hors dépôt indiquée par `RAPPORT_LOCAL_CONNECT_CONFIG`. Si cette variable existe, aucune simulation simultanée. Il faut une session Rapport locale déjà émise par une passerelle compatible, un environnement `local`, le mode `connect_gateway`, le cookie dédié `AVEREO_RAPPORT_GATE_LOCAL`, le secret local et le fichier de projection CONNECT. Le serveur vérifie la [session signée](../frontend/public/connect/gate.php), les échéances, le retrait, les codes applicatifs et [les actions](../frontend/public/api/profile-access.php).

- Les [règles locales](../frontend/preview/light/modes.php) distinguent `rapport-light` et `rapport`. Le premier ouvre la consultation. Pour accéder à l’éditeur Full local, la session Rapport doit disposer d’une autorisation Rapport indépendante et de toutes les actions gérées sur les dossiers. Aucun droit Technique déduit. Le métier ne sélectionne aucun mode.
- Le navigateur relit les droits à l’ouverture, au changement de mode, au retour au premier plan et toutes les 30 secondes. Un refus ferme la consultation. Ce contrôle ne qualifie aucun délai garanti de révocation. Les contours locaux sont accessibles en simulation et lors de la recette CONNECT sur le port 5198. Le droit Rapport Light ne permet pas de lancer l’application RGA.
- Depuis la racine de l’application, `php tests/rapport-modes.php` vérifie [22 cas synthétiques](../tests/rapport-modes.php), dont refus, révocation, droits cumulés, profils non gérés et droits sur une autre application. Les [tests du repère](../frontend/tests/rapport-light-building.test.mjs) couvrent les paramètres transmis et leur invalidation.
- L’essai utilise des comptes fictifs. La configuration hébergée de l’entrée Light, l’organisation active, le retrait ciblé sur plusieurs appareils et l’isolation des brouillons sur un navigateur partagé restent à qualifier. Aucun compte réel modifié.

<a id="logo-club"></a>
## Logo du Club dans le paquet Rapport

Le bandeau affiche le logo sur deux lignes « Le Club » et « SOIGNER L’HABITAT » sous l’identité AVEREO. Seule la variante `club-slh` reçue de la session le demande. Le fragment de l’URL reste sans effet dans le paquet hébergé.

1. Après accord pour le site concerné, vérifier le réglage privé `club_slh` à `true`. Installer le fichier d’origine `logo-club.png` dans le même répertoire privé que le fichier `light.php` de ce site. Limiter sa lecture au service. Ne placer ni l’image ni le kit dans Git, le répertoire web ou le paquet de livraison.
2. Le [contrôle du visuel](../frontend/public/light/guard.php) vérifie le PNG de 489 × 144 pixels et 7 280 octets par son empreinte. Un autre fichier, un lien symbolique ou une image inaccessible laisse le nom du Club en texte. Le [service du logo](../frontend/public/light/club.php) exige une session Light active.
3. En local, le serveur d’aperçu utilise toujours `frontend/.cache/logo-club.png`. Pour tester le paquet PHP isolé, copier ce même fichier à côté du `light.php` temporaire de l’essai. Ouvrir Light depuis le portail membre. Contrôler le rendu et « Retour à CONNECT » à 320, 360 et 1 280 pixels. Tester le thème AVEREO sans logo secondaire, la perte de session et le repli texte.
4. Le [test PHP](../tests/light-hosts.php) vérifie l’isolement des deux sites et le refus d’un fichier différent. Avec le PNG disponible dans le cache d’essai, il contrôle aussi sa reconnaissance. Le [test navigateur](../tests/rapport-light-account.browser.mjs) simule le chargement, l’échec de l’image et le changement de variante.

## Préproduction

La première installation conjointe de CONNECT 2.2.0 et Rapport 2.4.0 a permis un essai privé le 17 décembre. La tuile et le parcours de consultation ont été essayés, avec une réserve sur le compte et les informations légales. La [PR commune nº 259](https://github.com/jpdandin44/AVEREO/pull/259) intègre le correctif 2.4.1 à Rapport 2.5.0. Aucune livraison intermédiaire de 2.4.1 n’est prévue. Le [catalogue](../../avereo-platform/data/versions.json) donne les versions candidates pour chaque application. Conserver les réglages existants. La procédure d’installation conjointe ci-dessous concerne une première mise en place.

### Conditions et sécurité des données

- Réserver une organisation de recette existante, un compte fictif et un opérateur autorisé. Vérifier les droits initiaux, le catalogue, les échéances et les droits cumulés. Aucun changement de métier, d’action technique, d’abonnement ni de facturation. L’organisation est fixe pour cette recette. Le choix interactif entre plusieurs organisations reste à qualifier.
- Confirmer que les deux sites de préproduction relèvent du même périmètre de confiance. PHP de Rapport doit pouvoir lire le code et la configuration privés de CONNECT. Le [contrôle d’accès](../../avereo-app-connect/backend/src/Security/LightAccess.php) utilise la connexion CONNECT dans une transaction en lecture seule. La configuration contient des secrets privilégiés. Vérifier les permissions, les restrictions PHP et l’accord sur cet accès avant activation. Si les sites doivent rester isolés, maintenir Light fermé.
- Vérifier HTTPS, PHP 8.4, PDO MySQL, cURL, les certificats et les sorties vers IGN, RNB, BDNB, ADEME et API Carto. Vérifier aussi les appels cartographiques et Géorisques du navigateur. Les adresses, repères et identifiants utiles sont transmis aux fournisseurs. Limiter la recette à des sites publics. Aucun dossier, observation, rapport, export ou historique applicatif Light. Examiner à part la conservation des traces hébergeur et fournisseurs, masquer les paramètres des tickets et exclure les données de localisation des comptes rendus publics.
- Sauvegarder les deux versions, les paramètres privés, le catalogue, les accès et leur projection avant intervention. Vérifier la restauration et relever les identifiants des versions précédentes. Arrêter en cas de divergence ou de risque pour un autre service.

### Installation après accord

1. Vérifier la branche et le même identifiant de commit avant chaque action manuelle, avec `cible=preproduction`. Livrer [Rapport](../../../.github/workflows/deploy-rapport-o2switch.yml) en premier. Vérifier Full et le refus de `/light/` sans configuration. Livrer ensuite [CONNECT](../../../.github/workflows/deploy-connect-o2switch.yml). Comparer les versions installées aux deux paquets et contrôler le portail existant. Ne pas changer la configuration Full pour tester Light.
2. Dans la configuration privée `connect-preprod/config.php` hors site, vérifier `APP_ENV` à `preprod` ou `preproduction`, la base de recette et les réglages existants `IDENTITY_ACCOUNT_PROVISIONING_URL` et `IDENTITY_ACCOUNT_PROVISIONING_SECRET`. Contrôler le fichier privé partagé `TRIAL_ACCESS_POLICY_FILE` au format v1, lisible, sans lien symbolique et actualisable par CONNECT. Définir `RAPPORT_LIGHT_ORGANIZATION_ID` avec l’identifiant numérique vérifié et `APP_LAUNCH_RAPPORT_LIGHT_URL` à `https://rapport-preprod.avereo.fr/light/entry.php`. Générer hors dépôt une clé aléatoire `APP_LAUNCH_RAPPORT_LIGHT_SECRET` d’au moins 32 caractères, réservée à cette entrée.
3. Préparer `$HOME/.avereo/rapport-preprod/light.php` hors site avec les chemins absolus constatés. Le répertoire `src` est voisin du répertoire `public` de CONNECT. Protéger ce fichier, vérifier que le sous-répertoire privé `light-nonces` sera accessible en écriture et que le fichier des accès est lisible. Le réglage facultatif `club_slh` active les couleurs du Club et son [logo ou libellé](#logo-club).

```php
<?php
declare(strict_types=1);
require_once '/CHEMIN_CONNECT_PREPROD/src/autoload.php';
return \Avereo\Connect\Security\LightAccess::preproduction(
    '/CHEMIN_PRIVE/connect-preprod/config.php'
) + ['club_slh' => true];
```

4. Depuis le répertoire du serveur CONNECT, consulter le catalogue avec le chemin privé vérifié dans `CONFIG`. Uniquement si le code est absent, prévisualiser son ajout pour le slug de l’organisation retenue et le sujet de l’opérateur habilité.

```sh
php bin/manage-catalog.php --config="$CONFIG" --list
php bin/manage-catalog.php --config="$CONFIG" --code=rapport-light \
  --name="Rapport Light" --description="Consultation à partir d’une adresse" \
  --launch-url=https://rapport-preprod.avereo.fr/light/entry.php \
  --status=active --display-order=100 --organization-slug="$SLUG" --actor-subject="$SUBJECT"
```

5. Relire la prévisualisation. L’option `--confirm` écrit en base et nécessite l’accord pour cette opération. Si le code existe, vérifier le rattachement et les échéances avant tout changement. Une réinscription peut les écraser. Vérifier le refus sur le compte sans droit, puis [attribuer uniquement Rapport Light](../../avereo-app-connect/docs/administration-comptes.md) au compte fictif de recette.

### Recette depuis CONNECT

Pour le correctif, rejouer les [contrôles du compte](#compte-et-informations-de-light) dans le même environnement. Vérifier le profil effectif, les liens depuis le menu et le pied de page et la disponibilité des contenus avec le seul droit Light. Au relevé du 17 décembre, les mentions du portail contiennent encore des champs à compléter et le site de confidentialité demande une authentification. Faire vérifier les textes et leur accessibilité avant toute ouverture élargie.

1. Ouvrir [CONNECT de préproduction](https://connect-preprod.avereo.fr/) dans une nouvelle fenêtre privée, en évitant les anciennes sessions Full et les caches installés. Vérifier l’entrée **Rapport Light**, l’identité AVEREO, l’absence d’éditeur et le refus des dossiers Full, des API privées et de la carte RGA autonome. Vérifier le refus depuis une autre organisation et sans session.
2. Rechercher une adresse publique et choisir la proposition. Déplacer le point dans puis hors de l’emprise, activer les contours RGA et valider le repère. Contrôler références, dates, parcelle, BDNB, DPE, Géorisques et limites de confiance. Tout déplacement doit invalider les résultats. En immeuble, aucune attribution de DPE à un appartement sur la seule adresse.
3. Dans une seconde session d’administration autorisée, vérifier le cumul avec un autre droit existant, puis retirer Light seul. Contrôler refus à la prochaine requête, fermeture de l’onglet actif au prochain contrôle (toutes les 30 secondes ou au retour au premier plan), maintien de l’autre accès et intégrité des dossiers Full. Mesurer le délai observé, sans garantie multi-appareils. Tester aussi le retour au portail et l’expiration.
4. Consigner versions, résultats, écarts et décision dans le suivi privé, sans adresse personnelle ni ticket. Arrêter en cas de fuite de données, droit indu, attribution erronée ou défaut de retrait.

### Retour arrière

Retirer l’autorisation Light du compte de recette et vérifier la projection, puis désactiver son entrée de catalogue si elle a été ajoutée pour cet essai. Retirer le fichier privé Light et les seuls réglages dédiés, invalider la clé de lancement. En urgence, couper d’abord l’entrée privée. Rétablir les versions sauvegardées de CONNECT puis Rapport si nécessaire, sans écraser d’autres changements de droits. Recontrôler le refus de Light, les autres applications, les accès Full et leurs dossiers.

## Mise en production

À partir de Rapport 2.6.0 et CONNECT 2.4.0, Light accepte aussi `rapport.avereo.fr`. La livraison ne l’ouvre pas : sans configuration privée de production, `/light/` répond 503 et la tuile reste absente. L’ouverture est une opération distincte, soumise à accord.

Chaque environnement est cloisonné par le [garde de Rapport](../frontend/public/light/guard.php) et par [CONNECT](../../avereo-app-connect/backend/src/Security/LightAccess.php). Une configuration de préproduction est refusée en production, et inversement. Le [test des hôtes](../tests/light-hosts.php) le vérifie sur le paquet.

Avant d’ouvrir Light :

1. Terminer la recette de préproduction, y compris les points ouverts sur les mentions légales, la politique de confidentialité et les CGU, encore signalées « à publier » dans la notice.
2. Vérifier que la gestion des accès par compte est active dans CONNECT de production : `IDENTITY_ACCOUNT_PROVISIONING_URL`, `IDENTITY_ACCOUNT_PROVISIONING_SECRET` et `TRIAL_ACCESS_POLICY_FILE`, avec le pont correspondant sur le site AVEREO. Sans elle, le droit Light ne peut pas être attribué.
3. Définir dans `connect-production/config.php` `RAPPORT_LIGHT_ORGANIZATION_ID`, `APP_LAUNCH_RAPPORT_LIGHT_URL` à `https://rapport.avereo.fr/light/entry.php` et une clé `APP_LAUNCH_RAPPORT_LIGHT_SECRET` nouvelle, différente de celle de préproduction.
4. Créer `$HOME/.avereo/rapport/light.php` sur le modèle de la préproduction, avec le code de CONNECT de production et `LightAccess::production('/CHEMIN_PRIVE/connect-production/config.php')`.
5. Sauvegarder la base CONNECT, ajouter `rapport-light` au catalogue avec l’adresse de production, d’abord en prévisualisation, puis attribuer le droit à un seul compte et rejouer la recette.

Pour refermer Light, retirer `light.php`. Les dossiers et Rapport Full ne sont pas concernés.
