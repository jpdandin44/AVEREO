import test from 'node:test';
import assert from 'node:assert/strict';
import { bridgeMessage, sameConnectAccount, reviewBridgeOrigins, reviewReceipt, REVIEW_BRIDGE } from '../../api/review-bridge.js';
test('bridge rejects wrong window, origin, attempt, protocol and account identity',()=>{
 const source={},opts={origin:'https://rapport-preprod.avereo.fr',source,attempt:'a'.repeat(64),type:'package'};
 const event={origin:opts.origin,source,data:{schema:REVIEW_BRIDGE,attempt:opts.attempt,type:'package'}};assert.equal(bridgeMessage(event,opts),true);
 for(const patch of [{origin:'https://evil.example'},{source:{}},{data:{...event.data,attempt:'b'.repeat(64)}},{data:{...event.data,schema:'other'}}])assert.equal(bridgeMessage({...event,...patch},opts),false);
 assert.equal(sameConnectAccount({provider:'avereo_connect',id:1},{provider:'avereo_connect',id:'1'}),true);
 assert.equal(sameConnectAccount({provider:'avereo_connect',id:1},{provider:'avereo_connect',id:2}),false);
 assert.equal(reviewBridgeOrigins('https://rapport.avereo.fr'),null);
 assert.equal(reviewBridgeOrigins('ftp://localhost',{rapport:'ftp://localhost',passport:'http://localhost:5277'}),null);
});
test('durable receipt matches property, reviewer, package and all files',()=>{
 const manifest={id:'a'.repeat(32),seriesId:'b'.repeat(32),entries:[{path:'rapport-client.docx',bytes:3,sha256:'c'.repeat(64)}]};
 const expected={manifest,size:10,sha256:'d'.repeat(64),reviewer:'avereo_connect:1'};
 const review={id:manifest.id,seriesId:manifest.seriesId,size:10,sha256:expected.sha256,reviewer:expected.reviewer,bienId:'x',revision:0,status:'pending',files:{'rapport-client.docx':manifest.entries[0]}};
 assert.equal(reviewReceipt(review,expected,'x'),true);
 for(const patch of [{bienId:'other'},{reviewer:'avereo_connect:2'},{sha256:'e'.repeat(64)},{files:{}}])assert.equal(reviewReceipt({...review,...patch},expected,'x'),false);
});
