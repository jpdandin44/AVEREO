import { reportExportBlob, requireReportContent, requireEditableNumbers } from './reportFiles.js';
import { originalReference, readPhotoOriginal, blobSha256 } from './photoOriginals.js';
import { publicationReportBlob } from './reportPublication.js';

// A local recovery copy must not depend on private remote originals after import.
// This never reads a remote URL directly: the existing owner-checked API is reused.
export async function completeLocalCopy(report, { readOriginal = readPhotoOriginal, onProgress = () => {} } = {}) {
  requireReportContent(report);
  requireEditableNumbers(report);
  const referenced = report.observations.flatMap((observation, oi) => (observation.photos || [])
    .flatMap((photo, pi) => photo.original ? [{ photo, oi, pi }] : []));
  if (!referenced.length) return reportExportBlob(report);
  publicationReportBlob(report); // Existing reconstructed-volume and ownership guards.
  const copy = structuredClone(report), originals = new Map();
  delete copy.onlineReportId;
  for (const [index, { photo, oi, pi }] of referenced.entries()) {
    const reference = originalReference(photo, report.onlineReportId);
    if (!reference) throw new Error('Un original est lié à un autre dossier. Rouvrez sa source autorisée avant de récupérer la copie complète.');
    let cached = originals.get(reference.id);
    if (cached && (cached.sha256 !== reference.sha256 || cached.bytes !== reference.bytes || cached.mime !== reference.mime)) throw new Error('Références incompatibles pour un original. Aucune copie complète confirmée.');
    let source = cached?.src;
    if (!source) {
      const blob = await readOriginal(report.onlineReportId, photo);
      if (blob.size !== reference.bytes || await blobSha256(blob) !== reference.sha256) throw new Error('Un original reçu diffère de la version attendue. Aucune copie complète confirmée.');
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let binary = '';
      for (let offset = 0; offset < bytes.length; offset += 32768) binary += String.fromCharCode(...bytes.subarray(offset, offset + 32768));
      source = `data:${reference.mime};base64,${btoa(binary)}`;
      originals.set(reference.id, { ...reference, src: source });
    }
    copy.observations[oi].photos[pi].src = source;
    delete copy.observations[oi].photos[pi].original;
    onProgress({ completed: index + 1, total: referenced.length });
  }
  return reportExportBlob(copy);
}
