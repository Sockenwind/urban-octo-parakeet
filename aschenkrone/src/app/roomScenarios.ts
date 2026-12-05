import { floorDef, type RoomTheme } from '../data/floors';
import { generateFloor } from '../world/dungeonGen';
import type { Game } from '../game/game';
import { FLOOR } from '../world/tilemap';
import { clearLine } from '../world/pathfinding';
import type { Scenario } from './scenarios';

/**
 * Put the hero in the middle of the first room with `theme` (searching seeds from `seed`),
 * clear enemies nearby. Used for the room-theme screenshots.
 */
function themeRoom(g: Game, theme: RoomTheme): boolean {
  const L = g.layout;
  const r = L.rooms.find((room) => L.themes[room.id] === theme && room.w * room.h >= 70) ?? L.rooms.find((room) => L.themes[room.id] === theme);
  if (!r) return false;
  let best = { x: r.cx, y: r.cy };
  let bd = Infinity;
  for (let y = r.y; y < r.y + r.h; y++)
    for (let x = r.x; x < r.x + r.w; x++) {
      if (g.map.get(x, y) !== FLOOR) continue;
      const d = Math.hypot(x - r.cx, y - r.cy + 1);
      if (d < bd) {
        bd = d;
        best = { x, y };
      }
    }
  g.hero.x = g.hero.px = best.x + 0.5;
  g.hero.y = g.hero.py = best.y + 0.5;
  g.hero.facing = Math.PI * 1.25;
  for (const e of g.enemies)
    if (Math.hypot(e.x - g.hero.x, e.y - g.hero.y) < 12) {
      e.alive = false;
      e.deadT = 10; // already gone, no dissolve
    }
  g.fog.reveal(g.hero.x, g.hero.y, 12);
  return true;
}

/** First world seed whose floor `floor` has a good-sized room with `theme`. */
function seedWith(theme: RoomTheme, floor: number, from: number): number {
  for (let s = from; s < from + 60; s++) {
    const L = generateFloor(s, floorDef(floor));
    if (L.rooms.some((r) => L.themes[r.id] === theme && r.w * r.h >= 70)) return s;
  }
  return from;
}

export function roomShot(theme: RoomTheme, floor: number, from: number): Scenario {
  let seed = 0;
  return {
    get seed() {
      return (seed ||= seedWith(theme, floor, from));
    },
    floor,
    steps: 50,
    setup: ({ g }) => {
      g.god = true;
      themeRoom(g, theme);
      g.hero.glut = g.hero.stats.glutMax * 0.7;
    },
  };
}

/** Stand a few steps from the journal page of the floor, with a clear view of it. */
function nearPage(g: Game): void {
  const o = g.objects.find((x) => x.kind === 'page');
  if (!o) return;
  let best: { x: number; y: number } | null = null;
  let bd = Infinity;
  for (let dy = -4; dy <= 4; dy++)
    for (let dx = -4; dx <= 4; dx++) {
      const x = Math.floor(o.x) + dx;
      const y = Math.floor(o.y) + dy;
      const d = Math.hypot(dx, dy);
      if (g.map.get(x, y) !== FLOOR || !clearLine(g.map, x + 0.5, y + 0.5, o.x, o.y)) continue;
      // prefer ~2.5 m away, south-east of the page (the camera looks from there)
      const score = Math.abs(d - 2.5) - (dx + dy) * 0.15;
      if (d >= 1.5 && score < bd) {
        bd = score;
        best = { x: x + 0.5, y: y + 0.5 };
      }
    }
  if (!best) return;
  g.hero.x = g.hero.px = best.x;
  g.hero.y = g.hero.py = best.y;
  g.hero.facing = Math.atan2(o.x - best.x, o.y - best.y);
  for (const e of g.enemies) if (Math.hypot(e.x - o.x, e.y - o.y) < 12) {
    e.alive = false;
    e.deadT = 10;
  }
  g.fog.reveal(g.hero.x, g.hero.y, 10);
}

const pageShot: Scenario = {
  seed: 4,
  floor: 2,
  steps: 40,
  setup: ({ g, view }) => {
    g.god = true;
    nearPage(g);
    g.hero.glut = g.hero.stats.glutMax * 0.6;
    view.cam.desired = view.cam.distance = 11;
  },
};

export const ROOM_SCENARIOS: Record<string, Scenario> = {
  page: pageShot,
  'page-read': {
    ...pageShot,
    before: ({ ui }) => ui.readPage(2),
  },
  journal: {
    seed: 3,
    floor: 0,
    steps: 40,
    setup: ({ g }) => {
      g.progress.pages = [0, 1, 2, 4, 5, 3];
      g.progress.delivered = [0, 1];
      g.progress.maxFloor = 3;
      g.progress.quest = { index: 2, accepted: true, count: 5, ready: false };
    },
    before: ({ ui }) => ui.journal.showPage(4),
  },
  'room-storage': roomShot('storage', 1, 2),
  'room-camp': roomShot('camp', 2, 3),
  'room-carts': roomShot('carts', 1, 4),
  'room-chapel': roomShot('chapel', 3, 2),
  'room-grotto': roomShot('grotto', 4, 2),
  'room-pillars': roomShot('pillars', 5, 2),
  'room-ossuary': roomShot('ossuary', 5, 3),
  'room-collapsed': roomShot('collapsed', 6, 2),
};
