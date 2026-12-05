import { SAINT } from '../data/enemies';
import { roomShot } from './roomScenarios';
import { farRoom, ring, type Scenario } from './scenarios';

// Screenshot scenes of the sunken sun cathedral (act 2): its room themes, a fight and the wax saint.

export const CATHEDRAL_SCENARIOS: Record<string, Scenario> = {
  'room-nave': roomShot('nave', 9, 2),
  'room-pews': roomShot('pews', 8, 2),
  'room-tombs': roomShot('tombs', 11, 2),
  'room-glass': roomShot('glass', 10, 2),
  'room-wax': roomShot('wax', 12, 2),
  cathedral: {
    seed: 2,
    floor: 9,
    level: 14,
    steps: 60,
    setup: ({ g }) => {
      g.god = true;
      farRoom(g);
      g.hero.glut = g.hero.stats.glutMax * 0.7;
      ring(g, ['wachsgeweihter', 'glasengel', 'glockentraeger', 'wachsgeweihter', 'glasengel'], 5, 14);
      g.fog.reveal(g.hero.x, g.hero.y, 12);
    },
    tick: ({ g }, i) => {
      if (i === 20) g.setIntent({ kind: 'attack', targetId: g.enemies.find((e) => e.alive && e.def.id === 'wachsgeweihter')?.id ?? 0, held: true });
    },
  },
  saint: {
    seed: 1,
    floor: 12,
    level: 16,
    steps: 40,
    setup: ({ g }) => {
      g.god = true;
      const a = g.layout.arena!;
      for (const e of g.enemies) if (!e.boss) e.alive = false;
      g.hero.x = g.hero.px = a.cx + 0.5;
      g.hero.y = g.hero.py = a.y + a.h - 3.5;
      g.hero.glut = 70;
      const b = g.enemyById(g.bossId)!;
      b.x = b.px = a.cx + 0.5;
      b.y = b.py = a.y + a.h - 8;
    },
    tick: ({ g }, i) => {
      const b = g.enemyById(g.bossId)!;
      // into phase 2: the braziers go out and the wax starts to creep
      if (i === 12) b.hp = b.maxHp * (SAINT.phase2 - 0.02);
      if (i === 30) {
        const arena = g.objects.filter((o) => o.arena);
        arena[0].active = true;
        arena[0].t = 1;
      }
      if (i > 30 && b.phase === 'none') b.cooldown = 0;
    },
    until: ({ g }) => g.telegraphs.some((t) => t.ownerId === g.bossId && t.t / t.dur > 0.55),
  },
};
