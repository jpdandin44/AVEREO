import test from 'node:test';
import assert from 'node:assert/strict';
import { buildObservationPhotosHtml } from './reportHtml.js';
import { deliveryOptions } from './reportDelivery.js';
const photos=[1,2,3].map(n=>({id:String(n),name:`Photo ${n}`,src:'data:image/png;base64,AQID',caption:`Légende ${n} <script>`,horodatageISO:'2026-12-08T10:00:00Z'}));
test('paired photos retain order, odd final photo and escaped captions without changing source',()=>{
 const report={livrable:{photosParLigne:2}},before=JSON.stringify(photos),html=buildObservationPhotosHtml(report,photos);
 assert.equal((html.match(/data-columns="2"/g)||[]).length,2);assert.equal((html.match(/<img /g)||[]).length,3);
 assert.ok(html.indexOf('Légende 1')<html.indexOf('Légende 2'));assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>|2026/);assert.equal(JSON.stringify(photos),before);
});
test('one column stays default; date is explicit and caption falls back to filename',()=>{
 assert.equal(deliveryOptions({}).photosParLigne,1);assert.equal(deliveryOptions({}).afficherDatePhotos,false);
 const html=buildObservationPhotosHtml({livrable:{afficherDatePhotos:true}},[{...photos[0],caption:''}]);
 assert.match(html,/Photo 1/);assert.match(html,/photo-date/);assert.doesNotMatch(html,/data-columns/);
});
