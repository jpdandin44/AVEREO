import React, { useEffect, useRef, useState } from 'react';
import { DocumentModal } from './DocumentOrganisation.jsx';
import { REVIEW_BRIDGE, reviewBridgeOrigins, bridgeMessage, sameConnectAccount, reviewReceipt, reviewBlobHash } from '../../../../avereo-app-rapport/api/review-bridge.js';
import { PUBLICATION_LIMIT } from '../../../../avereo-platform/shared/report-volumes.js';

// A received package is held in memory only. Existing review API owns every write.
export default function IncomingReportReview({ repository, onOpen, enabled = true }) {
  const [incoming, setIncoming] = useState(null), [context, setContext] = useState(null);
  const [bienId, setBienId] = useState(''), [recipient, setRecipient] = useState('');
  const [verified, setVerified] = useState(null), [busy, setBusy] = useState(false);
  const [error, setError] = useState(''), [receipt, setReceipt] = useState(null), [locked, setLocked] = useState(false);
  const channel = useRef(null), receiving = useRef(false), handshaking = useRef(false);
  const origins = reviewBridgeOrigins(window.location.origin, {
    rapport: import.meta.env?.VITE_REVIEW_RAPPORT_ORIGIN, passport: import.meta.env?.VITE_REVIEW_PASSPORT_ORIGIN,
  });
  const post = (type, extra = {}) => {
    const peer = channel.current;
    if (peer) peer.source.postMessage({ schema: REVIEW_BRIDGE, attempt: peer.attempt, type, ...extra }, origins.rapport);
  };
  useEffect(() => {
    if (!enabled || !origins || !window.opener || !repository.reviewContext) return undefined;
    let alive = true;
    async function receive(event) {
      if (!bridgeMessage(event, { origin: origins.rapport, source: window.opener })) return;
      if (channel.current && channel.current.attempt !== event.data.attempt) return;
      if (event.data.type === 'hello') {
        if (receiving.current || handshaking.current) return;
        if (channel.current?.account) { post('ready', { account: channel.current.account }); return; }
        handshaking.current = true;
        channel.current ||= { source: event.source, attempt: event.data.attempt };
        try {
          const fresh = await repository.reviewContext();
          if (alive) { channel.current.account = fresh.account; setContext(fresh); post('ready', { account: fresh.account }); }
        } catch { /* Authentication may still be in progress. Never send business data. */ }
        finally { handshaking.current = false; }
      } else if (event.data.type === 'package' && channel.current && !receiving.current) {
        receiving.current = true;
        try {
          const value = event.data, fresh = await repository.reviewContext();
          if (!sameConnectAccount(fresh.account, value.account)) throw new Error('Le compte CONNECT diffère de celui de Rapport. Aucun dépôt.');
          if (!(value.blob instanceof Blob) || !value.blob.size || value.blob.size > PUBLICATION_LIMIT
              || value.size !== value.blob.size || !/^[a-f0-9]{64}$/.test(value.sha256 || '')
              || value.manifest?.schema !== 'avereo-rapport-review' || value.manifest.version !== 2
              || !/^[a-f0-9]{32}$/.test(value.manifest.id || '') || !/^[a-f0-9]{32}$/.test(value.manifest.seriesId || '')
              || !Array.isArray(value.manifest.entries) || !value.manifest.entries.length || value.manifest.entries.length > 2000
              || await reviewBlobHash(value.blob) !== value.sha256) throw new Error('La version transmise est incomplète ou altérée. Aucun dépôt.');
          if (alive) { setIncoming(value); setContext(fresh); }
        } catch (failure) { if (alive) { setError(failure.message); post('cancelled'); } }
      }
    }
    window.addEventListener('message', receive);
    return () => { alive = false; window.removeEventListener('message', receive); };
  }, [repository, enabled, origins?.rapport, origins?.passport]);
  async function freshContext() {
    const fresh = await repository.reviewContext();
    if (!sameConnectAccount(fresh.account, incoming.account)) throw new Error('Le compte a changé. Aucun nouvel envoi. Reprenez depuis Rapport.');
    if (!fresh.biens.some(bien => String(bien.id) === bienId)) throw new Error('Ce bien n’est plus accessible en dépôt.');
    return fresh;
  }
  async function run(action) {
    setBusy(true); setError('');
    try { await action(); } catch (failure) { setError(failure.message); } finally { setBusy(false); }
  }
  async function verify() {
    await freshContext();
    const documents = await repository.load(bienId);
    if (!documents.client) throw new Error('Associez d’abord ce bien à son client dans Documents.');
    const reviewer = await repository.resolveReviewer(bienId, recipient);
    const state = await repository.reviews(bienId);
    setVerified({ ...reviewer, revision: state.revision });
  }
  async function findReceipt() {
    const state = await repository.reviews(bienId);
    const review = state.reviews.find(item => item.id === incoming.manifest.id);
    if (!review) return null;
    if (['cancelled','superseded'].includes(review.status)) throw new Error('Cette version est retirée ou remplacée. Ouvrez son historique et préparez explicitement une nouvelle version dans Rapport.');
    if (!reviewReceipt(review, { ...incoming, reviewer: verified.recipient }, bienId)) throw new Error('Cette version existe avec un autre contenu ou relecteur. Aucun doublon créé.');
    return { bienId, reviewer: verified.recipient, review };
  }
  async function submit() {
    await freshContext(); setLocked(true);
    let result = await findReceipt();
    if (!result) {
      try {
        await repository.submitReview(bienId, new File([incoming.blob], 'rapport.review.avereo.zip', { type: 'application/zip' }), recipient, verified.recipient, verified.revision);
      } catch (failure) {
        // A lost response must be reconciled before another write of the same version.
        result = await findReceipt();
        if (!result) throw new Error(`Réception à vérifier : ${failure.message} Réessayez cette même version et ce même bien après contrôle des revues.`);
      }
      result ||= await findReceipt();
    }
    if (!result) throw new Error('Réception à vérifier : aucun reçu durable retrouvé. Le téléchargement manuel reste disponible dans Rapport.');
    setReceipt(result); post('received', { receipt: result });
  }
  if (!incoming) return error ? <p role="alert" className="doc-error">{error}</p> : null;
  return <DocumentModal title="Demande privée reçue de Rapport" busy={busy} onClose={() => {
    if (!receipt) post('cancelled'); setIncoming(null);
  }}>
    <p>{incoming.manifest.title} · version {incoming.manifest.id.slice(0, 8)} · {(incoming.size / 1000000).toFixed(1)} Mo</p>
    <p>Les deux Word restent à relire et valider. Aucun PDF ni partage client créé par ce dépôt.</p>
    {error && <p role="alert" className="doc-error">{error}</p>}
    {receipt ? <><p role="status">Revue reçue et vérifiée dans Passeport Immo.</p><button className="doc-primary" onClick={() => { onOpen(receipt.bienId, receipt.review.id); setIncoming(null); }}>Ouvrir cette revue</button></> : <>
      <label>Bien destinataire<select value={bienId} disabled={busy || locked} onChange={event => { setBienId(event.target.value); setVerified(null); }}>
        <option value="">Choisir un de mes biens</option>{context.biens.map(bien => <option key={bien.id} value={String(bien.id)}>{bien.address || bien.id}</option>)}
      </select></label>
      <label>Compte CONNECT du relecteur<input maxLength={254} value={recipient} disabled={busy || locked} onChange={event => { setRecipient(event.target.value); setVerified(null); }} /></label>
      <p>Vous pouvez désigner votre propre compte ; un second expert est facultatif.</p>
      <button className="doc-secondary" disabled={busy || locked || !bienId || !recipient.trim()} onClick={() => run(verify)}>Vérifier le bien et le relecteur</button>
      {verified && <><p><strong>Relecteur : {verified.label}</strong> · Bien : {context.biens.find(b => String(b.id) === bienId)?.address || bienId}</p><button className="doc-primary" disabled={busy} onClick={() => run(submit)}>{locked ? 'Vérifier puis rejouer la même version' : 'Confirmer ce dépôt privé pour relecture'}</button></>}
      {busy && <p role="status">Vérification et conservation privée en cours…</p>}
    </>}
  </DocumentModal>;
}
