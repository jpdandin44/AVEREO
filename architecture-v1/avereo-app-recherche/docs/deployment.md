# Déploiement - AVEREO Collector Recherche

## Cible O2Switch

- Sous-domaine : `recherche.avereo.fr` (préproduction : `recherche-preprod.avereo.fr`)
- Dossier recommandé : `~/public_html/recherche`
- Contenu publié : `frontend/dist/`, c'est-à-dire la SPA, `index.php`, `connect/` (sas) et `api/` (recherche dans les formations). Aucune donnée dans le dossier publié : le corpus personnel reste dans le navigateur et la base de Collector reste hors du site.

## Prérequis (actions humaines)

1. Créer le sous-domaine dans cPanel et l'associer au dossier public.
2. Générer un secret aléatoire d'au moins 32 caractères, **différent** de ceux des autres applications.
3. Créer la configuration privée du sas, hors document root : `~/.avereo/recherche/config.php` (ou `~/.avereo/recherche-preprod/config.php`). Modèle : `avereo-platform/shared/connect-gate.config.example.php`, avec :
   - `connect_launch_secret` : le secret de l'étape 2 ;
   - `connect_launch_nonce_directory` : un répertoire anti-rejeu propre à Recherche ;
   - `connect_gate_cookie` : `AVEREO_RECHERCHE_GATE` (ou `AVEREO_RECHERCHE_PREPROD_GATE`).
4. Dans la configuration privée CONNECT : `APP_LAUNCH_RECHERCHE_URL=https://recherche.avereo.fr/connect/entry.php` et `APP_LAUNCH_RECHERCHE_SECRET` (même valeur qu'à l'étape 2).
5. Créer l'environnement GitHub `recherche` avec les secrets utilisés par le workflow (`CPANEL_*`, `O2SWITCH_*`, dont `O2SWITCH_TARGET_PATH`).
6. Lancer manuellement « Deploy Recherche to O2Switch » depuis `main`.
7. Publier la carte dans le catalogue CONNECT (prévisualiser, puis `--confirm`) :

```bash
php bin/manage-catalog.php \
  --code=recherche \
  --name="AVEREO Collector Recherche" \
  --description="Retrouver, citer et réemployer les connaissances AVEREO." \
  --launch-url=https://recherche.avereo.fr/ \
  --scope=recherche:use \
  --display-order=60 \
  --status=active \
  --organization-slug=avereo \
  --actor-subject=SUBJECT_DRUPAL_ADMIN
```

Qualifier d'abord en préproduction, comme les autres applications (voir `avereo-app-connect/docs/catalogue-services.md`).

## Contrôles attendus

- Accès direct à `https://recherche.avereo.fr/` sans passer par CONNECT : redirection `303` vers CONNECT.
- Depuis la carte du catalogue : ouverture de l'application, et bouton « Se déconnecter » injecté par `index.php`.

## Rollback manuel

Avant de lancer `rsync --delete`, archiver le contenu public précédent ; en cas de problème, restaurer cette archive.

## Point d'attention

Le corpus est stocké **par navigateur et par domaine** : la préproduction et la production ont des corpus distincts. Pour passer de l'un à l'autre, utiliser la sauvegarde et la restauration.

## Recherche dans les formations (base de Collector)

L'onglet **Formations** interroge la copie de la base envoyée par Collector (`envoyer_site`), hors du dossier web. Sans les réglages ci-dessous, l'onglet n'apparaît pas et le reste de l'application ne change pas.

Prérequis : PHP du site avec `pdo_sqlite` (FTS5) et `mbstring` ; CONNECT du **même environnement** livré avec `RechercheAccess`, sur le même serveur.

Ajouter à la configuration privée `~/.avereo/recherche-preprod/config.php` (ou `recherche/config.php`) :

```php
return [
    // … réglages du sas déjà en place …
    'collector_data' => '/CHEMIN_PRIVE/collector-preprod/actuel',
    // Identifiant d'organisation CONNECT => codes des sources ouvertes, ou '*' pour toutes.
    'collector_sources' => [
        ID_ORGANISATION_DU_CLUB => ['CODE_DE_LA_SOURCE'],
        ID_ORGANISATION_AVEREO => '*',
    ],
    // CONNECT n'est chargé qu'au moment d'une recherche : s'il manque, seul l'onglet est touché.
    'collector_memberships' => static function (int $compte, array $organisations): array {
        require_once '/CHEMIN_CONNECT_PREPROD/src/autoload.php';
        return \Avereo\Connect\Security\RechercheAccess::preproduction('/CHEMIN_PRIVE/connect-preprod/config.php')($compte, $organisations);
    },
];
```

Une organisation supplémentaire se crée avec [`create-organization.php`](../../avereo-app-connect/docs/administration-comptes.md#créer-une-organisation-supplémentaire), livré avec CONNECT.

Règles appliquées par le serveur, à chaque recherche et à chaque ouverture de document :

- le compte voit les sources des organisations dont il est membre et qui ont Recherche ; une organisation absente de `collector_sources` ne voit rien ;
- l'adhésion, le droit de l'organisation, l'accès individuel, les échéances et l'état du compte sont relus dans la base CONNECT, en lecture seule ;
- les documents classés administratifs ne sont jamais servis.

Limite : un retrait de Recherche par un **profil métier** (catalogue des profils) ne s'applique qu'à la fin de la session en cours.

Les pages copiées d'un site s'affichent isolées, sans images ni scripts.
