import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import { WALLS, wallChoice, withOptionShown, shownCountMessage, wallPages, adviceElsewhere, sectionSvg, sectionAlt } from './wallOptions.js';
import { buildReportHtml } from './reportDelivery.js';
import { normalizeDecision } from './decisionSupport.js';
import { createWordBlob } from './reportDocx.js';

const ALL = ['proteger', 'iti', 'ite-enduit', 'ite-bardage'];
const TITLES = ['Protéger le mur, sans l’isoler', 'Isoler par l’intérieur', 'Isoler par l’extérieur, sous enduit', 'Isoler par l’extérieur, sous bardage'];
const choose = (...ids) => ids.reduce((value, id) => withOptionShown(value, 'brique-pleine', id, true), undefined);
const dossier = (...choices) => ({ categorie: 'Visite Globale', profil_metier: '', titre: 'Dossier fictif', reference_dossier: 'TEST',
  observations: [], livrable: { audience: 'client' }, cadastre: {}, urbanisme: {}, meteo: {}, protocoles: {},
  decision: { actions: choices.map((options_paroi, i) => ({ id: `a${i}`, intitule: 'Action fictive', ...(options_paroi ? { options_paroi } : {}) })) } });
const page = report => buildReportHtml(report).match(/<section class="client-page wall-page">[\s\S]*?<p class="wall-credit">[\s\S]*?<\/section>/)?.[0] || '';
const titles = html => [...html.matchAll(/<div class="wall-option"><h3>(.*?)<\/h3>/g)].map(m => m[1]);
// A dossier saved then reopened goes through JSON and the decision normalisation.
const reopen = report => { const copy = JSON.parse(JSON.stringify(report)); return { ...copy, decision: normalizeDecision(copy.decision) }; };

test('a dossier without options gets no page and no added style', () => {
  for (const report of [dossier(), dossier(undefined), { ...dossier(), decision: undefined }]) {
    assert.doesNotMatch(buildReportHtml(report), /wall-|possibilités|Climaxion/);
  }
});

for (const [count, heading] of [[0, ''], [1, 'une possibilité'], [3, 'trois possibilités'], [4, 'quatre possibilités']]) {
  test(`${count} option(s): counter, save and reopen, Word page`, () => {
    const report = reopen(dossier(count ? choose(...ALL.slice(0, count)) : withOptionShown(undefined, 'brique-pleine')));
    assert.equal(wallChoice(report.decision.actions[0].options_paroi).shown.length, count);
    const html = page(report);
    assert.deepEqual(titles(html), TITLES.slice(0, count));
    if (!count) return assert.equal(html, '');
    assert.match(html, new RegExp(`<h2>Vos murs en brique : ${heading}</h2>`));
    for (const text of ['Elles sont présentées sans ordre de préférence.', 'Ce document n’est pas une préconisation de travaux.',
      'Les schémas expliquent un principe et ne décrivent pas votre mur. Tout choix demande une vérification sur place.',
      'Schémas : AVEREO. Textes d’après Enertech', 'Les parties « Objet » et « Généralités » du guide sont jointes à ce document.',
      'Les questions à nous poser ensemble', 'Souhaitez-vous garder la façade en brique visible ?']) assert.ok(html.includes(text), text);
    assert.doesNotMatch(html, /recommand|préconisée|score/i);
  });
}

test('the counter asks for at least three options without blocking', () => {
  const hint = 'gardez-en au moins trois pour laisser le choix ouvert';
  assert.equal(shownCountMessage(0), `0 option montrée : ${hint}`);
  assert.equal(shownCountMessage(1), `1 option montrée : ${hint}`);
  assert.equal(shownCountMessage(2), `2 options montrées : ${hint}`);
  assert.equal(shownCountMessage(3), '3 options montrées au client');
  assert.equal(shownCountMessage(4), '4 options montrées au client');
});

test('the order is fixed whatever the click order, and a removed option leaves the Word page', () => {
  let value = choose('ite-bardage', 'proteger', 'ite-enduit', 'iti');
  assert.deepEqual(value.montrees, ALL);
  value = withOptionShown(value, 'brique-pleine', 'iti', false);
  const html = page(dossier(value));
  assert.deepEqual(titles(html), [TITLES[0], TITLES[2], TITLES[3]]);
  assert.doesNotMatch(html, /Isoler par l’intérieur/);
});

test('the credit lists the pages of the shown options only', () => {
  assert.match(page(dossier(choose(...ALL))), /2017, p\. 14, 28 et 29\./);
  assert.match(page(dossier(choose('proteger', 'iti'))), /2017, p\. 14 et 28\./);
  assert.match(page(dossier(choose('ite-enduit', 'ite-bardage'))), /2017, p\. 29\./);
});

test('several actions give one page without duplicates', () => {
  const report = dossier(choose('ite-enduit', 'iti'), choose('iti', 'proteger'));
  assert.equal(wallPages(report).length, 1);
  assert.deepEqual(titles(page(report)), TITLES.slice(0, 3));
  assert.equal((buildReportHtml(report).match(/class="client-page wall-page"/g) || []).length, 1);
});

test('the page is limited to the client summary of a dossier with action cards', () => {
  const report = dossier(choose(...ALL));
  assert.doesNotMatch(buildReportHtml({ ...report, livrable: { audience: 'expert' } }), /wall-page/);
  assert.equal(page({ ...report, profil_metier: 'habitologue' }), '');
  assert.equal(page({ ...report, categorie: 'Expertise technique' }), '');
  assert.equal(page({ ...report, decision: { ...report.decision, schema_version: 2 } }), '');
});

test('unexpected stored values are ignored', () => {
  for (const value of [null, 'iti', 42, [], { paroi: 'inconnue', montrees: ['iti'] }, { paroi: 'brique-pleine', montrees: 'iti' },
    { paroi: 'brique-pleine', montrees: ['inconnue', 3] }]) assert.equal(page(dossier(value)), '');
});

test('advice written elsewhere is reported and left untouched', () => {
  const report = dossier(choose('iti'));
  assert.deepEqual(adviceElsewhere(report), []);
  Object.assign(report, { analyse_expert: 'Avis', recommandations: 'Faire', observations: [{ id: 'o1', actions: 'Conseil' }] });
  report.livrable = { audience: 'client', priorites: 'Priorité', observations: ['o1'] };
  report.decision.arbitrage = { motif: 'Compromis' };
  const before = structuredClone(report);
  assert.equal(adviceElsewhere(report).length, 5);
  assert.deepEqual(report, before);
});

test('each section has the four described layer sets and a text alternative', () => {
  const [wall] = WALLS;
  assert.deepEqual(wall.options.map(o => o.id), ALL);
  assert.deepEqual(wall.options.map(o => o.layers.map(l => [l.from, l.to])), [
    [[74, 80], [80, 130]], [[80, 130], [130, 162], [162, 166], [166, 178], [178, 188]],
    [[40, 48], [48, 80], [80, 130]], [[26, 36], [36, 48], [48, 80], [80, 130]]]);
  for (const option of wall.options) {
    assert.match(sectionSvg(option), /^<svg [^>]*viewBox="0 0 200 140"/);
    assert.doesNotMatch(sectionSvg(option), /NaN|undefined/);
  }
  assert.equal(sectionAlt(wall.options[0]), 'Coupe : protection contre la pluie, brique existante');
});

test('the Word converter lays wall options out in two columns', async () => {
  const element = (tag, content, classes = '') => {
    const node = { nodeType: 1, tagName: tag, classList: { contains: name => classes.split(' ').includes(name) }, getAttribute: () => null };
    node.childNodes = typeof content === 'string' ? [{ nodeType: 3, textContent: content }] : content;
    node.children = node.childNodes.filter(n => n.nodeType === 1);
    node.lastElementChild = node.children.at(-1);
    node.children.forEach((child, i) => { child.parentElement = node; child.previousElementSibling = node.children[i - 1]; });
    node.textContent = node.childNodes.map(n => n.textContent || '').join('');
    return node;
  };
  const option = name => element('DIV', [element('H3', name), element('P', `${name} détail`)], 'wall-option');
  const body = element('BODY', [element('DIV', [option('Un'), option('Deux')], 'wall-row'), element('DIV', [option('Trois')], 'wall-row')]);
  const blob = await createWordBlob('', { titre: 'Fictif' }, () => ({ body }));
  const xml = await (await JSZip.loadAsync(await blob.arrayBuffer())).file('word/document.xml').async('string');
  const rows = xml.match(/<w:tr>[\s\S]*?<\/w:tr>/g);
  assert.equal(rows.length, 2);
  for (const row of rows) assert.equal((row.match(/<w:tc>/g) || []).length, 2);
  assert.match(rows[0], /Un détail[\s\S]*Deux détail/);
});
