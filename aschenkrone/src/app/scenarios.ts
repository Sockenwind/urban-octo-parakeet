import type { Game } from '../game/game';
import type { GameView } from '../render/gameView';

export interface ShotCtx {
  g: Game;
  view: GameView;
  ui: unknown;
}

export interface Scenario {
  seed?: number;
  floor?: number;
  steps?: number;
  setup?: (c: ShotCtx) => void;
  tick?: (c: ShotCtx, i: number) => void;
  before?: (c: ShotCtx) => void;
  ui?: (c: ShotCtx) => Promise<unknown>;
  after?: (c: ShotCtx) => Promise<void>;
}

export const SCENARIOS: Record<string, Scenario> = {
  cutaway: {
    seed: 1,
    floor: 1,
    steps: 60,
    setup: ({ g }) => {
      // walk to the south-east wall of the start room so walls are between hero and camera
      const L = g.layout;
      const r = L.rooms[L.startRoom];
      g.hero.x = g.hero.px = r.x + r.w - 1.2;
      g.hero.y = g.hero.py = r.y + r.h - 1.2;
    },
  },
  dungeon: {
    seed: 1,
    floor: 1,
    steps: 40,
    setup: ({ g }) => {
      const h = g.hero;
      h.facing = Math.PI * 1.25;
    },
  },
};
