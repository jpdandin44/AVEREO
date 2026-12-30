import { readFile, writeFile, unlink, mkdir } from 'node:fs/promises';
import { AVEREO_LOGO } from '../../../avereo-platform/shared/report-identity.js';
import { lightManual } from './light-manual.mjs';

const dist = new URL('../dist/', import.meta.url);
const file = name => new URL(name, dist);
const html = await readFile(file('light.html'), 'utf8');
const gate = await readFile(file('connect/gate.php'), 'utf8');
const code = "const AVEREO_GATE_APP = 'rapport';";
if (gate.split(code).length !== 2 || !html.includes('avereo-light')) throw new Error('Entrée Light absente.');
const sharedMenu = await readFile(new URL('../../../avereo-platform/shared/account-menu.js', import.meta.url));
if (!html.includes('src="/account-menu.js"') || !sharedMenu.equals(await readFile(file('account-menu.js')))) {
  throw new Error('Rapport Light exige le menu Mon compte commun dans le paquet.');
}
await mkdir(file('light/'), { recursive: true });
await writeFile(file('light/connect-gate.php'), gate.replace(code, "const AVEREO_GATE_APP = 'rapport-light';"));
await writeFile(file('light/avereo.png'), Buffer.from(AVEREO_LOGO.split(',')[1], 'base64'));
await writeFile(file('light/index.php'), "<?php require __DIR__ . '/guard.php'; ?>\n" + html);
await writeFile(file('light/manuel.php'), lightManual());
await unlink(file('light.html'));
