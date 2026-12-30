import { useEffect, useState } from 'react';
import { collectorCall, documentUrl, splitExcerpt } from '../services/collector.js';

const PAGE_SIZE = 20;

export default function CollectorPage({ collector }) {
  const [q, setQ] = useState(() => sessionStorage.getItem('avereo-formations-q') || '');
  const [kind, setKind] = useState('');
  const [offset, setOffset] = useState(0);
  const [answer, setAnswer] = useState({ results: [] });
  const [status, setStatus] = useState('');

  useEffect(() => {
    try { sessionStorage.setItem('avereo-formations-q', q); } catch { /* navigation privée */ }
    const query = q.trim();
    if (!query) { setAnswer({ results: [] }); setStatus(''); return; }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setStatus('Recherche…');
      collectorCall({ action: 'recherche', q: query, kind, offset }, controller.signal).then(found => {
        setAnswer(previous => ({ ...found, results: offset ? [...previous.results, ...found.results] : found.results }));
        setStatus('');
      }).catch(error => {
        if (error.name === 'AbortError') return;
        // Session expirée : le rechargement repasse par CONNECT.
        if (error.status === 401) { window.location.reload(); return; }
        setAnswer({ results: [] });
        setStatus(error.status === 403 ? 'Votre compte n’a plus accès à ces formations.' : 'La recherche est momentanément indisponible.');
      });
    }, 300);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [q, kind, offset]);

  if (collector === undefined) return <p className="loading">Chargement des formations…</p>;
  if (!collector) return <section className="empty"><p>La recherche dans les formations n’est pas disponible pour votre compte.</p></section>;

  const change = setter => event => { setter(event.target.value); setOffset(0); };
  const query = q.trim();

  return (
    <main className="collector">
      <div className="searchbar">
        <input type="search" autoFocus value={q} onChange={change(setQ)} placeholder="Rechercher dans les formations… ex. pont thermique" aria-label="Rechercher dans les formations" autoComplete="off" />
        <select value={kind} onChange={change(setKind)} aria-label="Type de support">
          <option value="">Tous les supports</option>
          {collector.kinds.map(k => <option key={k.kind} value={k.kind}>{k.kind} ({k.documents})</option>)}
        </select>
      </div>
      <div className="count" aria-live="polite">
        {status || (!query
          ? `${collector.documents} documents consultables.`
          : answer.total
            ? `${answer.total} document${answer.total > 1 ? 's' : ''}${answer.operator === 'OR' ? ' contenant au moins un des mots' : ''}${answer.truncated ? ' (précisez la recherche)' : ''}`
            : answer.total === 0 ? 'Aucun document. Essayez un autre mot.' : '')}
      </div>
      <div className="results">
        {answer.results.map(r => (
          <article className="res" key={r.doc_id}>
            <div className="res-head">
              <h3><a href={documentUrl(r.doc_id, r.page)} target="_blank" rel="noopener">{r.title}</a></h3>
              <span className="kind">{r.kind}</span>
            </div>
            <p className="excerpt">{splitExcerpt(r.extrait).map((piece, i) => (piece.mark ? <mark key={i}>{piece.text}</mark> : piece.text))}</p>
            <div className="prov">
              <span>{[r.formation, r.module].filter(Boolean).join(' — ')}</span>
              <span>· {r.loc}</span>
              {r.count > 1 && <span>· {r.count} passages</span>}
              {r.autres.filter(a => a.page).map((a, i) => <a key={i} href={documentUrl(r.doc_id, a.page)} target="_blank" rel="noopener">{a.loc}</a>)}
            </div>
          </article>
        ))}
      </div>
      {answer.total > offset + PAGE_SIZE && (
        <div className="actions center"><button className="btn" onClick={() => setOffset(offset + PAGE_SIZE)}>Afficher plus</button></div>
      )}
    </main>
  );
}
