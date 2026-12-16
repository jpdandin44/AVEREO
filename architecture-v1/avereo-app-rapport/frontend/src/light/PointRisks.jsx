import React, { useEffect, useState } from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { pointRisks } from './risks.js';

const nextRequest = new Map();
// Space even rapid reconfirmations and retries within this tab.
async function request(url, options) {
  const { pathname } = new URL(url);
  const delay = (nextRequest.get(pathname) || 0) - Date.now();
  if (delay > 0) await new Promise(resolve => setTimeout(resolve, delay));
  options.signal.throwIfAborted();
  nextRequest.set(pathname, Date.now() + 1100);
  return fetch(url, options);
}

function RiskGroup({ title, items }) {
  return <details>
    <summary>{title} ({items.length})</summary>
    {items.length ? <table>
      <thead><tr><th scope="col">Risque</th><th scope="col">À l’adresse</th><th scope="col">Sur la commune</th></tr></thead>
      <tbody>{items.map(risk => <tr key={risk.key}>
        <th scope="row">{risk.label}</th>
        <td><span aria-hidden="true">À l’adresse</span>{risk.addressStatus}</td>
        <td><span aria-hidden="true">Sur la commune</span>{risk.communeStatus}</td>
      </tr>)}</tbody>
    </table> : <p>Aucun élément signalé dans cette catégorie par la synthèse.</p>}
  </details>;
}

export default function PointRisks({ report }) {
  const [attempt, retry] = useState(0);
  const [summary, setSummary] = useState();
  const [exposure, setExposure] = useState();
  const [date, setDate] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const queries = pointRisks(report, signal, request);
    if (!queries) return;
    setDate(new Date().toLocaleString('fr-FR'));
    const receive = (promise, set) => promise.catch(() => null).then(value => {
      if (!signal.aborted) set(value);
    });
    receive(queries.exposure, setExposure);
    receive(queries.summary, setSummary);
    return () => controller.abort();
  }, [report, attempt]);

  const { lon, lat } = report.cadastre;
  const loading = exposure === undefined || summary === undefined;
  const missing = 'Information non disponible';
  const rows = [
    ['Zonage au repère', exposure === undefined ? 'Consultation…' : exposure || missing],
    ['À l’adresse', summary === undefined ? 'Consultation…' : summary?.rga?.addressStatus || missing],
    ['Sur la commune', summary === undefined ? 'Consultation…' : summary?.rga?.communeStatus || missing],
  ];
  return <div className="point-risks" role="region" aria-label="Géorisques">
    <div className="row">
      <h3>Géorisques</h3>
      <button disabled={loading} onClick={() => {
        setExposure(undefined);
        setSummary(undefined);
        retry(n => n + 1);
      }}><RefreshCw size={15}/>Actualiser les risques</button>
    </div>
    <p className="hint">Repère confirmé · longitude {lon.toFixed(6)} · latitude {lat.toFixed(6)}</p>
    <h4>Retrait-gonflement des argiles (RGA)</h4>
    <div aria-live="polite">
      <dl>{rows.map(([label, status]) => <div key={label}>
        <dt>{label}</dt><dd>{status}</dd>
      </div>)}</dl>
      {summary === null && <p className="caution">Synthèse Géorisques indisponible. Réessaie dans un instant.</p>}
      {exposure === null && <p className="caution">Zonage RGA indisponible pour ce repère.</p>}
      {summary && <p>Adresse associée par Géorisques · <strong>{summary.addressLabel || missing}</strong><br/>
        Commune · {summary.communeLabel || missing}</p>}
    </div>
    <p className="hint">Le zonage porte sur le point. La synthèse peut retenir une adresse voisine et donner un niveau différent.</p>
    {summary && <>
      <RiskGroup title="Autres risques naturels" items={summary.naturels}/>
      <RiskGroup title="Risques technologiques" items={summary.technologiques}/>
      {summary.reportUrl && <a href={summary.reportUrl} target="_blank" rel="noopener noreferrer">
        Consulter la synthèse sur Géorisques <ExternalLink size={14}/></a>}
    </>}
    <p className="hint"><a href="https://www.georisques.gouv.fr/doc-api" target="_blank" rel="noreferrer">Géorisques API V1</a>
      {' · '}Consultation du {date}. Une donnée manquante ne signifie pas absence de risque. Ces informations ne remplacent ni une étude de sol ni un diagnostic du bâtiment.</p>
  </div>;
}
