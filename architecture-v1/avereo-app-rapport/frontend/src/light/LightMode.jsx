import React, { useEffect, useState } from 'react';
import { appearances, previewAppearance } from './appearance.js';
import { Building2, House, MapPin, Move, Check } from 'lucide-react';
import LightMap from './LightMap.jsx';
import { moveVisitPoint } from '../visitPoint.js';
import { confirm, initialReport, match } from '../building/match.js';
import data from '../../preview/light/cases.json';
import PointRisks from './PointRisks.jsx';
import FreeSearch from './FreeSearch.jsx';
import './light.css';
import LightAccount from './LightAccount.jsx';

const [house, block] = data.cases;
const references = ['https://www.oph31.fr/nos-logements/achat/maison/martres-tolosane-31220/a-vendre-maison-t3-martrestolosane-ref-00930006/', 'https://www.fondationlecorbusier.fr/oeuvre-architecture/realisations-unite-dhabitation-marseille-france-1945-1952/'];
const date = new Date(data.observedAt).toLocaleDateString('fr-FR');

const notices = {
  pending: 'Vérifie la pointe du repère sur le toit, puis confirme le lieu.',
  outside: 'Le repère est en dehors des contours disponibles. Déplace-le sur le bâtiment avant de confirmer à nouveau.',
  ambiguous: 'Le point est sur une limite ou plusieurs contours se superposent. Vise l’intérieur du bâtiment.',
  other: 'Ce contour appartient à une autre construction du site. Les données du bâtiment recherché restent masquées.',
  linked: 'Le point est dans le contour relié à l’adresse proposée. Vérifie le nom de la voie avant de conclure.',
  conflict: 'Le contour correspond au bâtiment visé dans cet essai. Le RNB indique le 39 voie Georges Moreau. Le lien avec le 280 boulevard Michelet reste à vérifier.',
};

function Results({ sample, result }) {
  const { state, building, group } = result;
  const { dpe } = sample;
  return <aside aria-live="polite">
    <small>02 · Correspondance</small>
    <h2>{({ pending: 'Lieu à confirmer', linked: 'Bâtiment concordant', conflict: 'Adresse discordante',
      outside: 'Point hors bâtiment', ambiguous: 'Point ambigu', other: 'Autre construction' })[state]}</h2>
    <p className={state === 'linked' || state === 'pending' ? 'info' : 'caution'}>{notices[state]}</p>
    {building && <>
      <h3>Construction repérée</h3>
      <dl>
        <dt>Identifiant RNB</dt><dd><a target="_blank" rel="noreferrer" href={`https://rnb-api.beta.gouv.fr/api/alpha/buildings/${building.rnb_id}/`}>{building.rnb_id}</a></dd>
        <dt>Emprise au sol</dt><dd>{building.s_geom_cstr.toLocaleString('fr-FR')} m²</dd>
        <dt>Hauteur indicative</dt><dd>{building.hauteur.toLocaleString('fr-FR')} m</dd>
      </dl>
      {sample === house ? <p>La BDNB indique {group.nb_log} logement et {group.nb_niveau} niveau. Murs en {group.mat_mur_txt.toLowerCase()} et couverture en {group.mat_toit_txt.toLowerCase()}. L’année {group.annee_construction} rejoint la fiche de l’OPH31. Les 61 m² habitables annoncés diffèrent de l’emprise.</p>
        : <p>Hauteur compatible avec les 56 m documentés. Les {group.nb_log} logements et l’année {group.annee_construction} concernent le groupe BDNB. La Cité radieuse a été inaugurée en 1952.</p>}
      <h3>Diagnostics énergétiques</h3>
      <p>{sample === house
        ? `${dpe.total} DPE retrouvé à cette adresse. La classe annoncée par l’OPH31 reste sans correspondance vérifiée dans l’ADEME.`
        : `${dpe.appartement} DPE d’appartements à l’adresse, dont ${dpe.both} avec cet identifiant RNB. ${dpe.immeuble} DPE collectif. La classe représentative BDNB concerne un appartement.`}</p>
      <strong className="decision">Aucune étiquette attribuée</strong>
    </>}
    {!building && <p>Le repère confirme un emplacement. Seule une correspondance vérifiable permet de présenter des informations sur le bâtiment.</p>}
  </aside>;
}

function Visit({ sample }) {
  const [report, setReport] = useState(() => initialReport(sample));
  const [editing, edit] = useState(false);
  const [mode, setMode] = useState('aerial');
  const target = sample.buildings.find(b => b.rnb_id === sample.target);
  const result = match(sample, report);
  const move = (lon, lat) => setReport(previous => moveVisitPoint(previous, lon, lat, new Date().toISOString()));
  const confirmed = result.state !== 'pending';
  return <div className="columns">
    <section>
      <div className="row"><small>01 · Repérage</small>
        <div className="switch">{[['aerial', 'Vue aérienne'], ['cadastre', 'Plan cadastral']].map(([key, text]) =>
          <button key={key} aria-pressed={mode === key} onClick={() => setMode(key)}>{text}</button>)}</div>
      </div>
      <h2>{sample.query}</h2>
      <p>{sample === house ? 'La base nationale propose « 6 impasse des Tilleuls ». L’annonce de l’OPH31 indique « rue ».' :
        'Le point initial se trouve en bordure de parcelle. Le grand bâtiment se trouve à environ 67 m à l’ouest.'}</p>
      <p className="hint">La confirmation transmet les coordonnées à Géorisques pour consulter les risques et le RGA en direct.</p>
      <LightMap {...report.cadastre} example shapes={sample.buildings} mode={mode} editing={editing} onPointChange={move}/>
      <div className="legend"><i/> Contours RNB · {sample.buildings.length} construction{sample.buildings.length > 1 ? 's' : ''} · {sample.groups.length} groupe{sample.groups.length > 1 ? 's' : ''} BDNB</div>
      <div className="actions">
        <button className="primary" disabled={confirmed} onClick={() => { edit(false); setReport(confirm(report)); }}>
          <Check size={17}/>{confirmed ? (result.building ? 'Repère confirmé' : 'Point à revoir') : 'Confirmer le repère'}</button>
        <button aria-pressed={editing} onClick={() => { edit(!editing); setReport({ ...report, localisation: {} }); }}>
          <Move size={17}/>{editing ? 'Fin du déplacement' : 'Déplacer le point'}</button>
        <button onClick={() => { setReport(initialReport(sample)); edit(false); }}>Point initial</button>
      </div>
      {editing && <p className="info">Clique sur la carte ou fais glisser le repère, puis confirme le nouveau point.</p>}
      <button className="jump" onClick={() => { move(...target.point); edit(false); }}>
        <MapPin size={16}/>Placer le repère sur {sample === house ? 'la maison' : 'la Cité radieuse'}</button>
      <p className="hint">Ce raccourci utilise le contour choisi pour l’essai. Il n’identifie pas automatiquement le bien.</p>
      {confirmed && <PointRisks key={report.localisation.confirmation.date} report={report}/>}
    </section>
    <Results sample={sample} result={result}/>
  </div>;
}

function Masthead({ appearance, choose, onFull, clubLogo }) {
  const [unavailable, setUnavailable] = useState(false);
  return <header className="masthead">
    {choose && <div className="identity">
      <img src="/light/avereo.png" width="180" height="56" alt="AVEREO"/>
      <span>Rapport Light</span>
    </div>}
    <div className="preview-tools">
      {onFull && <button type="button" onClick={onFull}>Rapport Full</button>}
      {appearance.secondary && <div className="club-mark">
        {clubLogo && !unavailable
          ? <img src={choose ? '/light/club.png' : '/light/club.php'} width="489" height="144"
              alt={appearance.secondary} onError={() => setUnavailable(true)}/>
          : <span>{appearance.secondary}</span>}
      </div>}
      {!choose && <a className="back-connect" href="/light/exit.php">Retour à CONNECT</a>}
      {choose && <label className="preview-choice">Aperçu local
        <select value={appearance.id} onChange={event => choose(event.target.value)}>
          {appearances.map(preset => <option key={preset.id} value={preset.id}>{preset.label}</option>)}
        </select>
      </label>}
    </div>
  </header>;
}

export default function LightMode({ onFull, hostedAppearance, portal, clubLogo }) {
  const hosted = import.meta.env.MODE !== 'rapport-local';
  const [preview, setPreview] = useState(() => previewAppearance(hosted ? '' : location.hash));
  const appearance = hosted ? previewAppearance('#' + hostedAppearance) : preview;
  useEffect(() => {
    if (hosted) return;
    const sync = () => setPreview(previewAppearance(location.hash));
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  const choose = id => {
    const next = previewAppearance('#' + id);
    history.replaceState(null, '', next.secondary ? '#' + next.id : location.pathname);
    setPreview(next);
  };
  const [index, select] = useState(-1);
  const sample = data.cases[index];
  return <main className="light" data-appearance={appearance.id}>
    <Masthead onFull={onFull} appearance={appearance} choose={hosted ? null : choose}
      clubLogo={hosted ? clubLogo : __CLUB_MARK_AVAILABLE__}/>
    <div className="row intro"><h1>Vérifier le bâtiment</h1>
      {!hosted && <nav aria-label="Mode de consultation">
        <button aria-pressed={index < 0} onClick={() => select(-1)}><MapPin size={18}/>Recherche libre</button>
        {[house, block].map((s, i) => <button key={s.ban} aria-pressed={index === i} onClick={() => select(i)}>
          {i ? <Building2 size={18}/> : <House size={18}/>}{i ? 'Immeuble · Marseille' : 'Maison · Martres-Tolosane'}</button>)}
      </nav>}
    </div>
    {sample ? <Visit key={sample.ban} sample={sample}/> : <FreeSearch/>}
    <footer>{sample ? `Exemple public · Relevé bâtiment et DPE du ${date}` : 'Recherche en direct'} · Aucune sauvegarde de dossier · Fonds IGN en ligne
      <div>{sample && <a href={references[index]} target="_blank" rel="noreferrer">{index ? 'Fondation Le Corbusier' : 'OPH31'}</a>}
        <a href="https://adresse.data.gouv.fr/" target="_blank" rel="noreferrer">BAN</a>
        <a href="https://rnb.beta.gouv.fr/" target="_blank" rel="noreferrer">RNB</a>
        <a href="https://bdnb.io/" target="_blank" rel="noreferrer">BDNB</a>
        <a href="https://data.ademe.fr/datasets/dpe03existant" target="_blank" rel="noreferrer">ADEME · existant depuis juillet 2021</a></div>
      {hosted && <LightAccount portal={portal}/>}
    </footer>
  </main>;
}
