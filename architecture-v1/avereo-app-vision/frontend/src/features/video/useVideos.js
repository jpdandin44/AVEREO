// Lot 3B : état d'écran des vidéos (médias locaux, progression d'envoi, ajout, envoi immédiat, adresse de lecture).
import { useEffect, useState } from "react";
import { placementPhoto } from "../terrain/logique.js";
import { lireDureeVideo, verifierVideo } from "./capture.js";
import { adresseLectureVideo, ajouterVideoNiveau, preparerVideo } from "./logique.js";

export function useVideos({ moteur, projetId, niveau, piece, validerNiveau }) {
  const [medias, setMedias] = useState([]);
  const [progression, setProgression] = useState({});
  const [erreur, setErreur] = useState(null);
  const [occupe, setOccupe] = useState(false);

  useEffect(() => {
    let actif = true;
    async function relire() {
      try {
        const liste = (await moteur.listerMedias(projetId)).filter((m) => m.kind === "video");
        if (actif) setMedias(liste);
      } catch {
        if (actif) setErreur("Lecture du stockage des vidéos impossible.");
      }
    }
    relire();
    const desabonner = moteur.abonner((e) => {
      if (e.type === "video-progression") setProgression((p) => ({ ...p, [e.id]: { envoyes: e.envoyes, total: e.total } }));
      if (e.projetId === projetId || !e.projetId) relire();
    });
    // Les changements d'état d'envoi (attente du Wi-Fi, envoyée) sont relus régulièrement.
    const minuterie = setInterval(relire, 3000);
    return () => { actif = false; desabonner(); clearInterval(minuterie); };
  }, [moteur, projetId, niveau.videos]);

  async function ajouter(fichier, dureeConnueS) {
    if (!fichier || occupe) return;
    setErreur(null);
    if (!piece) { setErreur("Sélectionnez d'abord la pièce filmée, puis ajoutez la vidéo."); return; }
    setOccupe(true);
    try {
      const dureeS = dureeConnueS ?? await lireDureeVideo(fichier);
      const refus = verifierVideo({ mime: fichier.type, dureeS, tailleOctets: fichier.size });
      if (refus) { setErreur(refus); return; }
      const { xMm, yMm } = placementPhoto(niveau, piece.id);
      const video = await preparerVideo(moteur, projetId, fichier, { pieceId: piece.id, xMm, yMm, dureeS });
      // Le niveau ciblé reste celui de la capture même si la sélection change pendant le calcul de l'empreinte.
      validerNiveau((n) => ajouterVideoNiveau(n, video), niveau.id);
    } catch (e) {
      setErreur(`Vidéo non ajoutée : ${e.message}`);
    } finally {
      setOccupe(false);
    }
  }

  async function envoyerMaintenant(id) {
    setErreur(null);
    try { await moteur.envoyerVideoMaintenant(projetId, id); }
    catch (e) { setErreur(`Envoi impossible : ${e.message}`); }
  }

  function adresse(id) {
    const media = medias.find((m) => m.id === id);
    if (media?.blob) return URL.createObjectURL(media.blob);
    return adresseLectureVideo(projetId, id);
  }

  return { medias, progression, ajouter, envoyerMaintenant, adresse, erreur, occupe };
}
