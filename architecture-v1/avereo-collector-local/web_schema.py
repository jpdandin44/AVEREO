"""Tables de la collecte de sites (modèle « Base de données de Collector » V3).

`ensure` complète un index neuf ; sur un index déjà complété, il ne change rien.
"""
RIGHTS = ('AVEREO_OWNED', 'LICENSED_COMMERCIAL', 'LICENSED_WITH_ATTRIBUTION', 'PUBLIC_DOMAIN', 'PERMISSION_GRANTED',
          'INTERNAL_REFERENCE_ONLY', 'RIGHTS_UNKNOWN', 'REUSE_PROHIBITED')
CLIENT = ('NOT_EVALUATED', 'INTERNAL_ONLY', 'ELIGIBLE_FOR_REVIEW', 'APPROVED_FOR_CLIENT_USE',
          'REJECTED_FOR_CLIENT_USE')


def _flag(name):
    return f'{name} INTEGER NOT NULL DEFAULT 0 CHECK ({name} IN (0,1))'


TABLES = f"""
CREATE TABLE IF NOT EXISTS sources (
    id INTEGER PRIMARY KEY, code TEXT NOT NULL UNIQUE, nom TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('SITE_WEB','FORMATION_LOCALE')), url_base TEXT,
    rythme_max REAL NOT NULL DEFAULT 2 CHECK (rythme_max > 0),
    actif INTEGER NOT NULL DEFAULT 1 CHECK (actif IN (0,1))
);
CREATE TABLE IF NOT EXISTS autorisations (
    id INTEGER PRIMARY KEY, source_id INTEGER NOT NULL REFERENCES sources(id),
    forme TEXT NOT NULL CHECK (forme IN ('ORAL','ECRIT')), date_accord TEXT NOT NULL, fin_validite TEXT, piece TEXT,
    {_flag('collecte_site')}, {_flag('illustrations')}, {_flag('usage_interne')}, {_flag('usage_client')},
    {_flag('revente')}, mention_credit TEXT, notes TEXT
);
CREATE TABLE IF NOT EXISTS pages (
    id INTEGER PRIMARY KEY, source_id INTEGER NOT NULL REFERENCES sources(id), url TEXT NOT NULL UNIQUE,
    parent_id INTEGER REFERENCES pages(id), titre TEXT,
    type_unite TEXT CHECK (type_unite IN ('LEARNING_RESOURCE','TRANSCRIPT','DOWNLOAD','DIAGRAM','THERMOGRAM',
                                          'EXTERNAL_LINK','REFERENCE')),
    etat TEXT NOT NULL DEFAULT 'DISCOVERED' CHECK (etat IN ('DISCOVERED','QUEUED','PROCESSING','COLLECTED','UNCHANGED',
                                          'UPDATED','FAILED','SKIPPED','REQUIRES_AUTH','REQUIRES_REVIEW')),
    code_http INTEGER, etag TEXT, derniere_modif TEXT, vue_le TEXT, collectee_le TEXT, chemin_brut TEXT, empreinte TEXT
);
CREATE TABLE IF NOT EXISTS versions (
    id INTEGER PRIMARY KEY, document_id INTEGER NOT NULL REFERENCES documents(id), version INTEGER NOT NULL,
    empreinte TEXT NOT NULL, chemin_brut TEXT, collectee_le TEXT NOT NULL, resume_changement TEXT,
    UNIQUE (document_id, version)
);
CREATE TABLE IF NOT EXISTS visuels (
    id INTEGER PRIMARY KEY, document_id INTEGER REFERENCES documents(id), page_id INTEGER REFERENCES pages(id),
    type TEXT CHECK (type IN ('DIAGRAM','SCHEMA','INFOGRAPHIC','DRAWING','THERMOGRAM','PHOTO','SCREENSHOT')),
    mode_obtention TEXT CHECK (mode_obtention IN ('ORIGINAL_FILE','HIGH_RESOLUTION_ASSET','DIRECT_RESOURCE',
                                                  'ELEMENT_SCREENSHOT','PAGE_SCREENSHOT')),
    chemin TEXT NOT NULL, empreinte TEXT NOT NULL, largeur INTEGER, hauteur INTEGER, format TEXT,
    legende_source TEXT, description TEXT, credit TEXT,
    rights TEXT NOT NULL DEFAULT 'RIGHTS_UNKNOWN' CHECK (rights IN {RIGHTS}),
    client TEXT NOT NULL DEFAULT 'INTERNAL_ONLY' CHECK (client IN {CLIENT})
);
CREATE TABLE IF NOT EXISTS validations (
    id INTEGER PRIMARY KEY, objet TEXT NOT NULL CHECK (objet IN ('document','visuel')), objet_id INTEGER NOT NULL,
    champ TEXT NOT NULL, ancienne_valeur TEXT, nouvelle_valeur TEXT NOT NULL, valide_par TEXT NOT NULL,
    date TEXT NOT NULL, motif TEXT, autorisation_id INTEGER REFERENCES autorisations(id)
);
CREATE TABLE IF NOT EXISTS usages (
    id INTEGER PRIMARY KEY, objet TEXT NOT NULL CHECK (objet IN ('passage','document','visuel')),
    objet_id INTEGER NOT NULL, version INTEGER, reference_dossier TEXT NOT NULL, livrable TEXT, date TEXT NOT NULL
);
"""
COLUMNS = {
    'documents': {'source_id': 'INTEGER REFERENCES sources(id)', 'page_id': 'INTEGER REFERENCES pages(id)',
                  'url': 'TEXT', 'version': 'INTEGER NOT NULL DEFAULT 1'},
    'runs': {'source_id': 'INTEGER REFERENCES sources(id)', 'pages_vues': 'INTEGER', 'pages_changees': 'INTEGER',
             'erreurs': 'INTEGER'},
}
_JOURNAL = "SELECT RAISE(ABORT,'validations : journal non modifiable'); END"
_PREPROD = "SELECT RAISE(ABORT,'preproduction : APPROVED_FOR_CLIENT_USE interdit'); END"
LOCKS = [
    f'CREATE TRIGGER IF NOT EXISTS validations_no_update BEFORE UPDATE ON validations BEGIN {_JOURNAL}',
    f'CREATE TRIGGER IF NOT EXISTS validations_no_delete BEFORE DELETE ON validations BEGIN {_JOURNAL}',
    'CREATE TRIGGER IF NOT EXISTS validations_no_replace BEFORE INSERT ON validations '
    f'WHEN EXISTS (SELECT 1 FROM validations WHERE id=NEW.id) BEGIN {_JOURNAL}',
]
PREPROD_LOCKS = [
    f'CREATE TRIGGER IF NOT EXISTS {table}_preprod_{name} BEFORE {event} ON {table} '
    f"WHEN NEW.client='APPROVED_FOR_CLIENT_USE' BEGIN {_PREPROD}"
    for table in ('documents', 'visuels') for event, name in (('INSERT', 'insert'), ('UPDATE OF client', 'update'))
]


def ensure(conn, preprod=True):
    conn.executescript(TABLES)
    for table, columns in COLUMNS.items():
        present = {row[1] for row in conn.execute(f'PRAGMA table_info({table})')}
        for name, definition in columns.items():
            if name not in present:
                conn.execute(f'ALTER TABLE {table} ADD COLUMN {name} {definition}')
    for statement in LOCKS + (PREPROD_LOCKS if preprod else []):
        conn.execute(statement)
    conn.commit()
