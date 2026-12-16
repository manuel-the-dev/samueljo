// Setzt vor jedem Push eine neue Versionsnummer in index.html, ui.js und ai.js.
// So lädt der Browser nach einem Update nie alte und neue Dateien gemischt.
// Aufruf: node scripts/neue-version.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const d = new Date(), z = n => String(n).padStart(2, '0');
const V = `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}${z(d.getHours())}${z(d.getMinutes())}`;
const root = new URL('..', import.meta.url);
for (const f of ['index.html', 'ui.js', 'ai.js']) {
  const p = new URL(f, root);
  const t = readFileSync(p, 'utf8')
    .replace(/\?v=\d+/g, '?v=' + V)
    .replace(/<meta name="build" content="\d+">/, `<meta name="build" content="${V}">`)
    .replace(/const BUILD = '\d+';/, `const BUILD = '${V}';`);
  writeFileSync(p, t);
}
console.log('Version', V);
