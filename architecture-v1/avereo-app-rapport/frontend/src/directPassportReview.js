import { REVIEW_BRIDGE, reviewBridgeOrigins, bridgeMessage, sameConnectAccount, reviewReceipt, reviewBlobHash } from '../../api/review-bridge.js';
export const passportReviewOrigins = () => reviewBridgeOrigins(window.location.origin, {
  rapport: import.meta.env?.VITE_REVIEW_RAPPORT_ORIGIN, passport: import.meta.env?.VITE_REVIEW_PASSPORT_ORIGIN,
});
// Called during the user's click, before package preparation, to preserve popup activation.
export function openPassportReview({ prepare, currentAccount, freshAccount, onStatus = () => {} }) {
  const origins = passportReviewOrigins();
  if (!origins) throw new Error('La liaison directe n’est pas configurée ici. La demande ZIP manuelle reste disponible.');
  const target = window.open(`${origins.passport}/`, '_blank');
  if (!target) throw new Error('Autorisez l’ouverture de Passeport Immo, puis réessayez. Le dossier est conservé.');
  const attempt = Array.from(crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2, '0')).join('');
  return new Promise((resolve, reject) => {
    let sent = false, preparing = false, stopped = false, expected;
    const post = (type, extra = {}) => target.postMessage({ schema: REVIEW_BRIDGE, type, attempt, ...extra }, origins.passport);
    function finish(error, result) {
      if (stopped) return;
      stopped = true; clearInterval(timer); clearTimeout(timeout); window.removeEventListener('message', receive);
      error ? reject(error) : resolve(result);
    }
    async function receive(event) {
      if (!bridgeMessage(event, { origin: origins.passport, source: target, attempt })) return;
      if (event.data.type === 'ready' && !sent && !preparing) {
        preparing = true;
        try {
          const account = await freshAccount();
          if (!sameConnectAccount(account, currentAccount) || !sameConnectAccount(account, event.data.account)) throw new Error('Les deux applications doivent utiliser le même compte CONNECT. Aucun envoi effectué.');
          onStatus('Préparation et vérification de la version privée…');
          const packaged = await prepare();
          expected = { manifest: packaged.manifest, sha256: await reviewBlobHash(packaged.blob), size: packaged.blob.size };
          // Recheck identity after potentially long Word/original preparation.
          if (!sameConnectAccount(await freshAccount(), account)) throw new Error('Le compte a changé pendant la préparation. Aucun envoi effectué.');
          if (stopped) return;
          sent = true; post('package', { ...expected, blob: packaged.blob, account });
          onStatus('Version transmise à Passeport. Choisissez le bien et le relecteur dans cette fenêtre, puis confirmez.');
        } catch (error) { finish(error); }
      } else if (event.data.type === 'received' && sent) {
        const receipt = event.data.receipt;
        if (!reviewReceipt(receipt?.review, { ...expected, reviewer: receipt?.reviewer }, receipt?.bienId)) return finish(new Error('Le reçu n’a pas pu être vérifié. Contrôlez les revues dans Passeport avant de recommencer.'));
        finish(null, receipt);
      } else if (event.data.type === 'cancelled') finish(new Error('Envoi annulé. Le brouillon et le téléchargement manuel restent disponibles.'));
    }
    window.addEventListener('message', receive);
    const timer = setInterval(() => {
      try {
        if (target.closed) finish(new Error(sent ? 'Réception à vérifier dans Passeport avant toute nouvelle tentative. Le paquet manuel conserve la même version.' : 'Passeport a été fermé. Le dossier est conservé.'));
        else if (!sent) post('hello');
      } catch { finish(new Error('Le canal de la fenêtre a été interrompu. Vérifiez la réception dans Passeport ; le dossier et le paquet manuel sont conservés.')); }
    }, 1000);
    const timeout = setTimeout(() => finish(new Error('Réception à vérifier. Ouvrez les revues du bien avant de rejouer la même version.')), 20 * 60 * 1000);
    onStatus('Connectez-vous dans Passeport Immo avec le même compte CONNECT. Le brouillon reste ouvert ici.');
  });
}
