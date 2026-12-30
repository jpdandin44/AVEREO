// Lot 3B (R14 à R16) : vidéos du niveau, rattachées à une pièce. Capture native sur Android, enregistreur intégré sur PC/Surface.
import { useEffect, useRef, useState } from "react";
import Encadre from "../../components/Encadre.jsx";
import Icone from "../../components/Icone.jsx";
import Dialogue from "../terrain/Dialogue.jsx";
import { modeAppareilCourant } from "../terrain/appareil.js";
import EnregistreurVideo from "./EnregistreurVideo.jsx";
import { formaterDuree, formaterTaille } from "./capture.js";
import { etatVideo } from "./logique.js";

function Lecteur({ obtenirAdresse, titre, onFermer }) {
  // Adresse calculée une seule fois à l'ouverture (une URL blob par lecture, libérée à la fermeture).
  const [src] = useState(obtenirAdresse);
  useEffect(() => () => { if (src.startsWith("blob:")) URL.revokeObjectURL(src); }, [src]);
  return (
    <Dialogue titre={titre} onFermer={onFermer}>
      <video className="terrain-camera" src={src} controls playsInline preload="metadata" aria-label={titre} />
    </Dialogue>
  );
}

export default function CarteVideos({ niveau, piece, videos, selection, onSelection, onSupprimer }) {
  const natif = useRef(null), fichiers = useRef(null);
  const [enregistreur, setEnregistreur] = useState(false);
  const filmer = () => (modeAppareilCourant() === "integre" ? setEnregistreur(true) : natif.current.click());
  const liste = niveau.videos ?? [];
  const titre = (v) => `Vidéo du ${new Date(v.prisLe).toLocaleString("fr-FR")}`;
  const ouverte = liste.find((v) => selection?.type === "video" && v.id === selection.id);
  return (
    <section className="carte terrain" aria-labelledby="titre-videos">
      <h2 id="titre-videos">Vidéos</h2>
      <p className="champ__aide">Sélectionnez la pièce, puis filmez-la : 10 minutes et 1 Go au plus. Envoi en Wi-Fi ; en données mobiles, la vidéo attend votre accord.</p>
      <input ref={natif} hidden type="file" accept="video/*" capture="environment" onChange={(e) => { videos.ajouter(e.target.files[0]); e.target.value = ""; }} />
      <input ref={fichiers} hidden type="file" accept="video/mp4,video/webm" onChange={(e) => { videos.ajouter(e.target.files[0]); e.target.value = ""; }} />
      <button type="button" className="bouton" disabled={videos.occupe || !piece} onClick={filmer}>{piece ? (piece.nom ? `Filmer la pièce « ${piece.nom} »` : "Filmer la pièce sélectionnée") : "Filmer la pièce (sélectionnez-la d'abord)"}</button>
      <button type="button" className="bouton bouton--secondaire" disabled={videos.occupe || !piece} onClick={() => fichiers.current.click()}>Choisir une vidéo</button>
      {enregistreur && <EnregistreurVideo onVideo={(f, dureeS) => videos.ajouter(f, dureeS)} onFermer={() => setEnregistreur(false)} />}
      {videos.occupe && <p role="status">Calcul de l'empreinte et enregistrement de la vidéo sur l'appareil…</p>}
      {videos.erreur && <Encadre type="alerte" titre="Vidéo">{videos.erreur}</Encadre>}
      <ul className="liste" aria-label="Vidéos du niveau">
        {liste.map((v) => {
          const etat = etatVideo(videos.medias.find((m) => m.id === v.id), videos.progression[v.id]);
          return (
            <li key={v.id} className="terrain-element">
              <button type="button" className="bouton bouton--secondaire" onClick={() => onSelection({ type: "video", id: v.id })}>
                <Icone nom="video" /> {titre(v)}
              </button>
              <span>{niveau.pieces.find((p) => p.id === v.pieceId)?.nom ?? "Pièce supprimée (vidéo gardée sur le plan)"} · <span className="mono">{formaterDuree(v.dureeS)} · {formaterTaille(v.tailleOctets)}</span></span>
              <span className="indicateur"><Icone nom={etat.icone} />{etat.libelle}</span>
              {etat.pourcent !== undefined && <progress max={100} value={etat.pourcent} aria-label={`Envoi de la vidéo : ${etat.pourcent} %`} />}
              {etat.wifi && <button type="button" className="bouton bouton--secondaire" onClick={() => videos.envoyerMaintenant(v.id)}>Envoyer maintenant (données mobiles)</button>}
              <button type="button" className="bouton bouton--secondaire" onClick={() => onSupprimer({ type: "video", videoId: v.id })}>Supprimer la vidéo</button>
            </li>
          );
        })}
      </ul>
      {ouverte && <Lecteur key={ouverte.id} obtenirAdresse={() => videos.adresse(ouverte.id)} titre={titre(ouverte)} onFermer={() => onSelection(null)} />}
    </section>
  );
}
