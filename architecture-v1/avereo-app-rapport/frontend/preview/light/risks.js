import { locationConfirmed } from '../../src/locationMap.js';
import {
  buildGeorisquesRiskSummaryUrl, fetchGeorisquesRiskPayload, isRgaRisk,
  normalizeGeorisquesRiskSummary, rgaRisk,
} from '../../src/georisquesRiskSummary.js';

async function zoning(lon, lat, signal, request) {
  const url = new URL(buildGeorisquesRiskSummaryUrl(lon, lat));
  url.pathname = '/api/v1/rga';
  const response = await request(url.toString(), { signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]) });
  if (!response.ok) throw new Error('Zonage RGA indisponible');
  const { exposition } = await response.json();
  if (typeof exposition !== 'string' || !exposition.trim()) throw new Error('Exposition non renseignée');
  return exposition.trim();
}

async function risks(lon, lat, signal, request) {
  const { payload, fetchedAt } = await fetchGeorisquesRiskPayload(lon, lat, { signal, fetchImpl: request });
  const result = normalizeGeorisquesRiskSummary(payload, fetchedAt);
  // The address returned by the provider may be nearby. Keep only a link pointing at the requested coordinates.
  const link = result.reportUrl && new URL(result.reportUrl);
  const samePoint = link && !link.username && !link.password && !link.port &&
    [['lon', lon], ['lat', lat]].every(([name, value]) => {
      const params = link.searchParams.getAll(name);
      return params.length === 1 && params[0].trim() && Number(params[0]) === Number(value);
    });
  return { ...result, reportUrl: samePoint ? result.reportUrl : '', rga: rgaRisk(result),
    naturels: result.naturels.filter(risk => !isRgaRisk(risk)) };
}

// Both sources use the confirmed coordinates only. Neither depends on the RNB match or the other response.
export function pointRisks(report, signal, fetchImpl = fetch) {
  if (!locationConfirmed(report)) return null;
  const { lon, lat } = report.cadastre;
  const request = (url, options) => fetchImpl(url, {
    ...options, referrerPolicy: 'no-referrer', credentials: 'omit', cache: 'no-store', redirect: 'error',
  });
  return { exposure: zoning(lon, lat, signal, request), summary: risks(lon, lat, signal, request) };
}
