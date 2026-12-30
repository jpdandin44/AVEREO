import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const app = new URL('../', import.meta.url);
const original = readFileSync(new URL('../avereo-app-connect/frontend/src/App.jsx', app), 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
const calculation = readFileSync(new URL('frontend/src/lib/chiffrage.js', app), 'utf8').replace(/\r\n/g, '\n');
let restored = readFileSync(new URL('frontend/src/App.jsx', app), 'utf8').replace(/\r\n/g, '\n');
// Écart o : inverser les cinq raccordements exacts de liaison privée.
// Ne retire aucune comparaison historique des calculs, écritures ou composants UX.
const bridge = JSON.parse(readFileSync(new URL('tests/review-bridge-parity.json', app), 'utf8'));
for (const { current, previous } of bridge.changes) {
  assert.equal(restored.split(current).length - 1, 1, 'Raccordement de liaison privée explicite et unique');
  restored = restored.replace(current, previous);
}
// Écart n : inverser uniquement les deux raccordements explicites de revue privée.
// Le conteneur UX puis toute la source historique restent comparés intégralement.
for (const addition of [
  "import ReportReviews from './documents/ReportReviews.jsx';\n",
  "            <ReportReviews />\n",
]) {
  assert.equal(restored.split(addition).length - 1, 1, 'Chaque raccordement de revue n est explicite et unique');
  restored = restored.replace(addition, '');
}
// Écart m : seules les substitutions UX déclarées sont inversées. Le contrôle
// historique intégral ci-dessous continue de protéger calculs et écritures.
const ux = JSON.parse(readFileSync(new URL('tests/ux-ui-parity.json', app), 'utf8'));
for (const { current, previous } of ux.changes) {
  assert.equal(restored.split(current).length - 1, 1, 'Substitution UX explicite et unique');
  restored = restored.replace(current, previous);
}
// Écart l : le partage de documents remplace le lien de devis sans autorisation.
for (const addition of [
  "import { SharingDialog, SharedDocuments } from './documents/Sharing.jsx';\n",
  "    const [sharingOpen, setSharingOpen] = useState(false);\n",
  "            {sharingOpen && <SharingDialog bien={bien} onClose={() => setSharingOpen(false)} />}\n",
  "            <SharedDocuments />\n",
]) {
  assert.equal(restored.split(addition).length - 1, 1, 'Chaque raccordement de partage l est explicite');
  restored = restored.replace(addition, '');
}
const shareStart = original.indexOf('    const handleShare = async () => {');
const shareEnd = original.indexOf('\n    if (!bien) return null;', shareStart);
assert.ok(shareStart >= 0 && shareEnd > shareStart);
assert.equal(restored.split('    const handleShare = () => setSharingOpen(true);\n').length, 2);
restored = restored.replace('    const handleShare = () => setSharingOpen(true);\n', original.slice(shareStart, shareEnd));
const sharedPanel = '<DocumentsPanel key={bien.id} bien={bien} onClient={setEstimateClient} onShare={handleShare} />';
assert.equal(restored.split(sharedPanel).length, 2);
restored = restored.replace(sharedPanel, '<DocumentsPanel key={bien.id} bien={bien} onClient={setEstimateClient} />');

// Le bouton métier reste identique. Seul le mode de sauvegarde annoncé au bandeau varie.
const saveMarker = 'data-avereo-save={SERVER_STORAGE ? "online" : "local"} ';
assert.equal(restored.split(saveMarker).length, 2);
restored = restored.replace(saveMarker, '');
const loginChrome = '<avereo-account-menu no-missions="" signed-out="" app-name="Passeport Immo">';
assert.equal(restored.split(loginChrome).length, 2);
restored = restored.replace(loginChrome, '<avereo-account-menu signed-out="" app-name="CONNECT">');
// Écart k : nom du client déjà associé au bien, repris dans le PDF.
for (const [current, previous] of [
  [
    "const PdfLayout = React.forwardRef(({ bien, devis, clientName }, ref) => {",
    "const PdfLayout = React.forwardRef(({ bien, devis }, ref) => {"
  ],
  [
    "                <p className=\"text-lg font-medium text-gray-700\">{bien.address}</p>\n                {clientName && <p>Client : {clientName}</p>}",
    "                <p className=\"text-lg font-medium text-gray-700\">{bien.address}</p>"
  ],
  [
    "    const { selectedBienId, biens, goToDashboard, addPiece, user, tarifs, addAttachment, deleteAttachment, priceTier, setPriceTier } = useAppStore();\n    const [estimateClient, setEstimateClient] = useState(null);",
    "    const { selectedBienId, biens, goToDashboard, addPiece, user, tarifs, addAttachment, deleteAttachment, priceTier, setPriceTier } = useAppStore();"
  ],
  [
    "                <PdfLayout ref={pdfRef} bien={bien} devis={devisForPdf} clientName={estimateClient?.bienId === String(bien.id) ? estimateClient.name : ''} />",
    "                <PdfLayout ref={pdfRef} bien={bien} devis={devisForPdf} />"
  ],
  [
    "            <DocumentsPanel key={bien.id} bien={bien} onClient={setEstimateClient} />",
    "            <DocumentsPanel bien={bien} />"
  ]
]) {
  assert.equal(restored.split(current).length - 1, 1, 'Raccordement du client Passeport ambigu');
  restored = restored.replace(current, previous);
}
// Écart j autorisé le 7 novembre : bloc entreprise fourni par le responsable.
for (const [current, previous] of [
  [
    "import { AVEREO_NAME, AVEREO_LOGO, AVEREO_COMPANY_LINES } from '../../../avereo-platform/shared/report-identity.js';\n",
    "import { AVEREO_NAME, AVEREO_LOGO } from '../../../avereo-platform/shared/report-identity.js';\n"
  ],
  [
    "                <div className=\"text-xs text-gray-600 mb-4\" style={{ breakInside: 'avoid' }}>{AVEREO_COMPANY_LINES.map((line, index) => <p key={index}>{line}</p>)}</div>\n",
    ""
  ]
]) {
  assert.equal(restored.split(current).length - 1, 1, 'Chaque écart j doit correspondre exactement au bloc entreprise');
  restored = restored.replace(current, previous);
}

// Écart i autorisé le 6 novembre : nom et logo AVEREO communs dans le devis PDF.
// Rétablir les trois modifications exactes avant de contrôler toute la source.
for (const [current, previous] of [
  [
    "import { AVEREO_NAME, AVEREO_LOGO } from '../../../avereo-platform/shared/report-identity.js';\n",
    ""
  ],
  [
    "                <img src={AVEREO_LOGO} alt={AVEREO_NAME} style={{ width: 180, height: 'auto', marginBottom: 12 }} />\n                <h1 className=\"text-2xl font-bold text-gray-900\">{AVEREO_NAME} – Passeport Immo</h1>",
    "                <h1 className=\"text-2xl font-bold text-gray-900\">AVEREO – Passeport Immo</h1>"
  ],
  [
    "Document généré le {new Date().toLocaleDateString('fr-FR')} avec {AVEREO_NAME} – Passeport Immo.",
    "Document généré le {new Date().toLocaleDateString('fr-FR')} avec AVEREO – Passeport Immo."
  ]
]) {
  assert.equal(restored.split(current).length - 1, 1, 'Chaque écart i doit correspondre exactement à la présentation du devis');
  restored = restored.replace(current, previous);
}

// Écart h autorisé pour PR121 : projets et préférences propres à Passeport.
// Inverser uniquement les sept substitutions connues ; le reste doit encore
// correspondre à la source historique, notamment les calculs et les écritures.
for (const [current, previous] of [
  ["import { useAppPreferences } from '../../../avereo-platform/shared/use-app-preferences.js';\n", ''],
  ['<avereo-account-menu no-missions="" local-account="true" preferences-app="passeport-immo" preferences-label="Passeport Immo" preferences-fields={JSON.stringify(passeportPreferences)}>', '<avereo-account-menu app-name="CONNECT" local-account="true">'],
  ['<button slot="items" type="button" onClick={goToDashboard}>Mes projets</button>', '<button slot="items" type="button" onClick={goToDashboard}>Mes biens</button>'],
  ['const passeportPreferences = [{"key": "sort", "label": "Ordre de mes biens", "type": "select", "default": "existing", "options": [{"value": "existing", "label": "Ordre habituel"}, {"value": "address", "label": "Adresse, de A à Z"}]}, {"key": "composition", "label": "Afficher la composition des biens dans la liste", "type": "checkbox", "default": true}];\n\n', ''],
  ["    const applicationPreferences = useAppPreferences('passeport-immo', passeportPreferences, { useState, useEffect });\n", ''],
  ["{(applicationPreferences.sort === 'address' ? [...biens].sort((a,b) => a.address.localeCompare(b.address, 'fr')) : biens).map((bien) => (", '{biens.map((bien) => ('],
  ['{applicationPreferences.composition && <div className="mt-3"> <CompositionDisplay composition={bien.composition}/> </div>}', '<div className="mt-3"> <CompositionDisplay composition={bien.composition}/> </div>'],
]) {
  assert.equal(restored.split(current).length - 1, 1, 'Chaque écart h doit correspondre exactement au raccordement autorisé');
  restored = restored.replace(current, previous);
}

// Écart g autorisé le 15 octobre : persistance serveur et identité CONNECT.
for (const addition of [
  "import { SERVER_STORAGE, persistLocal, attachServerStorage, hydrateServer } from './documents/server-store.js';\n",
  "        if (SERVER_STORAGE) return hydrateServer(useAppStore, LATEST_INITIAL_TARIFS);\n",
  "        if (SERVER_STORAGE) { window.location.assign('/connect/logout.php'); return; }\n",
  "attachServerStorage(useAppStore);\n\n",
  "      {SERVER_STORAGE && storageSaving && <p role=\"status\" className=\"bg-blue-50 p-3 text-center\">Enregistrement sur le serveur…</p>}\n",
  "      {SERVER_STORAGE && storageError && <div role=\"alert\" className=\"fixed inset-0 z-50 flex items-center justify-center bg-white/95 p-6\"><div className=\"max-w-xl\"><h1 className=\"text-xl font-bold\">Enregistrement interrompu</h1><p className=\"my-4\">{storageError}</p><p className=\"my-4\">Les dernières modifications peuvent ne pas être enregistrées. Copiez-les avant de recharger le dossier conservé sur le serveur.</p><button className=\"rounded bg-indigo-600 px-4 py-2 text-white\" onClick={() => window.location.reload()}>Recharger le dossier du serveur</button><a className=\"ml-4 underline\" href=\"/connect/logout.php\">Revenir à CONNECT</a></div></div>}\n",
]) {
  assert.ok(restored.includes(addition), 'Chaque ajout de persistance g est contrôlé explicitement');
  restored = restored.replace(addition, '');
}
restored = restored.replaceAll('persistLocal(', 'localStorage.setItem(')
  .replace(' const { isLoading, isAuthenticated, hydrate, storageSaving, storageError } = useAppStore();',
    ' const { isLoading, isAuthenticated, hydrate } = useAppStore();');
// Écart e autorisé le 14 octobre : documents liés au client et au bien.
const documentImport = "import DocumentsPanel from './documents/DocumentsPanel.jsx';\nimport './documents/documents.css';\n";
assert.ok(restored.includes(documentImport), 'Le module documentaire doit être raccordé');
restored = restored.replace(documentImport, '').replace('            <DocumentsPanel bien={bien} />\n', '');
const attachmentLabel = original.indexOf('<h2 className="text-xl font-semibold mb-4">Pièces Jointes</h2>');
const attachmentStart = original.lastIndexOf('                    <div className="bg-white p-6 rounded-xl shadow-sm border">', attachmentLabel);
const attachmentEnd = original.indexOf('                    </div>\n\n                </div>', attachmentLabel) + '                    </div>'.length;
const attachmentMarker = '                    {/* Documents du bien regroupés au-dessus du dossier travaux. */}';
assert.ok(restored.includes(attachmentMarker), 'La substitution documentaire doit rester explicite');
restored = restored.replace(attachmentMarker, original.slice(attachmentStart, attachmentEnd));
// Écart d autorisé par le responsable : correction ciblée de la page blanche PDF.
const pdfCorrection = `            const hasOverflowContent = () => {
                if (heightLeft <= 0) return false;
                // Un arrondi du canvas peut ajouter moins d'un pixel blanc à l'A4.
                if (heightLeft > imgWidth / canvasWidth) return true;
                const context = canvas.getContext('2d');
                if (!context) return true;
                const { data } = context.getImageData(0, canvasHeight - 1, canvasWidth, 1);
                for (let i = 0; i < data.length; i += 4) {
                    if (data[i + 3] && (data[i] < 255 || data[i + 1] < 255 || data[i + 2] < 255)) return true;
                }
                return false;
            };

`;
assert.ok(restored.includes(pdfCorrection), 'Le correctif PDF doit correspondre au seul bloc autorisé d');
restored = restored.replace(pdfCorrection, '').replace('while (hasOverflowContent()) {', 'while (heightLeft > 0) {');
restored = restored.replace("import { calculateDevis, calculateDevisForPdf } from './lib/chiffrage.js';\n", '');
restored = restored.replaceAll('avereo-passeport-immo-biens', 'avero-biens').replaceAll('avereo-passeport-immo-tarifs', 'avero-tarifs');
restored = restored.replaceAll('AVEREO – Passeport Immo', 'AVEREO');
const loader = original.slice(original.indexOf('// --- SCRIPT LOADER ---'), original.indexOf('// --- MOCK DATA & CONFIGURATION ---'));
restored = restored.replace('// --- MOCK DATA & CONFIGURATION ---', loader + '// --- MOCK DATA & CONFIGURATION ---');
const loading = original.match(/   loadScript\('https:[\s\S]*?\n    \}\);\n/)[0];
restored = restored.replace('useEffect(() => {\n    hydrate();', 'useEffect(() => {\n' + loading + '    hydrate();');
for (const [local, name, params] of [['devis', 'calculateDevis', 'bien, tarifs, priceTier'], ['devisForPdf', 'calculateDevisForPdf', 'bien, tarifs']]) {
  const definition = calculation.split(`export function ${name}(${params}) {\n`)[1].split('\n}\n')[0];
  const body = definition.split('\n').map(line => line ? `        ${line}` : '').join('\n');
  const needle = `    const ${local} = useMemo(() => ${name}(${params}), [${params}]);`;
  assert.ok(restored.includes(needle), `App doit utiliser le calcul ${name}`);
  restored = restored.replace(needle, `    const ${local} = useMemo(() => {\n${body}\n    }, [${params}]);`);
}
const normalize = text => text.split('\n').map(line => line.trim()).join('\n').trim();
const actual = normalize(restored);
const expected = normalize(original);
if (actual !== expected) {
  const a = actual.split('\n'); const b = expected.split('\n');
  const line = a.findIndex((value, index) => value !== b[index]);
  console.error('Écart de parité, ligne reconstruite', line + 1, { actuel: a.slice(line, line + 3), source: b.slice(line, line + 3) });
  process.exit(1);
}
console.log('Parité a/b/c + correctif PDF d + module documentaire e et persistance g + espace applicatif h vérifiée : chiffrage et autres comportements conservés.');
