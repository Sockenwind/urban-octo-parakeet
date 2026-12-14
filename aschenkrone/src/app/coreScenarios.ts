import { roomShot } from './roomScenarios';
import { farRoom, type Scenario } from './scenarios';

// Screenshot scenes of the core (act 3): its room themes and a walk through the dark.

export const CORE_SCENARIOS: Record<string, Scenario> = {
  'room-obsidian': roomShot('obsidian', 13, 2),
  'room-embers': roomShot('embers', 15, 2),
  'room-ashfall': roomShot('ashfall', 14, 2),
  'room-fallen': roomShot('fallen', 15, 2),
  core: {
    seed: 3,
    floor: 13,
    level: 18,
    steps: 70,
    setup: ({ g }) => {
      g.god = true;
      farRoom(g);
      for (const e of g.enemies) if (Math.hypot(e.x - g.hero.x, e.y - g.hero.y) < 14) e.alive = false;
      g.hero.glut = g.hero.stats.glutMax * 0.6;
      g.fog.reveal(g.hero.x, g.hero.y, 12);
    },
  },
};
