"""Recherche dans l'index local : tolérante aux accents et aux pluriels, résultats groupés par document."""
import re
import unicodedata

MAX_PASSAGES = 2000  # passages examinés par recherche
MAX_OTHERS = 12      # autres passages signalés pour un même document
RESULT_FIELDS = ('doc_id', 'title', 'formation', 'module', 'kind', 'category', 'rel_path', 'loc', 'page', 'extrait')

STOPWORDS = set("""
a afin ai au aux avec c ce ces cet cette chez comme comment d dans de des donc dont du elle elles en entre est et
etre faut il ils j je l la le les leur leurs lui m ma mais me mes mon n ne ni nos notre nous on ou par pas pour qu
quand que quel quelle quelles quels qui quoi s sa sans se ses si son sont sous sur t ta te tes ton tous tout toute
toutes tu un une vers vos votre vous y
""".split())


def _fold(text):
    return ''.join(c for c in unicodedata.normalize('NFD', text.lower()) if unicodedata.category(c) != 'Mn')


def query_terms(query):
    """Mots utiles de la requête, en minuscules et sans accents."""
    return [word for word in re.findall(r'[\w°]+', _fold(query)) if len(word) > 1 and word not in STOPWORDS]


def match_expression(terms, operator='AND'):
    """Expression FTS5 : les mots longs sont cherchés en préfixe, sans leur marque de pluriel (thermiques → thermique*)."""
    parts = []
    for term in terms:
        if term.isdigit() or len(term) < 4:
            parts.append(f'"{term}"')
            continue
        if len(term) >= 5 and term[-1] in 'sx':
            term = term[:-1]
        parts.append(f'"{term}"*')
    return f' {operator} '.join(parts)


def search(conn, query, source='', kind='', include_admin=False, limit=20, offset=0):
    """Documents classés par leur meilleur passage ; tous les mots d'abord, sinon au moins un.

    Les documents administratifs n'apparaissent que si `include_admin` est vrai.
    """
    terms = query_terms(query)
    if not terms:
        return {'total': 0, 'operator': None, 'truncated': False, 'results': []}
    rows, operator = [], 'AND'
    for operator in ('AND', 'OR') if len(terms) > 1 else ('AND',):
        rows = _passages(conn, match_expression(terms, operator), source, kind, include_admin)
        if rows:
            break
    # Un titre qui contient les mots fait correspondre toutes les pages du document : seuls les
    # passages dont le texte contient les mots (surlignés dans l'extrait) sont montrés et comptés.
    documents, in_text = {}, set()
    for row in rows:
        doc_id, matched = row['doc_id'], '\x02' in row['extrait']
        document = documents.get(doc_id)
        if document is None or (matched and doc_id not in in_text):
            shown = {name: row[name] for name in RESULT_FIELDS}
            shown['extrait'] = re.sub(r'\s*\n\s*', ' ', row['extrait'])
            if document is None:
                documents[doc_id] = document = {**shown, 'count': 0, 'autres': []}
            else:
                document.update(shown)
        elif matched and len(document['autres']) < MAX_OTHERS:
            document['autres'].append({'loc': row['loc'], 'page': row['page']})
        if matched:
            in_text.add(doc_id)
            document['count'] += 1
    ranked = list(documents.values())
    for document in ranked:
        document['count'] = max(document['count'], 1)
        if all(other['page'] for other in document['autres']):
            document['autres'].sort(key=lambda other: other['page'])
    return {
        'total': len(ranked),
        'operator': operator,
        'truncated': len(rows) >= MAX_PASSAGES,
        'results': ranked[offset:offset + limit],
    }


def _passages(conn, expression, source, kind, include_admin):
    filters, params = ['passages MATCH ?'], [expression]
    if source:
        filters.append('d.source = ?')
        params.append(source)
    if kind:
        filters.append('d.kind = ?')
        params.append(kind)
    if not include_admin:
        filters.append("d.category = ''")
    return conn.execute(f"""
        SELECT passages.doc_id AS doc_id, passages.loc AS loc, passages.page AS page,
               snippet(passages, 0, char(2), char(3), ' … ', 32) AS extrait,
               d.title AS title, d.formation AS formation, d.module AS module, d.kind AS kind,
               d.category AS category, d.rel_path AS rel_path
        FROM passages JOIN documents d ON d.id = passages.doc_id
        WHERE {' AND '.join(filters)}
        ORDER BY bm25(passages, 1.0, 4.0, 0.3)
        LIMIT {MAX_PASSAGES}""", params).fetchall()


def state(conn):
    """Chiffres de l'index pour l'en-tête et les filtres de la page (documents administratifs à part)."""
    visible = "status = 'INDEXE' AND category = ''"
    sources = conn.execute(f'SELECT source AS code, formation, SUM({visible}) AS documents '
                           'FROM documents GROUP BY source ORDER BY formation').fetchall()
    kinds = conn.execute(f'SELECT kind, COUNT(*) AS documents FROM documents WHERE {visible} '
                         'GROUP BY kind ORDER BY documents DESC').fetchall()
    totals = conn.execute(f'SELECT SUM({visible}) AS documents, SUM(CASE WHEN {visible} THEN passage_count END) '
                          "AS passages, SUM(status = 'INDEXE' AND category != '') AS administratifs "
                          'FROM documents').fetchone()
    last = conn.execute('SELECT ended_at FROM runs ORDER BY id DESC LIMIT 1').fetchone()
    return {
        'sources': [dict(row) for row in sources],
        'kinds': [dict(row) for row in kinds],
        'documents': totals['documents'] or 0,
        'passages': totals['passages'] or 0,
        'administratifs': totals['administratifs'] or 0,
        'derniere': last['ended_at'] if last else None,
    }
