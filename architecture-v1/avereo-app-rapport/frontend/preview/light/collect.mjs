// Two fixed public examples. Keep only building geometry, group fields and DPE counts.
import { writeFile } from 'node:fs/promises';

const examples = [
  { query: '6 rue des Tilleuls 31220 Martres-Tolosane', ban: '31324_pfqfjy_00006', target: 'GGGRPBEJXS16' },
  { query: '280 boulevard Michelet 13008 Marseille', ban: '13208_6045_00280', target: 'BMX1WNJAB5P1' },
];
const bdnb = 'https://api.bdnb.io/v1/bdnb/donnees/';
const rnb = 'https://rnb-api.beta.gouv.fr/api/alpha/buildings/';

async function read(endpoint, params = {}) {
  const url = new URL(endpoint);
  url.search = new URLSearchParams(params);
  const response = await fetch(url, { signal: AbortSignal.timeout(18000) });
  if (!response.ok) throw new Error(`${url.host} ${response.status}`);
  return response.json();
}

async function parcels(coordinates) {
  const geom = JSON.stringify({ type: 'Point', coordinates });
  const result = await read('https://apicarto.ign.fr/api/cadastre/parcelle', { geom });
  return result.features.map(({ properties: p }) => p.idu);
}

async function collect({ query, ban, target }) {
  const { features } = await read('https://data.geopf.fr/geocodage/search', { q: query, limit: 5, index: 'address' });
  const exact = features.filter(f => f.properties.id === ban && f.properties.type === 'housenumber');
  if (exact.length !== 1) throw new Error('Proposition BAN modifiée. Revoir la sélection de démonstration.');
  const { properties: { label }, geometry: { coordinates: start } } = exact[0];
  const [groups, direct] = await Promise.all([
    read(bdnb + 'batiment_groupe_complet_adresse', {
      cle_interop_adr: 'eq.' + ban,
      select: 'batiment_groupe_id,annee_construction,usage_principal_bdnb_open,nb_log,nb_niveau,mat_mur_txt,mat_toit_txt,type_batiment_dpe,classe_bilan_dpe',
    }),
    read(rnb, { cle_interop_ban: ban, with_geometry: 1 }),
  ]);
  if (direct.next || !groups.length || groups.length > 5) throw new Error('Groupes ou adresses à contrôler.');
  const rows = await read(bdnb + 'batiment_construction', {
    batiment_groupe_id: 'in.(' + groups.map(g => g.batiment_groupe_id).join(',') + ')',
    select: 'batiment_groupe_id,rnb_id,s_geom_cstr,hauteur,fictive_geom_cstr', order: 'rnb_id.asc',
  });
  if (!rows.length || rows.length > 10 || rows.some(r => !/^[A-Z0-9]{12}$/.test(r.rnb_id) || r.fictive_geom_cstr !== false)) {
    throw new Error('Constructions à requalifier.');
  }
  const buildings = [];
  for (const row of rows) {
    const { rnb_id, shape, point, status, addresses } = await read(rnb + row.rnb_id + '/');
    if (rnb_id !== row.rnb_id || status !== 'constructed' || !['MultiPolygon', 'Polygon'].includes(shape?.type)) {
      throw new Error('Emprise non contrôlable.');
    }
    const round = values => values.map(v => Array.isArray(v) ? round(v) : Number(v.toFixed(8)));
    buildings.push({ ...row, linked: addresses.some(a => a.id === ban), point: round(point.coordinates),
      shape: { type: shape.type, coordinates: round(shape.coordinates) } });
  }
  const chosen = buildings.find(b => b.rnb_id === target);
  if (!chosen) throw new Error('Repère de démonstration à revoir.');
  // Union by BAN or RNB, one record per DPE number. Never retain apartment details.
  const qs = [`identifiant_ban:"${ban}"`, ...buildings.map(b => `id_rnb:"${b.rnb_id}"`)].join(' OR ');
  const [ademe, startParcels, targetParcels] = await Promise.all([
    read('https://data.ademe.fr/data-fair/api/v1/datasets/dpe03existant/lines', {
      qs, size: 200, select: 'numero_dpe,identifiant_ban,id_rnb,type_batiment,provenance_id_rnb',
    }), parcels(start), parcels(chosen.point),
  ]);
  if (ademe.total !== ademe.results.length || ademe.results.some(d => !d.numero_dpe)) throw new Error('Lot ADEME incomplet.');
  const unique = [...new Map(ademe.results.map(d => [d.numero_dpe, d])).values()];
  const byAddress = unique.filter(d => d.identifiant_ban === ban);
  const count = list => Object.fromEntries(['maison', 'immeuble', 'appartement'].map(type =>
    [type, list.filter(d => d.type_batiment === type).length]));
  for (const b of buildings) {
    b.dpe = count(unique.filter(d => d.id_rnb === b.rnb_id));
  }
  const dpe = { ...count(byAddress), total: byAddress.length, withoutRnb: byAddress.filter(d => !d.id_rnb).length,
    both: byAddress.filter(d => d.id_rnb === target).length };
  return { query, ban, label, start, startParcels, target, targetParcels, groups, buildings, dpe,
    direct: direct.results.map(b => b.rnb_id) };
}

const cases = [];
for (const example of examples) {
  const sample = await collect(example);
  console.log(sample.label, sample.startParcels, sample.targetParcels, sample.dpe);
  cases.push(sample);
}
const snapshot = { observedAt: new Date().toISOString(), cases };
const json = JSON.stringify(snapshot, null, 2).replace(/\[\s+([\d.]+),\s+([\d.]+)\s+\]/g, '[$1, $2]');
await writeFile(new URL('./cases.local', import.meta.url), json + '\n');
