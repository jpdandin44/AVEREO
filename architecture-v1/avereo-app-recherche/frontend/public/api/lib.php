<?php

declare(strict_types=1);

// Recherche dans la base de Collector : portage de avereo-collector-local/search.py, limité aux sources autorisées.
// Les sources autorisées sont '*' (toutes) ou une liste de codes. Elles filtrent la recherche ET les documents.

const COLLECTOR_MAX_PASSAGES = 2000;
const COLLECTOR_MAX_OTHERS = 12;
const COLLECTOR_PAGE_SIZE = 20;
const COLLECTOR_STOPWORDS = 'a afin ai au aux avec c ce ces cet cette chez comme comment d dans de des donc dont du elle '
    . 'elles en entre est et etre faut il ils j je l la le les leur leurs lui m ma mais me mes mon n ne ni nos notre nous '
    . 'on ou par pas pour qu quand que quel quelle quelles quels qui quoi s sa sans se ses si son sont sous sur t ta te '
    . 'tes ton tous tout toute toutes tu un une vers vos votre vous y';

/**
 * Sources ouvertes à un compte : réunion de celles de ses organisations. Rien pour une organisation non déclarée.
 *
 * @param array<string, mixed> $config
 * @param array<string, mixed>|null $identity
 * @return string[]|'*'
 */
function collector_allowed_sources(array $config, ?array $identity): array|string
{
    $rules = $config['collector_sources'] ?? [];
    $memberships = $config['collector_memberships'] ?? null;
    $id = $identity['id'] ?? '';
    if (!is_array($rules) || $rules === [] || !is_callable($memberships)
        || ($identity['provider'] ?? null) !== 'avereo_connect'
        || !is_string($id) || !preg_match('/^[1-9][0-9]{0,18}$/D', $id)) {
        return [];
    }
    $sources = [];
    foreach ($memberships((int) $id, array_map('intval', array_keys($rules))) as $organization) {
        $allowed = $rules[$organization] ?? [];
        if ($allowed === '*') {
            return '*';
        }
        foreach ((array) $allowed as $code) {
            if (is_string($code) && $code !== '*') {
                $sources[$code] = true;
            }
        }
    }
    return array_keys($sources);
}

/** Condition SQL réservant les lignes de `documents` aux sources autorisées, hors documents administratifs. */
function collector_scope(array|string $sources, string $alias = 'd'): array
{
    if ($sources === '*') {
        return ["$alias.category = ''", []];
    }
    if ($sources === []) {
        return ['0', []];
    }
    $marks = implode(',', array_fill(0, count($sources), '?'));
    return ["$alias.category = '' AND $alias.source IN ($marks)", array_values($sources)];
}

function collector_open(string $directory): PDO
{
    $file = rtrim($directory, '/\\') . '/index.sqlite';
    if ($directory === '' || !is_file($file)) {
        throw new RuntimeException('Base de Collector introuvable.');
    }
    return new PDO('sqlite:' . $file, null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::SQLITE_ATTR_OPEN_FLAGS => PDO::SQLITE_OPEN_READONLY,
    ]);
}

/** Mots utiles de la requête, en minuscules et sans accents. */
function collector_terms(string $query): array
{
    $folded = strtr(mb_strtolower(mb_substr($query, 0, 200), 'UTF-8'), [
        'à' => 'a', 'â' => 'a', 'ä' => 'a', 'é' => 'e', 'è' => 'e', 'ê' => 'e', 'ë' => 'e', 'î' => 'i', 'ï' => 'i',
        'ô' => 'o', 'ö' => 'o', 'ù' => 'u', 'û' => 'u', 'ü' => 'u', 'ç' => 'c', 'ÿ' => 'y', 'ñ' => 'n',
    ]);
    preg_match_all('/[\p{L}\p{N}_°]+/u', $folded, $found);
    $stopwords = array_flip(explode(' ', COLLECTOR_STOPWORDS));
    return array_values(array_filter(
        $found[0],
        static fn (string $word): bool => mb_strlen($word) > 1 && !isset($stopwords[$word]),
    ));
}

/** Expression FTS5 : les mots longs sont cherchés en préfixe, sans leur marque de pluriel. */
function collector_match(array $terms, string $operator = 'AND'): string
{
    $parts = [];
    foreach ($terms as $term) {
        if (preg_match('/^\d+$/', $term) || mb_strlen($term) < 4) {
            $parts[] = '"' . $term . '"';
            continue;
        }
        if (mb_strlen($term) >= 5 && (str_ends_with($term, 's') || str_ends_with($term, 'x'))) {
            $term = substr($term, 0, -1);
        }
        $parts[] = '"' . $term . '"*';
    }
    return implode(" $operator ", $parts);
}

/** Documents classés par leur meilleur passage ; tous les mots d'abord, sinon au moins un. */
function collector_search(PDO $db, array|string $sources, string $query, string $kind = '', int $offset = 0): array
{
    $terms = collector_terms($query);
    $rows = [];
    $operator = null;
    foreach ($terms === [] ? [] : (count($terms) > 1 ? ['AND', 'OR'] : ['AND']) as $operator) {
        $rows = collector_passages($db, $sources, collector_match($terms, $operator), $kind);
        if ($rows !== []) {
            break;
        }
    }
    $documents = [];
    $inText = [];
    foreach ($rows as $row) {
        $id = $row['doc_id'];
        $matched = str_contains($row['extrait'], "\x02");
        if (!isset($documents[$id]) || ($matched && !isset($inText[$id]))) {
            $shown = $row;
            $shown['extrait'] = preg_replace('/\s*\n\s*/', ' ', $row['extrait']);
            $documents[$id] = isset($documents[$id])
                ? array_merge($documents[$id], $shown)
                : $shown + ['count' => 0, 'autres' => []];
        } elseif ($matched && count($documents[$id]['autres']) < COLLECTOR_MAX_OTHERS) {
            $documents[$id]['autres'][] = ['loc' => $row['loc'], 'page' => $row['page']];
        }
        if ($matched) {
            $inText[$id] = true;
            $documents[$id]['count']++;
        }
    }
    $results = array_slice(array_values($documents), max(0, $offset), COLLECTOR_PAGE_SIZE);
    foreach ($results as &$document) {
        $document['count'] = max($document['count'], 1);
    }
    return [
        'total' => count($documents),
        'operator' => $operator,
        'truncated' => count($rows) >= COLLECTOR_MAX_PASSAGES,
        'results' => $results,
    ];
}

function collector_passages(PDO $db, array|string $sources, string $expression, string $kind): array
{
    [$scope, $params] = collector_scope($sources);
    $filters = ['passages MATCH ?', $scope];
    array_unshift($params, $expression);
    if ($kind !== '') {
        $filters[] = 'd.kind = ?';
        $params[] = $kind;
    }
    $statement = $db->prepare(
        'SELECT passages.doc_id AS doc_id, passages.loc AS loc, passages.page AS page, '
        . "snippet(passages, 0, char(2), char(3), ' … ', 32) AS extrait, "
        . 'd.title AS title, d.formation AS formation, d.module AS module, d.kind AS kind '
        . 'FROM passages JOIN documents d ON d.id = passages.doc_id '
        . 'WHERE ' . implode(' AND ', $filters)
        . ' ORDER BY bm25(passages, 1.0, 4.0, 0.3) LIMIT ' . COLLECTOR_MAX_PASSAGES
    );
    $statement->execute($params);
    return $statement->fetchAll();
}

/** Chiffres et filtres de la page, sur les seules sources autorisées. */
function collector_state(PDO $db, array|string $sources): array
{
    [$scope, $params] = collector_scope($sources);
    $where = "FROM documents d WHERE $scope AND d.status = 'INDEXE'";
    $rows = static function (string $sql) use ($db, $params): array {
        $statement = $db->prepare($sql);
        $statement->execute($params);
        return $statement->fetchAll();
    };
    return [
        'kinds' => $rows("SELECT d.kind AS kind, COUNT(*) AS documents $where GROUP BY d.kind ORDER BY documents DESC"),
        'documents' => (int) $rows("SELECT COUNT(*) AS n $where")[0]['n'],
        'derniere' => $db->query('SELECT MAX(ended_at) FROM runs')->fetchColumn() ?: null,
    ];
}

/** Fichier d'un document autorisé, ou null : chemin, titre et extension. */
function collector_document(PDO $db, array|string $sources, string $directory, int $id): ?array
{
    [$scope, $params] = collector_scope($sources);
    $statement = $db->prepare("SELECT d.path AS path, d.title AS title FROM documents d WHERE $scope AND d.id = ?");
    $statement->execute([...$params, $id]);
    $row = $statement->fetch();
    if (!$row || !preg_match('#^[A-Za-z0-9_-]+/[A-Za-z0-9_-][A-Za-z0-9_.-]*$#D', $row['path'])) {
        return null;
    }
    $root = realpath($directory);
    $file = $root === false ? false : realpath($root . '/' . $row['path']);
    if ($file === false || !is_file($file) || !str_starts_with($file, $root . DIRECTORY_SEPARATOR)) {
        return null;
    }
    return ['file' => $file, 'title' => $row['title'], 'extension' => strtolower(pathinfo($file, PATHINFO_EXTENSION))];
}
