import test from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import Dexie from "dexie";
import { indexedDB, IDBKeyRange } from "fake-indexeddb";
import { empreinteParMorceaux } from "../src/sync/sha256.js";
import { creerTus, envoiAutorise } from "../src/sync/tus.js";
import { supprimerCible } from "../src/domain/terrain.js";
import { aplatirBatiment } from "../src/sync/objets.js";
import { assemblerBatiment } from "../src/sync/assembler.js";
import { diffBatiment } from "../src/sync/diff.js";
import { creerStockageDexie } from "../src/sync/stockage-dexie.js";
import { creerStockageMemoire } from "../src/sync/stockage-memoire.js";
import { creerMoteur } from "../src/sync/moteur.js";
import { creerFauxServeur } from "./aides/faux-serveur.mjs";
import { creerMedias } from "../src/sync/medias.js";
test("SHA-256 incrémental, limites de blocs et mémoire bornée", async()=>{
  for(const n of [0,1,55,56,63,64,65,127,10000,1048577]) {
    const data=randomBytes(n), b=new Blob([data]);
    b.arrayBuffer=()=>{throw Error("lecture globale interdite");};
    assert.equal(await empreinteParMorceaux(b,257),createHash("sha256").update(data).digest("hex"));
  }
});
function serveur() {
  let pos=0, expire=false, conflict=false, coupe=false, supprime=false;
  const calls=[];
  return {calls, get pos(){return pos;},set expire(v){expire=v;},set conflict(v){conflict=v;},set coupe(v){coupe=v;},get supprime(){return supprime;},
    async fetch(url,o) {
      calls.push(o.method);
      if(o.method==="POST") return new Response(null,{status:201,headers:{Location:"televersement.php?project=p&upload=u","Upload-Offset":String(pos)}});
      if(o.method==="HEAD") return new Response(null,{status:200,headers:{"Upload-Offset":String(pos)}});
      if(o.method==="DELETE") {supprime=true;return new Response(null,{status:204});}
      if(expire) {expire=false;pos=0;return new Response('{}',{status:410});}
      if(conflict) {conflict=false;return new Response('{"error":"offset_conflict"}',{status:409});}
      assert.equal(Number(o.headers['Upload-Offset']),pos);pos+=o.body.size;
      if(coupe) {coupe=false;throw Error("coupure après réception");}
      return new Response(null,{status:204,headers:{"Upload-Offset":String(pos)}});
    }};
}
for(const mode of ["normal","conflit","expiration","coupure"]) test(`tus ${mode} : création, reprise, intégrité et abandon`,async()=>{
  const s=serveur(), etats=[];
  const c=creerTus({endpoint:"http://localhost/api/televersement.php?project=p",fetchImpl:s.fetch,onEtat:e=>etats.push(e)});
  await c.creerEnvoi({media:"m",mime:"video/mp4",sha256:"a".repeat(64)},12);
  if(mode==="conflit") s.conflict=true;
  if(mode==="expiration") s.expire=true;
  if(mode==="coupure") {s.coupe=true;await assert.rejects(c.envoyerMorceaux(new Blob(["abcdefghijkl"]),{tailleMorceau:4}));assert.equal(s.pos,4);}
  await c.envoyerMorceaux(new Blob(["abcdefghijkl"]),{tailleMorceau:4});
  assert.equal(s.pos,12);assert.ok(s.calls.includes("HEAD"));assert.equal(etats.at(-1).offset,12);
  await c.abandonner();assert.ok(s.supprime);
});
test("Wi-Fi par défaut et choix explicite",()=>{
  for(const type of [undefined,"wifi","ethernet"]) assert.ok(envoiAutorise({type}));
  assert.equal(envoiAutorise({type:"cellular"}),false);
  assert.ok(envoiAutorise({type:"cellular",choixUtilisateur:"envoyer-maintenant"}));
});
const v={id:"v",pieceId:"p",xMm:3,yMm:4};
const niveau={id:"n",nom:"RDC",pieces:[],videos:[v],commentaires:[{id:"c",texte:"x",cible:{type:"video",videoId:"v"}}]};
test("vidéo round trip, diff, suppression et conservation en point",()=>{
  const b={id:"b",nom:"B",niveaux:[niveau]};
  assert.deepEqual(assemblerBatiment(aplatirBatiment(b)).batiment,b);
  const garde=supprimerCible(niveau,{type:"piece",pieceId:"p"},"detacher").niveau;
  assert.equal(garde.videos[0].pieceId,null);assert.deepEqual(garde.commentaires[0].cible,{type:"point",xMm:3,yMm:4});
  const sup=supprimerCible(niveau,{type:"piece",pieceId:"p"},"supprimer").niveau;
  assert.equal(sup.videos.length,0);assert.equal(sup.commentaires.length,0);
  assert.ok(diffBatiment(b,{...b,niveaux:[sup]}).some(c=>c.kind==="video"&&c.deleted));
});
test("Dexie v2 vers v3 conserve photos, projets, blobs et offset vidéo",async()=>{
  const nom=`video-${Date.now()}`;const old=new Dexie(nom,{indexedDB,IDBKeyRange});
  old.version(1).stores({meta:"cle",projets:"id",operations:"cle",objets:"[projectId+id], projectId",files:"projectId",suivis:"projectId",journal:"[projectId+id], projectId"});
  old.version(2).stores({medias:"[projectId+id], projectId, etat"});
  await old.table("medias").put({projectId:"p",id:"photo",blob:new Blob(["photo"])});old.close();
  const s=creerStockageDexie({nom,indexedDB,IDBKeyRange});
  try { assert.equal((await s.lireMedia("p","photo")).blob.size,5);await s.sauverMedia({projectId:"p",id:"video",kind:"video",offset:4,uploadUrl:"u",etat:"en-cours"});assert.equal((await s.lireMedia("p","video")).offset,4); }
  finally {await s.supprimer();}
});
test("moteur : objet acquitté, photos avant vidéo, attente mobile et progression",async()=>{
  const stockage=creerStockageMemoire(), api=creerFauxServeur().api, ordre=[];
  api.envoyerMedia=async()=>ordre.push("photo");
  api.envoyerVideo=async(p,m,{onProgression})=>{ordre.push("video");onProgression({envoyes:3,total:3});};
  const moteur=creerMoteur({stockage,api,deviceId:"test-video",typeConnexion:()=>"cellular"});
  try {
    await api.creerProjet({id:"p",name:"Vidéo"});
    await moteur.ouvrirProjet("p");
    await moteur.modifierBatiment("p",b=>({...b,niveaux:b.niveaux.map(n=>({...n,photos:[{id:"ph"}],videos:[{id:"vi"}]}))}));
    for(const [id,kind] of [["vi","video"],["ph","photo"]]) await moteur.sauverMedia({projectId:"p",id,kind,etat:"a-envoyer"});
    await moteur.synchroniserProjet("p");assert.deepEqual(ordre,["photo"]);assert.equal((await stockage.lireMedia("p","vi")).etat,"attente-wifi");
    assert.equal(await moteur.compterEnAttente("p"),1);
    const events=[];moteur.abonner(e=>events.push(e));await moteur.envoyerVideoMaintenant("p","vi");
    assert.deepEqual(ordre,["photo","video"]);assert.ok(events.some(e=>e.type==="video-progression"));
  } finally {moteur.fermer();}
});

test("service média vidéo : ajout validé, conservation blob, URL et suppression durable",async()=>{
  const stockage=creerStockageMemoire(), api=creerFauxServeur().api;
  await api.creerProjet({id:"p",name:"Service vidéo"});
  const moteur=creerMoteur({stockage,api,deviceId:"video-service"});
  try {
    await moteur.ouvrirProjet("p");
    await moteur.modifierBatiment("p",b=>({...b,niveaux:b.niveaux.map(n=>({...n,pieces:[{id:"piece",nom:"Salon",hauteurMm:2500,sommets:[],ouvertures:[]}]}))}));
    const service=creerMedias(moteur,"p","niveau-1",{uuid:()=>"uuid-video"});
    const blob=new Blob(["0000ftypmp42"],{type:"video/mp4"});
    await assert.rejects(service.ajouterVideo(blob,{pieceId:"piece",xMm:0,yMm:0,dureeS:601}));
    await assert.rejects(service.ajouterVideo(blob,{pieceId:"absente",xMm:0,yMm:0,dureeS:1}));
    const v=await service.ajouterVideo(blob,{pieceId:"piece",xMm:0,yMm:0,dureeS:1});
    assert.equal(v.sha256,createHash("sha256").update("0000ftypmp42").digest("hex"));
    assert.match(await service.urlVideo(v.id),/^blob:/);
    await service.supprimerVideo(v.id,"detacher");assert.equal((await moteur.lireMedia("p",v.id)).supprimer,true);
    assert.equal((await moteur.lireBatiment("p")).batiment.niveaux[0].videos,undefined);
    service.fermer();
  } finally {moteur.fermer();}
});
test("tus : 401 conservé pour reconnexion, annulation et adresse externe refusée",async()=>{
  const c=creerTus({endpoint:"http://localhost/api/televersement.php",fetchImpl:async()=>new Response('{"error":"unauthorized"}',{status:401})});
  await assert.rejects(c.creerEnvoi({},1),e=>e.statut===401);
  const mauvais=creerTus({endpoint:"http://localhost/api/televersement.php",uploadUrl:"https://example.invalid/vol",fetchImpl:()=>{throw Error("ne doit pas être appelé");}});
  await assert.rejects(mauvais.lireOffset(),/Adresse/);
});
