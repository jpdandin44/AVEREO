// Lot 3B (R14) : enregistreur vidéo intégré pour PC et tablettes Windows (Surface), où l'attribut « capture » est ignoré.
// Sur Android, l'appareil photo natif est utilisé (voir features/terrain/appareil.js).
// Image seule, sans son : on filme une pièce, pas les conversations du logement. Arrêt automatique à 10 minutes.
import { useEffect, useRef, useState } from "react";
import Encadre from "../../components/Encadre.jsx";
import Dialogue from "../terrain/Dialogue.jsx";
import { messageErreurCamera } from "../terrain/appareil.js";
import { choisirFormatEnregistrement, DUREE_MAX_S, formaterDuree } from "./capture.js";

/** @param {{onVideo: (fichier: File, dureeS: number) => void, onFermer: () => void}} props */
export default function EnregistreurVideo({ onVideo, onFermer }) {
  const apercu = useRef(null);
  const flux = useRef(null);
  const enregistreur = useRef(null);
  const morceaux = useRef([]);
  const debut = useRef(0);
  const [pret, setPret] = useState(false);
  const [enCours, setEnCours] = useState(false);
  const [ecoule, setEcoule] = useState(0);
  const [erreur, setErreur] = useState(null);

  useEffect(() => {
    let annule = false;
    if (!globalThis.MediaRecorder || !choisirFormatEnregistrement((t) => MediaRecorder.isTypeSupported(t))) {
      setErreur("Ce navigateur ne sait pas enregistrer de vidéo. Utilisez « Choisir une vidéo ».");
      return undefined;
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
      .then((s) => {
        if (annule) return s.getTracks().forEach((t) => t.stop());
        flux.current = s;
        if (apercu.current) {
          apercu.current.srcObject = s;
          apercu.current.play().catch(() => {});
        }
      })
      .catch((e) => !annule && setErreur(messageErreurCamera(e?.name).replace("Choisir une photo", "Choisir une vidéo")));
    return () => {
      annule = true;
      if (enregistreur.current?.state === "recording") enregistreur.current.stop();
      flux.current?.getTracks().forEach((t) => t.stop());
      flux.current = null;
    };
  }, []);

  useEffect(() => {
    if (!enCours) return undefined;
    const minuterie = setInterval(() => {
      const s = (Date.now() - debut.current) / 1000;
      setEcoule(s);
      if (s >= DUREE_MAX_S) arreter();
    }, 500);
    return () => clearInterval(minuterie);
  }, [enCours]);

  function demarrer() {
    const mimeType = choisirFormatEnregistrement((t) => MediaRecorder.isTypeSupported(t));
    morceaux.current = [];
    const rec = new MediaRecorder(flux.current, { mimeType, videoBitsPerSecond: 5_000_000 });
    rec.ondataavailable = (e) => e.data.size && morceaux.current.push(e.data);
    rec.onstop = () => {
      const dureeS = Math.min(DUREE_MAX_S, (Date.now() - debut.current) / 1000);
      const type = mimeType.split(";")[0];
      const blob = new Blob(morceaux.current, { type });
      const horodatage = new Date().toISOString().replace(/[:.]/g, "-");
      onVideo(new File([blob], `video-${horodatage}.${type === "video/mp4" ? "mp4" : "webm"}`, { type }), dureeS);
      onFermer();
    };
    rec.start(1000);
    enregistreur.current = rec;
    debut.current = Date.now();
    setEcoule(0);
    setEnCours(true);
  }

  function arreter() {
    if (enregistreur.current?.state === "recording") enregistreur.current.stop();
    setEnCours(false);
  }

  return (
    <Dialogue titre="Filmer la pièce" sansFermer onFermer={onFermer}>
      {erreur ? (
        <Encadre type="alerte" titre="Caméra indisponible">{erreur}</Encadre>
      ) : (
        <video ref={apercu} className="terrain-camera" playsInline muted onLoadedMetadata={() => setPret(true)} aria-label="Aperçu de la caméra" />
      )}
      {!erreur && enCours ? (
        <p className="mono" role="status" aria-live="polite">Enregistrement : {formaterDuree(ecoule)} / {formaterDuree(DUREE_MAX_S)}</p>
      ) : null}
      {!erreur ? (
        enCours ? (
          <button type="button" className="bouton" onClick={arreter}>Arrêter et joindre la vidéo</button>
        ) : (
          <button type="button" className="bouton" disabled={!pret} onClick={demarrer}>{pret ? "Démarrer l'enregistrement" : "Démarrage de la caméra…"}</button>
        )
      ) : null}
      {!enCours ? (
        <button type="button" className="bouton bouton--secondaire" onClick={onFermer}>{erreur ? "Fermer" : "Annuler"}</button>
      ) : null}
    </Dialogue>
  );
}
