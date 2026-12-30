import React, { useId, useState } from 'react';
import { WALLS, wallChoice, withOptionShown, shownCountMessage, sectionImage, sectionAlt } from './wallOptions.js';

export default function WallOptions({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const { wall, shown } = wallChoice(value);
  return <div className="wall-options">
    <div className="wall-options-bar">
      <button type="button" className="button secondary" data-readonly-view aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        {open ? 'Fermer les options' : 'Montrer les options possibles'}
      </button>
      <p role="status" className="muted">{wall ? shownCountMessage(shown.length) : ''}</p>
    </div>
    <div id={id} hidden={!open}>{open && <>
      <label>Paroi du logement
        <select value={wall?.id || ''} onChange={e => onChange(() => e.target.value ? withOptionShown(null, e.target.value) : undefined)}>
          <option value="">Aucune</option>
          {WALLS.map(w => <option key={w.id} value={w.id}>{w.label}</option>)}
        </select>
      </label>
      {wall && <>
        <p className="issue-list warning">{wall.reminder}</p>
        <div className="wall-cards">{wall.options.map(option => {
          const on = shown.includes(option), titleId = `${id}-${option.id}`;
          return <article key={option.id} className={`wall-card${on ? ' shown' : ''}`} aria-labelledby={titleId}>
            <h5 id={titleId}>{option.title}</h5>
            <img src={sectionImage(option)} alt={sectionAlt(option)} width="200" height="140" />
            <ul className="wall-legend">{option.layers.map(l => <li key={l.label}><span aria-hidden="true" style={{ background: l.fill }} />{l.label}</li>)}</ul>
            <h6>Principe</h6><p>{option.principle}</p>
            <h6>Ce que ça change</h6><p>{option.change}</p>
            <h6>À vérifier</h6><p>{option.check}</p>
            <p className="muted">{wall.source}, p. {option.page}{option.pageNote}</p>
            <button type="button" className={`button ${on ? 'primary' : 'secondary'}`} aria-pressed={on} aria-describedby={titleId}
              onClick={() => onChange(previous => withOptionShown(previous, wall.id, option.id, !on))}>
              {on ? '✓ Montrée au client' : 'Montrer au client'}
            </button>
          </article>;
        })}</div>
      </>}
    </>}</div>
  </div>;
}
