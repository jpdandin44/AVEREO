// Lot 3B (R14) : règles de capture vidéo, logique pure testée par tests/video-capture.test.mjs.
// Limites décidées par le responsable le 26/11/2026 : 10 minutes et 1 Go au plus (ADR 0003).

export const DUREE_MAX_S = 600;
export const TAILLE_MAX_OCTETS = 1024 * 1024 * 1024;
export const TYPES_VIDEO = ["video/mp4", "video/webm"];

/** Message d'erreur en toutes lettres, ou null si la vidéo peut être jointe au relevé. */
export function verifierVideo({ mime, dureeS, tailleOctets }) {
  const type = String(mime || "").split(";")[0].trim().toLowerCase();
  if (!TYPES_VIDEO.includes(type)) return "Format non pris en charge : choisissez une vidéo MP4 ou WebM.";
  if (!Number.isFinite(tailleOctets) || tailleOctets <= 0) return "Vidéo vide ou illisible.";
  if (tailleOctets > TAILLE_MAX_OCTETS) return `Vidéo trop lourde (${formaterTaille(tailleOctets)}) : 1 Go au plus.`;
  if (!Number.isFinite(dureeS) || dureeS <= 0) return "Durée de la vidéo illisible.";
  if (dureeS > DUREE_MAX_S) return `Vidéo trop longue (${formaterDuree(dureeS)}) : 10 minutes au plus.`;
  return null;
}

/** 75 → « 1 min 15 s » ; 42 → « 42 s ». */
export function formaterDuree(secondes) {
  const total = Math.max(0, Math.round(Number(secondes) || 0));
  const min = Math.floor(total / 60);
  const s = total % 60;
  return min > 0 ? `${min} min ${String(s).padStart(2, "0")} s` : `${s} s`;
}

/** Taille lisible, à la française : 734003200 → « 700 Mo » ; 1536 → « 1,5 Ko ». */
export function formaterTaille(octets) {
  const n = Math.max(0, Number(octets) || 0);
  const unites = [["Go", 1024 ** 3], ["Mo", 1024 ** 2], ["Ko", 1024]];
  for (const [unite, valeur] of unites) {
    if (n >= valeur) {
      const v = n / valeur;
      return `${(v >= 10 ? Math.round(v) : Math.round(v * 10) / 10).toString().replace(".", ",")} ${unite}`;
    }
  }
  return `${n} o`;
}

/** Format d'enregistrement de l'enregistreur intégré : MP4 si le navigateur le sait, sinon WebM. */
export function choisirFormatEnregistrement(estPrisEnCharge = () => false) {
  const candidats = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
  return candidats.find((type) => estPrisEnCharge(type)) ?? null;
}

/** Durée d'un fichier vidéo lue par le navigateur (métadonnées seulement). */
export function lireDureeVideo(fichier) {
  return new Promise((resoudre, rejeter) => {
    const url = URL.createObjectURL(fichier);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    const fin = (action) => { URL.revokeObjectURL(url); action(); };
    video.onloadedmetadata = () => {
      // Certains WebM annoncent une durée infinie : la lecture jusqu'à la fin la révèle.
      if (Number.isFinite(video.duration)) return fin(() => resoudre(video.duration));
      video.ontimeupdate = () => { video.ontimeupdate = null; fin(() => resoudre(video.duration)); };
      video.currentTime = 1e9;
    };
    video.onerror = () => fin(() => rejeter(new Error("Vidéo illisible par ce navigateur.")));
    video.src = url;
  });
}
