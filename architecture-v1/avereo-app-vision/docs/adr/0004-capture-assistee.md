---
project: avereo-app-vision
document_type: decision
title: Capture assistée — télémètre Bluetooth, profondeur ARCore, LiDAR
status: proposed
version: git
created: 2026-11-29
updated: 2026-11-29
owner: jpdandin
tags: [vision, capture, lidar, bluetooth, arcore, webxr]
---

# ADR 0004 — Capture assistée (proposition, à valider)

Date : 2026-11-29. Statut : **proposé**, en attente de la décision du responsable. Rien n'est développé.

## Contexte

Le 29/11/2026, le responsable a comparé Vision à Visuary et demandé si un LiDAR branché à un téléphone Android permettrait de « faire la même chose ».

- **Ce que fait Visuary** (site et aide publics, lus le 29/11/2026) : capture par le capteur **LiDAR des iPhone Pro (12 à 17) et iPad Pro (2020 à 2024)**, pièce par pièce ou par zones d'environ 40 m², plan 2D et maquette 3D générés automatiquement, « précision d'environ 98 % » sans définition publiée. **Aucune capture sur Android**, aucune capture vidéo. Capture possible en mode avion, réseau nécessaire pour générer le plan.
- **Ce que fait Vision** : relevé saisi (formulaire, tracé, cotes laser saisies à la main avec contrôle de tolérance ±2 cm, R17, R29), photos, commentaires, vidéo jointe (lot 3B). Application web installable, Android et PC, hors ligne. Reconstruction 3D depuis la vidéo prévue aux lots 7 et 8 (R19 à R22).
- **Écart principal** : Vision ne produit pas de plan à partir d'une capture. La mesure se fait mur par mur, au télémètre, avec une saisie au pouce devant le client.

## Contraintes

- **Stack** : application web (React + Vite, PWA) ; une application native est un **changement de stack** (accord et ADR exigés par AGENTS.md).
- **Précision** : ±2 cm sur la pièce de référence (R29) ; tout mode qui ne la tient pas est signalé (R30).
- **Données** : logements de particuliers ; aucune donnée hors des serveurs AVEREO sans accord.
- **Licences** : MIT, BSD, Apache 2.0, SIL OFL ; toute autre licence (ou absence) = arrêt et question.
- **Terrain** : utilisable d'une main, peu de saisie (R13).

## Options

### A. Télémètre laser Bluetooth relié à Vision (Web Bluetooth)

La mesure du télémètre (types Leica DISTO, Bosch GLM « C ») arrive directement dans le champ actif de Vision : longueur d'un mur, cote laser, hauteur.

- **Faisabilité dans le navigateur** : Web Bluetooth est disponible dans Chrome sur Android et sur PC ; **pas dans Safari (iPhone)**. Les télémètres récents exposent une liaison Bluetooth basse consommation ; certains anciens modèles n'ont que du Bluetooth « classique », inaccessible au navigateur.
- **Protocoles** : **aucun protocole officiel public** trouvé ni pour Leica ni pour Bosch. Leica dispose d'un SDK Android non public ; des identifiants de service ont été relevés par la communauté. Bosch documente le Bluetooth de ses modèles « C », sans programme développeur public trouvé ; des applications tierces (magicplan, ArcSite) les intègrent par partenariat. **À VÉRIFIER** auprès des fabricants : programme partenaire, conditions d'utilisation, licence. Ne pas livrer de protocole issu de rétro-ingénierie sans accord écrit.
- **Précision** : celle du télémètre (de l'ordre du millimètre selon les fiches constructeur), qui tient R29 par construction ; aucun calcul de forme nouveau.
- **Gain** : moins de saisie, moins d'erreurs de frappe, mesure horodatée et rattachée au mur.
- **Effort** : **M** (lecture Bluetooth, choix du champ cible, appairage, tests, essais avec 1 modèle). Aucune dépendance si l'API du navigateur suffit.
- **Limites** : ne produit pas le plan automatiquement ; iPhone non couvert.

### B. Profondeur ARCore sans capteur dédié (WebXR dans Chrome Android, ou natif)

Le téléphone estime la profondeur par la caméra et le mouvement (ARCore Depth API), sans LiDAR.

- **Disponibilité** : Google indique que plus de 88 % des appareils Android actifs prennent en charge la Depth API (page « ARCore supported devices », mai 2026) ; le module « Depth Sensing » de WebXR est livré dans Chrome. Disponibilité exacte par modèle : contrôle à l'exécution.
- **Précision** : **aucun chiffre en centimètres publié** par Google ; la profondeur « brute » est plus juste mais partielle. Probablement au-delà de ±2 cm à plusieurs mètres : **à mesurer** sur la pièce de référence avant tout usage pour des cotes (R30).
- **Gain possible** : mesure rapide d'un point à un autre en réalité augmentée, ébauche de contour de pièce.
- **Effort** : **S** pour un essai de mesure ; **L** pour un tracé de pièce exploitable.
- **Limites** : précision incertaine ; comportement variable selon les téléphones ; WebXR absent de Safari.

### C. Capteur de profondeur externe (USB) + application Android native

Une caméra de profondeur ou un LiDAR externe branché en USB-C (par exemple gamme Orbbec, dont le SDK annonce Android) fournit un nuage de points.

- **Faisabilité** : le navigateur ne lit pas ces capteurs : **application Android native obligatoire** (changement de stack).
- **Logiciel à écrire** : Android n'a pas d'équivalent de RoomPlan (Apple). Il faudrait développer la reconnaissance des murs, ouvertures et pièces à partir du nuage de points : **R&D importante**, précision incertaine au départ.
- **Licences** : SDK du fabricant à vérifier (**À VÉRIFIER**).
- **Matériel** : un capteur par conseiller, alimentation et support à prévoir.
- **Effort** : **L+** (plusieurs lots).

### D. Application iOS utilisant RoomPlan (iPhone Pro / iPad Pro)

Apple fournit RoomPlan : à partir du LiDAR, il produit un modèle de pièce (exportable en USDZ, aussi sérialisable en JSON) que Vision importerait.

- **Faisabilité** : même résultat que Visuary, sur le même matériel ; **application iOS native** (changement de stack, compte développeur Apple, publication).
- **Données** : traitement sur l'appareil ; envoi vers les serveurs AVEREO uniquement.
- **Matériel** : iPhone Pro ou iPad Pro par conseiller ; Android non couvert.
- **Effort** : **L** (petite application de capture + import dans Vision + conversion vers le modèle de Vision).

### E. Reconstruction depuis la vidéo (lots 7 et 8, déjà prévus)

Rappel : photogrammétrie sur un service séparé (OVH), mise à l'échelle par les cotes laser (R19 à R22). Couvre Android sans matériel ; serveur à dimensionner (VPS actuel insuffisant) ; précision à prouver. **Effort L** ; inchangé par cet ADR.

## Comparaison

| Critère | A. Télémètre BT | B. Profondeur ARCore | C. Capteur externe | D. iOS RoomPlan | E. Vidéo (lots 7-8) |
| --- | --- | --- | --- | --- | --- |
| Plan automatique | Non | Partiel (ébauche) | Oui, après R&D | Oui | Oui, différé |
| Android | Oui (Chrome) | Oui (selon modèle) | Oui (natif) | Non | Oui |
| Reste dans la stack web | Oui | Oui (WebXR) | Non | Non | Oui (+ service serveur) |
| Précision ±2 cm (R29) | Oui, par construction | À mesurer, douteuse | À mesurer | « ~98 % », à mesurer | À prouver (R22) |
| Matériel en plus | 1 télémètre | Aucun | 1 capteur | iPhone Pro / iPad Pro | Aucun (serveur) |
| Effort | M | S (essai) à L | L+ | L | L |
| Risque principal | Protocoles non publics | Précision | Logiciel à inventer | Changement de stack | Serveur, précision |

## Décision proposée

1. **Phase 1 — Télémètre Bluetooth (option A)**, nouveau lot « 3C capture assistée » :
   - contacter Leica et Bosch pour un accès officiel au protocole (aucune rétro-ingénierie livrée sans accord écrit) ;
   - choisir **un** modèle de référence parmi ceux disponibles chez AVEREO ;
   - lecture par Web Bluetooth dans Chrome Android et PC, mesure envoyée dans le champ actif (mur, cote laser, hauteur), avec un retour visuel et sonore ;
   - mode manuel inchangé en secours ; iPhone : saisie manuelle (Web Bluetooth absent).
2. **Phase 2 — Essai de mesure ARCore (option B)**, court : sur 1 ou 2 téléphones Android, mesurer en réalité augmentée les murs de la pièce de référence et publier l'écart (R29, R30). Poursuivre seulement si l'écart est utile.
3. **Phase 3 — Décision sur le plan automatique**, après les phases 1 et 2 et la pièce de référence : choisir entre D (iOS RoomPlan, le plus court pour égaler Visuary), C (capteur externe Android) ou E (vidéo, lots 7-8), par un nouvel ADR. **Aucun changement de stack sans cet ADR.**

## Exigences proposées (à créer après validation)

| Id | Exigence | Terminé quand |
| --- | --- | --- |
| R50 | Mesure par télémètre Bluetooth : la mesure d'un télémètre appairé remplit le champ actif (longueur de mur, cote laser, hauteur) | Sur 1 Android (Chrome) et 1 PC, 10 mesures de la pièce de référence arrivent dans les bons champs, écart nul avec l'affichage du télémètre ; saisie manuelle toujours possible |
| R51 | Essai de mesure ARCore : écart publié sur la pièce de référence | Écart de chaque mur publié dans `docs/exigences.md` ; mode signalé « précision non garantie » si l'écart dépasse 2 cm (R30) |
| R52 | Décision sur le plan automatique (C, D ou E) | ADR validé par le responsable |

## Conséquences et points À VÉRIFIER

- **À VÉRIFIER** : protocoles et conditions des fabricants (Leica, Bosch) ; modèles de télémètre disponibles chez AVEREO et leur Bluetooth (basse consommation ou classique) ; précision réelle ARCore sur la pièce de référence ; licences des SDK (Orbbec, autres) si l'option C est envisagée.
- La pièce de référence au mètre laser (R29) devient nécessaire dès la phase 2.
- Aucune donnée ne quitte les serveurs AVEREO dans les phases 1 et 2 (Bluetooth et calcul sur l'appareil).
- Les options C et D demandent un ADR de changement de stack et l'accord du responsable.

## Sources consultées (29/11/2026)

- Visuary : https://visuary.com/fr/ , https://visuary.com/fr/pricing/ , https://help.visuary.com/la-capture/realiser-une-capture.md , https://help.visuary.com/la-capture/les-bonnes-pratiques-de-la-capture.md
- Bluetooth des télémètres : https://shop.leica-geosystems.com/global/disto-support , https://b4x.com/android/forum/posts/984849 , https://bosch-professional.com//measureon/measureon-servicedescription , https://magicplan.app/integrations/bosch-laser-measures , https://github.com/philipptrenz/bosch-glm-rangefinder
- ARCore et WebXR : https://developers.google.com/ar/devices , https://developers.google.com/ar/develop/java/depth/raw-depth , https://developers.google.com/ar/develop/webxr/arcore-comparison
- RoomPlan : https://developer.apple.com/augmented-reality/roomplan , https://developer.apple.com/documentation/roomplan/capturedroom
- Capteurs externes : https://www.orbbec.com/developers/orbbec-sdk , https://github.com/orbbec/OrbbecSDK_v2
