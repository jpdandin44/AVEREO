import { describe, expect, it } from 'vitest';
import { documentUrl, splitExcerpt } from './collector.js';

describe('recherche dans les formations', () => {
  it('découpe un extrait en passages surlignés', () => {
    expect(splitExcerpt('Les \x02débits\x03 de \x02VMC\x03.')).toEqual([
      { text: 'Les ', mark: false },
      { text: 'débits', mark: true },
      { text: ' de ', mark: false },
      { text: 'VMC', mark: true },
      { text: '.', mark: false },
    ]);
    expect(splitExcerpt('<b>texte</b>')).toEqual([{ text: '<b>texte</b>', mark: false }]);
    expect(splitExcerpt(null)).toEqual([]);
  });

  it('ouvre un document à la page trouvée', () => {
    expect(documentUrl(7, 3)).toBe('api/index.php?action=document&id=7#page=3');
    expect(documentUrl(7, null)).toBe('api/index.php?action=document&id=7');
  });
});
