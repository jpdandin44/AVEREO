import test from 'node:test';
import assert from 'node:assert/strict';
import { openPassportReview } from './directPassportReview.js';
import { reviewBlobHash, REVIEW_BRIDGE } from '../../api/review-bridge.js';
const account={provider:'avereo_connect',id:'42'};
test('sender waits for the same fresh account and exact durable receipt before success',async t=>{
 const old=globalThis.window,messages=[],listeners=new Map();const target={closed:false,postMessage:(data,origin)=>messages.push({data,origin})};
 globalThis.window={location:{origin:'https://rapport-preprod.avereo.fr'},open:()=>target,addEventListener:(type,fn)=>listeners.set(type,fn),removeEventListener:type=>listeners.delete(type)};
 t.after(()=>{globalThis.window=old;});
 const manifest={id:'a'.repeat(32),seriesId:'b'.repeat(32),entries:[{path:'rapport-client.docx',bytes:3,sha256:'c'.repeat(64)}]},blob=new Blob(['private package']);
 const result=openPassportReview({prepare:async()=>({blob,manifest}),currentAccount:account,freshAccount:async()=>account});
 await new Promise(resolve=>setTimeout(resolve,1050));const attempt=messages[0].data.attempt;
 const receive=data=>listeners.get('message')({origin:'https://passeport-immo-preprod.avereo.fr',source:target,data:{schema:REVIEW_BRIDGE,attempt,...data}});
 await receive({type:'ready',account});const sent=messages.find(item=>item.data.type==='package');assert.ok(sent);assert.equal(sent.origin,'https://passeport-immo-preprod.avereo.fr');
 const review={id:manifest.id,seriesId:manifest.seriesId,size:blob.size,sha256:await reviewBlobHash(blob),reviewer:'avereo_connect:42',bienId:'own',revision:0,status:'pending',files:{'rapport-client.docx':manifest.entries[0]}};
 await receive({type:'received',receipt:{review,reviewer:review.reviewer,bienId:'own'}});assert.equal((await result).review.id,manifest.id);assert.equal(listeners.size,0);
});
