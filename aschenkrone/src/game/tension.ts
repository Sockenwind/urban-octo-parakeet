import { TENSION } from '../data/music';
import { actOf } from '../data/floors';
import type { MusicPlace } from '../data/music';
import type { Game } from './game';

/** Where the music is: the settlement, an act's floors, or the awake boss (the Extinguished has his own). */
export function musicPlace(g: Game): MusicPlace {
  if (g.inHub) return 'hub';
  const act = actOf(g.floor);
  if (g.enemies.some((e) => e.alive && e.boss?.awake)) return act === 3 ? 'king' : 'boss';
  return act === 3 ? 'core' : act === 2 ? 'cathedral' : 'mine';
}

/**
 * How hard the hero is pressed right now (0..1) – the drum layer follows it.
 * Enemies near the hero that hunt him count, elites double; idle ones and the dead don't.
 */
export function tension(g: Game): number {
  if (g.inHub || g.hero.dead || g.mode !== 'play') return 0;
  const h = g.hero;
  const r2 = TENSION.radius * TENSION.radius;
  let n = 0;
  for (const e of g.enemies) {
    if (!e.alive || e.state === 'idle') continue;
    if (e.boss) {
      if (e.boss.awake) return 1;
      continue;
    }
    const dx = e.x - h.x;
    const dy = e.y - h.y;
    if (dx * dx + dy * dy > r2) continue;
    n += e.elite ? TENSION.eliteWeight : 1;
  }
  return Math.min(1, n / TENSION.full);
}
