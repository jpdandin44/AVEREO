import React from 'react';
import { CheckCircle2, AlertTriangle, X } from 'lucide-react';
import './onlineSaveFeedback.css';

export default function OnlineSaveFeedback({ feedback, visible, onDismiss, onShow, onRetry, canRetry }) {
  if (!feedback) return null;
  const Icon = feedback.tone === 'success' ? CheckCircle2 : AlertTriangle;
  const indicator = feedback.tone === 'progress'
    ? <span className="save-feedback-spinner" role="progressbar" aria-label={feedback.title} />
    : <Icon size={24} aria-hidden="true" />;
  if (!visible) return (
    <button type="button" className={`online-save-feedback compact tone-${feedback.tone}`} onClick={onShow}
      aria-label={`Afficher l’état de sauvegarde : ${feedback.title}`}>
      {indicator} {feedback.tone === 'progress' ? 'Sauvegarde en cours…' : 'État de sauvegarde'}
    </button>
  );
  return (
    <aside className={`online-save-feedback tone-${feedback.tone}`} aria-label="État de sauvegarde en ligne">
      <div className="save-feedback-message" role={feedback.tone === 'error' ? 'alert' : 'status'} aria-atomic="true">
        {indicator}
        <div><strong>{feedback.title}</strong><p>{feedback.message}</p></div>
      </div>
      <div className="save-feedback-actions">
        {canRetry && feedback.tone !== 'progress' && (
          <button type="button" className="button secondary" onClick={onRetry}>Enregistrer de nouveau</button>
        )}
        <button type="button" className="button ghost" onClick={onDismiss} aria-label="Réduire l’état de sauvegarde">
          <X size={18} aria-hidden="true" /> Réduire
        </button>
      </div>
    </aside>
  );
}
