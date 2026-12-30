// Lot 3B (R14 à R16) : logique d'écran des vidéos, pure ou injectable, testée par tests/video-ecran.test.mjs.
import { empreinteParMorceaux } from "../../sync/sha256.js";
import { formaterTaille } from "./capture.js";

export function ajouterVideoNiveau(niveau, video) {
  return { ...niveau, videos: [...(niveau.videos ?? []), video] };
}

/** Le fichier est durable dans l'appareil AVANT que l'objet rejoigne l'historique de useReleve (même règle que les photos). */
export async function preparerVideo(moteur, projetId, fichier, { pieceId, xMm, yMm, dureeS },
  { empreinte = empreinteParMorceaux, uuid = () => crypto.randomUUID(), maintenant = () => new Date().toISOString() } = {}) {
  const id = uuid();
  const mime = String(fichier.type).split(";")[0];
  const sha256 = await empreinte(fichier);
  const prisLe = maintenant();
  await moteur.sauverMedia({ id, projectId: projetId, kind: "video", blob: fichier, mime, sha256, taille: fichier.size, etat: "a-envoyer", uploadUrl: null, offset: 0, creeLe: prisLe });
  return { id, pieceId, xMm, yMm, dureeS: Math.min(600, Math.max(1, Math.round(dureeS))), prisLe, tailleOctets: fichier.size, mime, sha256 };
}

/** État d'envoi affiché : [icône, libellé], toujours un texte (jamais la couleur seule). */
export function etatVideo(media, progression) {
  if (!media) return { icone: "valide", libelle: "envoyée", wifi: false };
  if (media.erreur || media.etat === "erreur") return { icone: "alerte", libelle: `erreur d'envoi${media.erreur?.message ? ` : ${media.erreur.message}` : ""}`, wifi: false };
  if (media.etat === "envoye") return { icone: "valide", libelle: "envoyée", wifi: false };
  if (media.etat === "attente-wifi") return { icone: "horsligne", libelle: "en attente du Wi-Fi", wifi: true };
  if (progression?.total > 0) {
    const pourcent = Math.min(100, Math.floor((progression.envoyes / progression.total) * 100));
    return { icone: "attente", libelle: `envoi : ${pourcent} % (${formaterTaille(progression.envoyes)} sur ${formaterTaille(progression.total)})`, wifi: false, pourcent };
  }
  if (media.etat === "en-cours") return { icone: "attente", libelle: "envoi en cours", wifi: false };
  return { icone: "attente", libelle: "en attente d'envoi", wifi: false };
}

/** Vidéos d'une pièce ou de tout le niveau ; une vidéo gardée après suppression de sa pièce a pieceId null. */
export function videosAffichees(niveau, mediasSupprimes = new Set()) {
  return (niveau.videos ?? []).filter((v) => !mediasSupprimes.has(v.id));
}

/** Adresse de lecture d'une vidéo déjà envoyée : servie par l'API avec Range, jamais mise en cache par le service worker. */
export function adresseLectureVideo(projetId, id, base = "/api/") {
  return `${base}medias.php?project=${encodeURIComponent(projetId)}&id=${encodeURIComponent(id)}`;
}
