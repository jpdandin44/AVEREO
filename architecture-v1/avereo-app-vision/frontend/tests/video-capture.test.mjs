import { test } from "node:test";
import assert from "node:assert/strict";
import { choisirFormatEnregistrement, DUREE_MAX_S, formaterDuree, formaterTaille, TAILLE_MAX_OCTETS, verifierVideo } from "../src/features/video/capture.js";

test("vidéo : MP4 ou WebM de 10 min et 1 Go au plus acceptée", () => {
  assert.equal(verifierVideo({ mime: "video/mp4", dureeS: 75, tailleOctets: 150 * 1024 * 1024 }), null);
  assert.equal(verifierVideo({ mime: "video/webm;codecs=vp9", dureeS: DUREE_MAX_S, tailleOctets: TAILLE_MAX_OCTETS }), null);
});

test("vidéo : refus expliqués en toutes lettres", () => {
  assert.match(verifierVideo({ mime: "video/quicktime", dureeS: 10, tailleOctets: 1000 }), /MP4 ou WebM/);
  assert.match(verifierVideo({ mime: "video/mp4", dureeS: 10, tailleOctets: 0 }), /vide/);
  assert.match(verifierVideo({ mime: "video/mp4", dureeS: 10, tailleOctets: TAILLE_MAX_OCTETS + 1 }), /1 Go au plus/);
  assert.match(verifierVideo({ mime: "video/mp4", dureeS: 601, tailleOctets: 1000 }), /10 minutes au plus/);
  assert.match(verifierVideo({ mime: "video/mp4", dureeS: Infinity, tailleOctets: 1000 }), /illisible/);
});

test("vidéo : durée et taille lisibles", () => {
  assert.equal(formaterDuree(42), "42 s");
  assert.equal(formaterDuree(75), "1 min 15 s");
  assert.equal(formaterDuree(600), "10 min 00 s");
  assert.equal(formaterTaille(1536), "1,5 Ko");
  assert.equal(formaterTaille(700 * 1024 * 1024), "700 Mo");
  assert.equal(formaterTaille(TAILLE_MAX_OCTETS), "1 Go");
  assert.equal(formaterTaille(12), "12 o");
});

test("vidéo : l'enregistreur intégré préfère MP4, sinon WebM, sinon rien", () => {
  assert.equal(choisirFormatEnregistrement((t) => t.startsWith("video/mp4")), "video/mp4;codecs=avc1");
  assert.equal(choisirFormatEnregistrement((t) => t === "video/webm;codecs=vp8"), "video/webm;codecs=vp8");
  assert.equal(choisirFormatEnregistrement(() => false), null);
});
