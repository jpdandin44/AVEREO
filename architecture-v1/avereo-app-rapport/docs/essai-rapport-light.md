---
project: avereo-app-rapport
document_type: verification-locale
title: Rapport Light — Recherche libre et contrôle du bâtiment
status: active
version: git
created: 2026-12-16
updated: 2026-12-16
owner: jpdandin
tags: [rapport, slh, bdnb, dpe, localisation, georisques, rga]
---

# Vérifier le bâtiment à partir de l’adresse

## Cadrage

L’utilisateur saisit uniquement l’adresse. Les observations et la génération de rapports restent réservées à Rapport Full. La recherche libre du 16 décembre 2026 complète un premier essai sur deux lieux publiés, choisis avant la collecte, pour confronter la proposition de la Base Adresse Nationale (BAN), le contour du Référentiel national des bâtiments (RNB), le groupe BDNB et le périmètre des DPE. Il ne mesure aucun taux de réussite national. Le [parcours historique d’habitologie](habitologie-light-plan.md) conserve ses dossiers et sa synthèse de visite.

## Développement local

La branche `feat/rapport-light-local` part de `c2c03e4`. La [page d’essai](../frontend/preview/light/light.jsx) réutilise [CadastralMap](../frontend/src/LocationMap.jsx), [moveVisitPoint](../frontend/src/visitPoint.js) et [locationConfirmed](../frontend/src/locationMap.js) de Rapport. Les contrôles et les contours RNB sont propres à cette page. Le clic ou le glisser déplace le point en mémoire et impose de le confirmer de nouveau. La confirmation porte sur le lieu.

### Habillage et configuration

La page Light reste dans l’application Rapport. Elle partage la carte, le déplacement et la confirmation du repère avec Full. Son entrée locale indépendante évite d’initialiser l’éditeur, les dossiers et les brouillons. Le candidat Rapport 2.2.0 ajoute cette fonction de revue dans le dépôt. Le contrôle de version inclut le répertoire `frontend/preview`. La compilation destinée à Full ne contient ni la page Light ni son service local.

Le [catalogue visuel](../frontend/preview/light/appearance.js) propose deux choix fixes. Le logo officiel commun AVEREO et le nom de l’application restent en tête à gauche. Le menu **Aperçu local** permet de comparer les variantes en conservant la consultation en cours.

| Aperçu local | Affichage |
| --- | --- |
| [AVEREO](http://127.0.0.1:5196/) | Présentation par défaut, également utilisée si le choix est inconnu. |
| [AVEREO + Club SLH](http://127.0.0.1:5196/#club-slh) | Mention secondaire du Club Soigner l’Habitat, liseré vert lime, marine et accents décoratifs. Les boutons d’action principaux, états, légendes et couleurs de repérage restent identiques. |

Le [serveur local](../frontend/preview/light/serve.mjs) accepte uniquement le logo PNG prévu à l’emplacement ignoré `frontend/.cache/logo-club.png` si son empreinte correspond. Sans ce fichier, le nom du Club s’affiche en texte. Le dépôt ne contient ni le logo du Club, ni son archive, ni ses polices. La variante n’importe aucun script du kit. Le fragment de l’adresse de la page sélectionne seulement un aperçu. Aucun enregistrement de préférence, chargement de code libre, accès ou ouverture de compte.

Le réglage futur dans CONNECT reste à qualifier. Seul l’administrateur de l’organisation pourra choisir un habillage approuvé pour son organisation. La modification des applications et du catalogue restera réservée à `avereo_admin`. Ce candidat ne fournit pas ces autorisations et ne modifie aucun contrôle de session.

Vérifications locales du 16 décembre avec [les tests du catalogue](../frontend/tests/rapport-light-appearance.test.mjs) et Chrome aux largeurs 1 280, 390 et 320 pixels. Le choix au clavier, le retour à AVEREO, la variante inconnue, le repli texte simulé sans logo du Club et le maintien des informations pendant le changement ont été contrôlés.

### Sécurité et données

La consultation est réservée au poste local. Le serveur écoute sur `127.0.0.1:5196`. Les demandes de recherche d’adresse et de bâtiment utilisent un chemin fixe, le corps JSON de la requête et des fournisseurs prédéfinis. Ne pas exposer ce serveur de démonstration sur un réseau. Aucune mise en production ni mise à disposition du Club n’est prévue par cette branche. Les deux exemples conservent leur relevé bâtiment et DPE. Dans les deux modes, la confirmation transmet en direct les coordonnées précises à Géorisques depuis le navigateur. Les règles de traitement et de journalisation du fournisseur s’appliquent. Light ne conserve pas les résultats de risques après changement du lieu. Les détails d’appartements et l’historique des recherches ne sont pas conservés. Une qualification du service hébergé, des habilitations, de la conservation des traces et des limites des fournisseurs reste nécessaire.

Le [service de contours](../frontend/preview/light/rgaData.mjs) accepte seulement des requêtes locales de scripts de même origine pour les fichiers de dessin prévus dans le [manifeste](../data/rga/interactive/provenance.json). Il relit et vérifie leur empreinte avant envoi. Aucun dossier de données n’est copié dans la compilation Light. Les contrôles de requête de l’aperçu ne constituent pas une habilitation. La carte autonome, ses transferts et ses routes de session restent hors de l’essai. Toute extension à un service hébergé nécessitera de qualifier les droits RGA et la distribution des données.

### Superposer le RGA sur la carte

La recherche libre et les exemples utilisent la même [carte Light](../frontend/preview/light/LightMap.jsx). **Superposer le RGA** est coché à l’ouverture, sur la vue aérienne comme sur le plan cadastral. Régler **Intensité des couleurs** de 0 à 80 % (40 % au départ). Jaune, orange et rouge indiquent respectivement les niveaux faible, moyen et fort. Décocher la case pour retrouver le fond seul avec les parcelles et les bâtiments.

Choisir **Déplacer le point** et glisser la pointe ou cliquer sur la carte. La vue conserve le zoom pendant le déplacement. **Recentrer** ramène la carte sur le repère et permet de réessayer après une erreur de chargement. Le dessin est disponible avant validation. Seul **Confirmer le repère** déclenche la première consultation des risques en ligne. Un déplacement impose une nouvelle confirmation.

Les [contours 2026 de Rapport](../api/rga.md) sont simplifiés pour l’affichage en métropole hors Paris. L’absence de couleur ne permet pas de conclure à l’absence de risque. Les limites visibles ne définissent pas une limite de parcelle. La couleur sous le repère ne remplace jamais la réponse de Géorisques.

Contrôles du 16 décembre dans Chrome et [tests du service local](../frontend/tests/rapport-light-overlay.test.mjs). Sur le plan cadastral de Marseille, le glissement de l’entrée au toit fait passer la pointe de l’orange au rouge sans appel de risques. À Martres-Tolosane, le point de départ se trouve dans l’orange. Contrôle du zoom, de l’intensité, du changement de fond et d’habillage, des largeurs simulées de 320 et 390 pixels et de la reprise après une indisponibilité simulée des contours.

### Géorisques et RGA au repère confirmé

Après **Confirmer le repère**, lire sous la carte le zonage de retrait-gonflement des argiles (RGA), puis les statuts à l’adresse associée par Géorisques et sur la commune. Déplier les autres risques naturels et les risques technologiques pour comparer les deux périmètres. Le lien vers la synthèse officielle est proposé si son adresse web est validée et reprend les coordonnées demandées. Aucun rapport AVEREO généré.

Le [bloc de consultation](../frontend/preview/light/PointRisks.jsx) et les [appels publics](../frontend/preview/light/risks.js) sont communs aux exemples et à la recherche libre. Après confirmation, un point hors contour reste un lieu interrogeable sans permettre d’identifier la construction. Le changement de lieu, le début d’une correction ou le retour au point initial retire les résultats et annule les appels. **Actualiser les risques** relance uniquement ces deux sources. Une réponse manquante ou invalide laisse l’autre source exploitable. Le changement de fond ou d’habillage ne déclenche aucun appel de risques.

Contrôle dans Chrome le 16 décembre 2026 avec les deux exemples publics. Les valeurs sont des constats de consultation et peuvent évoluer.

| Lieu demandé | Zonage au repère | Synthèse à l’adresse | Sur la commune |
| --- | --- | --- | --- |
| Martres-Tolosane, point initial | Exposition moyenne | Risque modéré | Risque important |
| Marseille, entrée du 280 boulevard Michelet | Exposition moyenne | Risque modéré | Risque important |
| Marseille, repère déplacé sur la Cité radieuse | Exposition forte | Risque modéré | Risque important |

Pour le dernier point, Géorisques associe la voie d’accès aux espaces verts. La différence entre zonage et synthèse reste visible. Aucun millésime de carte, état du bâtiment ou diagnostic de sol ne peut être déduit de ces seules réponses. Voir le [contrat des deux appels](../api/georisques.md).

Les [sept tests de risques](../frontend/tests/rapport-light-risks.test.mjs) couvrent notamment la confirmation, l’ordre des coordonnées, les erreurs, les liens et l’annulation. Contrôle du déplacement au clic et par glissement, des deux variantes visuelles et des largeurs simulées de 390 et 320 pixels. Réponses retardées et pannes partielles ou totales simulées dans Chrome, avec maintien des données BDNB et DPE. Aucun essai de charge ni contrôle sur téléphone physique.

### Recherche libre en direct

Dans [Rapport Light local](http://127.0.0.1:5196/), choisir **Recherche libre**, saisir le numéro, la voie, le code postal et la commune puis cliquer sur **Rechercher**. Sélectionner une proposition de l’IGN. Sur la vue aérienne ou le plan, utiliser **Déplacer le point** puis cliquer ou glisser sur le toit. **Viser le bâtiment lié** propose un point RNB quand il existe. **Confirmer le repère** déclenche une nouvelle vérification. Corriger l’adresse ou le point invalide les résultats. **Effacer** vide la consultation. Les deux exemples prédéfinis restent disponibles séparément.

- [Interface](../frontend/preview/light/FreeSearch.jsx) et [résultats](../frontend/preview/light/Findings.jsx) dans la page locale uniquement. Aucun dossier, historique, export, observation ni droit CONNECT. Aucune adresse dans l’URL locale. Les appels au [service local](../frontend/preview/light/sources.mjs) utilisent POST sur la boucle locale, avec contrôle d’origine et réponse sans mise en cache. Aucun journal d’adresses dans ce service.
- Saisie sans envoi à chaque touche. La demande explicite transmet la recherche à l’IGN. Le choix charge la carte IGN et les contours RNB proches. La confirmation envoie la position au RNB et à API Carto, puis interroge la BDNB et l’ADEME avec les identifiants disponibles. Les fournisseurs traitent ces requêtes selon leurs propres règles. La consultation nécessite un accès internet.
- Au plus cinq propositions. Les contours des constructions existantes sont cherchés autour du point. Une seconde zone plus petite complète une première page saturée, dans la limite de 100 constructions par requête RNB. Aucune sélection automatique par proximité. Les points hors contour, en limite, dans une cour, les chevauchements et les recherches partielles ne suffisent pas à attribuer un DPE. Un contour manquant reste possible.
- Le numéro de parcelle et l’identifiant bâtiment ne se substituent pas l’un à l’autre. Distinguer les résultats de l’adresse, la construction au point et les propriétés du groupe. Les informations BDNB sont déclaratives ou issues de rapprochements. Vérifier les incohérences avant emploi.
- [Sélection des diagnostics](../frontend/preview/light/dpe.js) sur les logements existants depuis juillet 2021. Une classe exige un contour unique, des liens BAN, RNB et BDNB cohérents, un périmètre compatible, des dates recevables et une seule fiche concordante après dédoublonnage et exclusion des remplacements connus. La recherche ADEME est plafonnée à 200 lignes. En cas de troncature ou de doublons contradictoires, les décomptes sont partiels, aucune classe n’est affichée. Les appartements restent agrégés. Un groupe de plusieurs maisons ne permet pas de confirmer un seul logement. Une reprise RNB peut dépendre de l’adresse. Contrôler le document source et les attestations ultérieures.
- Cas de contrôle du 16 décembre. Chrome a rejoué les exemples par la recherche libre. À Toulouse, une maison dans un groupe de huit logements a donné lieu à une réserve. Une maison issue du jeu public ADEME, sélectionnée pour disposer des deux identifiants, a permis de comparer avec succès les deux étiquettes à la fiche source après repérage. Aucun enregistrement de cette adresse ni du diagnostic dans le projet. Ces exemples ne mesurent pas la couverture générale.
- La suite de Rapport passe avec 339 tests, dont 25 pour Light, incluant [sept tests de recherche et d’attribution](../frontend/tests/rapport-light-live.test.mjs). Les deux compilations locales réussissent. Pour relancer les contrôles de Rapport, exécuter `npm.cmd test` puis `npm.cmd run build` dans `frontend/`. Dans Chrome, déplacement au clic et par glissement, changement de fond, affichage étroit simulé, effacement et absence de persistance applicative vérifiés. Avec réponses simulées, contrôle de la saisie sans requête, des résultats vides, des erreurs et des réponses tardives après modification du lieu.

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

Depuis `frontend/`, avec les dépendances du projet installées par `npm.cmd ci`, lancer `node preview/light/serve.mjs` puis ouvrir [la page locale](http://127.0.0.1:5196/). Arrêt au clavier avec Ctrl+C dans le terminal de lancement. La [construction isolée](../frontend/preview/light/serve.mjs) sert la page, ses ressources et le service de recherche sur la boucle locale. Les fonds de carte IGN restent en ligne. Les boutons choisissent les deux adresses prédéfinies. Le raccourci de chaque lieu utilise un contour témoin explicitement présélectionné pour l’exercice. La [vérification géométrique](../frontend/preview/light/match.js) s’effectue sur les seuls contours obtenus pour ces adresses. Les exemples conservent les relevés de repérage, de bâtiment et de DPE. La couche cartographique est locale. La synthèse Géorisques et l’exposition RGA au point sont consultées en direct après confirmation. La recherche libre utilise les réponses courantes des fournisseurs.

1. Confirmer le point de la maison et vérifier la réserve sur le nom de voie. Déplacer le point à l’extérieur du bâtiment. Les informations disparaissent dès la correction.
2. Choisir Marseille et confirmer la position initiale. Vérifier le refus hors contour. Cliquer sur le grand bâtiment, glisser le repère ou utiliser le raccourci puis confirmer. Vérifier l’avertissement d’adresse et l’absence de classe collective.
3. Revenir au point initial ou changer d’adresse. Aucune confirmation antérieure ne doit subsister.

La commande facultative `node preview/light/collect.mjs` renouvelle les appels publics pour ces deux exemples exclusivement. Elle produit `cases.local` ignoré par Git. Comparer les tableaux `cases` avec le relevé de référence avant toute actualisation. Un nouveau relevé ne modifie pas la démonstration. La sélection des cas et les textes de comparaison doivent être revus en cas d’évolution.

### Vérifications et limites du premier essai

- Deux collectes à 17 h 55 et 17 h 59 UTC donnent des tableaux identiques. Une collecte complète effectue deux recherches IGN, quatre appels BDNB, huit appels RNB, quatre consultations de parcelle et deux appels ADEME, hors cartes et recherches exploratoires. Les [limites de BDNB Open](https://bdnb.io/services/services_api/) restent à prendre en compte.
- Les [six contrôles ciblés](../frontend/tests/rapport-light.test.mjs) passent avec `node --test tests/rapport-light.test.mjs`. La suite `npm.cmd test` réussit avec 320 tests, dont ces six. La compilation de Rapport par `npm.cmd run build` réussit avec les avertissements de taille et d’import mixte de Vite. Celle de la page est distincte.
- Chrome sur ordinateur et en largeur simulée de 390 pixels. Clic, glissement, changement de fond, correction, avertissements, absence de débordement horizontal et remise à zéro vérifiés. Pendant ce premier parcours antérieur à l’intégration de Géorisques, sans ouverture des liens, seules la boucle locale et les tuiles IGN ont été sollicitées. Aucune entrée observée dans localStorage, sessionStorage ou IndexedDB sur cette origine. Aucun appareil mobile physique ni contrôle de charge.
- Aucune identification d’appartement, vérification de validité d’un DPE individuel, recherche dans le neuf ou évaluation de l’état du bien. Le contrôle positif réalisé ensuite est documenté dans la section sur la recherche libre.

### Option d’accès à instruire pour D02

Préférer une entrée de consultation Light dans Rapport avec une habilitation nominative vérifiée par CONNECT et côté serveur pour l’organisation active. La [passerelle](../frontend/public/connect/gate.php) utilise déjà `rapport`. Les [actions de profil](../frontend/public/api/profile-access.php) incluent la lecture de dossiers, et [l’éditeur Full](../frontend/src/App.jsx) enregistre automatiquement un brouillon. Une catégorie supplémentaire dans l’éditeur ne suffit donc pas à isoler Light.

Proposer le choix de parcours avant le chargement de l’éditeur, de tout brouillon, de la liste des dossiers et des caches privés. Le seul accès Light devrait permettre la consultation des sources, sans lecture des dossiers, observations, photos, génération, export ou reprise. Le refus doit aussi s’appliquer aux accès directs à l’API. Un titulaire des deux droits conserve un accès Full séparé. Vérifier le cloisonnement des données locales sur poste partagé, le changement d’organisation et la révocation. L’essai ne modifie aucune politique d’accès et ne valide pas cette solution.

## Préproduction

Non engagée. Les accès réels et leur retrait, les sources en conditions d’utilisation et le pilote restent à qualifier.

## Mise en production

Non engagée. Aucun déploiement, droit, abonnement ou changement de stockage.
