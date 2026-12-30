// Run on a checked staging directory before computing its digest, never on a deployed site.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { versionOf } from '../prepare-version.mjs';
import { checkStamp, menuUrl, stampMenu } from '../menu-release.mjs';

const [, , application, directory] = process.argv;
const id = application === 'uni' ? 'saisie-unique' : application;
const expected = await versionOf(id);
const read = file => readFile(join(directory, file), 'utf8');

if (application === 'uni') {
  // Same standalone build as the private candidate. Its date may differ across midnight.
  const page = await read('index.html');
  const tags = [...page.matchAll(/^<meta name="avereo-version" content="\d{4}\.\d{2}\.\d{2}-V(\d+\.\d+\.\d+)">\r?$/gm)];
  assert.deepEqual(tags.map(match => match[1]), [expected.version], 'Version UNI incorrecte');
  assert.ok(page.includes('<meta name="avereo-commit" content="' + expected.commit + '">'), 'Commit UNI incorrect');
  assert.match(page, /avereo-account-menu/);
  assert.doesNotMatch(page, /<script\b[^>]*\ssrc=["']\/account-menu\.js/);
} else {
  const platform = new URL('../../../architecture-v1/avereo-platform/', import.meta.url);
  const manifest = JSON.parse(await readFile(new URL('data/account-menu-applications.json', platform)));
  const app = manifest.applications.find(item => item.id === id);
  const data = JSON.parse(await read('version.json'));
  assert.equal(data.application, id);
  assert.equal(data.version, expected.version);
  assert.equal(data.commit, expected.commit);
  assert.equal(data.libelle, data.date + '-V' + data.version);
  assert.equal(await read('account-menu.js'), await readFile(new URL('shared/account-menu.js', platform), 'utf8'),
    id + ' : copie du menu différente de la source');
  // CONNECT publishes the PHP portal as index.html. The private cockpit is a separate install.
  const pages = app.entries.map(entry => entry.output).filter(Boolean);
  assert.ok(pages.includes('index.html'));
  for (const file of pages) {
    assert.match(file, /^(?:[a-z0-9-]+\/)*[a-z0-9-]+\.(?:html|php)$/);
    // Vision must be stamped before Workbox computes the precache revisions.
    if (id !== 'vision') await writeFile(join(directory, file), stampMenu(await read(file), data));
    const page = await read(file);
    checkStamp(page, data);
    if (id === 'projet' && file === 'legacy-app.html') {
      assert.match(page, /<script defer src="\/developpements\/module-link\.js"><\/script>/);
    }
    if (id === 'rapport' && file.endsWith('.php')) {
      assert.match(page, /^<\?php\s+require(?:_once)?\s+__DIR__\s*\.\s*['"]\/guard\.php['"]/);
    }
  }
  if (id === 'rapport' || id === 'vision') {
    assert.ok((await read('sw.js')).includes(menuUrl(data).slice(1)), id + ' : menu absent du précache');
  }
}
console.log(application + ' : menu et version ' + expected.version + ' vérifiés.');
