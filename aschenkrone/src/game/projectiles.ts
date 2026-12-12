import { dist } from '../core/math';
import { clearLine } from '../world/pathfinding';
import type { Game } from './game';
import { damageEnemy, hurtHero } from './combat';
import { heroShotHits } from './weaverActions';

/** Is (x, y) in a pool of the wax saint's wax? */
export function inWax(g: Game, x: number, y: number): boolean {
  for (const z of g.hazards) if (z.kind === 'wax' && dist(z.x, z.y, x, y) < z.r) return true;
  return false;
}

export function updateProjectiles(g: Game, dt: number): void {
  const h = g.hero;
  for (const p of g.projectiles) {
    if (!p.alive) continue;
    p.ttl -= dt;
    const ox = p.x;
    const oy = p.y;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (!g.map.walkableAt(p.x, p.y)) {
      if (p.bounces > 0) {
        // glance off: flip the velocity along the axis that ran into the wall
        p.bounces--;
        const hitX = !g.map.walkableAt(p.x, oy);
        const hitY = !g.map.walkableAt(ox, p.y);
        if (hitX || !hitY) p.vx = -p.vx;
        if (hitY || !hitX) p.vy = -p.vy;
        p.x = ox;
        p.y = oy;
        p.ttl = Math.max(p.ttl, 0.8);
        g.bus.emit('projectileBounce', { x: ox, y: oy });
        continue;
      }
      p.alive = false;
      g.bus.emit('projectileHit', { x: ox, y: oy, wall: true, kind: p.kind });
      continue;
    }
    if (p.hero) {
      // the weaver's needles and shots a prism threw back: the first enemy they reach (Durchschlag: and on)
      let hit = false;
      for (const e of g.enemies) {
        if (!e.alive || e.state === 'spawn' || e.id === p.lastHit || dist(p.x, p.y, e.x, e.y) > p.radius + e.def.radius) continue;
        hit = true;
        if (heroShotHits(g, p, e)) {
          g.bus.emit('projectileHit', { x: p.x, y: p.y, wall: false, kind: p.kind });
          if (p.pierce) {
            p.pierce--;
            p.lastHit = e.id;
            hit = false;
          } else p.alive = false;
        }
        break;
      }
      if (hit) continue;
    } else if (!h.dead && dist(p.x, p.y, h.x, h.y) < p.radius + h.radius) {
      p.alive = false;
      hurtHero(g, p.dmg, p.level, p.x, p.y);
      g.bus.emit('projectileHit', { x: p.x, y: p.y, wall: false, kind: p.kind });
      continue;
    }
    if (p.ttl <= 0) {
      p.alive = false;
      g.bus.emit('projectileHit', { x: p.x, y: p.y, wall: true, kind: p.kind });
    }
  }
  if (g.projectiles.length > 30) g.projectiles = g.projectiles.filter((p) => p.alive);

  for (const z of g.hazards) {
    z.ttl -= dt;
    z.tick -= dt;
    if (z.tick > 0) continue;
    z.tick = 0.5;
    if (z.faction === 'enemy') {
      if (!h.dead && dist(z.x, z.y, h.x, h.y) < z.r + h.radius * 0.5) hurtHero(g, z.dps * 0.5, z.level, z.x, z.y, true);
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
