import React from 'react';

const number = (v, suffix) => Number.isFinite(v) ? v.toLocaleString('fr-FR') + suffix : null;
const date = value => new Date(value).toLocaleDateString('fr-FR');

function Details({ rows }) {
  return <dl>{rows.filter(([,v]) => v !== null && v !== undefined && v !== '').map(([key, value]) =>
    <React.Fragment key={key}><dt>{key}</dt><dd>{value}</dd></React.Fragment>)}</dl>;
}

function Energy({ dpe, id, linked, group }) {
  if (!dpe) return <p className="caution">Source ADEME indisponible. Réessaie plus tard.</p>;
  const { record, types, atAddress, atBuilding, both, incomplete } = dpe;
  if (!dpe.total && !incomplete) return <p>Aucun DPE retrouvé avec les identifiants interrogés. Un diagnostic peut exister sous une autre référence.</p>;
  let reason = 'Aucun diagnostic unique ne remplit tous les critères de type, de rattachement et de date.';
  if (!linked) reason = 'La correspondance avec le bâtiment reste à vérifier.';
  else if (atAddress && !both) reason = 'Aucune fiche ne porte à la fois cette adresse et l’identifiant du bâtiment.';
  else if (types.maison && group?.nb_log > 1 && group.usage_principal_bdnb_open === 'Résidentiel individuel')
    reason = 'La BDNB indique plusieurs logements pour ce groupe de maisons. Le logement reste à identifier.';
  else if (types.appartement && !types.immeuble && !types.maison)
    reason = 'Les fiches à cette adresse concernent uniquement des appartements.';
  return <>
    {incomplete && <p className="caution">Résultats partiels ou contradictoires. Les décomptes sont limités aux fiches lisibles.</p>}
    <Details rows={[
      ['DPE à l’adresse', atAddress], ['Maisons', types.maison], ['Immeubles', types.immeuble], ['Appartements', types.appartement],
      ...(id ? [['DPE avec cet ID-RNB', atBuilding], ['Adresse et ID concordants', both]] : []),
    ]}/>
    {record ? <>
      <h3>{record.scope === 'maison' ? 'DPE associé à cette maison' : 'DPE de l’immeuble'}</h3>
      <div className="ratings"><b>Énergie {record.energy}</b><b>Climat {record.climate}</b></div>
      <Details rows={[
        ['Référence', record.reference], ['Établi le', date(record.issued)], ['Fin de validité publiée', date(record.until)],
        ['Surface habitable', number(record.area, ' m²')], ['Énergie primaire', number(record.consumption, ' kWhEP/m²/an')],
        ['Émissions', number(record.emissions, ' kgCO₂e/m²/an')], ['Chauffage', record.heating], ['Ventilation', record.ventilation],
      ]}/>
      <p className="hint">Étiquettes publiées par l’ADEME. Vérifie le diagnostic et toute attestation ultérieure.
        {record.link === 'Reprise RNB' && ' Le lien RNB a été reconstitué et peut provenir de la même adresse.'}</p>
    </> : <p className="caution"><strong>Aucune étiquette attribuée.</strong> {reason}</p>}
    {types.appartement > 0 && <p className="hint">Chaque DPE d’appartement concerne un logement. Il ne donne pas la classe de l’immeuble.</p>}
  </>;
}

export default function Findings({ result }) {
  const { id, state, linked, info, parcels, area, dpe, checkedAt } = result;
  const building = area?.shapes.find(b => b.rnb_id === id);
  const group = info?.group || info?.addressOnly;
  const statuses = {
    unavailable: ['Contours indisponibles', 'Le RNB ne répond pas. Les données disponibles restent au niveau de l’adresse.'],
    ambiguous: ['Point ambigu', 'Évite les limites et les contours superposés. Vise l’intérieur du bâtiment.'],
    outside: ['Point hors bâtiment', 'Aucun contour chargé ne contient le repère. Vérifie la vue aérienne puis déplace le point.'],
    inside: linked ? ['Bâtiment concordant', 'Le contour, l’adresse et le groupe BDNB concordent.'] :
      ['Correspondance à vérifier', building?.linked ? 'Le lien avec la BDNB reste incomplet.' : building?.addressed ?
        'Le RNB rattache ce bâtiment à une autre adresse. Les données du point et de l’adresse sont distinguées ci-dessous.' :
        'Le RNB ne fournit pas d’adresse pour ce contour.'],
  };
  const [title, message] = statuses[state];
  return <div className="findings">
    <h2>{title}</h2><p className={linked ? 'info' : 'caution'}>{message}</p>
    {area?.partial && <p className="caution">Contours partiels dans cette zone dense.</p>}
    <Details rows={[
      ['Parcelle au point', parcels ? parcels.join(', ') || 'Non retrouvée' : 'Source indisponible'],
      ['ID-RNB', id && <a target="_blank" rel="noreferrer" href={`https://rnb-api.beta.gouv.fr/api/alpha/buildings/${id}/`}>{id}</a>],
    ]}/>
    <h3>BDNB · Construction et groupe</h3>
    {!info ? <p className="caution">Source BDNB indisponible.</p> : <>
      {info.partial && <p className="caution">Résultats BDNB incomplets.</p>}
      <Details rows={[
        ['Groupes à l’adresse', info.groups > 20 ? 'Plus de 20' : info.groups],
        ['Emprise au sol', number(info.construction?.s_geom_cstr, ' m²')],
        ['Hauteur indicative', number(info.construction?.hauteur, ' m')],
      ]}/>
      {group ? <>
        <p className="hint">{info.addressOnly ? 'Groupe à l’adresse uniquement. Aucun rattachement au repère.' :
          'Ces caractéristiques peuvent concerner plusieurs constructions du même groupe.'}</p>
        <Details rows={[
          ['Usage', group.usage_principal_bdnb_open], ['Construction', group.annee_construction],
          ['Logements', group.nb_log], ['Niveaux', group.nb_niveau],
          ['Murs', group.mat_mur_txt], ['Toiture', group.mat_toit_txt],
        ]}/>
      </> : <p>Aucune caractéristique de groupe attribuable au point.</p>}
    </>}
    <h3>ADEME · Diagnostics énergétiques</h3>
    <Energy dpe={dpe} id={id} linked={linked} group={group}/>
    <p className="hint">Logements existants depuis juillet 2021. Consultation du {date(checkedAt)} à {new Date(checkedAt).toLocaleTimeString('fr-FR')}. Données indicatives sans constat sur l’état du bien.</p>
  </div>;
}
