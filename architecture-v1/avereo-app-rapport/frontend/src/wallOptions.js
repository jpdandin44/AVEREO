import { allowsDecisionProjections } from './reportProfiles.js';
import { isHabitologieReport } from './reportClassification.js';
import { normalizeDecision } from './decisionSupport.js';
import { escapeHtml } from './reportHtml.js';

// Contenus des options par paroi (schémas et textes AVEREO). Augmenter la version à chaque
// changement de texte ou de coupe. Une nouvelle paroi est une entrée de WALLS, sans toucher à l'écran.
export const WALL_CATALOG_VERSION = 1;
export const JOINED_ANNEX = 'Objet_et_Generalites_a_joindre.pdf';

const BRICK = { label: 'Brique existante', fill: '#9c3b30', texture: 'joints' };
const FIBRE = { label: 'Isolant fibreux', fill: '#f2d98a', texture: 'wave' };
const layer = (material, from, to) => ({ ...material, from, to });

export const WALLS = [{
  id: 'brique-pleine',
  label: 'Mur en brique de terre cuite pleine (avant 1948)',
  pageTitle: 'Vos murs en brique',
  reminder: 'Fiche prévue pour une brique pleine de 30 à 40 cm. Vérifiez la composition du mur sur place.',
  questions: ['Souhaitez-vous garder la façade en brique visible ?', 'Pouvez-vous perdre un peu de surface dans les pièces ?',
    'Resterez-vous dans le logement pendant les travaux ?'],
  source: 'Guide Climaxion',
  credit: 'Schémas : AVEREO. Textes d’après Enertech pour Oktave et le programme Climaxion de la Région Grand Est et de l’ADEME, « Migration d’humidité et de vapeur d’eau dans les parois du bâti ancien », 2017',
  // L'ordre de ce tableau est celui de l'écran et du document. Il n'exprime aucune préférence.
  options: [
    { id: 'proteger', title: 'Protéger le mur, sans l’isoler', page: 14,
      principle: 'Une protection contre la pluie qui laisse passer la vapeur : hydrofuge adapté ou enduit à la chaux.',
      change: 'Pas de perte de surface. Les murs ne sont pas isolés.',
      check: 'Porosité de la brique et choix du produit, avec un professionnel qualifié.',
      layers: [layer({ label: 'Protection contre la pluie', fill: '#2f7f79' }, 74, 80), layer(BRICK, 80, 130)] },
    { id: 'iti', title: 'Isoler par l’intérieur', page: 28,
      principle: 'Un isolant fibreux non collé, avec un freine-vapeur hygrovariable.',
      change: 'La façade garde son aspect. Les pièces perdent un peu de surface.',
      check: 'Protection du mur contre la pluie, planchers en bois et ponts thermiques.',
      layers: [layer(BRICK, 80, 130), layer(FIBRE, 130, 162), layer({ label: 'Freine-vapeur hygrovariable', fill: '#1d5fa8' }, 162, 166),
        layer({ label: 'Lame d’air', fill: '#ffffff' }, 166, 178), layer({ label: 'Plaque de plâtre', fill: '#cdd3db' }, 178, 188)] },
    { id: 'ite-enduit', title: 'Isoler par l’extérieur, sous enduit', page: 29,
      principle: 'Un isolant fibreux et un enduit, tous deux ouverts à la vapeur.',
      change: 'Les pièces gardent leur surface. La façade change d’aspect.',
      check: 'Chevilles adaptées à la brique, étanchéité à l’air côté intérieur, règles d’urbanisme.',
      layers: [layer({ label: 'Enduit ouvert à la vapeur', fill: '#7d838b' }, 40, 48), layer(FIBRE, 48, 80), layer(BRICK, 80, 130)] },
    { id: 'ite-bardage', title: 'Isoler par l’extérieur, sous bardage', page: 29, pageNote: ', variante',
      principle: 'Un isolant fibreux ouvert à la vapeur, avec un habillage posé devant.',
      change: 'Les pièces gardent leur surface. La façade prend l’aspect du bardage.',
      check: 'Fixations adaptées à la brique, étanchéité à l’air côté intérieur, règles d’urbanisme.',
      layers: [layer({ label: 'Bardage', fill: '#8a5a2b', texture: 'boards' }, 26, 36), layer({ label: 'Lame d’air ventilée', fill: '#ffffff' }, 36, 48),
        layer(FIBRE, 48, 80), layer(BRICK, 80, 130)] },
  ],
}];

const TOP = 22, BOTTOM = 138, STEP = (BOTTOM - TOP) / 8;
const steps = Array.from({ length: 8 }, (_, i) => TOP + i * STEP);

function texture({ texture: kind, from, to }) {
  if (kind === 'joints') {
    const path = steps.map((y, i) => `M${from + (i % 2 ? 17 : 33)} ${y}V${y + STEP}${i < 7 ? `M${from} ${y + STEP}H${to}` : ''}`).join('');
    return `<path d="${path}" stroke="#ead9d0" stroke-width="1.6" fill="none"/>`;
  }
  if (kind === 'wave') {
    const middle = (from + to) / 2;
    const path = steps.map((y, i) => { const side = middle + (i % 2 ? 19 : -19);
      return `C${side} ${y + 6} ${side} ${y + 8} ${middle} ${y + STEP}`; }).join('');
    return `<path d="M${middle} ${TOP}${path}" stroke="#9a7a1c" stroke-width="1.2" fill="none"/>`;
  }
  if (kind === 'boards') return `<path d="${steps.slice(1).map(y => `M${from} ${y}H${to}`).join('')}" stroke="#e6d3bd" stroke-width="1"/>`;
  return '';
}

export function sectionAlt(option) {
  return `Coupe : ${option.layers.map(l => l.label.toLocaleLowerCase('fr')).join(', ')}`;
}

// Zone de dessin 200 × 140, extérieur à gauche. La taille déclarée est 4 fois plus grande
// pour que l'image convertie dans le Word reste nette.
export function sectionSvg(option) {
  const layers = option.layers.map(l => `<rect x="${l.from}" y="${TOP}" width="${l.to - l.from}" height="${BOTTOM - TOP}" fill="${l.fill}" stroke="#2b3440" stroke-width="0.8"/>${texture(l)}`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="560" viewBox="0 0 200 140" font-family="Calibri, Arial, sans-serif" font-size="12.5" fill="#45525f"><text x="4" y="13">Extérieur</text><text x="196" y="13" text-anchor="end">Intérieur</text>${layers}</svg>`;
}

export function sectionImage(option) {
  const bytes = new TextEncoder().encode(sectionSvg(option));
  return `data:image/svg+xml;base64,${btoa(String.fromCharCode(...bytes))}`;
}

// Lecture défensive : un dossier importé peut contenir n'importe quelle valeur.
export function wallChoice(value) {
  const wall = WALLS.find(w => w.id === value?.paroi) || null;
  const chosen = Array.isArray(value?.montrees) ? value.montrees : [];
  return { wall, shown: wall ? wall.options.filter(o => chosen.includes(o.id)) : [] };
}

export function withOptionShown(value, wallId, optionId, shown) {
  const current = wallChoice(value);
  const ids = current.wall?.id === wallId ? current.shown.map(o => o.id) : [];
  const wall = WALLS.find(w => w.id === wallId);
  return { paroi: wallId, version: WALL_CATALOG_VERSION,
    montrees: wall.options.map(o => o.id).filter(id => id === optionId ? shown : ids.includes(id)) };
}

export function shownCountMessage(count) {
  if (count >= 3) return `${count} options montrées au client`;
  return `${count} option${count > 1 ? 's' : ''} montrée${count > 1 ? 's' : ''} : gardez-en au moins trois pour laisser le choix ouvert`;
}

// Réunit les options montrées dans toutes les actions : une page par paroi, sans doublon, dans l'ordre fixe.
export function wallPages(report) {
  if (!isHabitologieReport(report) || !allowsDecisionProjections(report)) return [];
  const decision = normalizeDecision(report.decision);
  if (decision.schema_version !== 1) return [];
  const choices = decision.actions.map(a => wallChoice(a.options_paroi));
  return WALLS.map(wall => {
    const ids = new Set(choices.filter(c => c.wall === wall).flatMap(c => c.shown.map(o => o.id)));
    return { wall, options: wall.options.filter(o => ids.has(o.id)) };
  }).filter(page => page.options.length);
}

// Avis ou arbitrage saisis ailleurs : signalés à l'export, jamais effacés.
export function adviceElsewhere(report) {
  const filled = value => typeof value === 'string' && value.trim() !== '';
  const { arbitrage } = normalizeDecision(report.decision);
  const kept = Array.isArray(report.livrable?.observations) ? report.livrable.observations : [];
  return [
    [Object.values(arbitrage).some(filled), 'Arbitrage de l’aide à la décision'],
    [filled(report.analyse_expert), 'Analyse de l’expert'],
    [filled(report.recommandations), 'Recommandations'],
    [filled(report.livrable?.priorites), 'Actions prioritaires de la synthèse client'],
    [(report.observations || []).some(o => kept.includes(o.id) && filled(o.actions)), 'Conseils de l’expert sur les constats retenus'],
  ].filter(([present]) => present).map(([, label]) => label);
}

const COUNT_WORDS = ['', 'une possibilité', 'deux possibilités', 'trois possibilités', 'quatre possibilités'];
const pageList = options => {
  const pages = [...new Set(options.map(o => o.page))].sort((a, b) => a - b);
  return `p. ${pages.length > 1 ? `${pages.slice(0, -1).join(', ')} et ${pages.at(-1)}` : pages[0]}`;
};
// Un carré blanc plein serait invisible : le contour seul représente la lame d'air.
const legend = layers => layers.map(l => {
  const white = l.fill === '#ffffff', color = white ? '2B3440' : l.fill.slice(1).toUpperCase();
  return `<span data-color="${color}" style="color:#${color}">${white ? '□' : '■'}</span> ${escapeHtml(l.label)}`;
}).join('<br />');

function optionHtml(option) {
  return `<div class="wall-option"><h3>${escapeHtml(option.title)}</h3><img class="wall-section" src="${sectionImage(option)}" alt="${escapeHtml(sectionAlt(option))}" /><p class="wall-legend">${legend(option.layers)}</p><p><strong>Ce que ça change</strong><br />${escapeHtml(option.change)}</p><p><strong>À vérifier</strong><br />${escapeHtml(option.check)}</p></div>`;
}

export function buildWallOptionsHtml(report) {
  return wallPages(report).map(({ wall, options }) => {
    const rows = [];
    for (let i = 0; i < options.length; i += 2) rows.push(`<div class="wall-row">${options.slice(i, i + 2).map(optionHtml).join('')}</div>`);
    return `<section class="client-page wall-page"><h2>${escapeHtml(wall.pageTitle)} : ${COUNT_WORDS[options.length] || `${options.length} possibilités`}</h2><p>Elles sont présentées sans ordre de préférence.</p>${rows.join('')}<div class="keep-together"><h3>Les questions à nous poser ensemble</h3><ul>${wall.questions.map(q => `<li>${escapeHtml(q)}</li>`).join('')}</ul></div><p class="status"><strong>Ce document n’est pas une préconisation de travaux.</strong> Les schémas expliquent un principe et ne décrivent pas votre mur. Tout choix demande une vérification sur place.</p><p class="wall-credit">${escapeHtml(wall.credit)}, ${pageList(options)}. Les parties « Objet » et « Généralités » du guide sont jointes à ce document.</p></section>`;
  }).join('');
}
