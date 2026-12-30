// Browser transport only. API ownership, origin and CSRF checks remain authoritative.
export const REVIEW_BRIDGE = 'avereo-review-bridge-v1';
const ATTEMPT = /^[a-f0-9]{64}$/;
const ID = /^[a-f0-9]{32}$/;
export function reviewBridgeOrigins(origin, configured = {}) {
  const pair = { rapport: configured.rapport || 'https://rapport-preprod.avereo.fr',
    passport: configured.passport || 'https://passeport-immo-preprod.avereo.fr' };
  for (const value of Object.values(pair)) {
    try { const url = new URL(value); if (url.origin !== value || !(url.protocol === 'https:' || (url.protocol === 'http:' && ['127.0.0.1','localhost'].includes(url.hostname)))) return null; }
    catch { return null; }
  }
  return pair.rapport !== pair.passport && Object.values(pair).includes(origin) ? pair : null;
}
export function sameConnectAccount(first, second) {
  return first?.provider === 'avereo_connect' && second?.provider === 'avereo_connect'
    && /^[1-9][0-9]{0,18}$/.test(String(first.id || '')) && String(first.id) === String(second.id);
}
export function bridgeMessage(event, { origin, source, attempt, type }) {
  const value = event.data;
  return event.origin === origin && event.source === source && source != null
    && value?.schema === REVIEW_BRIDGE && ATTEMPT.test(value.attempt || '')
    && (!attempt || value.attempt === attempt) && (!type || value.type === type);
}
export function reviewReceipt(review, expected, bienId) {
  if (!/^avereo_connect:[1-9][0-9]{0,18}$/.test(expected.reviewer || '') || !review || !ID.test(review.id || '') || review.id !== expected.manifest.id
      || review.seriesId !== expected.manifest.seriesId || review.sha256 !== expected.sha256
      || review.size !== expected.size || String(review.bienId) !== String(bienId)
      || !Number.isSafeInteger(review.revision) || typeof review.status !== 'string'
      || review.reviewer !== expected.reviewer) return false;
  return expected.manifest.entries.every(entry => review.files?.[entry.path]?.sha256 === entry.sha256
    && review.files[entry.path].bytes === entry.bytes);
}
export async function reviewBlobHash(blob) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())), n => n.toString(16).padStart(2, '0')).join('');
}
