#!/usr/bin/env node
/* =====================================================================
 * build.js — erzeugt eine einzige, eigenständige HTML-Datei
 *   node bfrpg8bit/build.js  →  bfrpg8bit/dist/basic-fantasy-8bit.html
 * Alle <script src="js/…"> aus index.html werden inline eingefügt.
 * ===================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');

const root = __dirname;
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
let count = 0;
const out = html.replace(/<script src="([^"]+)"><\/script>/g, (m, src) => {
  const code = fs.readFileSync(path.join(root, src), 'utf8').replace(/<\/script/gi, '<\\/script');
  count++;
  return `<script>/* ${src} */\n${code}\n</script>`;
});
const dist = path.join(root, 'dist');
fs.mkdirSync(dist, { recursive: true });
const file = path.join(dist, 'basic-fantasy-8bit.html');
fs.writeFileSync(file, out);
console.log(`${count} Skripte eingebettet → ${path.relative(process.cwd(), file)} (${Math.round(out.length / 1024)} KB)`);
