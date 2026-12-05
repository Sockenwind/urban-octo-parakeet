import { Game } from '../src/game/game';
import type { Enemy } from '../src/game/entities';
import { equipFromInventory } from '../src/items/inventory';
import { deliverPages } from '../src/game/journal';
import { acceptQuest, turnInQuest } from '../src/game/quests';
import type { Item } from '../src/items/types';
import { skillUnlocked } from '../src/data/skills';
import type { TalentId } from '../src/data/talents';
import { learnTalent } from '../src/game/talents';

/** How the bot spends talent points: damage first, then life, then the Zorn keystone (repeated ids = ranks). */
const PLAN: TalentId[] = ['wucht', 'zaeheHaut', 'wucht', 'zaeheHaut', 'wucht', 'raserei', 'raserei', 'raserei', 'blutdurst', 'blutdurst', 'blutdurst', 'todesstoss', 'zaeheHaut', 'eisenhaut', 'eisenhaut', 'eisenhaut', 'falkenauge', 'falkenauge', 'falkenauge'];

function spendPoints(g: Game): void {
  for (const id of PLAN) learnTalent(g, id);
}

/** How the bot rates gear: like a player, item level beats a flashy name after a few floors. */
function botScore(it: Item): number {
  const r = { common: 0, magic: 6, rare: 14, unique: 20 }[it.rarity];
  return r + it.ilvl * 5 + it.affixes.reduce((s, a) => s + a.tier * 2, 0);
}

/** A simple bot: kill the nearest enemy, light braziers, pick up loot, equip upgrades, then take the lift. */
export function botRun(seed: number, maxMinutes = 40, opts: { skills?: boolean; potionAt?: number; quests?: boolean; talents?: boolean; onGame?: (g: Game) => void } = {}) {
  const skills = opts.skills ?? true;
  const talents = opts.talents ?? true;
  const potionAt = opts.potionAt ?? 0.45;
  const quests = opts.quests ?? false;
  const g = new Game(seed);
  opts.onGame?.(g);
  if (quests) {
    // like a player who walks back to the Chronicler whenever something is due (the trips themselves are not timed)
    acceptQuest(g);
    g.bus.on('questReady', () => {
      turnInQuest(g);
      acceptQuest(g);
    });
    g.bus.on('pageFound', () => deliverPages(g));
  }
  if (talents) g.bus.on('levelUp', () => spendPoints(g));
  g.startFloor(1);
  let exits = 0;
  let deeper = false;
  g.bus.on('liftUse', () => {
    exits++;
    deeper = true;
  });
  const dt = 1 / 60;
  let steps = 0;
  const floorTimes: number[] = [];
  const levels: number[] = [];
  let floorStart = 0;
  let minHp = 1;
  let potions = 0;
  let dmgTaken = 0;
  g.bus.on('potion', () => potions++);
  g.bus.on('heroHurt', (e) => (dmgTaken += e.amount));
  while (g.mode !== 'victory' && steps < maxMinutes * 3600) {
    const h = g.hero;
    if (g.mode === 'dead') {
      g.respawn();
      continue;
    }
    if (deeper) {
      deeper = false;
      floorTimes.push((steps - floorStart) / 60);
      levels.push(h.level);
      floorStart = steps;
      g.startFloor(g.floor + 1);
      continue;
    }
    if (steps % 30 === 0) {
      // equip better items
      h.inventory.forEach((it, i) => {
        if (!it) return;
        const cur = h.equipment[it.slot];
        if (!cur || botScore(it) > botScore(cur)) {
          equipFromInventory(h, i);
          g.recomputeStats();
        }
      });
      // like a player who sells at the traders: keep room for loot by dropping what will never be worn
      if (h.inventory.filter((it) => !it).length < 4)
        h.inventory.forEach((it, i) => {
          const cur = it && h.equipment[it.slot];
          if (it && cur && botScore(it) <= botScore(cur)) h.inventory[i] = null;
        });
      if (h.hp < h.stats.maxHp * potionAt) g.drinkPotion();
      const dist = (x: number, y: number) => {
        const f = g.flow.distAt(x, y);
        return Number.isFinite(f) ? f : 200 + Math.hypot(x - h.x, y - h.y);
      };
      let target: Enemy | null = null;
      let bd = Infinity;
      for (const e of g.enemies) {
        if (!e.alive || (e.boss && !e.boss.awake && g.enemies.some((o) => o.alive && !o.boss))) continue;
        const d = dist(e.x, e.y);
        if (d < bd) {
          bd = d;
          target = e;
        }
      }
      const drop = g.drops.find((d) => dist(d.x, d.y) < 12 && h.inventory.includes(null));
      const brazier = g.objects.find((o) => o.kind === 'brazier' && !o.active && !o.arena && dist(o.x, o.y) < 14);
      const chest = g.objects.find((o) => (o.kind === 'chest' || (quests && o.kind === 'page')) && !o.active && dist(o.x, o.y) < 14);
      if (target && bd < 14) g.setIntent({ kind: 'attack', targetId: target.id, held: true });
      else if (drop) g.setIntent({ kind: 'pickup', dropId: drop.id });
      else if (brazier) g.setIntent({ kind: 'interact', objId: brazier.id });
      else if (chest) g.setIntent({ kind: 'interact', objId: chest.id });
      else if (target) g.setIntent({ kind: 'attack', targetId: target.id, held: true });
      else {
        const exit = g.objects.find((o) => o.kind === 'exit');
        if (exit) g.setIntent({ kind: 'interact', objId: exit.id });
      }
      if (skills && target && bd < 4) {
        const can = (id: Parameters<typeof skillUnlocked>[0]) => skillUnlocked(id, h.level);
        if (h.glut > 60 && can('flammenwirbel')) g.queueSkill('flammenwirbel', h.x, h.y, target.id);
        if (h.glut > 85 && h.cooldowns.glutnova <= 0 && can('glutnova')) g.queueSkill('glutnova', h.x, h.y, target.id);
        if (h.cooldowns.aschenschrei <= 0 && h.glut > 30 && can('aschenschrei')) g.queueSkill('aschenschrei', h.x, h.y, target.id);
      }
    }
    g.step(dt);
    steps++;
    minHp = Math.min(minHp, g.hero.hp / g.hero.stats.maxHp);
  }
  return { g, minutes: steps / 3600, floorTimes, levels, exits, minHp, potions, dmgTaken };
}

