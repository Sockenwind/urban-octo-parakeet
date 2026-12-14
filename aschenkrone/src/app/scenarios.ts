import type { EnemyTypeId } from '../data/enemies';
import type { Enemy } from '../game/entities';
import type { Game } from '../game/game';
import type { GameView } from '../render/gameView';
import type { Ui } from '../ui/ui';
import { generateItem } from '../items/itemGen';
import { itemHtml } from '../ui/tooltip';
import { Rng } from '../core/rng';
import type { Rarity } from '../items/types';
import { hubToWorld } from '../world/hubMap';
import { T } from '../i18n/de';
import { ROOM_SCENARIOS } from './roomScenarios';
import { HERO_SCENARIOS } from './heroScenarios';
import { CRAFT_SCENARIOS } from './craftScenarios';
import { CATHEDRAL_SCENARIOS } from './cathedralScenarios';
import { CORE_SCENARIOS } from './coreScenarios';
import { SHAFT_SCENARIOS } from './shaftScenarios';
import { ELITE_SCENARIOS } from './eliteScenarios';

export interface ShotCtx {
  g: Game;
  view: GameView;
  ui: Ui;
}

/** Spawn enemies in a ring around the hero, already hunting. */
export function ring(g: Game, types: EnemyTypeId[], r: number, level = 1): Enemy[] {
  const h = g.hero;
  const out: Enemy[] = [];
  types.forEach((t, i) => {
    const a = (i / types.length) * Math.PI * 2 + 0.3;
    const p = g.findSpawnPos(h.x + Math.sin(a) * r, h.y + Math.cos(a) * r, 0, 0.9, 0.4);
    if (!p) return;
    const e = g.spawnEnemy(t, p.x, p.y, level);
    e.state = 'chase';
    e.facing = Math.atan2(h.x - p.x, h.y - p.y);
    out.push(e);
  });
  return out;
}

export function nearestEnemy(g: Game): Enemy | null {
  let best: Enemy | null = null;
  let bd = Infinity;
  for (const e of g.enemies) {
    if (!e.alive) continue;
    const d = Math.hypot(e.x - g.hero.x, e.y - g.hero.y);
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  return best;
}

/** Hero in the middle of the start room, away from the brazier. */
export function centreHero(g: Game): void {
  const L = g.layout;
  const r = L.rooms[L.startRoom];
  const b = L.braziers[0];
  let x = r.x + r.w / 2;
  let y = r.y + r.h / 2;
  if (Math.hypot(b.x - x, b.y - y) < 3) {
    x += Math.sign(x - b.x || 1) * 1.5;
    y += Math.sign(y - b.y || 1) * 1.5;
  }
  g.hero.x = g.hero.px = x;
  g.hero.y = g.hero.py = y;
}

export interface Scenario {
  seed?: number;
  floor?: number;
  /** hero level (default 8: all skills learned) */
  level?: number;
  steps?: number;
  setup?: (c: ShotCtx) => void;
  tick?: (c: ShotCtx, i: number) => void;
  before?: (c: ShotCtx) => void;
  after?: (c: ShotCtx) => Promise<void>;
  until?: (c: ShotCtx) => boolean;
}

/** Put the hero in the middle of a room far from the start (and its brazier). */
export function farRoom(g: Game, minDist = 18): void {
  const L = g.layout;
  const start = L.start;
  const room = L.rooms
    .filter((r) => !r.cave && r.id !== L.startRoom && Math.hypot(r.cx - start.x, r.cy - start.y) > minDist)
    .filter((r) => !L.braziers.some((b) => Math.hypot(b.x - r.cx, b.y - r.cy) < 9))
    .sort((a, b) => b.w * b.h - a.w * a.h)[0];
  const x = (room ? room.cx : start.x) + 0.5;
  const y = (room ? room.cy : start.y) + 0.5;
  g.hero.x = g.hero.px = x;
  g.hero.y = g.hero.py = y;
  for (const e of g.enemies) if (Math.hypot(e.x - x, e.y - y) < 4.5) e.alive = false;
}

/** Put the hero at a spot of the settlement (village-local metres) facing `facing`. */
export function hubSpot(g: Game, x: number, z: number, facing: number): void {
  const p = hubToWorld(x, z);
  g.hero.x = g.hero.px = p.x;
  g.hero.y = g.hero.py = p.y;
  g.hero.facing = facing;
}

export const SCENARIOS: Record<string, Scenario> = {
  ...ROOM_SCENARIOS,
  ...HERO_SCENARIOS,
  ...CRAFT_SCENARIOS,
  ...CATHEDRAL_SCENARIOS,
  ...CORE_SCENARIOS,
  ...SHAFT_SCENARIOS,
  ...ELITE_SCENARIOS,
  hub: {
    seed: 3,
    floor: 0,
    steps: 120,
    setup: ({ g }) => hubSpot(g, -1.5, 2.5, Math.PI * 1.1),
  },
  'hub-forge': {
    seed: 3,
    floor: 0,
    steps: 140,
    setup: ({ g }) => hubSpot(g, 6.2, 3.2, Math.PI * 0.4),
  },
  'hub-hedda': {
    seed: 3,
    floor: 0,
    steps: 60,
    setup: ({ g, view }) => {
      hubSpot(g, -6.0, 3.2, Math.PI * 1.4);
      view.cam.desired = view.cam.distance = 15;
    },
  },
  'hub-chronistin': {
    seed: 3,
    floor: 0,
    steps: 60,
    setup: ({ g, view }) => {
      hubSpot(g, -3.2, -5.6, Math.PI * 1.2);
      view.cam.desired = view.cam.distance = 15;
    },
  },
  'hub-shop': {
    seed: 3,
    floor: 0,
    steps: 40,
    setup: ({ g }) => {
      hubSpot(g, -7.6, 2.6, Math.PI * 1.4);
      g.hero.shards = 164;
      const rng = new Rng(11);
      for (let i = 0; i < 5; i++) g.hero.inventory[i] = generateItem(rng, 3, { rarity: (['common', 'magic', 'rare', 'magic', 'common'] as Rarity[])[i] });
    },
    before: ({ g, ui }) => {
      const hedda = g.objects.find((o) => o.npc === 'hedda')!;
      ui.openShop('hedda', hedda);
    },
  },
  'hub-talk': {
    seed: 3,
    floor: 0,
    steps: 60,
    setup: ({ g, view }) => {
      hubSpot(g, -4.4, -6.4, Math.PI * 1.2);
      view.cam.desired = view.cam.distance = 15;
    },
    before: ({ ui }) => {
      const n = T.npcs.chronistin;
      ui.dialog.show({ name: n.name, title: n.title, text: n.byZone.kavernen, options: [{ label: n.ask, action: () => {} }, { label: T.farewell, action: () => {} }] });
    },
  },
  'hub-lift': {
    seed: 3,
    floor: 0,
    steps: 120,
    setup: ({ g }) => hubSpot(g, 3.5, -5.5, Math.PI * 0.9),
  },
  bench: {
    seed: 5,
    floor: 2,
    steps: 30,
    setup: ({ g }) => {
      g.god = true;
      centreHero(g);
      g.hero.glut = 100;
      const types = ['aschling', 'aschling', 'salzgraeber', 'kerzenmoench', 'aschling'] as const;
      let n = g.enemies.filter((e) => e.alive).length;
      for (let r = 2.4; r < 12 && n < 160; r += 1.1) {
        const list = Array.from({ length: Math.round(r * 2.2) }, (_, i) => types[i % types.length]);
        n += ring(g, [...list], r, 10).length;
      }
      // keep exactly 60 enemies within the hero's light
      const near = g.enemies.filter((e) => e.alive).sort((a, b) => Math.hypot(a.x - g.hero.x, a.y - g.hero.y) - Math.hypot(b.x - g.hero.x, b.y - g.hero.y));
      near.slice(60).forEach((e) => (e.alive = false));
      g.debugLoot();
      g.debugLoot();
    },
    tick: ({ g }, i) => {
      if (i === 2) g.queueSkill('flammenwirbel', g.hero.x + 1, g.hero.y, 0);
      if (i === 26) g.queueSkill('glutnova', g.hero.x + 1, g.hero.y, 0);
    },
    until: ({ g }) => {
      const a = g.hero.action;
      return !!a && a.kind === 'nova' && a.t / a.dur > 0.6;
    },
  },
  boss: {
    seed: 1,
    floor: 6,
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
      if (i === 12) b.hp = b.maxHp * 0.58;
      if (i === 30) {
        const arena = g.objects.filter((o) => o.arena);
        arena[0].active = true;
        arena[0].t = 1;
      }
      if (i > 30 && b.phase === 'none') b.cooldown = 0;
      if (g.intent.kind !== 'attack' && i > 34) g.setIntent({ kind: 'attack', targetId: b.id, held: true });
    },
    until: ({ g }) => g.telegraphs.some((t) => t.ownerId === g.bossId && t.t / t.dur > 0.55),
  },
  loot: {
    seed: 4,
    floor: 2,
    steps: 40,
    setup: ({ g, ui }) => {
      g.god = true;
      centreHero(g);
      const h = g.hero;
      for (const e of g.enemies) if (Math.hypot(e.x - h.x, e.y - h.y) < 14) e.alive = false;
      const rng = new Rng(9);
      const rs: Rarity[] = ['magic', 'rare', 'common', 'magic', 'rare', 'unique', 'magic', 'common', 'rare', 'magic', 'common', 'magic', 'rare'];
      rs.forEach((r, i) => (h.inventory[i] = generateItem(rng, 4 + (i % 3), { rarity: r })));
      h.equipment.weapon = generateItem(rng, 4, { rarity: 'magic', base: 'axt' });
      h.equipment.helm = generateItem(rng, 4, { rarity: 'common', base: 'grubenhelm' });
      h.equipment.chest = generateItem(rng, 4, { rarity: 'rare', base: 'kettenhemd' });
      h.equipment.ring = generateItem(rng, 4, { rarity: 'magic', base: 'eisenring' });
      g.recomputeStats();
      h.hp = h.stats.maxHp;
      g.debugLoot();
      const extra: Rarity[] = ['rare', 'magic', 'common'];
      extra.forEach((r, i) => {
        const a = 2.2 + i * 0.9;
        g.drops.push({ id: g.newId(), item: generateItem(rng, 5, { rarity: r }), x: h.x + Math.sin(a) * 2.6, y: h.y + Math.cos(a) * 2.6, t: 0 });
      });
      ui.inventory.toggle(true);
      ui.showAllLabels = true;
    },
    after: async ({ g, ui }) => {
      ui.inventory.update();
      const idx = g.hero.inventory.findIndex((it) => it?.rarity === 'rare');
      const cell = ui.inventory.el.querySelectorAll('.grid .cell')[idx] as HTMLElement;
      const r = cell.getBoundingClientRect();
      ui.tooltip.show(itemHtml(g.hero.inventory[idx]!, g.hero), r.left + r.width / 2, r.top);
    },
  },
  dark: {
    seed: 3,
    floor: 1,
    steps: 50,
    setup: ({ g }) => {
      g.god = true;
      farRoom(g);
      g.hero.glut = 10;
      const h = g.hero;
      const shadows = ring(g, ['schattenbrut', 'schattenbrut', 'schattenbrut'], 4.6, 1);
      shadows.forEach((e) => (e.speed = 0.6));
      // a pack lurking in the dark, only their eyes show
      for (let i = 0; i < 5; i++) {
        const a = -0.4 + i * 0.25;
        const p = g.findSpawnPos(h.x + Math.sin(a) * 7.5, h.y - Math.cos(a) * 7.5, 0, 1.5, 0.35);
        if (!p) continue;
        const e = g.spawnEnemy(i === 2 ? 'salzgraeber' : 'aschling', p.x, p.y, 1);
        e.facing = Math.atan2(h.x - p.x, h.y - p.y);
        e.homeX = p.x;
        e.homeY = p.y;
      }
      g.shadowT = 99;
    },
    tick: ({ g }) => {
      g.hero.glut = 10;
      for (const e of g.enemies) if (e.def.behavior !== 'shadow' && e.state !== 'idle') e.state = 'idle';
    },
  },
  skills: {
    seed: 2,
    floor: 1,
    steps: 20,
    setup: ({ g }) => {
      g.god = true;
      centreHero(g);
      g.hero.glut = 80;
      ring(g, ['aschling', 'aschling', 'salzgraeber', 'aschling', 'aschling', 'aschling', 'salzgraeber', 'aschling', 'aschling', 'aschling'], 2.3);
    },
    tick: ({ g }, i) => {
      if (i === 18) g.queueSkill('flammenwirbel', g.hero.x + 1, g.hero.y, 0);
    },
    until: ({ g }) => {
      const a = g.hero.action;
      return !!a && a.kind === 'whirl' && a.t / a.dur > 0.5;
    },
  },
  nova: {
    seed: 2,
    floor: 1,
    steps: 20,
    setup: ({ g }) => {
      g.god = true;
      centreHero(g);
      g.hero.glut = 100;
      ring(g, ['aschling', 'salzgraeber', 'aschling', 'aschling', 'salzgraeber', 'aschling', 'aschling', 'salzgraeber', 'aschling', 'aschling', 'aschling', 'aschling'], 3.2);
    },
    tick: ({ g }, i) => {
      if (i === 18) g.queueSkill('glutnova', g.hero.x + 1, g.hero.y, 0);
    },
    until: ({ g }) => {
      const a = g.hero.action;
      return !!a && a.kind === 'nova' && a.t / a.dur > 0.56;
    },
  },
  telegraph: {
    seed: 2,
    floor: 2,
    steps: 10,
    setup: ({ g }) => {
      g.god = true;
      centreHero(g);
      g.enemies.forEach((e) => (e.alive = false));
      ring(g, ['salzgraeber', 'salzgraeber'], 1.9, 4);
      const far = ring(g, ['kerzenmoench', 'kerzenmoench', 'kerzenmoench'], 6.5, 4);
      far.forEach((e) => (e.cooldown = 0.2));
    },
    until: ({ g }) => g.telegraphs.length > 0 && g.telegraphs[0].t > 0.4 && g.projectiles.some((p) => p.alive),
  },
  combat: {
    seed: 2,
    floor: 1,
    steps: 75,
    setup: ({ g }) => {
      g.god = true;
      centreHero(g);
      ring(g, ['aschling', 'aschling', 'salzgraeber', 'aschling', 'aschling', 'salzgraeber', 'aschling', 'aschling', 'salzgraeber', 'aschling', 'aschling', 'aschling'], 2.6);
      const h = g.hero;
      const p = g.findSpawnPos(h.x - 3.2, h.y - 2.6, 0, 1, 0.5);
      if (p) {
        const elite = g.spawnEnemy('salzgraeber', p.x, p.y, 1, ['flink', 'brennend']);
        elite.state = 'chase';
        (g as unknown as { _elite: number })._elite = elite.id;
      }
    },
    tick: ({ g, view }) => {
      const e = nearestEnemy(g);
      if (e && g.intent.kind !== 'attack') g.setIntent({ kind: 'attack', targetId: e.id, held: true });
      view.hover.enemy = (g as unknown as { _elite: number })._elite ?? 0;
    },
    until: ({ g }) => {
      const a = g.hero.action;
      return !!a && a.kind === 'attack' && a.t / a.dur > 0.5 && a.t / a.dur < 0.62;
    },
  },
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
