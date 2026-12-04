import { FLOORS } from '../../src/data/floors';
import { generateFloor } from '../../src/world/dungeonGen';
const counts: Record<string, number> = {};
let pillars = 0;
for (let seed = 1; seed <= 30; seed++)
  for (const def of FLOORS) {
    const L = generateFloor(seed, def);
    L.themes.forEach((t) => (counts[t] = (counts[t] ?? 0) + 1));
    pillars += L.pillars.length;
    if (seed === 2 && def.index === 5) console.log('floor5 seed2 themes', L.themes.join(','), 'pillars', L.pillars.length, L.rooms.filter((_r, i) => L.themes[i] === "pillars").map((r) => `${r.w}x${r.h}@${r.x},${r.y} cave=${r.cave}`).join(' '));
  }
console.log(counts, 'pillars total', pillars);
