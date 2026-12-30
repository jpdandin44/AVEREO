// Livraisons que le publicateur va chercher lui-même : suivi de main, reçus de la branche suivi/recus et
// numéros de version installés sur l'hébergement. Les sources admises ne sont jamais modifiées : le
// registre est complété en mémoire, et les copies lues vont dans le dossier de travail privé.
import {readFile,writeFile,rename,mkdir,lstat} from 'node:fs/promises';
import {join,dirname,basename,isAbsolute} from 'node:path';
import {createHash,randomUUID} from 'node:crypto';
import {BLOCS,integrer} from './recu.mjs';

const PLATEFORME='architecture-v1/avereo-platform',SUIVI='data/suivi-livraisons.json',INSTALLEES='data/versions-installees.json';
const BRANCHE_RECUS='suivi/recus',FICHIER_RECUS='recus.json',GROUPE='Livraisons AVEREO',GROUPE_RELEVE='Versions installées';
const ENVIRONNEMENTS={preproduction:'préproduction',production:'production'};
const hash=b=>createHash('sha256').update(b).digest('hex');
const suffixe=environment=>environment==='production'?'production':'preprod';
const sansRetourChariot=b=>b.toString('utf8').replace(/\r\n/g,'\n');

export function validateDeliveries(config){
  const {repository,sites=[],...rest}=config||{};
  if(Object.keys(rest).length||!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository||'')||!Array.isArray(sites)||sites.length>40)throw Error('deliveries_config_invalid');
  const seen=new Set();
  for(const s of sites){
    const key=s?.application+'/'+s?.environment;
    if(!/^[a-z0-9-]{1,40}$/.test(s?.application||'')||!Object.hasOwn(ENVIRONNEMENTS,s.environment)||typeof s.file!=='string'||!isAbsolute(s.file)||basename(s.file)!=='version.json'||seen.has(key))throw Error('deliveries_config_invalid');
    seen.add(key);
  }
  return{repository,sites};
}

// version.json est écrit à la construction de chaque paquet (prepare-version.mjs). Absent, illisible ou
// d'une autre application : la version est annoncée « non relevée », jamais devinée.
async function versionInstallee({application,file}){
  try{
    const info=await lstat(file);if(!info.isFile()||info.size>4096)return null;
    const v=JSON.parse(await readFile(file,'utf8'));
    return v.application===application&&/^\d+\.\d+\.\d+$/.test(v.version)&&/^\d{4}\.\d{2}\.\d{2}$/.test(v.date)&&/^[0-9a-f]{0,40}$/.test(v.commit)?v:null;
  }catch{return null;}
}

async function ecrire(file,bytes){
  await mkdir(dirname(file),{recursive:true,mode:0o700});
  try{if((await readFile(file)).equals(bytes))return;}catch(error){if(error.code!=='ENOENT')throw error;}
  const temp=file+'.'+randomUUID()+'.tmp';await writeFile(temp,bytes,{flag:'wx',mode:0o600});await rename(temp,file);
}

export async function readDeliveries(registry,{config,directory,request}){
  const {repository,sites}=validateDeliveries(config);
  const contenu=async(chemin,ref)=>{
    const r=await request('repos/'+repository+'/contents/'+chemin+'?ref='+ref);
    if(r?.type!=='file'||r.encoding!=='base64'||typeof r.content!=='string')throw Error('delivery_source_refused');
    return Buffer.from(r.content,'base64');
  };
  // Un reçu nouveau n'est retenu que si son lancement est une livraison lancée à la main dans ce dépôt.
  // Les lancements reconnus sont gardés en mémoire : GitHub finit par les effacer.
  const memoire=join(directory,'lancements-verifies.json');let verifies=new Set();
  try{verifies=new Set(JSON.parse(await readFile(memoire,'utf8')));}catch{}
  const verifie=async lancement=>{
    if(verifies.has(lancement))return true;
    const [depot,numero]=lancement.replace('https://github.com/','').split('/actions/runs/');
    if(depot!==repository)return false;
    try{
      const run=await request('repos/'+repository+'/actions/runs/'+numero);
      if(run?.event!=='workflow_dispatch'||run.head_repository?.full_name!==repository||!String(run.path).startsWith('.github/workflows/deploy-'))return false;
    }catch{return false;}
    verifies.add(lancement);return true;
  };
  let texte=(await contenu(PLATEFORME+'/'+SUIVI,'main')).toString('utf8').replace(/^\uFEFF/,'');
  // La branche des reçus n'existe qu'après la première livraison consignée.
  const refs=await request('repos/'+repository+'/git/matching-refs/heads/'+BRANCHE_RECUS);
  const ignores=[];
  if(refs.some(r=>r.ref==='refs/heads/'+BRANCHE_RECUS)){
    const journal=JSON.parse((await contenu(FICHIER_RECUS,BRANCHE_RECUS)).toString('utf8'));
    if(journal?.schema!=='avereo-journal-livraisons'||journal.version!==1||!journal.recus)throw Error('delivery_journal_refused');
    for(const [bloc,recu]of Object.entries(journal.recus)){
      // Seuls les champs contrôlés d'un reçu entrent ici : aucun accord ni validation ne peut en venir.
      // Un reçu refusé (application inconnue du code installé, suivi plus récent) laisse le bloc de main.
      try{
        if(BLOCS[recu.application+'/'+recu.cible]!==bloc)throw Error('delivery_receipt_misplaced');
        const suite=integrer(texte,recu);
        if(suite.inchange)continue;
        if(!await verifie(recu.lancement))throw Error('delivery_run_refused');
        texte=suite.texte;
      }catch{ignores.push(bloc);}
    }
    if(verifies.size)await ecrire(memoire,Buffer.from(JSON.stringify([...verifies])));
  }
  const suivi=JSON.parse(texte);
  const livraison=e=>e.application===GROUPE&&e.file.replaceAll('\\','/')===SUIVI;

  // Pièces citées par le suivi. Mêmes lignes que la copie déjà admise : ses octets sont gardés, pour que
  // le seul changement de fins de ligne n'archive pas les pièces publiées.
  const citees=new Set(Object.values(suivi).filter(v=>v&&typeof v==='object').flatMap(v=>[v.delivery?.evidence,...(v.checks||[]).map(c=>c.evidence)])
    .filter(v=>typeof v==='string'&&/^docs\/[A-Za-z0-9_-][A-Za-z0-9._-]*\.md$/.test(v)));
  if(citees.size){
    const liste=await request('repos/'+repository+'/contents/'+PLATEFORME+'/docs?ref=main');
    const presentes=new Set(liste.map(f=>'docs/'+f.name));
    const admises=[...new Set(registry.entries.filter(livraison).map(e=>e.root))];
    for(const piece of citees){
      if(!presentes.has(piece))continue;
      let octets=await contenu(PLATEFORME+'/'+piece,'main');
      for(const racine of admises){
        try{const admise=await readFile(join(racine,piece));if(sansRetourChariot(admise)===sansRetourChariot(octets)){octets=admise;break;}}catch{}
      }
      await ecrire(join(directory,piece),octets);
    }
  }
  const octets=Buffer.from(texte);await ecrire(join(directory,SUIVI),octets);
  const hashes={[join(directory,SUIVI)]:hash(octets)};

  const applications=new Map(registry.applications.map(a=>[a.id,a.name]));
  const entries=registry.entries.map(e=>livraison(e)&&Object.hasOwn(suivi,e.dataPath)?{...e,root:directory}:e);
  const ids=new Set(entries.map(e=>e.id));
  const ajouter=entry=>{if(!ids.has(entry.id)){ids.add(entry.id);entries.push({...entry,root:directory,writable:false});}};
  for(const [key,bloc]of Object.entries(BLOCS)){
    const [application,cible]=key.split('/');
    if(!suivi[bloc]||!applications.has(application)||entries.some(e=>livraison(e)&&e.dataPath===bloc))continue;
    ajouter({id:'livraison-'+application+'-'+suffixe(cible),application:GROUPE,applicationIds:[application],file:SUIVI,dataPath:bloc,deliveryEnvironment:cible});
  }

  const releves={},fiches=[];
  for(const site of sites){
    const {application,environment}=site;if(!applications.has(application))continue;
    const v=await versionInstallee(site),nom=applications.get(application),cible=ENVIRONNEMENTS[environment];
    const cle=application+'_'+environment,id='installe-'+application+'-'+suffixe(environment);
    const declare=suivi[BLOCS[application+'/'+environment]]?.delivery?.sourceSha;
    releves[cle]={iterationId:id,stage:environment,candidate:{},
      title:v?nom+' '+v.version+' installé en '+cible+(v.commit?' (commit '+v.commit+')':''):nom+' : version installée en '+cible+' non relevée',
      status:v?'observed_on_server':'not_observed',...(v?{updatedAt:v.date.replaceAll('.','-')}:{}),
      openItems:v?.commit&&declare&&!declare.startsWith(v.commit)?['La version installée (commit '+v.commit+') n’est pas celle du dernier lot déclaré (commit '+declare.slice(0,7)+').']:[]};
    fiches.push({id,application:GROUPE_RELEVE,applicationIds:[application],file:INSTALLEES,dataPath:cle});
  }
  if(fiches.length){
    const releve=Buffer.from(JSON.stringify(releves,null,2)+'\n');await ecrire(join(directory,INSTALLEES),releve);
    hashes[join(directory,INSTALLEES)]=hash(releve);fiches.forEach(ajouter);
  }
  return{registry:{...registry,entries},hashes,ignored:ignores};
}
