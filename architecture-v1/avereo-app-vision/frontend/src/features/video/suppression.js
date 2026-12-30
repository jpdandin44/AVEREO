// Lot 3B (R16) : éléments attachés à une cible avant sa suppression (commentaires, et vidéos d'une pièce). Logique pure.

/** @returns {{commentaires: number, videos: number, total: number}} */
export function elementsAttaches(niveau, cible, commentairesConcernes) {
  const commentaires = commentairesConcernes(niveau, cible).length;
  const videos = cible.type === "piece" ? (niveau.videos ?? []).filter((v) => v.pieceId === cible.pieceId).length : 0;
  return { commentaires, videos, total: commentaires + videos };
}

const partie = (n, singulier, pluriel) => (n === 1 ? `le ${singulier}` : `les ${n} ${pluriel}`);
const partieVideo = (n) => (n === 1 ? "la vidéo" : `les ${n} vidéos`);

/** Libellé du bouton « supprimer aussi » : « Supprimer aussi la vidéo et les 2 commentaires ». */
export function libelleSuppressionAttaches({ commentaires, videos }) {
  const morceaux = [];
  if (videos) morceaux.push(partieVideo(videos));
  if (commentaires) morceaux.push(partie(commentaires, "commentaire", "commentaires"));
  return `Supprimer aussi ${morceaux.join(" et ")}`;
}
