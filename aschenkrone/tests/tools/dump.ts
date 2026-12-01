declare const process: { argv: string[] };
import { FLOORS } from '../../src/data/floors';
import { generateFloor } from '../../src/world/dungeonGen';
const seed = Number(process.argv[2] ?? 1);
const fi = Number(process.argv[3] ?? 1);
const L = generateFloor(seed, FLOORS[fi - 1]);
const m = L.map;
const rows: string[] = [];
for (let y = 0; y < m.h; y++) {
  let s = '';
  for (let x = 0; x < m.w; x++) {
    const v = m.get(x, y);
    let c = v === 0 ? '#' : v === 2 ? 'B' : '.';
    if (Math.floor(L.start.x) === x && Math.floor(L.start.y) === y) c = 'S';
    if (L.exit && Math.floor(L.exit.x) === x && Math.floor(L.exit.y) === y) c = 'E';
    if (L.packs.some((p) => Math.floor(p.x) === x && Math.floor(p.y) === y)) c = 'p';
    if (L.packs.some((p) => p.elite && Math.floor(p.x) === x && Math.floor(p.y) === y)) c = 'P';
    if (L.chests.some((p) => Math.floor(p.x) === x && Math.floor(p.y) === y)) c = 'C';
    if (L.braziers.some((p) => Math.floor(p.x) === x && Math.floor(p.y) === y)) c = 'o';
    if (L.bossSpawn && Math.floor(L.bossSpawn.x) === x && Math.floor(L.bossSpawn.y) === y) c = 'V';
    s += c;
  }
  rows.push(s);
}
console.log(rows.join('\n'));
const enemies = L.packs.reduce((n, p) => n + p.members.length, 0);
console.log(`walkable=${m.countWalkable()} packs=${L.packs.length} enemies=${enemies} braziers=${L.braziers.length} chests=${L.chests.length} decor=${L.decor.length} rooms=${L.rooms.length} caves=${L.rooms.filter((r) => r.cave).length}`);
