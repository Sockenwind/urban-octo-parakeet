import { Game } from '../src/game/game';
import type { Enemy } from '../src/game/entities';
import { equipFromInventory } from '../src/items/inventory';
import { deliverPages } from '../src/game/journal';
import { acceptQuest, turnInQuest } from '../src/game/quests';
import type { Item } from '../src/items/types';
import { skillUnlocked } from '../src/data/skills';
import type { TalentId } from '../src/data/talents';
import { learnTalent } from '../src/game/talents';
import { HERO, potionPrice } from '../src/data/balance';
import { Rng, mixSeed } from '../src/core/rng';
import { buyItem, buyPotion, buyPrice, rollStock, sellItem } from '../src/items/shop';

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

/** What the bot earned and spent (shards) during a run. */
export interface BotEconomy {
  earned: number;
  sold: number;
  potionsBought: number;
  potionShards: number;
  gearBought: number;
  gearShards: number;
  uniques: number;
  rares: number;
}

/** Junk is what will never be worn: no better than the item in its slot. */
function isJunk(g: Game, it: Item | null): it is Item {
  const cur = it && g.hero.equipment[it.slot];
  return !!(it && cur && botScore(it) <= botScore(cur));
}

/**
 * A trip to the settlement after every floor, like a careful player: sell the junk, fill up on potions,
 * then buy gear that beats what is worn while two potions' worth of shards stay in the purse.
 */
function visitTown(g: Game, visit: number, econ: BotEconomy): void {
  const h = g.hero;
  h.potions = Math.max(h.potions, HERO.potionsBrazier);
  h.inventory.forEach((it, i) => isJunk(g, it) && (econ.sold += sellItem(h, i)));
  while (h.potions < HERO.potionsMax) {
    const price = potionPrice(h.level);
    if (buyPotion(h) !== 'ok') break;
    econ.potionsBought++;
    econ.potionShards += price;
  }
  const rng = new Rng(mixSeed(g.seed, 'botshop', visit));
  const stock = [...rollStock(rng, 'hedda', h.level), ...rollStock(rng, 'oswin', h.level)];
  stock.forEach((it, i) => {
    const cur = h.equipment[it.slot];
    const price = buyPrice(it);
    if ((cur && botScore(it) <= botScore(cur) + 5) || h.shards - price < 2 * potionPrice(h.level)) return;
    if (buyItem(h, stock, i) === 'ok') {
      econ.gearBought++;
      econ.gearShards += price;
    }
  });
}

/** A simple bot: kill the nearest enemy, light braziers, pick up loot, equip upgrades, then take the lift. */
export function botRun(
  seed: number,
  maxMinutes = 40,
  opts: { skills?: boolean; potionAt?: number; quests?: boolean; talents?: boolean; shop?: boolean; onGame?: (g: Game) => void } = {},
) {
  const skills = opts.skills ?? true;
  const shop = opts.shop ?? false;
  const econ: BotEconomy = { earned: 0, sold: 0, potionsBought: 0, potionShards: 0, gearBought: 0, gearShards: 0, uniques: 0, rares: 0 };
  const talents = opts.talents ?? true;
  const potionAt = opts.potionAt ?? 0.45;
  const quests = opts.quests ?? false;
  const g = new Game(seed);
  opts.onGame?.(g);
  g.bus.on('shards', (e) => (econ.earned += e.amount));
  g.bus.on('questDone', (e) => (econ.earned += e.shards));
  g.bus.on('pagesDelivered', (e) => (econ.earned += e.shards));
  g.bus.on('lootDrop', (e) => (e.rarity === 'unique' ? econ.uniques++ : e.rarity === 'rare' ? econ.rares++ : 0));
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
      if (shop) visitTown(g, exits, econ);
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
      // keep room for loot: what will never be worn goes (sold, as if carried to the traders, with the shop on)
      if (h.inventory.filter((it) => !it).length < 4)
        h.inventory.forEach((it, i) => {
          if (!isJunk(g, it)) return;
          if (shop) econ.sold += sellItem(h, i);
          else h.inventory[i] = null;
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
  return { g, minutes: steps / 3600, floorTimes, levels, exits, minHp, potions, dmgTaken, econ };
}

