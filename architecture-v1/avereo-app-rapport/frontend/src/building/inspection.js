import { locationConfirmed } from '../locationMap.js';

// Both modes send exactly the confirmed point and address key, never the dossier.
export function inspectionInput(report, ban) {
  if (!locationConfirmed(report) || typeof ban !== 'string' || !/^[a-zA-Z0-9_-]{5,80}$/.test(ban)) return null;
  return { action: 'inspect', ban, point: [Number(report.cadastre.lon), Number(report.cadastre.lat)] };
}
