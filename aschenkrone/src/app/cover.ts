import type { Game } from '../game/game';
import type { Cut } from './trailer';

// Cover stills for store pages (?film=cover&cut=<k>, e2e/render-cover.mjs): a screenshot scene at the moment its
// shot shows, closer, without HUD, the crown and the title above it. One frame each.

/** The ring holds back its blows: no red attack cones over the knight on a cover. */
function calm({ g }: { g: Game }): void {
  for (const e of g.enemies) if (!e.boss) e.cooldown = Math.max(e.cooldown, 0.5);
}

function cover(name: string, scene: string, zoom: number): Cut {
  return { name, scene, seconds: 1 / 30, pre: 0, sceneMoment: true, cover: true, zoom, fadeIn: 0, fadeOut: 0, drive: calm };
}

export const COVERS: Cut[] = [
  // the flame whirl in a ring of ash walkers
  cover('whirl', 'skills', 13.5),
  // the ember nova bursting through a crowd
  cover('nova', 'nova', 14),
];
