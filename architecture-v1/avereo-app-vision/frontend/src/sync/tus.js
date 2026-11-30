// Client tus 1.0.0 maison. Aucun état global, fetch et persistance injectables.
export const envoiAutorise = ({ type, choixUtilisateur }) => type !== "cellular" || choixUtilisateur === "envoyer-maintenant";
export function creerTus({ fetchImpl = (...a) => fetch(...a), endpoint, entetes = {}, uploadUrl = null, onEtat = async () => {} }) {
  let url = uploadUrl, metadata, longueur;
  const absolue = u => new URL(u, new URL(endpoint, globalThis.location?.href ?? "http://localhost/")).href;
  async function appel(method, target, headers = {}, body, signal) {
    const cible = new URL(target,absolue(endpoint)), origine = new URL(absolue(endpoint));
    if(cible.origin !== origine.origin || cible.pathname !== origine.pathname) throw new Error("Adresse d'envoi refusée.");
    let r;
    try { r = await fetchImpl(target,{ method, credentials:"same-origin",headers:{...entetes,"Tus-Resumable":"1.0.0",...headers},body,signal }); }
    catch(e) { if(e.name === "AbortError") throw e; throw Object.assign(new Error("Connexion interrompue."),{statut:0}); }
    if(!r.ok) { const d=await r.json().catch(()=>({})); throw Object.assign(new Error(d.message ?? "Envoi impossible."),{statut:r.status,code:d.error,connectPortal:d.connect_portal}); }
    return r;
  }
  const offset = r => { const n=Number(r.headers.get("Upload-Offset") ?? NaN); if(!Number.isSafeInteger(n)||n<0) throw new Error("Offset serveur invalide."); return n; };
  async function creerEnvoi(meta, length, signal) {
    metadata=meta; longueur=length;
    const r=await appel("POST",endpoint,{"Upload-Length":String(length),"Upload-Metadata":Object.entries(meta).map(([k,v])=>`${k} ${btoa(v)}`).join(",")},undefined,signal);
    const location=r.headers.get("Location");
    if(location) {
      const next=new URL(location,absolue(endpoint)); const origin=new URL(absolue(endpoint));
      if(next.origin!==origin.origin || next.pathname!==origin.pathname) throw new Error("Adresse d'envoi refusée.");
      url=next.href;
    } else if(r.status!==200) throw new Error("Adresse d'envoi absente.");
    const debut=offset(r); await onEtat({uploadUrl:url,offset:debut}); return debut;
  }
  async function lireOffset(signal) { const r=await appel("HEAD",url,{},undefined,signal); return offset(r); }
  async function envoyerMorceaux(blob,{debut=0,tailleMorceau=5*1024*1024,onProgression=()=>{},signal}={}) {
    if(!Number.isInteger(tailleMorceau)||tailleMorceau<1||tailleMorceau>8*1024*1024) throw new Error("Morceau invalide.");
    let pos=debut, reprises=0;
    if(pos > blob.size) throw new Error("Offset serveur invalide.");
    if(url) {
      try {pos=await lireOffset(signal);} catch(e) { if(![404,410].includes(e.statut)||!metadata) throw e; url=null;pos=await creerEnvoi(metadata,longueur,signal); }
    }
    if(pos > blob.size) throw new Error("Offset serveur invalide.");
    while(pos<blob.size) {
      if(!url || pos>blob.size) throw new Error("Envoi non créé.");
      const fin=Math.min(pos+tailleMorceau,blob.size);
      try {
        const r=await appel("PATCH",url,{"Content-Type":"application/offset+octet-stream","Upload-Offset":String(pos)},blob.slice(pos,fin),signal);
        const n=offset(r); if(n!==fin) throw new Error("Progression serveur invalide."); pos=n; reprises=0;
      } catch(e) {
        if(++reprises>3 || ![409,410,404].includes(e.statut) || (e.statut===409 && e.code!=="offset_conflict")) throw e;
        if(e.statut===409) pos=await lireOffset(signal);
        else {url=null; pos=await creerEnvoi(metadata,longueur,signal);}
      }
      await onEtat({uploadUrl:url,offset:pos}); await onProgression({envoyes:pos,total:blob.size});
    }
    return pos;
  }
  return {creerEnvoi,lireOffset,envoyerMorceaux,abandonner:async(signal)=>{if(url) await appel("DELETE",url,{},undefined,signal);url=null;await onEtat({uploadUrl:null,offset:0});}};
}
