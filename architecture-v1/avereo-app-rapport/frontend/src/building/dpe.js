// Public DPE records only. Apartment-level records never leave the local service.
function isoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
}

export function diagnostics(data, { ban, rnb, scope, today }) {
  if (!Array.isArray(data?.results) || !Number.isInteger(data.total)) throw new Error('ADEME');
  const unique = new Map(), replaced = new Set();
  let incomplete = data.results.length !== data.total;
  for (const row of data.results) {
    const id = row.numero_dpe?.trim();
    if (!id) { incomplete = true; continue; }
    const previous = unique.get(id);
    if (previous && [...new Set([...Object.keys(previous), ...Object.keys(row)])]
      .some(k => k !== '_score' && previous[k] !== row[k])) incomplete = true;
    unique.set(id, row);
    if (row.numero_dpe_remplace) replaced.add(row.numero_dpe_remplace.trim());
  }
  const rows = [...unique.values()];
  const atAddress = rows.filter(r => r.identifiant_ban === ban);
  const related = rnb ? rows.filter(r => r.id_rnb === rnb) : [];
  const count = list => Object.fromEntries(['maison', 'immeuble', 'appartement'].map(
    type => [type, list.filter(r => r.type_batiment === type).length]));
  const result = { total: data.total, incomplete, atAddress: atAddress.length, types: count(atAddress),
    atBuilding: related.length, buildingTypes: count(related), both: related.filter(r => r.identifiant_ban === ban).length };
  if (!scope || !rnb || !isoDate(today) || incomplete) return result;
  const current = rows.filter(row => !replaced.has(row.numero_dpe.trim()) && row.type_batiment === scope
    && (row.id_rnb === rnb || (!row.id_rnb && row.identifiant_ban === ban))
    && isoDate(row.date_etablissement_dpe) && isoDate(row.date_fin_validite_dpe)
    && row.date_etablissement_dpe <= today && today <= row.date_fin_validite_dpe);
  const [d] = current;
  if (current.length !== 1 || d.id_rnb !== rnb || d.identifiant_ban !== ban
    || !/^[A-G]$/.test(d.etiquette_dpe) || !/^[A-G]$/.test(d.etiquette_ges)) return result;
  if (scope === 'maison' && related.some(r => r.type_batiment !== 'maison')) return result;
  result.record = {
    scope, reference: d.numero_dpe, issued: d.date_etablissement_dpe, until: d.date_fin_validite_dpe,
    energy: d.etiquette_dpe, climate: d.etiquette_ges, link: d.provenance_id_rnb,
    consumption: d.conso_5_usages_par_m2_ep, emissions: d.emission_ges_5_usages_par_m2,
    area: scope === 'maison' ? d.surface_habitable_logement : d.surface_habitable_immeuble,
    heating: d.type_energie_principale_chauffage, ventilation: d.type_ventilation,
  };
  return result;
}
