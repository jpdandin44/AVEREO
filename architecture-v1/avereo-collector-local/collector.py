"""AVEREO Collector local : indexe les dossiers sources et sert la page de recherche.

    python collector.py indexer --donnees "<dossier des données>"
    python collector.py servir  --donnees "<dossier des données>" [--port 5180] [--ouvrir]

Le dossier des données contient config.json (modèle : config.exemple.json). L'index, le texte
extrait et les rapports y sont écrits : il ne doit jamais être versionné.
"""
import argparse
import json
import sys
from pathlib import Path

import indexer
import server

DEFAULT_PORT = 5180


def load_config(data_dir):
    path = data_dir / 'config.json'
    if not path.is_file():
        raise SystemExit(f'Configuration introuvable : {path} (modèle : config.exemple.json)')
    config = json.loads(path.read_text(encoding='utf-8'))
    for source in config.get('sources', []):
        if not Path(source['chemin']).is_dir():
            raise SystemExit(f'Dossier source introuvable : {source["chemin"]}')
    return config


def main(argv=None):
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding='utf-8', errors='replace')
    parser = argparse.ArgumentParser(description='AVEREO Collector local')
    commands = parser.add_subparsers(dest='command', required=True)
    for name, help_text in (('indexer', 'mettre l’index à jour'), ('servir', 'ouvrir la page de recherche')):
        command = commands.add_parser(name, help=help_text)
        command.add_argument('--donnees', type=Path, required=True, help='dossier des données (contient config.json)')
    commands.choices['servir'].add_argument('--port', type=int)
    commands.choices['servir'].add_argument('--ouvrir', action='store_true', help='ouvrir le navigateur')
    args = parser.parse_args(argv)
    config = load_config(args.donnees)
    if args.command == 'indexer':
        indexer.run(config, args.donnees)
    else:
        server.serve(indexer.db_path(args.donnees), args.port or config.get('port', DEFAULT_PORT), args.ouvrir)


if __name__ == '__main__':
    main()
