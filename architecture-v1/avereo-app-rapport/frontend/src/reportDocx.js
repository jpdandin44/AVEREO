import { documentStatus } from './reportDelivery.js';
import { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, ImageRun,
  Header, Footer, PageNumber, ExternalHyperlink, WidthType, BorderStyle } from 'docx';
import { AVEREO_NAME } from '../../../avereo-platform/shared/report-identity.js';
import { annotatedPlanImage, markersForPlan } from './observationPlans.js';

// Translate only our generated report markup. No external HTML or image fetching.
export async function createWordBlob(html, report, parse = text => new DOMParser().parseFromString(text, 'text/html')) {
  const dom = parse(html);
  async function imageRun(element) {
    let src = element.getAttribute('src') || '';
    const planId = element.getAttribute('data-plan-id');
    if (planId) {
      const plan = (report.plans || []).find(p => p.id === planId);
      if (!plan) throw new Error('Une vue du rapport est introuvable.');
      const selectedIds = report.livrable?.audience === 'client' ? (report.livrable.observations || []).slice(0, 3) : null;
      src = await annotatedPlanImage(plan, markersForPlan(report, planId, selectedIds));
    }
    // SVG is accepted only for the wall sections drawn by this application.
    const section = element.classList.contains('wall-section');
    if (!/^data:image\/(png|jpe?g|gif|webp);base64,/i.test(src) && !(section && src.startsWith('data:image/svg+xml;base64,'))) return null;
    let image = new Image();
    image.src = src;
    await image.decode();
    const logo = element.classList.contains('brand-logo');
    const signature = element.classList.contains('signature');
    const paired = Boolean(element.closest?.('.photo-row[data-columns="2"]'));
    const maxWidth = logo ? 210 : signature ? 170 : section ? 135 : paired ? 265 : 570;
    const photo = element.parentElement?.classList.contains('photo-block');
    const maxHeight = logo ? 110 : signature ? 130 : section ? 95 : paired ? 220 : photo ? (report.livrable?.audience === 'client' ? 320 : 280) : 510;
    const ratio = Math.min(maxWidth / image.naturalWidth, maxHeight / image.naturalHeight, 1);
    // Canvas only converts unsupported WebP or SVG input to a Word-compatible PNG, without editing its content.
    let source = src;
    if (src.startsWith('data:image/webp') || src.startsWith('data:image/svg')) {
      const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
      canvas.getContext('2d').drawImage(image,0,0); source = canvas.toDataURL('image/png');
    }
    const type = source.match(/^data:image\/(\w+);/)[1].replace('jpeg','jpg');
    return new ImageRun({ type, data: Uint8Array.from(atob(source.split(',')[1]), c => c.charCodeAt(0)),
      transformation: { width: Math.round(image.naturalWidth * ratio), height: Math.round(image.naturalHeight * ratio) },
      altText: { title: element.getAttribute('alt') || 'Illustration', description: element.getAttribute('alt') || '', name: 'Illustration' } });
  }
  async function runs(element, inherited = {}) {
    const result = [];
    for (const node of element.childNodes) {
      if (node.nodeType === 3) { result.push(new TextRun({ text: node.textContent.replace(/\s+/g,' '), ...inherited })); continue; }
      if (node.nodeType !== 1) continue;
      if (node.tagName === 'BR') { result.push(new TextRun({ break: 1 })); continue; }
      if (node.tagName === 'IMG') { const image = await imageRun(node); if(image) result.push(image); continue; }
      const color = node.getAttribute('data-color');
      const children = await runs(node, { ...inherited, ...(color ? {color} : {}), ...(['STRONG','B'].includes(node.tagName) ? {bold:true} : {}), ...(['EM','I'].includes(node.tagName) ? {italics:true} : {}) });
      const href = node.getAttribute('href') || '';
      result.push(...(node.tagName === 'A' && /^https?:\/\//i.test(href) ? [new ExternalHyperlink({ link:href, children })] : children));
    }
    return result;
  }
  // Two bordered columns for the wall options; a lone last option keeps half the width.
  async function wallRow(node) {
    const cells = [];
    for (const option of node.children) cells.push(new TableCell({
      width: { size: 50, type: WidthType.PERCENTAGE }, children: await blocks(option),
      margins: { top: 60, bottom: 60, left: 120, right: 120 },
    }));
    if (cells.length === 1) cells.push(new TableCell({ children: [new Paragraph('')], width: { size: 50, type: WidthType.PERCENTAGE } }));
    return new Table({ rows: [new TableRow({ children: cells, cantSplit: true })], width: { size: 100, type: WidthType.PERCENTAGE },
      borders: Object.fromEntries(['top','bottom','left','right','insideHorizontal','insideVertical'].map(side => [side, { style: BorderStyle.SINGLE, size: 4, color: 'B9C6D0' }])) });
  }
  async function blocks(parent, keepWithNext = false, compactDecision = false) {
    const output = [];
    const wallCell = parent.classList.contains('wall-option');
    compactDecision ||= parent.classList.contains('decision-report');
    const keepTogether = parent.classList.contains('keep-together') || parent.classList.contains('photo-block');
    for (const node of parent.children) {
      const tag = node.tagName;
      // End the chain at the final child so separate findings can flow normally.
      const keepNext = keepWithNext || (keepTogether && node !== parent.lastElementChild);
      const breakBefore = (node.classList.contains('plan-sheet') && node.previousElementSibling?.tagName !== 'H2') || node.classList.contains('client-page') || (node.classList.contains('observation') && node.previousElementSibling?.tagName !== 'H2') || (node.classList.contains('illustration') && !node.classList.contains('client-illustration'));
      if (node.classList.contains('wall-row')) {
        output.push(await wallRow(node));
      } else if (wallCell && tag !== 'IMG') {
        // Compact text keeps four options on one page.
        const title = tag === 'H3';
        output.push(new Paragraph({ children: await runs(node, title ? {bold:true,size:21} : {size:17}), spacing:{after:title?40:60,line:240} }));
      } else if (node.classList.contains('photo-row')) {
        const cells = [];
        for (const photo of node.children) cells.push(new TableCell({
          width: { size: 50, type: WidthType.PERCENTAGE }, children: await blocks(photo),
          margins: { top: 100, bottom: 100, left: 80, right: 80 },
        }));
        if (cells.length === 1) cells.push(new TableCell({ children: [new Paragraph('')], width: { size: 50, type: WidthType.PERCENTAGE } }));
        output.push(new Table({ rows: [new TableRow({ children: cells })], width: { size: 100, type: WidthType.PERCENTAGE },
          borders: Object.fromEntries(['top','bottom','left','right','insideHorizontal','insideVertical'].map(side => [side, { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' }])) }));
      } else if (tag === 'TABLE') {
        const rows = [];
        const tableRows = [...node.querySelectorAll('tr')];
        const intervention = parent.classList.contains('interventions-report');
        for(const [index, row] of tableRows.entries()) {
          const cells = [];
          const header = row.parentElement.tagName === 'THEAD';
          // Prevent a lone final intervention row without chaining a whole long table.
          // Other rows remain free to paginate; the last row releases the next block.
          const keepRow = header || (intervention && index === tableRows.length - 2);
          for(const cell of row.children) cells.push(new TableCell({ children:[new Paragraph({children:await runs(cell),keepNext:keepRow})],
            shading: cells.length === 0 ? {fill:'EEF4F6'} : undefined,
            margins:{top:compactDecision?70:100,bottom:compactDecision?70:100,left:100,right:100} }));
          rows.push(new TableRow({children:cells, cantSplit:true,tableHeader:header}));
        }
        if(rows.length) output.push(new Table({ rows, width:{size:100,type:WidthType.PERCENTAGE} }));
      } else if (/^H[1-4]$/.test(tag)) {
        const size = {H1:52,H2:34,H3:26,H4:23}[tag];
        output.push(new Paragraph({ children:await runs(node, {bold:true,color:'002B45',size}),
          keepNext:true, pageBreakBefore:tag==='H2' && /^\d+\.\s/.test(node.textContent), spacing:{before:tag==='H1'?500:compactDecision && tag==='H3'?180:240,after:160},
          border:tag==='H2'?{bottom:{color:'FF6600',space:6,style:BorderStyle.SINGLE,size:12}}:undefined }));
      } else if (tag === 'IMG') {
        const image = await imageRun(node); if(image) output.push(new Paragraph({children:[image], keepNext, spacing:wallCell?{before:0,after:40,line:240,lineRule:'auto'}:{before:140,after:140}}));
      } else if (tag === 'P' && node.classList.contains('wall-credit')) {
        output.push(new Paragraph({ children: await runs(node, {size:16,color:'506573'}), spacing:{after:0,line:240} }));
      } else if (tag === 'P' || tag === 'LI') {
        const companyIdentity = node.parentElement?.classList.contains('company-identity');
        output.push(new Paragraph({children:await runs(node, companyIdentity ? {size:18,color:'506573'} : {}), bullet:tag==='LI'?{level:0}:undefined,
          keepNext:companyIdentity || keepNext, keepLines:(keepTogether && !node.closest?.('.photo-row')) || keepWithNext,
          spacing:{after:companyIdentity?40:compactDecision?120:160}, shading:node.classList.contains('status')?{fill:'FFF1E7'}:undefined }));
      } else if(tag === 'BR') {
        if(node.getAttribute('style')?.includes('page-break')) output.push(new Paragraph({pageBreakBefore:true}));
      } else {
        const children = await blocks(node, keepNext, compactDecision);
        if(breakBefore && children.length) output.push(new Paragraph({pageBreakBefore:true,spacing:{after:0,before:0}}));
        output.push(...children);
      }
    }
    return output;
  }
  const children = await blocks(dom.body);
  const label = report.livrable?.audience === 'client' ? 'Synthèse client' : 'Rapport expert';
  return Packer.toBlob(new Document({ creator:AVEREO_NAME,title:`${report.titre} — ${label}`,description:documentStatus(report),
    styles:{default:{document:{run:{font:'Calibri',size:22,color:'002B45'},paragraph:{spacing:{line:285}}}}},
    sections:[{properties:{page:{size:{width:11906,height:16838},margin:{top:1134,bottom:1134,left:1134,right:1134}}},
      headers:{default:new Header({children:[new Paragraph({children:[new TextRun({text:`${AVEREO_NAME}  |  ${label}`,size:18,color:'506573'})]})]})},
      footers:{default:new Footer({children:[new Paragraph({children:[new TextRun({text:`${AVEREO_NAME} · ${report.reference_dossier || ''} · ${documentStatus(report)} · `,size:16}),new TextRun({children:[PageNumber.CURRENT],size:16})]})]})},
      children}]}));
}
