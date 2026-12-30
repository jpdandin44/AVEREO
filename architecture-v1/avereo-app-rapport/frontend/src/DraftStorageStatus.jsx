import React from 'react';
import { sameLocalBackupVersion } from './localBackupProtection.js';
import './draftStorage.css';

export function DraftRecoveryStatus({ recovery, onRetry }) {
  if (!recovery.pending && !recovery.errors.length) return null;
  return <section className="draft-recovery-status notice" aria-label="Reprise du brouillon local">
    <p role={recovery.pending ? 'status' : 'alert'}>
      {recovery.pending ? <><span className="save-feedback-spinner" role="progressbar" aria-label="Lecture du brouillon en cours" /> Lecture du brouillon en cours. Gardez cette page ouverte.</>
        : recovery.report ? 'Une copie du brouillon a été retrouvée. Certains emplacements n’ont pas pu être lus ; une autre version peut y être conservée.'
          : 'La lecture du brouillon n’a pas pu être vérifiée. Cela ne signifie pas que vos données ont disparu. Réessayez sans effacer les données du navigateur.'}
    </p>
    {!recovery.pending && <button type="button" className="button secondary" onClick={onRetry}>Vérifier de nouveau le brouillon</button>}
  </section>;
}

export default function DraftStorageStatus({ status, report, onRetry }) {
  const current = sameLocalBackupVersion(report, status.report);
  const saving = status.pending > 0;
  const error = !saving && status.phase === 'error';
  return <div className={`draft-save-status${error ? ' error-text' : ''}`} aria-label="État du brouillon local">
    <p role={error ? 'alert' : 'status'}>
      {saving && <span className="save-feedback-spinner" role="progressbar" aria-label="Enregistrement du brouillon en cours" />}
      {saving ? 'Enregistrement du brouillon en cours…'
        : error ? status.error.message
          : current ? status.medium === 'localStorage' ? 'Copie de secours enregistrée sur cet appareil. Conservez aussi un fichier JSON.' : 'Brouillon enregistré sur cet appareil.'
            : 'Modifications à enregistrer sur cet appareil…'}
    </p>
    {error && <button type="button" className="button secondary" onClick={onRetry}>Réessayer le brouillon</button>}
  </div>;
}
