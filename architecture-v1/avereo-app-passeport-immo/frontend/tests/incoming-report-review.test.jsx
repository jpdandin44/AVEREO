import React from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Blob as NativeBlob, File as NativeFile } from 'node:buffer';
import { webcrypto } from 'node:crypto';
import IncomingReportReview from '../src/documents/IncomingReportReview.jsx';
import { REVIEW_BRIDGE, reviewBlobHash } from '../../../avereo-app-rapport/api/review-bridge.js';
const origin='http://127.0.0.1:5276', account={provider:'avereo_connect',id:'1'}, attempt='a'.repeat(64);
let peer;
beforeEach(()=>{
 vi.stubEnv('VITE_REVIEW_RAPPORT_ORIGIN',origin);vi.stubEnv('VITE_REVIEW_PASSPORT_ORIGIN',window.location.origin);
 vi.stubGlobal('Blob',NativeBlob);vi.stubGlobal('File',NativeFile);vi.stubGlobal('crypto',webcrypto);
 peer={postMessage:vi.fn()};Object.defineProperty(window,'opener',{configurable:true,value:peer});
});
afterEach(()=>{cleanup();vi.unstubAllEnvs();vi.unstubAllGlobals();Object.defineProperty(window,'opener',{configurable:true,value:null});});
function message(type,extra={},overrides={}) { fireEvent(window,new MessageEvent('message',{origin,source:peer,data:{schema:REVIEW_BRIDGE,attempt,type,...extra},...overrides})); }
async function fixture({lost=false,foreign=false}={}) {
 const blob=new Blob(['exact private package']);
 const value={blob,size:blob.size,sha256:await reviewBlobHash(blob),account:foreign?{...account,id:'2'}:account,manifest:{schema:'avereo-rapport-review',version:2,id:'b'.repeat(32),seriesId:'c'.repeat(32),title:'Cas fictif',entries:[{path:'rapport-client.docx',bytes:3,sha256:'d'.repeat(64)}]}};
 const reviews=[];
 const repository={reviewContext:vi.fn(async()=>({account,biens:[{id:'own',address:'Bien fictif'}]})),load:vi.fn(async()=>({client:{id:'client'}})),
 resolveReviewer:vi.fn(async()=>({recipient:'avereo_connect:1',label:'Expert auteur'})),reviews:vi.fn(async()=>({revision:2,reviews:[...reviews]})),
 submitReview:vi.fn(async()=>{reviews.push({id:value.manifest.id,seriesId:value.manifest.seriesId,bienId:'own',size:value.size,sha256:value.sha256,reviewer:'avereo_connect:1',revision:0,status:'pending',files:{'rapport-client.docx':value.manifest.entries[0]}});if(lost)throw new Error('Réponse perdue');})};
 return {value,repository};
}
async function receive(value,repository) {
 render(<IncomingReportReview repository={repository} onOpen={vi.fn()} />);
 message('hello');await waitFor(()=>expect(peer.postMessage).toHaveBeenCalled());message('package',value);
}
it('ignores a foreign origin or window before any private API request',async()=>{
 const {repository}=await fixture();render(<IncomingReportReview repository={repository} onOpen={vi.fn()}/>);
 message('hello',{}, {origin:'https://evil.example'});message('hello',{}, {source:{}});
 expect(repository.reviewContext).not.toHaveBeenCalled();expect(repository.submitReview).not.toHaveBeenCalled();
});
it('refuses another CONNECT account before presenting a deposit',async()=>{
 const {value,repository}=await fixture({foreign:true});await receive(value,repository);
 await screen.findByText(/Le compte CONNECT diffère/);expect(repository.submitReview).not.toHaveBeenCalled();
});
for(const lost of [false,true]) it(`requires explicit property and reviewer, verifies durable receipt${lost?' after a lost response':''}`,async()=>{
 const {value,repository}=await fixture({lost});await receive(value,repository);
 fireEvent.change(await screen.findByLabelText('Bien destinataire'),{target:{value:'own'}});
 fireEvent.change(screen.getByLabelText('Compte CONNECT du relecteur'),{target:{value:'expert-a'}});
 expect(repository.submitReview).not.toHaveBeenCalled();fireEvent.click(screen.getByRole('button',{name:'Vérifier le bien et le relecteur'}));
 await screen.findByText(/Relecteur : Expert auteur/);fireEvent.click(screen.getByRole('button',{name:'Confirmer ce dépôt privé pour relecture'}));
 await screen.findByText('Revue reçue et vérifiée dans Passeport Immo.');
 expect(repository.submitReview).toHaveBeenCalledOnce();expect(repository.submitReview.mock.calls[0].slice(0,1)).toEqual(['own']);
 expect(repository.submitReview.mock.calls[0].slice(2)).toEqual(['expert-a','avereo_connect:1',2]);
 expect(peer.postMessage.mock.calls.some(call=>call[0].type==='received'&&call[0].receipt.review.id===value.manifest.id)).toBe(true);
});

it('does not silently revive a withdrawn version',async()=>{
 const {value,repository}=await fixture();
 repository.reviews.mockResolvedValue({revision:2,reviews:[{id:value.manifest.id,status:'cancelled'}]});
 await receive(value,repository);fireEvent.change(await screen.findByLabelText('Bien destinataire'),{target:{value:'own'}});
 fireEvent.change(screen.getByLabelText('Compte CONNECT du relecteur'),{target:{value:'expert-a'}});
 fireEvent.click(screen.getByRole('button',{name:'Vérifier le bien et le relecteur'}));await screen.findByText(/Relecteur : Expert auteur/);
 fireEvent.click(screen.getByRole('button',{name:'Confirmer ce dépôt privé pour relecture'}));
 await screen.findByText(/Cette version est retirée ou remplacée/);expect(repository.submitReview).not.toHaveBeenCalled();
});
