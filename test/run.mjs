// Ajaa jokaisen test/*.test.mjs-tiedoston omassa prosessissaan ja
// kokoaa tulokset. Kaytto: npm test
import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const files = fs.readdirSync(dir).filter(f => f.endsWith('.test.mjs')).sort();
if (!files.length) { console.error('Ei testitiedostoja.'); process.exit(1); }

let failed = 0;
for (const f of files) {
    console.log('\n=== ' + f + ' ===');
    const r = spawnSync(process.execPath, [path.join(dir, f)], { stdio: 'inherit' });
    if (r.status !== 0) { failed++; }
}
console.log('\n' + (failed
    ? failed + '/' + files.length + ' testitiedostoa kaatui'
    : files.length + '/' + files.length + ' testitiedostoa lapi'));
process.exit(failed ? 1 : 0);
