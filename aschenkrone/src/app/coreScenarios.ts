import type { EnemyTypeId } from '../data/enemies';
import { damageEnemy, killEnemy } from '../game/combat';
import type { Game } from '../game/game';
import { roomShot } from './roomScenarios';
import { farRoom, type Scenario } from './scenarios';

function foe(g: Game, type: EnemyTypeId, dx: number, dy: number) {
  const h = g.hero;
  const p = g.findSpawnPos(h.x + dx, h.y + dy, 0, 1.2, 0.5);
  if (!p) return null;
  const e = g.spawnEnemy(type, p.x, p.y, 18);
  e.state = 'chase';
  e.facing = Math.atan2(h.x - p.x, h.y - p.y);
  return e;
}

/** Put the hero on the most open floor far from the start and its brazier: the caves' chambers are irregular. */
function openFloor(g: Game): void {
  const L = g.layout;
  const m = g.map;
  let best = -1;
  let bx = L.start.x;
  let by = L.start.y;
  for (let y = 5; y < m.h - 5; y++)
    for (let x = 5; x < m.w - 5; x++) {
      if (!m.walkable(x, y) || Math.hypot(x - L.start.x, y - L.start.y) < 18 || L.braziers.some((b) => Math.hypot(b.x - x, b.y - y) < 10)) continue;
      let n = 0;
      for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) if (m.walkable(x + dx, y + dy)) n++;
      if (n > best) {
        best = n;
        bx = x;
        by = y;
      }
    }
  g.hero.x = g.hero.px = bx + 0.5;
  g.hero.y = g.hero.py = by + 0.5;
}


// Screenshot scenes of the core (act 3): its room themes and a walk through the dark.

/** Floor 16: the knight by the first arena brazier, Der Erloschene beside it, nobody else. */
function extinctBase(): Scenario {
  return {
    seed: 1,
    floor: 16,
    level: 32,
    steps: 20,
    setup: ({ g }) => {
      g.god = true;
      g.enemies = g.enemies.filter((e) => e.boss);
      const a = g.layout.arena!;
      const o = g.objects.find((q) => q.kind === 'brazier' && q.arena)!;
      const dx = a.x + a.w / 2 - o.x;
      const dy = a.y + a.h / 2 - o.y;
      const l = Math.hypot(dx, dy) || 1;
      const [ux, uy] = [dx / l, dy / l];
      g.hero.x = g.hero.px = o.x + ux * 1.8;
      g.hero.y = g.hero.py = o.y + uy * 1.8;
      g.hero.glut = 60;
      const b = g.enemyById(g.bossId)!;
      const p = g.findSpawnPos(o.x + ux * 1.6 - uy * 2.8, o.y + uy * 1.6 + ux * 2.8, 0, 1.2, b.def.radius) ?? { x: o.x + ux * 3.2, y: o.y + uy * 3.2 };
      b.x = b.px = p.x;
      b.y = b.py = p.y;
      g.fog.reveal(g.hero.x, g.hero.y, 14);
    },
  };
}

export const CORE_SCENARIOS: Record<string, Scenario> = {
  'room-obsidian': roomShot('obsidian', 13, 2),
  'room-embers': roomShot('embers', 15, 2),
  'room-ashfall': roomShot('ashfall', 14, 2),
  'room-fallen': roomShot('fallen', 15, 2),
  core: {
    seed: 3,
    floor: 13,
    level: 28,
    steps: 70,
    setup: ({ g }) => {
      g.god = true;
      farRoom(g);
      for (const e of g.enemies) if (Math.hypot(e.x - g.hero.x, e.y - g.hero.y) < 14) e.alive = false;
      g.hero.glut = g.hero.stats.glutMax * 0.6;
      g.fog.reveal(g.hero.x, g.hero.y, 12);
    },
  },
  // the core's enemies at work: a fallen bearer aims his charge, a sun remnant swells, a slain one is about to burst,
  // a void walker sinks into the dark
  'core-foes': {
    seed: 3,
    floor: 13,
    level: 28,
    steps: 6,
    setup: ({ g }) => {
      g.god = true;
      openFloor(g);
      g.enemies = g.enemies.filter((e) => Math.hypot(e.x - g.hero.x, e.y - g.hero.y) > 16);
      g.hero.glut = g.hero.stats.glutMax * 0.15;
      const k = foe(g, 'gefallener', 5.8, 1.6);
      if (k) {
        k.skillT = 0;
        (g as unknown as { _knight: number })._knight = k.id;
      }
      foe(g, 'sonnenrest', -1.2, 1.4);
      foe(g, 'sonnenrest', -3.2, -2.6);
      for (const [dx, dy] of [[-8, 3], [-6, -6], [8, -3], [0, -9], [0, 9], [6, 6]]) {
        const w = foe(g, 'leerenwandler', dx, dy);
        if (!w) continue;
        w.skillT = 0.15;
        break;
      }
      g.fog.reveal(g.hero.x, g.hero.y, 12);
    },
    tick: ({ g }, i) => {
      if (i === 4) {
        const d = (e: { x: number; y: number }) => Math.hypot(e.x - g.hero.x, e.y - g.hero.y);
        const far = g.enemies.filter((e) => e.alive && e.def.id === 'sonnenrest' && d(e) < 10).sort((a, b) => d(b) - d(a))[0];
        if (far) damageEnemy(g, far, far.hp + 1, false);
      }
    },
    until: ({ g }) => {
      const id = (g as unknown as { _knight: number })._knight;
      const k = g.enemies.find((e) => e.id === id);
      return !k || (k.special === 'aim' && k.specialT > 0.45);
    },
  },
  // Der Erloschene by a lit arena brazier: it is primed (its blast's reach pulses), he winds up against the knight
  extinct: {
    ...extinctBase(),
    until: ({ g }) => g.objects.some((o) => o.primed) && g.telegraphs.some((t) => t.ownerId === g.bossId && t.t / t.dur > 0.55),
  },
  // the eclipse: at a third of his life every fire is out; he reaches for the brazier the knight just lit again
  'extinct-eclipse': {
    ...extinctBase(),
    tick: ({ g }, i) => {
      const b = g.enemyById(g.bossId)!;
      if (i === 4) b.hp = b.maxHp * 0.28;
      if (i === 30) {
        const o = g.objects.find((q) => q.kind === 'brazier' && q.arena)!;
        Object.assign(o, { active: true, t: 1, coldT: 0 });
        b.boss!.waxT = 0;
        b.cooldown = 0;
      }
    },
    until: ({ g }) => g.telegraphs.some((t) => t.ownerId === g.bossId && t.t / t.dur > 0.6),
  },
  // the end of act 3: the crown over the empty throne, and what came of breaking it
  crown: crownShot(null),
  'crown-end': crownShot('break'),
  'crown-worn': crownShot('wear'),
};

function crownShot(choose: 'wear' | 'break' | null): Scenario {
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  return {
    ...extinctBase(),
    setup: (c) => {
      extinctBase().setup!(c);
      killEnemy(c.g, c.g.enemyById(c.g.bossId)!);
    },
    until: ({ g }) => g.mode === 'victory',
    after: async () => {
      await wait(900);
      if (!choose) return;
      document.querySelector<HTMLButtonElement>(`.crown-choice .${choose}`)!.click();
      await wait(900);
    },
  };
}
