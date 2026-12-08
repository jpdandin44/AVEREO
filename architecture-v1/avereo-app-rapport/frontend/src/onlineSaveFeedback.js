// Presentation only: the existing API owns permissions and write verification.
export function confirmedOnlineSave(saved, { newerChanges = false, localDraftFailed = false } = {}) {
  const content = saved?.content;
  const confirmed = ['observations', 'photos', 'plans'].every(key =>
    Number.isSafeInteger(content?.[key]) && content[key] >= 0);
  if (!confirmed) return {
    tone: 'warning', title: 'Envoi reçu, contenu à vérifier',
    message: 'Rouvrez la copie en ligne pour vérifier son contenu. La réponse ne fournit pas les compteurs de confirmation.',
  };
  const counts = `${content.observations} observation(s), ${content.photos} photo(s), ${content.plans} plan(s) sauvegardés et relus sur le serveur.`;
  return {
    tone: newerChanges || localDraftFailed ? 'warning' : 'success',
    title: newerChanges ? 'Version envoyée sauvegardée — modifications à envoyer'
      : 'Version envoyée sauvegardée en ligne',
    message: [counts,
      newerChanges && 'Des modifications plus récentes restent sur cet appareil : enregistrez de nouveau pour les envoyer.',
      localDraftFailed && 'La copie locale n’a pas pu être actualisée. Gardez ce dossier ouvert et exportez une copie JSON avant de quitter.',
    ].filter(Boolean).join(' '),
  };
}

export function failedOnlineSave(error) {
  return {
    tone: 'error', title: 'Sauvegarde en ligne non confirmée',
    message: `${error?.message || 'Le serveur n’a pas confirmé la sauvegarde.'} Le dossier reste ouvert sur cet appareil. Conservez une copie JSON avant de quitter ; vérifiez votre connexion et vos accès avant de réessayer.`,
  };
}
