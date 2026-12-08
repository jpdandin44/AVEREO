// Immutable report branches identify the version without serializing large media on each edit.
export function sameLocalBackupVersion(report, backup) {
  if (!report || !backup) return false;
  const keys = value => Object.keys(value).filter(key => !['updatedAt', 'onlineReportId'].includes(key));
  const currentKeys = keys(report), backupKeys = keys(backup);
  return currentKeys.length === backupKeys.length
    && currentKeys.every(key => Object.hasOwn(backup, key) && report[key] === backup[key]);
}

export function localBackupRequired(report, confirmedBackup, busy = false) {
  return Boolean(report && (busy || !sameLocalBackupVersion(report, confirmedBackup)));
}

export function warnBeforeUnload(event) {
  event.preventDefault();
  event.returnValue = true; // Legacy browser support; the browser supplies its own message.
}
