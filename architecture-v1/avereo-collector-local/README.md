# AVEREO Collector local

Recherche plein texte dans des dossiers de documents présents sur le poste : supports de formation, transcripts de cours, fiches. C'est la première brique locale d'AVEREO Collector. Elle préfigure l'extraction du `ged-worker` et le `GET /search` de la GED, sans Docker, sans NAS et sans IA.

## Ce que fait l'outil

- Il lit les PDF, Word (`.docx`), PowerPoint (`.pptx`, notes de l'orateur comprises), Excel (`.xlsx`), OpenDocument (`.odt`) et texte (`.txt`). Un transcript horodaté (« 00:00:02 Speaker 1 ») est reconnu comme tel.
- Il découpe le texte en passages localisés : page PDF, diapositive, minutage, feuille ou partie de document.
- Il inscrit chaque fichier des sources avec un statut : `INDEXE`, `SANS_TEXTE`, `DOUBLON`, `EXCLU`, `NON_PRIS_EN_CHARGE` ou `ECHEC`, et sa raison.
- Il repère les doublons par empreinte SHA-256. Un document identique n'est lu qu'une fois.
- Il est incrémental : une nouvelle exécution ne relit que les fichiers nouveaux, modifiés, disparus ou dont la règle d'exclusion a changé.
- Il sert une page de recherche sur `http://127.0.0.1:5180`. La recherche ignore les accents et les pluriels simples, groupe les résultats par document, ouvre un PDF à la bonne page et copie la référence d'un passage.

## Dossier des données

Le dossier des données est passé en paramètre et se trouve **hors du dépôt**. Il contient :

| Élément | Rôle |
|---|---|
| `config.json` | Sources à indexer et exclusions (modèle : `config.exemple.json`) |
| `SYSTEM/index.sqlite` | Index SQLite (tables `documents`, `passages` en FTS5, `runs`) |
| `01_FORMATIONS/<code>/RAW/*.md` | Texte extrait, un fichier Markdown par document, lisible sans l'outil |
| `90_EXPORTS/rapport-indexation-AAAA-MM-JJ.md` | Rapport : état par formation, documents sans texte, échecs, exclus, formats non pris en charge, doublons |

**Ne jamais versionner ce dossier.** Il contient le texte de documents protégés et, selon les sources, des données personnelles.

## Utilisation

```bat
lancer.cmd "C:\chemin\vers\le\dossier\des\donnees"
```

À la première utilisation, le lanceur crée l'environnement Python `.venv` et installe `pypdf` (fichier `requirements.txt`). Il met ensuite l'index à jour, puis ouvre la page de recherche. Fermer la fenêtre arrête le serveur.

Les deux commandes sont aussi utilisables séparément :

```bat
.venv\Scripts\python collector.py indexer --donnees "<dossier des données>"
.venv\Scripts\python collector.py servir --donnees "<dossier des données>" --ouvrir
```

## Configuration

Chaque source déclare :
- `code` : dossier du texte extrait ;
- `formation` : nom affiché ;
- `chemin` : dossier à indexer ;
- `exclure` : motifs de chemins relatifs à ignorer, comme `*Signed-*` ou `Certification/*` (sans distinction de casse).

Le module affiché est tiré du premier sous-dossier de la source.

## Règles

- Les originaux ne sont jamais modifiés. Un document dont le chemin dépasse la limite d'Office est ouvert depuis une copie temporaire en lecture seule.
- Tout est classé `RIGHTS_UNKNOWN` et `INTERNAL_ONLY`, selon la règle Collector : rien n'est réemployé dans un livrable client sans validation.
- Le serveur n'écoute que sur `127.0.0.1` et vérifie l'en-tête `Host`. Il ne sert que les fichiers inscrits dans l'index. Ouvrir un document dans son application exige un `POST` avec l'en-tête `X-Collector-Local`.

## Tests

```bat
.venv\Scripts\python -m unittest discover -s tests -t .
```

## Limites de cette version

- Pas d'OCR : les PDF scannés et les images ne sont pas lisibles. Le rapport les liste.
- Les archives zip, les vidéos et les anciens fichiers `.doc` ne sont pas lus.
- La recherche porte sur les mots, pas sur le sens.
- L'application Recherche ne consulte pas encore cet index.
