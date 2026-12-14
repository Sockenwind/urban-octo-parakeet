import { shaftFloor } from '../data/shafts';
import type { Game } from '../game/game';
import { recordRun, runId, type BoardEntry } from '../game/leaderboard';
import { startShaftRun } from '../game/shafts';
import { buildLeaderboard } from '../ui/leaderboard';
import { T } from '../i18n/de';
import { HubFlow } from './hubFlow';
import { hubSpot, ring, type Scenario } from './scenarios';

// Screenshot scenes of the Glutschächte (V12): a floor deep in a run with its modifiers, the lift in the settlement,
// the leaderboard.

/** A knight who broke the crown. */
function broken(g: Game): void {
  g.progress.maxFloor = 16;
  g.progress.kingKilled = true;
  g.progress.ending = 'broken';
}

/** The most open walkable spot far from the start (the shafts mix mines, cathedral and caves). */
function openSpot(g: Game): void {
  const L = g.layout;
  const m = g.map;
  let best = -1;
  let bx = L.start.x;
  let by = L.start.y;
  for (let y = 5; y < m.h - 5; y += 2)
    for (let x = 5; x < m.w - 5; x += 2) {
      if (!m.walkable(x, y) || Math.hypot(x - L.start.x, y - L.start.y) < 16 || L.braziers.some((b) => Math.hypot(b.x - x, b.y - y) < 8)) continue;
      let n = 0;
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (m.walkable(x + dx, y + dy)) n++;
      if (n > best) {
        best = n;
        bx = x;
        by = y;
      }
    }
  g.hero.x = g.hero.px = bx + 0.5;
  g.hero.y = g.hero.py = by + 0.5;
  for (const e of g.enemies) if (Math.hypot(e.x - g.hero.x, e.y - g.hero.y) < 5) e.alive = false;
}

/** A board with a few past runs and the current one. */
function sampleBoard(g: Game): BoardEntry[] {
  const day = Date.UTC(2026, 11, 14, 12);
  let b: BoardEntry[] = [];
  const runs: [number, number, number, number][] = [
    [1, 6, 1420, 33],
    [2, 9, 2610, 36],
    [3, 9, 2240, 37],
    [4, 4, 980, 37],
    [5, 12, 4105, 40],
  ];
  for (const [run, depth, time, level] of runs) b = recordRun(b, { id: runId(g.seed, run), depth, time, level, date: day - (6 - run) * 86400000 });
  return b;
}

export const SHAFT_SCENARIOS: Record<string, Scenario> = {
  /** Glutschacht 8 of a run: three modifiers, the clock and the arrival lines. */
  shaft: {
    seed: 5,
    floor: 0,
    level: 36,
    steps: 40,
    setup: ({ g }) => {
      broken(g);
      g.god = true;
      startShaftRun(g);
      g.progress.shaft.depth = 7;
      g.progress.shaft.clock = 1934;
      g.startFloor(shaftFloor(8));
      openSpot(g);
      g.hero.glut = 70;
      ring(g, ['aschling', 'wachsgeweihter', 'leerenwandler'], 4.5, 39);
    },
  },
  /** The lift in the settlement after the broken crown: down the shafts, the leaderboard, the acts' floors one step in. */
  'shaft-lift': {
    seed: 3,
    floor: 0,
    level: 36,
    steps: 60,
    setup: ({ g, ui }) => {
      broken(g);
      hubSpot(g, 3.5, -5.5, Math.PI * 0.9);
      new HubFlow(ui, { travel: () => undefined, showBoard: () => undefined }).bind(g);
      g.bus.emit('liftUse', { hub: true });
    },
  },
  /** The leaderboard over the settlement (as from the lift). */
  'shaft-board': {
    seed: 3,
    floor: 0,
    level: 36,
    steps: 30,
    setup: ({ g, ui }) => {
      broken(g);
      g.progress.shaft.run = 6;
      hubSpot(g, 3.5, -5.5, Math.PI * 0.9);
      const board = recordRun(sampleBoard(g), { id: runId(g.seed, 6), depth: 9, time: 2475, level: 38, date: Date.UTC(2026, 11, 14, 18) });
      ui.screens.pause(buildLeaderboard(board, runId(g.seed, 6), () => undefined), T.shafts.leaderboard.title);
    },
    // the window fades in on the next frames
    after: () => new Promise((r) => setTimeout(r, 900)),
  },
};
