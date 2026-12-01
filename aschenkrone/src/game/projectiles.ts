import { dist } from '../core/math';
import { clearLine } from '../world/pathfinding';
import type { Game } from './game';
import { damageEnemy, hurtHero } from './combat';

export function updateProjectiles(g: Game, dt: number): void {
  const h = g.hero;
  for (const p of g.projectiles) {
    if (!p.alive) continue;
    p.ttl -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (!g.map.walkableAt(p.x, p.y)) {
      p.alive = false;
      g.bus.emit('projectileHit', { x: p.x - p.vx * dt, y: p.y - p.vy * dt, wall: true });
      continue;
    }
    if (!h.dead && dist(p.x, p.y, h.x, h.y) < p.radius + h.radius) {
      p.alive = false;
      hurtHero(g, p.dmg, p.level, p.x, p.y);
      g.bus.emit('projectileHit', { x: p.x, y: p.y, wall: false });
      continue;
    }
    if (p.ttl <= 0) {
      p.alive = false;
      g.bus.emit('projectileHit', { x: p.x, y: p.y, wall: true });
    }
  }
  if (g.projectiles.length > 30) g.projectiles = g.projectiles.filter((p) => p.alive);

  for (const z of g.hazards) {
    z.ttl -= dt;
    z.tick -= dt;
    if (z.tick > 0) continue;
    z.tick = 0.5;
    if (z.faction === 'enemy') {
      if (!h.dead && dist(z.x, z.y, h.x, h.y) < z.r + h.radius * 0.5) hurtHero(g, z.dps * 0.5, z.level, z.x, z.y);
    } else {
      for (const e of g.enemies) {
        if (!e.alive || dist(z.x, z.y, e.x, e.y) > z.r + e.def.radius) continue;
        if (!clearLine(g.map, z.x, z.y, e.x, e.y, 0)) continue;
        damageEnemy(g, e, Math.max(1, Math.round(z.dps * 0.5)), false, { direct: false, fire: true, fx: 'fire' });
      }
    }
  }
  if (g.hazards.length) g.hazards = g.hazards.filter((z) => z.ttl > 0);

  for (const t of g.telegraphs) t.t += dt;
  if (g.telegraphs.length) g.telegraphs = g.telegraphs.filter((t) => t.t < t.dur + 0.15);
}
