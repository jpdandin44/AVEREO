import test from 'node:test';
import assert from 'node:assert/strict';
import { completeLocalCopy } from './completeLocalCopy.js';
import { blobSha256 } from './photoOriginals.js';
const original = new Blob([new Uint8Array([0,1,2,255])], { type: 'image/png' });
async function fixture() { return { onlineReportId: 'a'.repeat(32), plans: [{ id:'p', image:'data:image/png;base64,AQID' }], future: { keep: true },
 observations: [{ id:'o', photos: [{ id:'p', src:'data:image/png;base64,Ag==', caption:'Légende conservée', reportVersion:{future:true}, original:{ id:'b'.repeat(32), reportId:'a'.repeat(32), sha256:await blobSha256(original), bytes:4, mime:'image/png' } }] }] }; }
test('standalone JSON embeds exact original while keeping prepared version, caption, plans and source intact', async () => {
 const report=await fixture(), before=structuredClone(report), progress=[];
 const copy=JSON.parse(await (await completeLocalCopy(report,{readOriginal:async()=>original,onProgress:p=>progress.push(p)})).text());
 assert.equal(copy.observations[0].photos[0].src,'data:image/png;base64,AAEC/w==');
 assert.equal(copy.observations[0].photos[0].original,undefined);assert.equal(copy.onlineReportId,undefined);
 assert.deepEqual(copy.plans,report.plans);assert.deepEqual(copy.future,report.future);assert.equal(copy.observations[0].photos[0].caption,'Légende conservée');
 assert.deepEqual(copy.observations[0].photos[0].reportVersion,{future:true});assert.deepEqual(report,before);assert.deepEqual(progress,[{completed:1,total:1}]);
});
test('expired access, changed bytes and foreign dossier cannot produce a complete copy',async()=>{
 const report=await fixture(),before=structuredClone(report);
 await assert.rejects(completeLocalCopy(report,{readOriginal:async()=>{throw new Error('Session expirée');}}),/Session expirée/);
 await assert.rejects(completeLocalCopy(report,{readOriginal:async()=>new Blob(['bad'])}),/diffère/);
 report.observations[0].photos[0].original.reportId='c'.repeat(32);await assert.rejects(completeLocalCopy(report),/autre dossier/);
 report.observations[0].photos[0].original.reportId=before.onlineReportId;assert.deepEqual(report,before);
});
test('fully local copies keep every field without requesting any original',async()=>{
 const report=await fixture();delete report.observations[0].photos[0].original;
 assert.deepEqual(JSON.parse(await (await completeLocalCopy(report,{readOriginal:async()=>assert.fail('network')})).text()),report);
});
