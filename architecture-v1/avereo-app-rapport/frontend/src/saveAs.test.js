import test from 'node:test';
import assert from 'node:assert/strict';
import { checkDownloadAuthorization, saveAs, setDownloadAuthorization } from './saveAs.js';
test('expired or denied export authorization prevents any file download, including local copy',async()=>{
 const reset=setDownloadAuthorization(async()=>false);
 try { assert.equal(await checkDownloadAuthorization(),false);assert.equal(await saveAs(new Blob(['private']),'report.json'),false); }
 finally { reset(); }
});
