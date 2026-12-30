---
project: avereo-app-rapport
document_type: manuel-utilisateur
title: Rapport Light — Manuel utilisateur
status: active
version: git
created: 2026-12-30
updated: 2026-12-30
owner: jpdandin
tags: [rapport, light, manuel, dpe, georisques]
---

# Rapport Light

**Manuel utilisateur · Édition 1.2.0**

Avec Rapport Light, tu peux retrouver un bâtiment sur une carte, vérifier son lien avec une adresse et consulter les diagnostics énergétiques et les risques disponibles.

## 1. Ouvrir Rapport Light

1. Connecte-toi à **CONNECT** avec ton compte.
2. Dans **Mes applications**, repère la tuile **Rapport Light** et clique sur **Ouvrir l’application**.
3. Dans l’onglet qui s’ouvre, cherche le titre **Vérifier le bâtiment** et le champ **Adresse du bien**. Si tu passes par le Club, son logo ou son nom apparaît dans le bandeau.

![Page d’accueil avec le champ Adresse du bien et les trois étapes de consultation.](illustrations/light/accueil.png)

*Le bouton Rechercher est grisé tant que le champ est vide.*

Pour retrouver ce guide, ouvre **Mon compte** en bas à gauche puis choisis **Manuel utilisateur**. Il s’ouvre dans un nouvel onglet. Ferme cet onglet pour reprendre ta consultation dans Light.

> **Avant de commencer** — Prépare l’adresse et, si possible, un élément qui t’aidera à reconnaître le toit. Light ne conserve aucun historique de recherche et ne crée ni dossier ni rapport à télécharger.

## 2. Choisir la bonne adresse

1. Dans **Adresse du bien**, saisis le numéro, la voie, le code postal et la commune. Laisse de côté les noms des occupants et les codes d’accès.
2. Clique sur **Rechercher**. Le bouton devient actif à partir de trois caractères. L’IGN propose alors les adresses trouvées.
3. Sous **Choisis une adresse**, compare le numéro et la commune avant de cliquer sur la ligne qui correspond au bien. La carte s’ouvre.

![Recherche du 280 boulevard Michelet à Marseille. La première proposition porte le numéro 280, la suivante indique une localisation approximative.](illustrations/light/recherche.png)

*À Marseille, choisis « 280 Boulevard michelet 13008 Marseille ». La ligne « Tunnel prado sud » ne désigne pas le numéro 280.*

### Si tu ne trouves pas le bon numéro

**Localisation approximative** indique que le résultat ne situe pas précisément le numéro. Précise la recherche ou, si tu connais les lieux, retrouve le toit sur la carte avant de confirmer.

**Aucune proposition** — Vérifie l’orthographe de la voie et précise la commune. Si le service d’adresses est indisponible, réessaie un peu plus tard.

**Effacer** retire la recherche et les résultats affichés. Utilise ce bouton pour passer à un autre bien.

> **Où vont les données ?** L’IGN reçoit la recherche. Le lieu choisi est transmis aux services publics de cartographie, au RNB, à la BDNB et à l’ADEME. Après confirmation, Géorisques reçoit aussi les coordonnées du repère.

## 3. Placer le repère sur le toit

La **pointe** du repère bleu indique l’endroit interrogé. Après une recherche, elle peut tomber près du bâtiment, dans la rue ou dans un jardin.

![Avant le déplacement, la pointe est à droite du bâtiment, dans les arbres.](illustrations/light/avant.png)

*Avant — La pointe se trouve dans les arbres, à droite du toit.*

![Après déplacement, la pointe se trouve à l’intérieur du contour bleu du bâtiment allongé.](illustrations/light/apres.png)

*Après — La pointe est sur le toit, à l’intérieur du contour bleu.*

1. En **Vue aérienne**, zoome avec **+**. Si les couleurs gênent la lecture, décoche **Superposer le RGA** quand cette option est proposée. Le **Plan cadastral** aide à situer les limites de la parcelle.
2. Clique sur **Déplacer le point**. Clique ensuite au milieu du toit ou fais glisser le repère. Évite les bords et les zones où deux contours se chevauchent.
3. Vérifie la pointe, clique sur **Confirmer le repère** et attends la fin de la vérification. Les résultats apparaissent à côté de la carte ou plus bas sur un écran étroit.

![Commandes Confirmer le repère, Déplacer le point et Point initial.](illustrations/light/actions.png)

### Pour corriger le point

**Recentrer** ramène la carte sur le repère. **Point initial** remet le repère à la position proposée lors de la recherche. Si **Viser le bâtiment lié** apparaît, tu peux essayer ce raccourci puis vérifier le toit.

> **Après chaque déplacement**, confirme de nouveau le repère. Pour relancer la consultation au même endroit, utilise **Vérifier à nouveau**.

## 4. Vérifier la correspondance

Lis d’abord le message en haut d’**Informations disponibles**. Le bleu désigne le bâtiment pointé, le vert un bâtiment lié à l’adresse dans le Référentiel national des bâtiments (RNB). Les pointillés indiquent les autres contours.

![Alerte Correspondance à vérifier. Le RNB rattache ce bâtiment à une autre adresse.](illustrations/light/correspondance.png)

*À Marseille, la pointe se trouve sur le toit, mais le RNB indique une autre adresse. Garde les données du point et celles de l’adresse séparées.*

| Message affiché | Que faire ? |
| --- | --- |
| Bâtiment concordant | Le contour, l’adresse et le groupe de bâtiments concordent. Poursuis la lecture sans en déduire le numéro d’un appartement. |
| Correspondance à vérifier | Relis le motif et vérifie le toit et le numéro. Si le doute persiste, évite d’attribuer les données de l’adresse au bâtiment pointé. |
| Point hors bâtiment | La pointe est hors des contours chargés. Déplace-la sur le toit et confirme à nouveau. |
| Point ambigu | Zoome et vise l’intérieur d’un seul contour, loin des limites. |
| Contours indisponibles | Reste au niveau de l’adresse et réessaie plus tard pour vérifier le bâtiment. |

### Distinguer la parcelle, le bâtiment et le groupe

**Parcelle au point** indique le terrain sous le repère. **ID-RNB** identifie le bâtiment reconnu à cet endroit. Une même parcelle peut porter plusieurs bâtiments.

![Exemple BDNB avec deux groupes à l’adresse et des caractéristiques de groupe.](illustrations/light/groupe.png)

*La Base de données nationale des bâtiments (BDNB) indique ici deux groupes à l’adresse. La hauteur et l’emprise au sol peuvent concerner plusieurs constructions du même groupe.*

## 5. Lire les diagnostics énergétiques

Dans **ADEME · Diagnostics énergétiques**, commence par le type de diagnostic de performance énergétique (DPE). Vérifie ensuite combien de fiches correspondent à la fois à l’adresse et au bâtiment.

![Décompte ADEME de Marseille avec 57 DPE d’appartements à l’adresse, dont trois concordants, et aucune étiquette attribuée.](illustrations/light/diagnostics.png)

*Exemple du 280 boulevard Michelet. Les trois fiches concordantes font déjà partie des 57 DPE à l’adresse.*

### Pourquoi aucune étiquette ici ?

- **57 DPE à l’adresse** concernent des appartements. Aucun DPE d’immeuble ni de maison ne figure dans ce décompte.
- **3 DPE avec cet ID-RNB** portent l’identifiant du bâtiment pointé. Les mêmes trois fiches figurent aussi dans **Adresse et ID concordants**.
- **Aucune étiquette attribuée** — Le lien avec le bâtiment reste à vérifier. Un DPE d’appartement concerne un seul logement et ne donne pas la classe de l’immeuble.

### Si une étiquette s’affiche

Vérifie si elle concerne une maison ou l’immeuble. Lis les deux classes **Énergie** et **Climat**, la référence, la date d’établissement et la fin de validité publiée. Vérifie aussi le diagnostic original et toute attestation ultérieure.

> **Si les données manquent** — Un DPE peut exister sous une autre référence. Si les résultats sont partiels, seuls les diagnostics lisibles sont comptés. Si la source est indisponible, réessaie plus tard.

## 6. Consulter les risques

Après avoir confirmé le repère, fais défiler la page jusqu’à **Géorisques**, sous la carte. Pour le retrait-gonflement des argiles (RGA), trois indications peuvent différer.

| Indication | Zone concernée |
| --- | --- |
| Zonage au repère | Le point précis que tu as confirmé sur la carte. |
| À l’adresse | L’adresse retenue par Géorisques. Vérifie le libellé, car il peut s’agir d’une adresse voisine. |
| Sur la commune | L’ensemble de la commune. Ce niveau ne suffit pas pour décrire le terrain. |

![Commandes de superposition du RGA avec intensité des couleurs à 40 % et légende faible, moyen et fort.](illustrations/light/calque.png)

*Si l’option est disponible, coche « Superposer le RGA » sur la carte. Le jaune indique un niveau faible, l’orange un niveau moyen et le rouge un niveau fort. Le curseur règle uniquement la visibilité des couleurs.*

### Si les résultats sont indisponibles

![Rubrique Géorisques avec le bouton Actualiser les risques et les trois informations indisponibles.](illustrations/light/risques.png)

Attends un instant puis clique sur **Actualiser les risques**. Si les données reviennent, vérifie l’adresse associée et consulte aussi les autres risques naturels et technologiques. Utilise le lien vers la synthèse Géorisques s’il est proposé.

> **Une donnée manquante ou une zone sans couleur ne prouve pas l’absence de risque.** Les contours de la carte sont simplifiés. Cette consultation ne remplace ni une étude de sol ni un diagnostic du bâtiment.

## 7. Quitter Light et retrouver l’accès

Ouvre **Mon compte** en bas à gauche. Tu peux y retrouver ton profil, le catalogue **Mes applications**, les mentions légales, la politique de confidentialité et les conditions d’utilisation.

![Menu Mon compte ouvert avec les entrées Manuel utilisateur et Se déconnecter de Light.](illustrations/light/compte.png)

*Le numéro de version se trouve en bas du menu. Sur le site de préproduction, il est précédé de la mention « Préproduction ».*

### Pour terminer la consultation

1. Choisis **Se déconnecter de Light**. Si tu souhaites garder la consultation ouverte, annule la demande de confirmation.
2. Confirme pour effacer la consultation et revenir à CONNECT. Le lien **Retour à CONNECT** dans le bandeau permet aussi de quitter Light.
3. **CONNECT reste ouvert.** Sur un appareil partagé, déconnecte-toi également de CONNECT avant de partir.

### En cas de difficulté

**La tuile Rapport Light est absente** — Vérifie le compte utilisé dans CONNECT. Si la tuile manque toujours, demande au responsable de tes accès de vérifier tes droits.

**Accès à Rapport indisponible** — Vérifie ta session dans CONNECT, puis utilise **Réessayer**. Si nécessaire, rouvre Light depuis la tuile.

**Consultation interrompue** — Vérifie ta connexion, puis confirme à nouveau le repère. Si seule la rubrique Géorisques est indisponible, utilise **Actualiser les risques**.

> **Pour demander de l’aide**, indique la version affichée, l’action effectuée et le message exact. Si tu joins une capture, limite-la à la zone utile et masque les données personnelles.

---

*Le menu illustre la version locale 1.2.0. L’accueil provient de la préproduction 1.1.0 du 30 décembre 2026. Les vues et résultats de Marseille datent des 22 et 25 décembre 2026. Les données peuvent évoluer.*
