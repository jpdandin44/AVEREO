import React, { useEffect, useRef, useState } from 'react';
import { LocateFixed } from 'lucide-react';
import L from 'leaflet';
import useRgaAccess from '../useRgaAccess.js';
import { CadastralMap } from '../LocationMap.jsx';
import { RGA_COLORS } from '../rgaOverlay.js';

// Only maps in Light receive the RNB outlines.
const maps = new WeakMap();
L.Map.addInitHook(function () {
  const panel = this.getContainer().closest('[data-light-map]');
  if (panel) maps.set(panel, this);
});

export default function LightMap({ lon, lat, mode, editing, onPointChange, shapes, hit, example = false }) {
  const panel = useRef(null);
  const allowed = useRgaAccess(import.meta.env.MODE !== 'rapport-local' ? '/light/session.php' : undefined);
  const [enabled, setEnabled] = useState(true);
  const visible = allowed && enabled;
  const [intensity, setIntensity] = useState(40);
  const [revision, setRevision] = useState(0);
  // Keep the viewport and RGA tiles stable while only the draft marker moves.
  const [anchor, setAnchor] = useState({ lon, lat, mode });
  const center = editing && mode === anchor.mode ? anchor : { lon, lat };
  useEffect(() => {
    if (!editing || mode !== anchor.mode) setAnchor({ lon, lat, mode });
  }, [editing, lon, lat, mode, anchor.mode]);

  useEffect(() => {
    const map = maps.get(panel.current);
    if (!map || !shapes) return;
    const outlines = L.layerGroup().addTo(map);
    for (const b of shapes) {
      const here = b === hit;
      const style = example ? { color: '#007768', weight: 3, fillOpacity: .13 } : {
        color: here ? '#094ed2' : b.linked ? '#007768' : '#475569',
        weight: here ? 4 : b.linked ? 3 : 1.5, fillOpacity: here ? .22 : .07, dashArray: here || b.linked ? null : '5 3',
      };
      L.geoJSON(b.shape, { interactive: false, style }).addTo(outlines);
    }
    return () => { outlines.remove(); };
  }, [shapes, hit, example, mode, center.lon, center.lat, revision]);

  return <div ref={panel} data-light-map>
    <div className="property-rga-controls" role="group" aria-label="Zonage RGA">
      {allowed && <><label><input type="checkbox" checked={visible} onChange={event => setEnabled(event.target.checked)}/>Superposer le RGA</label>
      <label className="rga-intensity"><span>Intensité des couleurs</span>
        <input type="range" min="0" max="80" step="5" value={intensity} disabled={!visible}
          aria-label="Intensité des couleurs" aria-valuetext={intensity + ' %'}
          onChange={event => setIntensity(Number(event.target.value))}/>
        <output>{intensity} %</output>
      </label></>}
      <button type="button" onClick={() => { setAnchor({ lon, lat, mode }); setRevision(n => n + 1); }}>
        <LocateFixed size={15}/>Recentrer</button>
      {allowed && <span className="rga-level-key" aria-hidden={!visible}>
        {['Faible', 'Moyen', 'Fort'].map((label, index) =>
          <span key={label}><i style={{ background: RGA_COLORS[index + 1] }}/>{label}</span>)}
      </span>}
    </div>
    <CadastralMap lon={center.lon} lat={center.lat} mode={mode} revision={revision}
      editing={editing} draft={editing ? { lon, lat } : null} onPointChange={onPointChange}
      rga={visible} rgaOpacity={intensity / 100}/>
    {visible && <p className="hint">Métropole hors Paris · Une zone sans couleur ne signifie pas absence de risque.</p>}
  </div>;
}
