// De la livraison à la fiche du cockpit : reçu consigné sur sa branche, puis lu par le publicateur avec
// le suivi de main et les version.json installés.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm,readdir,realpath} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {runPrivatePublisher} from '../workflows/development-private-publisher.mjs';
import {validateDeliveries} from '../workflows/development-deliveries.mjs';
import {openDevelopmentSnapshotStore,sealDevelopmentSnapshot} from '../workflows/development-snapshot-store.mjs';
import {exportDevelopmentSnapshot} from '../workflows/development-snapshot-export.mjs';
import {ajouter,consigner,lireRecus,BRANCHE} from '../../../.github/scripts/o2switch/journal.mjs';

const depot='jpdandin44/AVEREO',key='private-fixture-publication-'.repeat(3),digest=x=>createHash('sha256').update(x).digest('hex');
const sha=c=>c.repeat(40),empreinte=c=>c.repeat(64);
const recu=(application,cible,lettre,run,observedAt)=>({application,cible,sourceSha:sha(lettre),artifactSha256:empreinte(lettre),lancement:`https://github.com/${depot}/actions/runs/${run}`,observedAt});

test('journal : le reçu le plus récent gagne, et un lancement ne consigne que ses reçus',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'recus-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const ancien=recu('rapport','preproduction','a','1','2026-12-01T10:00:00Z'),neuf=recu('rapport','preproduction','b','2','2026-12-02T10:00:00Z');
  const {journal,ajoutes}=ajouter(null,[neuf,ancien]);
  assert.deepEqual(ajoutes,['rapportPreproduction','rapportPreproduction']);assert.equal(journal.recus.rapportPreproduction.sourceSha,sha('b'));
  assert.deepEqual(ajouter(journal,[ancien]).ajoutes,[]);
  // Un seul artefact est extrait à la racine, plusieurs dans un dossier chacun : les deux formes sont lues.
  await mkdir(join(dir,'recu-rapport-preproduction'));await writeFile(join(dir,'recu-rapport-preproduction','recu.json'),JSON.stringify(neuf));
  assert.deepEqual(lireRecus(dir,'2'),[neuf]);
  assert.throws(()=>lireRecus(dir,'3'),/autre lancement/);
  await writeFile(join(dir,'recu.json'),JSON.stringify({...neuf,note:'x'}));assert.throws(()=>lireRecus(dir,'2'),/Reçu invalide/);
});

test('journal : branche créée à la première livraison, qui ne contient que le journal, puis complétée',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'journal-test-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const origine=join(dir,'origine.git'),clone=join(dir,'clone');
  const git=(...args)=>execFileSync('git',args,{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
  git('init','--quiet','--bare','--initial-branch=main',origine);git('init','--quiet','--initial-branch=main',clone);
  await writeFile(join(clone,'code.txt'),'main\n');
  git('-C',clone,'add','code.txt');git('-C',clone,'-c','user.name=t','-c','user.email=t@t','commit','--quiet','-m','init');
  git('-C',clone,'remote','add','origin',origine);git('-C',clone,'push','--quiet','origin','main');
  const lire=()=>JSON.parse(git('-C',origine,'show',BRANCHE+':recus.json'));
  assert.deepEqual(consigner(clone,[recu('coupe','production','c','10','2026-12-03T10:00:00Z')],'10'),['coupeProduction']);
  assert.equal(git('-C',origine,'ls-tree','--name-only',BRANCHE),'recus.json');
  assert.deepEqual(consigner(clone,[recu('rapport','preproduction','d','11','2026-12-04T10:00:00Z')],'11'),['rapportPreproduction']);
  assert.deepEqual(Object.keys(lire().recus).sort(),['coupeProduction','rapportPreproduction']);
  assert.deepEqual(consigner(clone,[recu('coupe','production','e','9','2026-12-01T10:00:00Z')],'9'),[]);
  assert.equal(git('-C',origine,'rev-list','--count',BRANCHE),'2');
  assert.equal(git('-C',origine,'ls-tree','--name-only','main'),'code.txt');
  assert.equal(git('-C',clone,'worktree','list').split('\n').length,1);
});

const bloc=(application,cible,lettre,run,observedAt,plus={})=>({iterationId:`livraison-${application}-${cible}`,title:application+' '+cible,stage:cible,status:'installed_awaiting_human_review',updatedAt:observedAt.slice(0,10),
  candidate:{sourceSha:sha(lettre),artifactSha256:empreinte(lettre)},
  delivery:{status:'delivered_verified',sourceSha:sha(lettre),artifactSha256:empreinte(lettre),target:`https://${application}.avereo.fr/`,evidence:`https://github.com/${depot}/actions/runs/${run}`,observedAt},checks:[],openItems:[],...plus});

async function fixture(t){
  const root=await realpath(await mkdtemp(join(tmpdir(),'deliveries-')));t.after(()=>rm(root,{recursive:true,force:true}));
  for(const d of ['storage','archive','backups','work','sources','sources/data','sources/docs','web'])await mkdir(join(root,d),{mode:0o700});
  const json=async(p,v)=>writeFile(p,JSON.stringify(v),{mode:0o600});
  const suivi={protocol:'developpement-github-cockpit',updatedAt:'2026-12-01',
    rapportPreproduction:bloc('rapport','preproduction','a','1','2026-12-01T10:00:00Z',{openItems:['Recette à faire']}),
    // Bloc rédigé à la main, hors des noms fixes : il suit aussi main, avec sa pièce.
    passerellePreproduction:bloc('rapport','passerelle','a','1','2026-11-30T10:00:00Z',{stage:'preproduction',checks:[{id:'note',title:'Note',kind:'preproduction',status:'passed',evidence:'docs/livraisons-test.md'}]})};
  const texte=JSON.stringify(suivi,null,2)+'\n';
  // La copie admise vient d'un poste Windows : mêmes lignes que dans GitHub, autres fins de ligne.
  const piece='# Livraisons\r\n\r\nControle.\r\n';
  const file=join(root,'sources','data','suivi-livraisons.json');await writeFile(file,texte,{mode:0o600});
  await writeFile(join(root,'sources','docs','livraisons-test.md'),piece,{mode:0o600});
  const registry={schema:'development-portfolio-registry',applications:[{id:'rapport',name:'Rapport'},{id:'coupe',name:'Coupe'},{id:'thermo',name:'Thermo'}],
    entries:[{id:'livraison-rapport-suppression-preprod',application:'Livraisons AVEREO',applicationIds:['rapport'],root:join(root,'sources'),file:'data/suivi-livraisons.json',dataPath:'rapportPreproduction',deliveryEnvironment:'preproduction',writable:false},
      {id:'livraison-pr224-preprod',application:'Livraisons AVEREO',applicationIds:['rapport'],root:join(root,'sources'),file:'data/suivi-livraisons.json',dataPath:'passerellePreproduction',deliveryEnvironment:'preproduction',writable:false}],
    githubObservationFile:join(root,'github.json')};
  await json(join(root,'registry.json'),registry);await json(join(root,'receipt.json'),{schema:'avereo-private-source-receipt',version:1,receivedAt:'2026-11-18T10:00:00Z',sourceHashes:{[file]:digest(texte)}});
  await json(join(root,'github.json'),{schema:'development-github-observations',observedAt:'2026-11-18T10:00:00Z',applications:{},pullRequests:{},repositories:{},latestMerges:{}});
  await writeFile(join(root,'key'),key,{mode:0o600});await writeFile(join(root,'token'),'github_pat_fixture_only',{mode:0o600});
  await json(join(root,'web','version.json'),{application:'rapport',version:'2.0.1',date:'2026.12.02',commit:'fffffff',libelle:'2026.12.02-V2.0.1'});
  const store=await openDevelopmentSnapshotStore({directory:join(root,'storage'),key});
  await store.importSnapshot(sealDevelopmentSnapshot(await exportDevelopmentSnapshot(registry,{sequence:1,publisherId:'private-host-operator'}),key));
  const config={schema:'avereo-private-publisher',version:1,enabled:true,environment:'preproduction',intervalSeconds:300,privateRoot:root,publicRoots:[join(root,'web')],registryFile:join(root,'registry.json'),sourceReceiptFile:join(root,'receipt.json'),githubCacheFile:join(root,'github.json'),publicationKeyFile:join(root,'key'),githubTokenFile:join(root,'token'),storageDirectory:join(root,'storage'),archiveDirectory:join(root,'archive'),backupDirectory:join(root,'backups'),workDirectory:join(root,'work'),repositories:[depot],
    deliveries:{repository:depot,sites:[{application:'rapport',environment:'preproduction',file:join(root,'web','version.json')},{application:'thermo',environment:'production',file:join(root,'absent','version.json')}]}};

  // Faux GitHub : ce que main, la branche des reçus et les lancements répondraient.
  const github={suivi:texte,journal:null,runs:{},calls:[]};
  const fichier=octets=>({type:'file',encoding:'base64',content:Buffer.from(octets).toString('base64')});
  const request=async endpoint=>{
    github.calls.push(endpoint);
    const prefixe='repos/'+depot+'/';assert(endpoint.startsWith(prefixe),endpoint);const chemin=endpoint.slice(prefixe.length);
    if(chemin==='contents/architecture-v1/avereo-platform/data/suivi-livraisons.json?ref=main')return fichier(github.suivi);
    if(chemin==='contents/architecture-v1/avereo-platform/docs?ref=main')return[{name:'livraisons-test.md'}];
    if(chemin==='contents/architecture-v1/avereo-platform/docs/livraisons-test.md?ref=main')return fichier(piece.replace(/\r\n/g,'\n'));
    if(chemin==='git/matching-refs/heads/suivi/recus')return github.journal?[{ref:'refs/heads/suivi/recus'}]:[];
    if(chemin==='contents/recus.json?ref=suivi/recus')return fichier(JSON.stringify(github.journal));
    const run=chemin.match(/^actions\/runs\/(\d+)$/);if(run&&github.runs[run[1]])return github.runs[run[1]];
    if(chemin.startsWith('branches/'))return{commit:{sha:sha('a')}};
    if(chemin.startsWith('git/trees/'))return{sha:sha('b'),tree:[]};
    if(chemin.startsWith('pulls?'))return[];
    throw Error('github_read_failed');
  };
  const publier=now=>runPrivatePublisher(config,{requestGithub:request,now:()=>now});
  const fiches=async()=>Object.fromEntries((await store.readCurrent()).data.iterations.map(v=>[v.id,v]));
  return{root,config,file,texte,piece,github,publier,fiches,store};
}
const livraison={event:'workflow_dispatch',path:'.github/workflows/deploy-rapport-o2switch.yml',head_repository:{full_name:depot}};

test('publicateur : reçu neuf, bloc nouveau et version installée deviennent des fiches, sans toucher aux sources admises',async t=>{
  const f=await fixture(t);
  f.github.journal=ajouter(null,[recu('rapport','preproduction','b','2','2026-12-02T10:00:00Z'),recu('coupe','production','c','3','2026-12-02T11:00:00Z')]).journal;
  f.github.runs={2:livraison,3:{...livraison,path:'.github/workflows/deploy-global-o2switch.yml'}};
  const resultat=await f.publier('2026-12-03T10:00:00Z');assert(resultat.published);assert.equal(resultat.ignoredReceipts,undefined);
  const v=await f.fiches();
  const rapport=v['livraison-rapport-suppression-preprod'];
  assert.equal(rapport.versions.declarations[0].sourceSha,sha('b'));assert.equal(rapport.versions.declarations[0].verification.status,'documented');
  assert(rapport.blockers.includes('Recette à faire'),'les points notés dans main sont gardés');
  assert.equal(v['livraison-coupe-production'].versions.declarations[0].environment,'production');
  assert.equal(v['installe-rapport-preprod'].title,'Rapport 2.0.1 installé en préproduction (commit fffffff)');
  assert.match(v['installe-rapport-preprod'].blockers[0],/n’est pas celle du dernier lot déclaré \(commit bbbbbbb\)/);
  assert.equal(v['installe-thermo-production'].title,'Thermo : version installée en production non relevée');
  assert(Object.values(v).every(x=>x.declaredApprovals.length===0));
  assert.equal(v['livraison-pr224-preprod'].phases[2].proofs.find(p=>p.id==='note').fileHash,digest(f.piece));
  assert.equal(await readFile(f.file,'utf8'),f.texte);
  assert.equal(await readFile(join(f.config.workDirectory,'livraisons','docs','livraisons-test.md'),'utf8'),f.piece);

  // Sans changement : aucune nouvelle copie, et les lancements déjà reconnus ne sont pas relus.
  f.github.calls.length=0;f.github.runs={};
  const second=await f.publier('2026-12-03T10:05:00Z');assert.equal(second.published,false);assert.equal(second.ignoredReceipts,undefined);
  assert(!f.github.calls.some(c=>c.includes('/actions/runs/')));
});

test('publicateur : un reçu sans vraie livraison est écarté, main reste affiché',async t=>{
  const f=await fixture(t);
  f.github.journal=ajouter(null,[recu('rapport','preproduction','b','2','2026-12-02T10:00:00Z'),recu('coupe','production','c','3','2026-12-02T11:00:00Z')]).journal;
  f.github.runs={2:{...livraison,event:'pull_request'}};
  const resultat=await f.publier('2026-12-03T10:00:00Z');
  assert.deepEqual(resultat.ignoredReceipts.sort(),['coupeProduction','rapportPreproduction']);
  const v=await f.fiches();
  assert.equal(v['livraison-rapport-suppression-preprod'].versions.declarations[0].sourceSha,sha('a'));assert(!v['livraison-coupe-production']);
});

test('publicateur : GitHub illisible, l’ancienne copie reste publiée',async t=>{
  const f=await fixture(t);f.github.suivi='';
  await assert.rejects(f.publier('2026-12-03T10:00:00Z'),/private_publication_failed/);
  assert.equal((await f.store.readCurrent()).data.sequence,1);
});

test('réglage des livraisons : dépôt et fichiers version.json seulement',()=>{
  assert.deepEqual(validateDeliveries({repository:depot}).sites,[]);
  const site={application:'rapport',environment:'production',file:join(tmpdir(),'version.json')};
  for(const config of [{repository:'x'},{repository:depot,autre:1},{repository:depot,sites:[{...site,file:join(tmpdir(),'config.php')}]},{repository:depot,sites:[{...site,file:'version.json'}]},{repository:depot,sites:[{...site,environment:'local'}]},{repository:depot,sites:[site,site]}])
    assert.throws(()=>validateDeliveries(config),/deliveries_config_invalid/);
});
