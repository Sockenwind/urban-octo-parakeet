import { Game } from '../../src/game/game';
const g = new Game(5);
g.startFloor(1);
g.god = true;
let steps = 0;
let lastKills = 0;
let stuckSince = 0;
while (g.enemies.some((e) => e.alive && e.def.behavior !== 'shadow') && steps < 60 * 600) {
  let best = null as null | (typeof g.enemies)[number];
  let bd = Infinity;
  for (const e of g.enemies) {
    if (!e.alive) continue;
    const fd = g.flow.distAt(e.x, e.y);
        const d = Number.isFinite(fd) ? fd : 100 + Math.hypot(e.x - g.hero.x, e.y - g.hero.y);
    if (d < bd) { bd = d; best = e; }
  }
  if (best && (g.intent.kind !== 'attack' || g.intent.targetId !== best.id)) g.setIntent({ kind: 'attack', targetId: best.id, held: true });
  if (!best) break;
  g.step(1 / 60);
  steps++;
  if (g.stats.kills !== lastKills) { lastKills = g.stats.kills; stuckSince = steps; }
  if (steps - stuckSince === 600) {
    const h = g.hero;
    console.log('stuck at step', steps, 'hero', h.x.toFixed(1), h.y.toFixed(1), 'target', best.def.id, best.x.toFixed(1), best.y.toFixed(1), 'dist', bd, 'state', best.state, 'path', h.path.length, 'action', h.action?.kind, 'intent', g.intent.kind);
  }
}
const alive = g.enemies.filter((e) => e.alive && e.def.behavior !== 'shadow');
console.log('steps', steps, 'kills', g.stats.kills, 'alive', alive.length, 'level', g.hero.level, alive.slice(0,5).map((e) => `${e.def.id}@${e.x.toFixed(1)},${e.y.toFixed(1)} flow=${g.flow.distAt(e.x,e.y)}`).join(' | '));
