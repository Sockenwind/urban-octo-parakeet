import { FLOORS } from '../../src/data/floors';
import { generateFloor } from '../../src/world/dungeonGen';
for (let seed = 1; seed <= 200; seed++) {
  const def = FLOORS[seed % FLOORS.length];
  const L = generateFloor(seed, def);
  if (L.exit) {
    const d = Math.hypot(L.exit.x - L.start.x, L.exit.y - L.start.y);
    if (d <= 12) console.log('seed', seed, 'floor', def.index, 'dist', d.toFixed(1), 'pathdist', L.dist[L.map.idx(Math.floor(L.exit.x), Math.floor(L.exit.y))]);
  }
}
