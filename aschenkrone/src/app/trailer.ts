import type { MusicMood } from '../audio/music';
import type { Game } from '../game/game';
import type { SkillId } from '../data/skills';
import { dropItem } from '../game/lootSystem';
import { generateItem } from '../items/itemGen';
import type { Rarity } from '../items/types';
import { Rng } from '../core/rng';
import { T } from '../i18n';
import { hubSpot, nearestEnemy, type ShotCtx } from './scenarios';

// The 15-second gameplay trailer (?film=trailer, e2e/render-trailer.mjs): five fights and the title over the fire.
// Each cut starts from a screenshot scene (seed, floor, level, setup, tick) and plays on with an autopilot.

export const FPS = 30;
/** one sim step; two per video frame */
export const STEP = 1 / 60;

export interface Cut {
  name: string;
  /** screenshot scene the cut starts from (src/app/scenarios.ts) */
  scene: string;
  seconds: number;
  /** sim steps before recording starts, so the fight is already moving */
  pre: number;
  setup?: (c: ShotCtx) => void;
  /** autopilot, every step after the scene's tick; `t` is the time since recording started (negative before) */
  drive?: (c: ShotCtx, t: number) => void;
  caption?: { text: () => string; from: number; to: number };
  /** the title card: no HUD, title and tagline over the scene */
  card?: boolean;
  /** a cover still (src/app/cover.ts): no HUD, crown and title above the scene */
  cover?: boolean;
  /** after the pre-roll, play on until the scene's own `until` (the moment its screenshot shows) */
  sceneMoment?: boolean;
  /** camera distance (default 20, closest 15) */
  zoom?: number;
  /** frames of the fade from and to black */
  fadeIn?: number;
  fadeOut?: number;
  /** extra sounds, at seconds into the cut */
  cues?: { t: number; name: string; gain: number; pitch: number }[];
}

/** The music under the fights (the boss drums), faded out over the title card. */
export const TRAILER_MOOD: MusicMood = { place: 'boss', tension: 1, dark: false };

/** Attack whatever is nearest (or the boss), held like a mouse button. */
function fight(g: Game, boss = false): void {
  const i = g.intent;
  if (i.kind === 'attack' && g.enemyById(i.targetId)?.alive) return;
  const e = boss ? g.enemyById(g.bossId) : nearestEnemy(g);
  if (e?.alive) g.setIntent({ kind: 'attack', targetId: e.id, held: true });
}

/** Cast a skill once when the time passes `at` (in steps of STEP). */
function castAt(g: Game, t: number, at: number, id: SkillId, toEnemy = false): void {
  if (t < at || t >= at + STEP) return;
  const e = nearestEnemy(g);
  if (toEnemy && e) g.queueSkill(id, e.x, e.y, e.id);
  else g.queueSkill(id, g.hero.x + 1, g.hero.y, 0);
}

export const TRAILER: Cut[] = [
  {
    // the mines: a ring of ash walkers, the flame whirl, the loot of the fallen
    name: 'mines',
    scene: 'skills',
    seconds: 2.5,
    pre: 10,
    fadeIn: 9,
    setup: ({ ui }) => {
      ui.showAllLabels = true;
    },
    drive: ({ g }, t) => {
      fight(g);
      castAt(g, t, 0.45, 'flammenwirbel');
      if (t >= 1.3 && t < 1.3 + STEP) {
        const rng = new Rng(9);
        const rs: Rarity[] = ['unique', 'rare', 'magic', 'rare'];
        rs.forEach((r, i) => dropItem(g, generateItem(rng, 5, { rarity: r }), g.hero.x + Math.sin(i * 1.7) * 1.8, g.hero.y + Math.cos(i * 1.7) * 1.8));
      }
    },
    caption: { text: () => T.trailer.descend, from: 0.15, to: 2.3 },
  },
  {
    // every spell costs light: the ember nova empties the lantern and the dark closes in
    name: 'lantern',
    scene: 'nova',
    seconds: 2.5,
    pre: 6,
    drive: ({ g }, t) => {
      fight(g);
      castAt(g, t, 0.3, 'glutnova');
    },
    caption: { text: () => T.trailer.lantern, from: 0.8, to: 2.5 },
  },
  {
    // the sunken cathedral: wax, glass and bells; a shield charge and a whirl
    name: 'cathedral',
    scene: 'cathedral',
    seconds: 2.5,
    pre: 40,
    drive: ({ g }, t) => {
      fight(g);
      castAt(g, t, 0.2, 'schildsturm', true);
      castAt(g, t, 1.3, 'flammenwirbel');
    },
  },
  {
    // the wax saint in her second phase: the braziers go out, she strikes
    name: 'saint',
    scene: 'saint',
    seconds: 2.2,
    pre: 34,
    drive: ({ g }, t) => {
      fight(g, true);
      castAt(g, t, 1.4, 'flammenwirbel');
    },
  },
  {
    // the extinct king by a primed brazier
    name: 'extinct',
    scene: 'extinct',
    seconds: 2.3,
    pre: 10,
    fadeOut: 4,
    drive: ({ g }, t) => {
      fight(g, true);
      castAt(g, t, 0.9, 'flammenwirbel');
    },
  },
  {
    // the title over the settlement's fire, the camera drifting closer
    name: 'title',
    scene: 'hub',
    seconds: 3,
    pre: 60,
    card: true,
    fadeIn: 4,
    fadeOut: 20,
    setup: ({ g }) => hubSpot(g, 1.2, 0.2, Math.PI * 1.05),
    drive: ({ view }, t) => {
      view.cam.desired = view.cam.distance = 19 - Math.max(0, t) * 0.9;
    },
    cues: [{ t: 0.05, name: 'peal', gain: 1, pitch: 0.6 }],
  },
];

/** Frames of a cut. */
export function cutFrames(c: Cut): number {
  return Math.round(c.seconds * FPS);
}
