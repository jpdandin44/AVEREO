// Local visual preview only. Neither preset grants application or organisation access.
export const appearances = Object.freeze([
  Object.freeze({ id: 'avereo', label: 'AVEREO', secondary: null }),
  Object.freeze({ id: 'club-slh', label: 'AVEREO + Club SLH', secondary: 'Club Soigner l’Habitat' }),
]);

export function previewAppearance(fragment) {
  return appearances.find(preset => '#' + preset.id === fragment) ?? appearances[0];
}
