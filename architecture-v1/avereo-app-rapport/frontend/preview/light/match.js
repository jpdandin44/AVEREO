import { locationConfirmed, validLocation } from '../../src/locationMap.js';

// Local lon/lat footprints only. Boundaries, including courtyard edges, are ambiguous.
function ringPosition([x, y], ring) {
  let inside = false;
  for (let i = 1; i < ring.length; i++) {
    const [a, b] = ring[i - 1], [c, d] = ring[i];
    const cross = (x - a) * (d - b) - (y - b) * (c - a);
    if (Math.abs(cross) <= 1e-10 * Math.hypot(c - a, d - b)
        && x >= Math.min(a, c) && x <= Math.max(a, c) && y >= Math.min(b, d) && y <= Math.max(b, d)) return 'edge';
    if ((b > y) !== (d > y) && x < a + (y - b) * (c - a) / (d - b)) inside = !inside;
  }
  return inside ? 'inside' : 'outside';
}

function position(point, shape) {
  const polygons = shape?.type === 'MultiPolygon' ? shape.coordinates : shape?.type === 'Polygon' ? [shape.coordinates] : [];
  for (const polygon of polygons) {
    const [outer, ...holes] = polygon.map(ring => ringPosition(point, ring));
    if (outer === 'edge' || holes.includes('edge')) return 'edge';
    if (outer === 'inside' && !holes.includes('inside')) return 'inside';
  }
  return 'outside';
}

export function locate(buildings, lon, lat) {
  if (!validLocation(lon, lat)) return { state: 'pending' };
  const hits = buildings.filter(b => !b.fictive_geom_cstr && position([lon, lat], b.shape) !== 'outside');
  if (!hits.length) return { state: 'outside' };
  if (hits.length !== 1 || position([lon, lat], hits[0].shape) !== 'inside') return { state: 'ambiguous' };
  return { state: 'inside', building: hits[0] };
}

export function match(sample, report) {
  if (!locationConfirmed(report) || report.adresse_logement !== sample.query) return { state: 'pending' };
  const { lon, lat } = report.cadastre;
  const hit = locate(sample.buildings, lon, lat);
  if (!hit.building) return hit;
  const { building } = hit;
  const group = sample.groups.find(g => g.batiment_groupe_id === building.batiment_groupe_id);
  if (!group || building.rnb_id !== sample.target) return { state: 'other', id: building.rnb_id };
  const linked = building.linked && sample.direct.includes(building.rnb_id);
  return { state: linked ? 'linked' : 'conflict', building, group };
}

export function initialReport(sample) {
  const [lon, lat] = sample.start;
  return { adresse_logement: sample.query, cadastre: { lon, lat }, localisation: { adresse_trouvee: sample.label } };
}

export function confirm(report) {
  const { lon, lat } = report.cadastre;
  return { ...report, localisation: { ...report.localisation,
    confirmation: { adresse: report.adresse_logement, lon, lat, date: new Date().toISOString() } } };
}
