import React, { useEffect, useRef } from 'react';

export default function ObservationDeleteDialog({ observation, number, readOnly, onCancel, onConfirm }) {
  const dialog = useRef(null), cancel = useRef(null);
  useEffect(() => {
    const previous = document.activeElement, element = dialog.current;
    element.showModal();
    cancel.current.focus();
    return () => { element.close(); if (previous?.isConnected) previous.focus(); };
  }, []);
  return <dialog ref={dialog} className="report-import-dialog observation-delete-dialog"
    aria-labelledby="observation-delete-title" aria-describedby="observation-delete-detail"
    onCancel={event => { event.preventDefault(); onCancel(); }}>
    <h2 id="observation-delete-title">Supprimer cette observation ?</h2>
    <p><strong>Observation {number} — {observation.titre || 'Sans titre'}</strong></p>
    <p>{observation.photos?.length || 0} photo(s) · {observation.reperes?.length || 0} repère(s) de plan</p>
    <p id="observation-delete-detail">Le contenu de cette observation sera retiré du dossier. Les autres observations seront conservées.</p>
    <div className="home-actions">
      <button ref={cancel} type="button" className="button secondary" data-readonly-view onClick={onCancel}>Annuler</button>
      <button type="button" className="button danger" disabled={readOnly} onClick={onConfirm}>Supprimer l’observation</button>
    </div>
  </dialog>;
}
