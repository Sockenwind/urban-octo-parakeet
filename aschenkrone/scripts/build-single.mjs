// Builds the whole game into ONE self-contained HTML file: dist-single/aschenkrone.html
// (all JavaScript and CSS inlined – handy for sharing, itch.io or sandboxed hosts).
import { build } from 'vite';
import { readFileSync, readdirSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const out = 'dist-single';
rmSync(out, { recursive: true, force: true });
await build({
  logLevel: 'error',
  build: {
    outDir: join(out, 'tmp'),
    emptyOutDir: true,
    cssCodeSplit: false,
    modulePreload: false,
    rollupOptions: { output: { codeSplitting: false } },
  },
});
const dir = join(out, 'tmp', 'assets');
const files = readdirSync(dir);
const js = files.filter((f) => f.endsWith('.js'));
const css = files.filter((f) => f.endsWith('.css'));
if (js.length !== 1) throw new Error(`expected exactly one JS bundle, got ${js.join(', ')}`);
// keep the HTML parser from ending the inline script early
const code = readFileSync(join(dir, js[0]), 'utf8').replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const style = css.map((f) => readFileSync(join(dir, f), 'utf8')).join('\n');
let html = readFileSync(join(out, 'tmp', 'index.html'), 'utf8');
html = html.replace(/<script type="module"[^>]*src="[^"]*"><\/script>\s*/, '');
html = html.replace(/<link rel="stylesheet"[^>]*>\s*/g, '');
html = html.replace('</head>', () => `  <style>\n${style}\n</style>\n  </head>`);
// a short description for hosts that index the page (the claude.ai artifact search reads this tag)
const about =
  'Aschenkrone ist ein Action-Rollenspiel im Browser: Ein Aschenritter steigt mit Laterne, Waffe und Schild durch verfluchte Salzminen und eine versunkene Kathedrale hinab, kämpft gegen Horden und Bosse, sammelt Beute und rüstet sich in einer Siedlung aus. ' +
  'Düstere Low-Poly-Grafik mit Glut und Kerzenlicht, isometrische Ansicht, Steuerung mit der Maus. Im Stil eines Hack-and-Slay-Dungeon-Crawlers.';
html = html.replace(/(<title>[^<]*<\/title>)/, (t) => `${t}\n    <meta name="claude:search" content="${about}">`);
// function replacements: the minified code contains `$&`-like sequences
html = html.replace('</body>', () => `  <script type="module">\n${code}\n</script>\n  </body>`);
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'aschenkrone.html'), html);
rmSync(join(out, 'tmp'), { recursive: true, force: true });
console.log(`✓ ${out}/aschenkrone.html (${(html.length / 1024).toFixed(0)} KB)`);
