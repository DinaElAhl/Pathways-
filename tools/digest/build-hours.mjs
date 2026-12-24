// Makes Hours.gs (for the weekly email job) from the app's own counting rules in src/hours.js, so both count alike.
// Run after changing src/hours.js:  node tools/digest/build-hours.mjs
import fs from 'fs';
const here = new URL('.', import.meta.url).pathname, src = fs.readFileSync(here + '../../src/hours.js', 'utf8');
fs.writeFileSync(here + 'Hours.gs', '// Made from src/hours.js by tools/digest/build-hours.mjs. Do not edit here.\n' + src.replace(/^export /gm, ''));
console.log('Hours.gs written');
