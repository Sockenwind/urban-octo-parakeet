import { floorDef, type RoomTheme } from '../data/floors';
import { generateFloor } from '../world/dungeonGen';
import type { Game } from '../game/game';
import { FLOOR } from '../world/tilemap';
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

function roomShot(theme: RoomTheme, floor: number, from: number): Scenario {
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

export const ROOM_SCENARIOS: Record<string, Scenario> = {
  'room-storage': roomShot('storage', 1, 2),
  'room-camp': roomShot('camp', 2, 3),
  'room-carts': roomShot('carts', 1, 4),
  'room-chapel': roomShot('chapel', 3, 2),
  'room-grotto': roomShot('grotto', 4, 2),
  'room-pillars': roomShot('pillars', 5, 2),
  'room-ossuary': roomShot('ossuary', 5, 3),
  'room-collapsed': roomShot('collapsed', 6, 2),
};
