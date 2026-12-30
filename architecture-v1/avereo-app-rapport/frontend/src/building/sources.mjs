import { locate } from './match.js';
import { diagnostics } from './dpe.js';

const rnb = 'https://rnb-api.beta.gouv.fr/api/alpha/buildings/';
const bdnb = 'https://api.bdnb.io/v1/bdnb/donnees/';
const ademe = 'https://data.ademe.fr/data-fair/api/v1/datasets/dpe03existant/lines';
const groupFields = 'batiment_groupe_id,cle_interop_adr,annee_construction,nb_log,nb_niveau,mat_mur_txt,mat_toit_txt,usage_principal_bdnb_open';
const fields = 'numero_dpe,date_etablissement_dpe,date_fin_validite_dpe,numero_dpe_remplace,id_rnb,provenance_id_rnb,identifiant_ban,type_batiment,methode_application_dpe,etiquette_dpe,etiquette_ges,annee_construction,surface_habitable_logement,surface_habitable_immeuble,type_energie_principale_chauffage,type_ventilation,conso_5_usages_par_m2_ep,emission_ges_5_usages_par_m2';

async function read(endpoint, params, signal) {
  const url = new URL(endpoint);
  url.search = new URLSearchParams(params);
  const response = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(10500)]), redirect: 'error' });
  if (!response.ok) throw new Error('Source indisponible');
  return response.json();
}

const validBan = value => typeof value === 'string' && /^[a-zA-Z0-9_-]{5,80}$/.test(value);
const validPoint = p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)
  && Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90;

async function search(query, get) {
  const { features } = await get('https://data.geopf.fr/geocodage/search', { q: query.trim(), index: 'address', limit: 5 });
  return { choices: features.filter(f => validPoint(f.geometry?.coordinates) && validBan(f.properties?.id)
    && typeof f.properties.label === 'string').slice(0, 5).map(f => ({
      label: f.properties.label, start: f.geometry.coordinates, ban: f.properties.id, type: f.properties.type,
    })) };
}

async function contours([x,y], ban, get) {
  // The RNB area filter can be centred on a building's reference point, not its edge.
  const box = radius => [x - radius, y - radius * .75, x + radius, y + radius * .75].map(n => n.toFixed(7)).join(',');
  const around = radius => get(rnb, { bbox: box(radius), status: 'constructed', limit: 100, with_geometry: 1 });
  const first = await around(.00135);
  const inner = first.next ? await around(.00055) : first;
  const found = new Map();
  for (const b of [...first.results, ...inner.results]) {
    if (!/^[A-Z0-9]{12}$/.test(b.rnb_id) || b.status !== 'constructed'
      || !['Polygon','MultiPolygon'].includes(b.shape?.type)) continue;
    const addresses = b.addresses ?? [];
    found.set(b.rnb_id, { rnb_id: b.rnb_id, shape: b.shape, point: b.point?.coordinates,
      linked: addresses.some(a => a.id === ban), addressed: addresses.length > 0 });
  }
  return { shapes: [...found.values()], partial: Boolean(inner.next) };
}

async function buildingData(ban, id, get) {
  const byAddress = get(bdnb + 'batiment_groupe_complet_adresse', {
    cle_interop_adr: 'eq.' + ban, select: groupFields, limit: 21,
  });
  const [addr, rows] = await Promise.allSettled([byAddress, id ? get(bdnb + 'batiment_construction', {
    rnb_id: 'eq.' + id, select: 'batiment_groupe_id,rnb_id,s_geom_cstr,hauteur,fictive_geom_cstr', limit: 2,
  }) : []]);
  const groups = addr.value, constructions = rows.value;
  if (!groups && (!id || !constructions)) return null;
  const construction = constructions?.length === 1 && constructions[0].rnb_id === id
    && constructions[0].fictive_geom_cstr === false ? constructions[0] : null;
  const key = construction?.batiment_groupe_id;
  const direct = key && groups?.find(g => g.batiment_groupe_id === key && g.cle_interop_adr === ban);
  let group = direct;
  let partial = !groups || !constructions || groups.length > 20;
  if (key && !direct && /^[A-Za-z0-9_-]+$/.test(key)) {
    try {
      [group] = await get(bdnb + 'batiment_groupe_complet_adresse',
        { batiment_groupe_id: 'eq.' + key, select: groupFields, limit: 1 });
    } catch { partial = true; }
  }
  return { groups: groups?.length, construction, group, partial, coherent: Boolean(direct),
    addressOnly: !construction && groups?.length === 1 ? groups[0] : null };
}

export async function inspect({ point, ban }, get, today) {
  const area = await contours(point, ban, get).catch(() => null);
  const { state, building } = area ? locate(area.shapes, ...point) : { state: 'unavailable' };
  const id = building?.rnb_id;
  const qs = [`identifiant_ban:"${ban}"`, ...(id ? [`id_rnb:"${id}"`] : [])].join(' OR ');
  const [buildingResult, energy, parcel] = await Promise.allSettled([
    buildingData(ban, id, get),
    get(ademe, { qs, size: 200, select: fields }),
    get('https://apicarto.ign.fr/api/cadastre/parcelle', { geom: JSON.stringify({ type: 'Point', coordinates: point }) }),
  ]);
  const info = buildingResult.value ?? null;
  const linked = Boolean(building?.linked && !area.partial && info?.coherent && !info.partial);
  const group = info?.group;
  let scope;
  if (linked && group.nb_log === 1 && group.usage_principal_bdnb_open === 'Résidentiel individuel') scope = 'maison';
  if (linked && group.nb_log > 1 && group.usage_principal_bdnb_open === 'Résidentiel collectif') scope = 'immeuble';
  const dpe = energy.status === 'fulfilled' && Array.isArray(energy.value?.results) && Number.isInteger(energy.value.total)
    ? diagnostics(energy.value, { ban, rnb: id, scope, today }) : null;
  return { area, state, id, linked, info, dpe,
    parcels: parcel.value?.features?.map(f => f.properties.idu).filter(Boolean) ?? null,
    checkedAt: new Date().toISOString() };
}

export function endpoint(req, res, next) {
  if (req.url !== '/api/building') return next();
  const reply = (code, payload) => {
    res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(payload));
  };
  if (req.method !== 'POST' || !['127.0.0.1:5196','127.0.0.1:5197','127.0.0.1:5198'].includes(req.headers.host)
    || req.headers.origin !== 'http://' + req.headers.host || req.headers['content-type'] !== 'application/json') {
    return reply(403, {});
  }
  const controller = new AbortController();
  res.once('close', () => controller.abort());
  const get = (url, params) => read(url, params, controller.signal);
  let body = '';
  req.setEncoding('utf8');
  req.on('data', chunk => { if (body.length <= 2048) body += chunk; });
  req.on('end', async () => {
    let input;
    try { input = body.length <= 2048 && JSON.parse(body); } catch { return reply(400, {}); }
    const { action, query, point, ban } = input || {};
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' });
    try {
      if (action === 'search' && typeof query === 'string' && query.trim().length >= 3 && query.length <= 180)
        return reply(200, await search(query, get));
      if (!validPoint(point) || !validBan(ban)) return reply(400, {});
      if (action === 'area') return reply(200, await contours(point, ban, get));
      if (action === 'inspect') return reply(200, await inspect(input, get, today));
      return reply(400, {});
    } catch { if (!controller.signal.aborted) reply(502, {}); }
  });
}
