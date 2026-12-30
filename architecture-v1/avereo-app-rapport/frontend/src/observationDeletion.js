/** Only the exact observation shown in the dialog can be removed after confirmation. */
export function confirmObservationDeletion(report, observation, { confirmed = false, replacement } = {}) {
  if (confirmed !== true || !observation?.id || !Array.isArray(report?.observations)) return report;
  const matches = report.observations.filter(item => item.id === observation.id);
  if (matches.length !== 1 || matches[0] !== observation) return report;
  const observations = report.observations.filter(item => item !== observation);
  if (!observations.length) {
    if (!replacement?.id || replacement.id === observation.id) return report;
    observations.push(replacement);
  }
  return { ...report, observations };
}
