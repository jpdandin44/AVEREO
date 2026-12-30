import React, { useState } from 'react';
import { locationConfirmed } from '../locationMap.js';
import { inspectionInput } from './inspection.js';
import { useQuery } from './useQuery.js';
import Findings from './Findings.jsx';
import './building.css';

function Consultation({ report, resolved }) {
  const { busy, failed, send, reset } = useQuery();
  const [choices, setChoices] = useState(null);
  const [choice, setChoice] = useState(resolved);
  const [result, setResult] = useState(null);
  const input = inspectionInput(report, choice?.ban);
  function search() {
    setChoice(null);
    setResult(null);
    setChoices(null);
    send({ action: 'search', query: String(report.adresse_logement || '').trim() }, data => setChoices(data.choices));
  }
  function inspect() {
    setResult(null);
    if (input) send(input, setResult);
  }
  return <section className="building-panel" aria-live="polite">
    <h3>Bâtiment et DPE</h3>
    <p>La consultation utilise le repère confirmé et la référence de l’adresse. Les résultats restent à l’écran et ne sont pas ajoutés au dossier ni aux documents générés.</p>
    {input ? <>
      <p>Adresse de référence · <strong>{choice.label}</strong></p>
      <button type="button" className="button primary" onClick={inspect} disabled={busy}>Consulter la BDNB et les DPE</button>
    </> : <p>Retrouve la référence de l’adresse auprès de l’IGN. Le repère confirmé restera au même endroit.</p>}
    <button type="button" className="button secondary" onClick={search} disabled={busy}>
      {input ? 'Changer la référence d’adresse' : 'Rechercher l’adresse'}</button>
    {choices && !choice && (choices.length ? <div className="building-options">
      {choices.map(c => <button key={c.ban} type="button" className="button secondary"
        onClick={() => { reset(); setChoice(c); }}>{c.label}{c.type !== 'housenumber' && ' · localisation approximative'}</button>)}
    </div> : <p>Aucune proposition. Vérifie l’adresse du dossier.</p>)}
    {busy && <p role="status">Consultation en cours…</p>}
    {failed && <p role="alert">Consultation interrompue. Vérifie la connexion et réessaie.</p>}
    {result && <Findings result={result}/>}
  </section>;
}

export default function BuildingPanel({ report, resolved, onLocate }) {
  if (!locationConfirmed(report)) return <div className="building-panel">
    <p>Confirme d’abord le repère sur le bâtiment dans le cadastre.</p>
    <button type="button" className="button secondary" onClick={onLocate}>Retour au cadastre</button>
  </div>;
  const { adresse_logement, cadastre, localisation } = report;
  const key = JSON.stringify([adresse_logement, cadastre.lon, cadastre.lat, localisation.confirmation.date]);
  return <Consultation key={key} report={report} resolved={resolved?.address === adresse_logement ? resolved : null}/>;
}
