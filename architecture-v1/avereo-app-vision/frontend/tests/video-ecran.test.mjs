import { test } from "node:test";
import assert from "node:assert/strict";
import { adresseLectureVideo, ajouterVideoNiveau, etatVideo, preparerVideo } from "../src/features/video/logique.js";
import { elementsAttaches, libelleSuppressionAttaches } from "../src/features/video/suppression.js";
import { commentairesConcernes, supprimerCible } from "../src/domain/terrain.js";
import { deplacerRepere } from "../src/features/terrain/logique.js";

const carre = [{ x: 0, y: 0 }, { x: 4000, y: 0 }, { x: 4000, y: 3000 }, { x: 0, y: 3000 }];
const niveau = () => ({
  id: "n1", pieces: [{ id: "p1", nom: "Salon", sommets: carre, hauteurMm: 2500, ouvertures: [] }],
  videos: [{ id: "v1", pieceId: "p1", xMm: 2000, yMm: 1500, dureeS: 75, prisLe: "2026-11-28T10:00:00.000Z", tailleOctets: 1000, mime: "video/mp4", sha256: "a".repeat(64) }],
  commentaires: [{ id: "c1", texte: "Fissure", cible: { type: "piece", pieceId: "p1" } }],
  photos: [],
});

test("vidéo : le fichier est durable avant l'objet, durée bornée et type sans codec", async () => {
  const sauves = [];
  const moteur = { sauverMedia: async (m) => sauves.push(m) };
  const fichier = new Blob(["x".repeat(10)], { type: "video/webm;codecs=vp9" });
  const video = await preparerVideo(moteur, "proj", fichier, { pieceId: "p1", xMm: 1, yMm: 2, dureeS: 0.4 },
    { empreinte: async () => "b".repeat(64), uuid: () => "id-1", maintenant: () => "2026-11-28T10:00:00.000Z" });
  assert.equal(sauves.length, 1);
  assert.equal(sauves[0].kind, "video");
  assert.equal(sauves[0].etat, "a-envoyer");
  assert.equal(video.mime, "video/webm");
  assert.equal(video.dureeS, 1);
  assert.deepEqual(ajouterVideoNiveau({ id: "n" }, video).videos, [video]);
});

test("vidéo : état d'envoi toujours lisible en texte", () => {
  assert.equal(etatVideo(undefined).libelle, "envoyée");
  assert.equal(etatVideo({ etat: "attente-wifi" }).libelle, "en attente du Wi-Fi");
  assert.equal(etatVideo({ etat: "attente-wifi" }).wifi, true);
  assert.match(etatVideo({ etat: "en-cours" }, { envoyes: 50 * 1024 * 1024, total: 200 * 1024 * 1024 }).libelle, /^envoi : 25 % \(50 Mo sur 200 Mo\)$/);
  assert.equal(etatVideo({ etat: "envoye" }).libelle, "envoyée");
  assert.match(etatVideo({ etat: "erreur", erreur: { message: "Type vidéo refusé." } }).libelle, /erreur d'envoi : Type vidéo refusé/);
  assert.equal(adresseLectureVideo("p 1", "v1"), "/api/medias.php?project=p%201&id=v1");
});

test("R16 : supprimer une pièce filmée annonce ses vidéos et ses commentaires", () => {
  const n = niveau();
  const attaches = elementsAttaches(n, { type: "piece", pieceId: "p1" }, commentairesConcernes);
  assert.deepEqual(attaches, { commentaires: 1, videos: 1, total: 2 });
  assert.equal(libelleSuppressionAttaches(attaches), "Supprimer aussi la vidéo et le commentaire");
  assert.equal(libelleSuppressionAttaches({ commentaires: 0, videos: 2 }), "Supprimer aussi les 2 vidéos");
  assert.equal(libelleSuppressionAttaches({ commentaires: 3, videos: 0 }), "Supprimer aussi les 3 commentaires");
  assert.equal(elementsAttaches(n, { type: "video", videoId: "v1" }, commentairesConcernes).videos, 0);
});

test("R16 : garder la vidéo d'une pièce supprimée la laisse sur le plan, la supprimer la retire", () => {
  const garde = supprimerCible(niveau(), { type: "piece", pieceId: "p1" }, "detacher").niveau;
  assert.equal(garde.videos.length, 1);
  assert.equal(garde.videos[0].pieceId, null);
  const retire = supprimerCible(niveau(), { type: "piece", pieceId: "p1" }, "supprimer").niveau;
  assert.equal(retire.videos.length, 0);
});

test("vidéo : le repère se déplace sur le plan", () => {
  const n = deplacerRepere(niveau(), "video", "v1", { xMm: 10.4, yMm: 20.6 });
  assert.deepEqual([n.videos[0].xMm, n.videos[0].yMm], [10, 21]);
});
