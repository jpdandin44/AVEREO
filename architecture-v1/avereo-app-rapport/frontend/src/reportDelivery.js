import { buildExpertDocumentHtml, escapeHtml, textToHtml, explanationsHtml, safeEmbeddedImageSource, buildRgaCartographyHtml, buildObservationPlansHtml, buildEnvironmentContextHtml, technicalMissionHtml, buildObservationPhotosHtml } from './reportHtml.js';
import { hasTechnicalMission, technicalTypeLabel } from './technicalReport.js';
import { orderedObservations, observationNumber } from './observationOrder.js';
import { REPORT_VISUALS, AVEREO_LOGO } from './reportVisuals.js';
import { AVEREO_NAME, AVEREO_COMPANY_LINES } from '../../../avereo-platform/shared/report-identity.js';
import { buildDecisionHtml } from './decisionSupport.js';
import { buildWallOptionsHtml } from './wallOptions.js';
import { usesMissionContext, observationAdviceLabel, isHabitologueProfile, missionProfileLabel } from './reportProfiles.js';
import { reportPhotoSource } from './photoReportVersion.js';
import { buildInterventionsHtml } from './interventions.js';
import { siteConditionRows } from './siteConditions.js';

export function documentStatus(report) {
  return report.publication?.validatedByProfessional === true && /^[a-f0-9]{32}$/.test(report.publication.id || '')
    ? `Version finalisée${/^\d{4}-\d{2}-\d{2}T/.test(report.publication.createdAt || '') ? ` du ${report.publication.createdAt.slice(0, 10)}` : ''} · ${report.publication.id.slice(0, 8)}` : 'Document de travail';
}

export function deliveryOptions(report) {
  const value = report.livrable || {};
  return {
    photosParLigne: value.photosParLigne === 2 ? 2 : 1,
    afficherDatePhotos: value.afficherDatePhotos === true,
    toutesPhotosClient: value.toutesPhotosClient === true,
    audience: value.audience === 'client' ? 'client' : 'expert',
    synthese: String(value.synthese || ''),
    priorites: String(value.priorites || ''),
    suite: String(value.suite || ''),
    limites_client: String(value.limites_client || ''),
    observations: Array.isArray(value.observations) ? value.observations.slice(0, 3) : [],
    visuels: Array.isArray(value.visuels) ? value.visuels.filter(id => REPORT_VISUALS.some(v => v.id === id)) : [],
    annexes: Array.isArray(value.annexes) ? value.annexes.filter(a => a && safeEmbeddedImageSource(a.src)).map(a => ({...a, title:String(a.title || ''), caption:String(a.caption || ''), source:String(a.source || '')})) : [],
  };
}

export function optionsWithCurrent(options, current) {
  return current && !options.includes(current) ? [current, ...options] : options;
}

function illustration(image, client = false) {
  return `<section class="illustration${client ? ' client-illustration' : ''}">
    <h2>${escapeHtml(image.title)}</h2>
    <img src="${safeEmbeddedImageSource(image.src)}" alt="${escapeHtml(image.title)}" />
    <p class="caption">${textToHtml(image.caption)}</p>
    <p class="source">Source : ${escapeHtml(image.source || 'À renseigner')}.</p>
  </section>`;
}

function cover(report, client) {
  return `<section class="cover">
    <img class="brand-logo" src="${AVEREO_LOGO}" alt="${escapeHtml(AVEREO_NAME)}" />
    <div class="company-identity">${AVEREO_COMPANY_LINES.map(line => `<p>${escapeHtml(line)}</p>`).join('')}</div>
    <p class="eyebrow">HABITAT · COMPRENDRE · DÉCIDER</p>
    <h1>${hasTechnicalMission(report) ? `Rapport Technique — ${client ? 'Synthèse client' : 'Rapport expert'}` : `${isHabitologueProfile(report) ? `${escapeHtml(missionProfileLabel(report))} — ` : ''}${client ? 'Votre habitat, l’essentiel' : 'Rapport expert détaillé'}`}</h1>
    <h2>${escapeHtml(report.titre)}</h2>
    <p class="address">${escapeHtml(report.adresse_logement)}</p>
    <table><tr><td>Dossier</td><td>${escapeHtml(report.reference_dossier)}</td></tr>
      ${hasTechnicalMission(report) && report.sous_categorie ? `<tr><td>Type de rapport technique</td><td>${escapeHtml(technicalTypeLabel(report.sous_categorie))}</td></tr>` : ''}
      <tr><td>Destinataire</td><td>${escapeHtml(report.proprietaire)}</td></tr>
      ${report.missionBrief ? missionContactLines({...report.missionBrief, email:report.email}).map(([label,value]) => `<tr><td>${escapeHtml(label)}</td><td>${escapeHtml(value)}</td></tr>`).join('') : ''}
      <tr><td>Intervenant</td><td>${escapeHtml(report.intervenant)}</td></tr>
      <tr><td>Visite</td><td>${escapeHtml(report.date_visite || 'Date non renseignée')}</td></tr></table>
    <p class="status">${escapeHtml(documentStatus(report))}${report.publication?.validatedByProfessional ? '' : ` · ${client ? 'Restitution à relire avant remise au client' : 'Soumis à validation professionnelle'}`}</p>
    <p class="muted">Les illustrations pédagogiques expliquent des mécanismes. Elles ne constituent pas des mesures du bâtiment.</p>
  </section>`;
}

const style = `
  @page { size: A4; margin: 20mm; }
  * { box-sizing: border-box; }
  body { max-width: 800px; margin: auto; padding: 32px; font-family: Calibri,Arial,sans-serif; color: #002B45; font-size: 11pt; line-height: 1.45; }
  h1 { color: #002B45; font-size: 32pt; line-height: 1.15; }
  h2 { color: #002B45; border-bottom: 2px solid #FF6600; padding-bottom: 8px; font-size: 19pt; page-break-after: avoid; }
  h3,h4 { color: #002B45; page-break-after: avoid; }
  p { margin: 8px 0 12px; } table { border-collapse: collapse; width: 100%; margin: 14px 0; font-size: 10pt; }
  td,th { padding: 10px; border: 1px solid #d6e2e8; text-align: left; vertical-align: top; }
  td:first-child, th { background: #eef4f6; font-weight: bold; width: 30%; }
  tr { page-break-inside: avoid; } img { max-width: 100%; height: auto; }
  .cover { padding: 30px 0 50px; margin: 0; page-break-after: always; }
  .brand-logo { width: 220px; max-height: 110px; object-fit: contain; }
  .company-identity { margin: 12px 0 20px; color: #506573; font-size: 9pt; page-break-inside: avoid; }
  .company-identity p { margin: 2px 0; }
  .eyebrow { color: #FF6600; font-size: 10pt; letter-spacing: 2px; margin-top: 50px; }
  .address { font-size: 18pt; } .status { background: #fff1e7; border-left: 4px solid #FF6600; padding: 14px; }
  .muted,.source,.caption { color: #506573; } .source { font-size: 9pt; }
  .observation { margin: 26px 0; page-break-before: always; page-break-inside: auto; }
  .photo-block { page-break-inside: avoid; margin: 20px 0; }
  .keep-together { break-inside: avoid; page-break-inside: avoid; }
  .photo-block img { max-height: 350px; width: auto; max-width: 100%; }
  .photo-block p { font-size: 9pt; }
  .photo-row { display: flex; gap: 16px; align-items: flex-start; }
  .photo-row > .photo-block { width: calc(50% - 8px); flex: 0 0 calc(50% - 8px); }
  .photo-row img { max-width: 100%; max-height: 240px; height: auto; }
  .illustration { page-break-before: always; } .illustration img { display: block; margin: 20px auto; max-height: 610px; }
  .client-page { page-break-before: always; } .client-illustration { page-break-before: auto; }
  .client-illustration img { max-height: 370px; } .signature { width: 170px; }
  .report-footer { margin-top: 30px; border-top: 1px solid #d6e2e8; padding-top: 12px; font-size: 9pt; }
  .plan-sheet { page-break-before: always; } .plan-picture { position: relative; background: white; line-height: 0; }
  .plan-picture img { display: block; width: 100%; height: auto; }
  .plan-dot { position: absolute; transform: translate(-50%,-50%); background: white; color: #002b45; border: 2px solid #002b45; border-radius: 50%; width: 26px; height: 26px; display: grid; place-items: center; font: bold 13px/1 Arial,sans-serif; }
  @media(max-width:600px) { body { padding: 18px; } h1 { font-size: 26pt; } td { padding: 6px; } }
`;

// Added only with a wall options page, so that existing dossiers export unchanged.
const wallStyle = `
  .wall-row { display: flex; align-items: stretch; break-inside: avoid; page-break-inside: avoid; }
  .wall-option { width: 50%; border: 1px solid #b9c6d0; padding: 10px; font-size: 10pt; } .wall-option h3 { margin: 0 0 6px; }
  .wall-section { width: 180px; display: block; } .wall-credit { color: #506573; font-size: 9pt; }
`;

export function buildReportHtml(report) {
  const options = deliveryOptions(report);
  const client = options.audience === 'client';
  const visuals = REPORT_VISUALS.filter(v => options.visuels.includes(v.id) && (!client || v.client));
  let content, wallPage = '';
  if (!client) {
    // Keep every existing expert field, observation, photo and contextual source.
    const original = buildExpertDocumentHtml(report, buildDecisionHtml(report), buildInterventionsHtml(report));
    content = original.split('<body>')[1].split('</body>')[0];
    content = content.replace(/<div class="cover">[\s\S]*?<\/div>\s*<br style="page-break-before: always;" \/>/, cover(report, false));
    content += visuals.map(v => illustration(v)).join('');
    content += options.annexes.map(a => illustration(a)).join('');
  } else {
    // Sort globally first, then filter: selected findings keep their global number (gaps allowed).
    const selected = orderedObservations(report).filter(o => options.observations.includes(o.id));
    const conditions = siteConditionRows(report);
    const visitConditions = conditions.length ? `<section class="client-site-conditions"><h2>Conditions de visite</h2><table>${conditions.map(([label, value]) => `<tr><th scope="row">${escapeHtml(label)}</th><td>${escapeHtml(value)}</td></tr>`).join('')}</table></section>` : '';
    content = cover(report, true) + technicalMissionHtml(report) + visitConditions + buildEnvironmentContextHtml(report, true) + `<section class="client-page"><h2>01 · Ce qu’il faut retenir</h2>
      <p>${textToHtml(options.synthese || 'Synthèse client à rédiger par le professionnel.')}</p>
      ${selected.map(o => `<article class="client-observation keep-together"><h3>Observation ${observationNumber(report, o)} · ${escapeHtml(o.titre || o.piece)}</h3>${usesMissionContext(report) || hasTechnicalMission(report) ? '<h4>Constat</h4>' : ''}<p>${textToHtml(o.observations)}</p>
        ${explanationsHtml(o)}
        ${usesMissionContext(report) || hasTechnicalMission(report) ? `<h4>${escapeHtml(observationAdviceLabel(report))}</h4><p>${textToHtml(o.actions)}</p>` : ''}
        ${buildObservationPhotosHtml(report, options.toutesPhotosClient ? (o.photos || []) : (o.photos || []).slice(0, 1))}</article>`).join('')}
      <p class="muted">Le rapport expert conserve l’ensemble des constats et des sources.</p></section>`;
    content += buildObservationPlansHtml(report, options.observations);
    content += visuals.map(v => `<section class="client-page">${illustration(v, true)}</section>`).join('');
    content += buildRgaCartographyHtml(report);
    content += buildDecisionHtml(report, true);
    content += buildInterventionsHtml(report, true);
    content += `<section class="client-page"><h2>02 · Les priorités</h2><p>${textToHtml(options.priorites || 'Priorités à préciser avec le professionnel.')}</p>
      <h2>03 · La prochaine étape</h2><p>${textToHtml(options.suite || 'Prochaine étape à convenir.')}</p>
      <h3>Limites et points à confirmer</h3><p>${textToHtml(options.limites_client || report.reserves)}</p>
      <p class="status">Cette synthèse accompagne le rapport expert. Elle ne remplace pas les vérifications techniques nécessaires.</p></section>`;
    wallPage = buildWallOptionsHtml(report);
    content += wallPage;
  }
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8" /><title>${escapeHtml(report.titre)} — ${client ? 'Synthèse client' : 'Rapport expert'}</title><style>${style}${wallPage ? wallStyle : ''}</style></head><body>${content}<p class="report-footer">${escapeHtml(AVEREO_NAME)} · ${escapeHtml(report.reference_dossier)} · ${escapeHtml(documentStatus(report))}</p></body></html>`;
}
import { missionContactLines } from '../../../avereo-platform/shared/mission-dossier.js';
