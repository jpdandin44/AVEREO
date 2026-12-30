// Recherche dans les formations : appels à l'API du serveur, qui filtre selon l'organisation du compte.
const API = 'api/index.php';

export function documentUrl(id, page) {
  return `${API}?action=document&id=${id}${page ? `#page=${page}` : ''}`;
}

export async function collectorCall(params, signal) {
  const response = await fetch(`${API}?${new URLSearchParams(params)}`, { signal, headers: { Accept: 'application/json' } });
  if (!response.ok) throw Object.assign(new Error('API'), { status: response.status });
  return response.json();
}

/** Découpe un extrait balisé par le serveur (\x02 début, \x03 fin) en morceaux { text, mark }. */
export function splitExcerpt(excerpt) {
  return String(excerpt || '')
    .split('\x02')
    .flatMap((part, i) => {
      if (i === 0) return [{ text: part, mark: false }];
      const [found, ...rest] = part.split('\x03');
      return [{ text: found, mark: true }, { text: rest.join(''), mark: false }];
    })
    .filter(piece => piece.text);
}
