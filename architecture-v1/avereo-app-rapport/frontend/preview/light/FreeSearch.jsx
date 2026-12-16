import React, { useEffect, useRef, useState } from 'react';
import { Search, Check, Move, MapPin } from 'lucide-react';
import L from 'leaflet';
import { CadastralMap } from '../../src/LocationMap.jsx';
import { moveVisitPoint } from '../../src/visitPoint.js';
import { locationConfirmed } from '../../src/locationMap.js';
import { confirm, initialReport, locate } from './match.js';
import PointRisks from './PointRisks.jsx';
import Findings from './Findings.jsx';

// Bind only the local map. React can refresh the overlay without resetting Leaflet zoom.
const maps = new WeakMap();
L.Map.addInitHook(function () {
  const panel = this.getContainer().closest('[data-live-map]');
  if (panel) maps.set(panel, this);
});

function useQuery() {
  const active = useRef(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  function reset() {
    active.current?.abort();
    active.current = null;
    setBusy(false);
    setFailed(false);
  }
  useEffect(() => () => active.current?.abort(), []);
  async function send(input, accept) {
    reset();
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    try {
      const response = await fetch('/light/query', { method: 'POST', signal: controller.signal,
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input), cache: 'no-store' });
      if (!response.ok) throw new Error();
      const payload = await response.json();
      if (!controller.signal.aborted) accept(payload);
    } catch { if (!controller.signal.aborted) setFailed(true); }
    finally { if (!controller.signal.aborted) setBusy(false); }
  }
  return { send, busy, failed, reset };
}

function MapStep({ choice }) {
  const [report, setReport] = useState(() => initialReport({ ...choice, query: choice.label }));
  const [mode, setMode] = useState('aerial');
  const [editing, setEditing] = useState(false);
  const [area, setArea] = useState(null);
  const [result, setResult] = useState(null);
  const { busy, failed, send, reset } = useQuery();
  const panel = useRef(null);
  const { lon, lat } = report.cadastre;
  const { ban, start } = choice;
  const hit = locate(area?.shapes || [], lon, lat).building;
  const linked = area?.shapes.filter(b => b.linked && Array.isArray(b.point)) || [];
  const confirmed = locationConfirmed(report);
  const nearby = () => send({ action: 'area', ban, point: start }, setArea);
  useEffect(() => { nearby(); }, [ban, start]);
  useEffect(() => {
    const map = maps.get(panel.current);
    if (!map || !area) return;
    const outlines = L.layerGroup().addTo(map);
    for (const b of area.shapes) {
      const here = b === hit;
      L.geoJSON(b.shape, { interactive: false, style: { color: here ? '#094ed2' : b.linked ? '#007768' : '#475569',
        weight: here ? 4 : b.linked ? 3 : 1.5, fillOpacity: here ? .22 : .07, dashArray: here || b.linked ? null : '5 3' } }).addTo(outlines);
    }
    return () => { outlines.remove(); };
  }, [area, hit, mode, lon, lat]);
  function invalidate() {
    reset();
    setResult(null);
    setReport(prev => ({ ...prev, localisation: { ...prev.localisation, confirmation: null } }));
  }
  function move(x, y) {
    invalidate();
    setReport(prev => moveVisitPoint(prev, x, y, new Date().toISOString()));
  }
  function verify() {
    setEditing(false);
    setResult(null);
    setReport(confirm(report));
    send({ action: 'inspect', ban, point: [lon,lat] }, data => {
      setArea(data.area);
      setResult(data);
    });
  }
  return <div className="columns">
    <section ref={panel} data-live-map>
      <div className="row"><small>01 · Repérage</small>
        <div className="switch">{[['aerial', 'Vue aérienne'], ['cadastre', 'Plan cadastral']].map(([key, text]) =>
          <button key={key} aria-pressed={mode === key} onClick={() => setMode(key)}>{text}</button>)}</div>
      </div>
      <h2>{choice.label}</h2>
      <p>{editing ? 'Clique sur le bâtiment ou fais glisser la pointe du repère sur son toit.' :
        'Vérifie le toit visé. Si le point tombe sur la rue ou une autre construction, déplace-le avant de confirmer.'}</p>
      <CadastralMap lon={lon} lat={lat} mode={mode} editing={editing} onPointChange={move}/>
      <div className="legend"><i/> Adresse liée au RNB · <i className="selected"/> Bâtiment pointé · <i className="near"/> Autres contours</div>
      <div className="actions">
        <button className="primary" disabled={confirmed && busy} onClick={verify}><Check size={17}/>
          {confirmed && busy ? 'Vérification…' : confirmed ? 'Vérifier à nouveau' : 'Confirmer le repère'}</button>
        <button aria-pressed={editing} onClick={() => { invalidate(); setEditing(!editing); }}><Move size={17}/>
          {editing ? 'Fin du déplacement' : 'Déplacer le point'}</button>
        <button onClick={() => { move(...start); setEditing(false); nearby(); }}>Point initial</button>
      </div>
      {linked.length > 0 && <div className="targets">{linked.slice(0, 6).map((b, i) =>
        <button key={b.rnb_id} className="jump" onClick={() => { move(...b.point); setEditing(false); }}>
          <MapPin size={16}/>Viser le bâtiment lié{linked.length > 1 ? ' ' + (i + 1) : ''}</button>)}</div>}
      <p className="hint">Les contours proches sont actualisés à la confirmation. Le repère seul ne permet pas de reconnaître un appartement.</p>
      {confirmed && <PointRisks key={report.localisation.confirmation.date} report={report}/>}
    </section>
    <aside aria-live="polite">
      <small>02 · Informations disponibles</small>
      {busy ? <p role="status">{confirmed ? 'Consultation du RNB, du cadastre, de la BDNB et de l’ADEME…' : 'Recherche des contours à proximité…'}</p>
        : failed ? <p role="alert" className="caution">Consultation interrompue. Vérifie la connexion puis confirme à nouveau le repère.</p>
        : confirmed && result ? <Findings result={result}/> : <>
          <h2>Lieu à confirmer</h2>
          <p className={hit ? 'info' : 'caution'}>{hit ? (hit.linked ? 'Le point est dans un contour lié à cette adresse.' :
            'Ce contour ne porte pas la même référence d’adresse. Vérifie le toit visé.') :
            'Aucun contour unique sous le repère dans la zone chargée. Déplace le point ou confirme pour interroger les sources.'}</p>
          <p>La confirmation lance la consultation des caractéristiques du bâtiment, des diagnostics énergétiques et des risques, dont le RGA.</p>
        </>}
    </aside>
  </div>;
}

export default function FreeSearch() {
  const [text, setText] = useState('');
  const [choices, setChoices] = useState(null);
  const [choice, setChoice] = useState(null);
  const { busy, failed, send, reset } = useQuery();
  const input = useRef(null);
  function clear(value) { reset(); setText(value); setChoices(null); setChoice(null); }
  function submit(e) {
    e.preventDefault();
    if (text.trim().length < 3) return;
    setChoice(null);
    setChoices(null);
    send({ action: 'search', query: text.trim() }, data => setChoices(data.choices));
  }
  return <>
    <section className="lookup">
      <form onSubmit={submit} autoComplete="off">
        <label htmlFor="address">Adresse du bien</label>
        <div className="bar">
          <input ref={input} id="address" value={text} placeholder="Numéro, voie, code postal et commune" maxLength={180}
            autoComplete="off" spellCheck={false} onChange={e => clear(e.target.value)}/>
          <button className="primary" disabled={busy || text.trim().length < 3}><Search size={17}/>{busy ? 'Recherche…' : 'Rechercher'}</button>
          {text && <button type="button" onClick={() => { clear(''); input.current.focus(); }}>Effacer</button>}
        </div>
      </form>
      <p className="hint">Recherche sur demande via l’IGN. Le lieu sélectionné est transmis aux services publics de cartographie, au RNB, à la BDNB et à l’ADEME. Après confirmation, les coordonnées du repère sont aussi envoyées à Géorisques. Aucun historique dans Rapport Light.</p>
      <div aria-live="polite">
        {failed && <p className="caution">Service d’adresses indisponible. Réessaie dans un instant.</p>}
        {choices && !choice && (choices.length === 0 ? <p className="caution">Aucune proposition. Vérifie la voie et précise la commune.</p> :
          <div className="suggestions"><h3>Choisis une adresse</h3>
            {choices.map(c => <button key={c.ban} onClick={() => { setChoice(c); setText(c.label); }}>
              <MapPin size={18}/>{c.label}{c.type !== 'housenumber' && ' · localisation approximative'}</button>)}
          </div>)}
      </div>
    </section>
    {choice ? <MapStep key={choice.ban} choice={choice}/> : !choices && !busy && !failed &&
      <div className="steps">{[['01','Choisir l’adresse','Sélectionne la bonne proposition parmi les résultats de l’IGN.'],
        ['02','Vérifier le bâtiment','Déplace la pointe du repère sur le toit, puis confirme.'],
        ['03','Lire les données','Consulte les données du bâtiment, les DPE et les risques, dont le retrait-gonflement des argiles.']].map(([n,title,body]) =>
        <section key={n}><small>{n}</small><h2>{title}</h2><p>{body}</p></section>)}</div>}
  </>;
}
