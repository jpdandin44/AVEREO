import test from 'node:test';
import assert from 'node:assert/strict';
import { appearances, previewAppearance } from '../preview/light/appearance.js';

test('La variante inconnue ou absente revient à AVEREO sans identité secondaire', () => {
  for (const fragment of ['', undefined, '#avereo', '#inconnu', '#club-slh&role=admin', '#__proto__']) {
    assert.equal(previewAppearance(fragment).id, 'avereo');
    assert.equal(previewAppearance(fragment).secondary, null);
  }
});

test('Le Club est un aperçu visuel fermé, sans rôle ni droit', () => {
  const club = previewAppearance('#club-slh');
  assert.equal(club.secondary, 'Club Soigner l’Habitat');
  assert.equal(club.label, 'AVEREO + Club SLH');
  assert.ok(Object.isFrozen(appearances));
  for (const preset of appearances) {
    assert.ok(Object.isFrozen(preset));
    assert.deepEqual(Object.keys(preset).sort(), ['id', 'label', 'secondary']);
  }
});
