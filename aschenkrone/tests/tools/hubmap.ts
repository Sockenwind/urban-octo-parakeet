// Print the hub tile map as ASCII (npm run build --ssr … see package.json "sim" for the pattern).
import { generateHub, hubToWorld } from '../../src/world/hubMap';
import { BLOCK, FLOOR } from '../../src/world/tilemap';

const L = generateHub();
const m = L.map;
const marks = new Map<number, string>();
const put = (x: number, z: number, c: string) => {
  const w = hubToWorld(x, z);
  marks.set(Math.floor(w.y) * m.w + Math.floor(w.x), c);
};
const p = L.hub!;
for (const n of p.npcs) put(n.x, n.z, n.id[0].toUpperCase());
put(p.fire.x, p.fire.z, 'F');
put(p.lift.x, p.lift.z, 'L');
put(1.5, 5.5, '@');
for (const h of p.houses) put(h.x, h.z, 'H');
for (const q of p.posts) put(q.x, q.z, '|');
for (const f of p.folk) put(f.x, f.z, 'v');
for (let y = 0; y < m.h; y++) {
  let row = '';
  for (let x = 0; x < m.w; x++) {
    const mk = marks.get(y * m.w + x);
    const t = m.get(x, y);
    row += mk ?? (t === FLOOR ? '.' : t === BLOCK ? '#' : ' ');
  }
  if (row.trim()) console.log(String(y).padStart(2) + ' ' + row);
}
console.log('houses', p.houses.map((h) => `(${h.x.toFixed(1)},${h.z.toFixed(1)})`).join(' '));
console.log('folk', p.folk.length, 'walkable', m.countWalkable());
