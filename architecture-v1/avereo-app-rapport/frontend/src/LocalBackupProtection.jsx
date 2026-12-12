import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { completeLocalCopy } from './completeLocalCopy.js';
import { saveAs, checkDownloadAuthorization } from './saveAs.js';
import { localBackupRequired, sameLocalBackupVersion, warnBeforeUnload } from './localBackupProtection.js';
import { SupersededDraftError } from './draftStorage.js';
import './localBackupProtection.css';

function BackupConfirmation({ pending, stale, busy, onCancel, onConfirm }) {
  const dialog = useRef(null), cancel = useRef(null);
  useEffect(() => {
    const previous = document.activeElement, element = dialog.current;
    element.showModal(); cancel.current.focus();
    return () => { element.close(); if (previous?.isConnected) previous.focus(); };
  }, []);
  return <dialog ref={dialog} className="report-import-dialog" aria-labelledby="local-backup-title"
    onCancel={event => { event.preventDefault(); onCancel(); }}>
    <h2 id="local-backup-title">Vérifier la copie locale avant de fermer</h2>
    <p>Vérifiez que le fichier <strong>{pending.fileName}</strong> est bien présent dans vos téléchargements ou à l’emplacement choisi.</p>
    <p>Un téléchargement annulé ou bloqué ne protège pas votre dossier. Sans copie récente, une fermeture ou un effacement des données du navigateur peut faire perdre vos dernières saisies.</p>
    {stale && <p role="alert" className="error-text">Le dossier a changé depuis cet export. Revenez au dossier et enregistrez une nouvelle copie avant de fermer.</p>}
    {busy && <p role="status">Un enregistrement ou un traitement photo est encore en cours. Attendez sa fin avant de fermer.</p>}
    <div className="home-actions">
      <button ref={cancel} type="button" className="button secondary" onClick={onCancel}>Revenir au dossier</button>
      <button type="button" className="button primary" disabled={stale || busy} onClick={onConfirm}>J’ai récupéré la copie JSON</button>
    </div>
  </dialog>;
}

export function useLocalBackupProtection({ persistDraft, fileNameForReport }) {
  const [report, setReport] = useState(null), latest = useRef(null);
  const [busy, setBusy] = useState(false), [exporting, setExporting] = useState(false);
  const [confirmed, setConfirmed] = useState(null), [pending, setPending] = useState(null);
  const [error, setError] = useState(''), [progress, setProgress] = useState(null);
  latest.current = report;
  const required = localBackupRequired(report, confirmed, busy || exporting);
  useLayoutEffect(() => {
    if (!required) return undefined;
    window.addEventListener('beforeunload', warnBeforeUnload);
    return () => window.removeEventListener('beforeunload', warnBeforeUnload);
  }, [required]);
  useEffect(() => {
    const preserve = () => {
      if (document.visibilityState === 'hidden' && latest.current) {
        persistDraft(latest.current).catch(error => {
          if (!(error instanceof SupersededDraftError)) setError('Le brouillon automatique n’a pas pu être actualisé. Gardez le dossier ouvert et enregistrez une copie JSON.');
        });
      }
    };
    document.addEventListener('visibilitychange', preserve);
    return () => document.removeEventListener('visibilitychange', preserve);
  }, [persistDraft]);
  const exportingRef = useRef(false);
  const exportCopy = useCallback(async (snapshot, fileName = null) => {
    if (!snapshot || exportingRef.current) return false;
    fileName ||= fileNameForReport(snapshot);
    setReport(snapshot);
    exportingRef.current = true; setExporting(true); setError(''); setProgress(null);
    try {
      if (!await checkDownloadAuthorization()) throw new Error('La copie n’a pas été téléchargée : session expirée ou accès refusé. Relancez Rapport depuis CONNECT, puis réessayez sans effacer le brouillon.');
      const blob = await completeLocalCopy(snapshot, { onProgress: setProgress });
      if (!await saveAs(blob, fileName)) {
        setError('Copie locale non téléchargée. Relancez Rapport depuis CONNECT si la session a expiré, puis réessayez. Le brouillon et les copies déjà récupérées sont conservés.');
        return false;
      }
      setPending({ snapshot, fileName });
      return true;
    } catch (failure) {
      setError(failure.message || 'Copie locale impossible. Gardez ce dossier ouvert.');
      return false;
    } finally { exportingRef.current = false; setExporting(false); }
  }, [fileNameForReport]);
  const view = report && <>
    <section className={`local-backup-notice notice ${required ? 'warning' : ''}`} aria-label="Protection avant fermeture">
      <p role="status">{required
        ? 'Avant de fermer : enregistrez et vérifiez une copie JSON locale de cette version. Sans copie récente, vos dernières saisies risquent d’être perdues. Le brouillon automatique et la sauvegarde en ligne ne remplacent pas cette copie.'
        : 'Copie JSON locale confirmée pour cette version. Vous pouvez fermer l’onglet ; toute nouvelle saisie réactivera l’avertissement.'}</p>
      <button type="button" className="button secondary" disabled={busy || exporting} onClick={() => exportCopy(report)}>
        {exporting ? (progress ? `Originaux vérifiés : ${progress.completed}/${progress.total}` : 'Préparation de la copie…') : 'Enregistrer la copie JSON locale'}
      </button>
      {busy && <p>Attendez la fin de l’enregistrement ou du traitement des photos avant de fermer.</p>}
      {error && <p role="alert" className="error-text">{error}</p>}
    </section>
    {pending && <BackupConfirmation pending={pending} stale={!sameLocalBackupVersion(report, pending.snapshot)} busy={busy}
      onCancel={() => setPending(null)} onConfirm={() => {
        if (!busy && sameLocalBackupVersion(latest.current, pending.snapshot)) setConfirmed(pending.snapshot);
        setPending(null);
      }} />}
  </>;
  return { setReport, setBusy, exportCopy, view };
}
