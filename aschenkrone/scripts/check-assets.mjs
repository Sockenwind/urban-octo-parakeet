// Verifies the "no external assets" rule:
//  - no image/audio/model/font files in src/, public/ or dist/
//  - no external URLs (http/https) in the built bundle, except XML namespace URIs used by the DOM API
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const FORBIDDEN = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.avif', '.bmp', '.ico', '.svg', '.ktx2', '.basis', '.hdr', '.exr',
  '.mp3', '.ogg', '.wav', '.flac', '.m4a', '.aac', '.opus', '.webm', '.mp4',
  '.glb', '.gltf', '.obj', '.fbx', '.dae', '.3ds', '.stl', '.ply', '.vox', '.bin',
  '.ttf', '.otf', '.woff', '.woff2', '.eot',
]);
const ALLOWED_URL = [/^https?:\/\/www\.w3\.org\//];

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

let problems = 0;
for (const dir of ['src', 'public', 'dist']) {
  for (const f of walk(dir)) {
    if (FORBIDDEN.has(extname(f).toLowerCase())) {
      console.log(`✗ asset file not allowed: ${f}`);
      problems++;
    }
  }
}
if (!existsSync('dist')) {
  console.log('! dist/ missing – run `npm run build` first to check the bundle for URLs');
  problems++;
} else {
  for (const f of walk('dist')) {
    if (!/\.(js|css|html)$/.test(f)) continue;
    const text = readFileSync(f, 'utf8');
    const urls = text.match(/https?:\/\/[^\s"'`)<>]+/g) ?? [];
    for (const u of new Set(urls)) {
      if (ALLOWED_URL.some((r) => r.test(u))) continue;
      console.log(`✗ external URL in ${f}: ${u}`);
      problems++;
    }
  }
}
if (problems) {
  console.log(`\n${problems} problem(s) found.`);
  process.exit(1);
}
console.log('✓ no asset files, no external URLs – everything is generated in code.');
