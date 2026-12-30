import assert from 'node:assert/strict';

// Only the published copy changes. The common JS stays byte-identical.
export function menuUrl(data) {
  assert.match(data.libelle, /^\d{4}\.\d{2}\.\d{2}-V\d+\.\d+\.\d+$/);
  assert.match(data.commit, /^[a-f0-9]{7}$/);
  return '/account-menu.js?avereo-menu=' + data.libelle + '-' + data.commit;
}

const script = /<script\b[^>]*\ssrc="\/account-menu\.js"[^>]*><\/script>/gi;
const active = page => page.replace(/<!--[\s\S]*?-->/g, '');
const metadata = data => [
  '<meta name="avereo-version" content="' + data.libelle + '">',
  '<meta name="avereo-commit" content="' + data.commit + '">',
];

export function stampMenu(page, data) {
  const url = menuUrl(data);
  const tags = active(page).match(script) || [];
  assert.equal(tags.length, 1, data.application + ' : script de menu absent ou dupliqué');
  const meta = metadata(data).join('\n');
  const stamped = page.replace(tags[0], meta + '\n' + tags[0].replace('/account-menu.js', url));
  checkStamp(stamped, data);
  return stamped;
}

export function checkStamp(page, data) {
  const html = active(page);
  const tags = html.match(/<script\b[^>]*\ssrc="\/account-menu\.js[^"]*"[^>]*><\/script>/gi) || [];
  assert.equal(tags.length, 1, 'Un seul menu attendu');
  assert.ok(tags[0].includes('src="' + menuUrl(data) + '"'), 'Référence du menu périmée');
  const meta = html.match(/<meta\s+name="avereo-(?:version|commit)"[^>]*>/gi) || [];
  assert.deepEqual(meta, metadata(data));
}
