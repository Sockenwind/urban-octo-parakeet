import { Game } from '../src/game/game';
import { actOf, actStart, nextAct, type Act } from '../src/data/floors';
import { canInteract, type Enemy, type WorldObject } from '../src/game/entities';
import { chooseEnding } from '../src/game/places';
import { startShaftRun } from '../src/game/shafts';
import { isShaft, shaftDepth } from '../src/data/shafts';
import { applySave, type SaveData } from '../src/game/save';
import { circleFree } from '../src/world/collision';
import { equipFromInventory, isTwoHanded } from '../src/items/inventory';
import { deliverPages } from '../src/game/journal';
import { acceptQuest, turnInQuest } from '../src/game/quests';
import type { Item } from '../src/items/types';
import { skillUnlocked } from '../src/data/skills';
import type { TalentId } from '../src/data/talents';
import { learnTalent } from '../src/game/talents';
import { HERO, potionPrice } from '../src/data/balance';
import { Rng, mixSeed } from '../src/core/rng';
import { buyItem, buyPotion, buyPrice, rollStock, sellItem } from '../src/items/shop';
import { AFFIX_BY_ID } from '../src/data/affixes';
import { reforgeCost } from '../src/data/crafting';
import { finishReforge, salvage, startReforge } from '../src/game/crafting';
import { SLOTS, type ItemAffix, type StatKey } from '../src/items/types';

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
  reforges: number;
  reforgeShards: number;
  salvaged: number;
}

/** How much the greedy smith-bot values an affix: share of its best roll, fighting stats count fully. */
const POWER: Partial<Record<StatKey, number>> = { dmgPct: 1, critChance: 1, critDmg: 1, atkSpeedPct: 1, life: 1, armorFlat: 1, leech: 1, fireFlat: 1, lifeRegen: 0.6 };
function affixWorth(a: ItemAffix): number {
  const d = AFFIX_BY_ID[a.id];
  return ((POWER[d.stat] ?? 0.3) * a.value) / d.max;
}

/** Junk goes: with the forge, everything but common items is salvaged; the rest is sold (shop) or dropped. */
function disposeJunk(g: Game, econ: BotEconomy, shop: boolean, craft: boolean): void {
  g.hero.inventory.forEach((it, i) => {
    if (!isJunk(g, it)) return;
    if (craft && it.rarity !== 'common') {
      salvage(g, i);
      econ.salvaged++;
    } else if (shop) econ.sold += sellItem(g.hero, i);
    else g.hero.inventory[i] = null;
  });
}

/**
 * The worst case for the forge: a greedy smith who reforges the weakest affix of every worn item
 * as long as materials and shards last (two potions' worth stays), always taking the better offer.
 */
function forgeVisit(g: Game, econ: BotEconomy): void {
  const h = g.hero;
  for (const s of SLOTS) {
    const it = h.equipment[s];
    if (!it || !it.affixes.length) continue;
    for (let tries = 0; tries < 8; tries++) {
      let idx = it.forged ?? 0;
      if (it.forged === undefined) it.affixes.forEach((a, i) => affixWorth(a) < affixWorth(it.affixes[idx]) && (idx = i));
      const cost = reforgeCost(it);
      if (h.shards - cost.shards < 2 * potionPrice(h.level) || h.materials.asche < cost.asche || h.materials.kerne < cost.kerne) break;
      if (startReforge(g, it.uid, idx) !== 'ok') break;
      econ.reforges++;
      econ.reforgeShards += cost.shards;
      let best = -1;
      let bw = affixWorth(it.affixes[idx]);
      g.forgeOffer!.offers.forEach((o, k) => {
        if (affixWorth(o) > bw) {
          bw = affixWorth(o);
          best = k;
        }
      });
      finishReforge(g, best);
    }
  }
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
function visitTown(g: Game, visit: number, econ: BotEconomy, craft: boolean): void {
  const h = g.hero;
  h.potions = Math.max(h.potions, HERO.potionsBrazier);
  disposeJunk(g, econ, true, craft);
  while (h.potions < HERO.potionsMax) {
    const price = potionPrice(h.level);
    if (buyPotion(h) !== 'ok') break;
    econ.potionsBought++;
    econ.potionShards += price;
  }
  const rng = new Rng(mixSeed(g.seed, 'botshop', visit));
  const stock = [...rollStock(rng, 'hedda', h.level), ...rollStock(rng, 'oswin', h.level)];
  if (craft) forgeVisit(g, econ);
  stock.forEach((it, i) => {
    const cur = h.equipment[it.slot];
    const price = buyPrice(it);
    if (it.slot === 'shield' && isTwoHanded(h.equipment.weapon)) return;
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
  opts: {
    skills?: boolean;
    potionAt?: number;
    quests?: boolean;
    talents?: boolean;
    shop?: boolean;
    craft?: boolean;
    acts?: Act;
    onGame?: (g: Game) => void;
    /** after the Extinguished: break the crown and spend this many sim minutes in the Glutschächte */
    shafts?: number;
    /** a shaft run ends (home, new run) after this many deaths on one of its floors */
    giveUp?: number;
    /** start from this save (e.g. a hero at the end of act 3) straight into the shafts */
    save?: SaveData;
    /** called once the last act is won (before the shafts) */
    onActsDone?: (g: Game) => void;
  } = {},
) {
  /** how many acts to play: on into the cathedral after the pit warden (2), into the core after the saint (3) */
  const acts = opts.acts ?? 1;
  const skills = opts.skills ?? true;
  const shop = opts.shop ?? false;
  const craft = shop && (opts.craft ?? false);
  const econ: BotEconomy = { earned: 0, sold: 0, potionsBought: 0, potionShards: 0, gearBought: 0, gearShards: 0, uniques: 0, rares: 0, reforges: 0, reforgeShards: 0, salvaged: 0 };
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
  if (opts.save) applySave(g, opts.save);
  else g.startFloor(1);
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
  /** sim seconds when each act ended */
  const actTimes: number[] = [];
  let limit = maxMinutes * 3600;
  // the shafts: every run with its depth, time on the clock and deaths; a run ends after `giveUp` deaths on a floor
  const shaftRuns: { depth: number; time: number; deaths: number; level: number }[] = [];
  const shaftDeaths: number[] = [];
  const giveUp = opts.giveUp ?? 6;
  let floorDeaths = 0;
  g.bus.on('floorStart', () => (floorDeaths = 0));
  g.bus.on('heroDeath', () => {
    floorDeaths++;
    if (!isShaft(g.floor)) return;
    const d = shaftDepth(g.floor);
    shaftDeaths[d] = (shaftDeaths[d] ?? 0) + 1;
    shaftRuns[shaftRuns.length - 1].deaths++;
  });
  const newShaftRun = () => {
    if (shop) visitTown(g, ++exits, econ, craft);
    // the entry first: the run's first floor already reports its depth
    shaftRuns.push({ depth: 1, time: 0, deaths: 0, level: g.hero.level });
    startShaftRun(g);
  };
  g.bus.on('shaftDepth', (e) => {
    const r = shaftRuns[shaftRuns.length - 1];
    if (!r) return;
    r.depth = e.depth;
    r.time = e.time;
    r.level = g.hero.level;
  });
  if (opts.save && opts.shafts) {
    limit = opts.shafts * 3600;
    newShaftRun();
  }
  while (steps < limit) {
    const h = g.hero;
    if (g.mode === 'victory') {
      actTimes.push(steps / 60);
      if (actOf(g.floor) === 3 && !g.progress.ending) chooseEnding(g, opts.shafts || seed % 2 === 0 ? 'broken' : 'worn');
      if (actOf(g.floor) >= acts) opts.onActsDone?.(g);
      if (actOf(g.floor) >= acts && opts.shafts && !shaftRuns.length) {
        limit = steps + opts.shafts * 3600;
        newShaftRun();
        continue;
      }
      if (actOf(g.floor) >= acts) break;
      // on down: the settlement first, then the first waypoint of the next act
      floorTimes.push((steps - floorStart) / 60);
      levels.push(h.level);
      floorStart = steps;
      exits++;
      if (shop) visitTown(g, exits, econ, craft);
      g.startFloor(actStart(nextAct(actOf(g.floor))!));
      continue;
    }
    if (g.mode === 'dead') {
      if (g.inShaft && floorDeaths >= giveUp) {
        // like a player who gives up on this run: home, and down again from the top
        g.respawn();
        newShaftRun();
        continue;
      }
      g.respawn();
      continue;
    }
    if (deeper) {
      deeper = false;
      floorTimes.push((steps - floorStart) / 60);
      levels.push(h.level);
      floorStart = steps;
      if (shop) visitTown(g, exits, econ, craft);
      g.startFloor(g.floor + 1);
      continue;
    }
    if (steps % 30 === 0) {
      // equip better items
      h.inventory.forEach((it, i) => {
        if (!it) return;
        const cur = h.equipment[it.slot];
        // a two-handed weapon costs the shield: it has to beat both (the shield counts half)
        const shield = isTwoHanded(it) && h.equipment.shield ? botScore(h.equipment.shield) * 0.5 : 0;
        if (!cur || botScore(it) > botScore(cur) + shield) {
          if (equipFromInventory(h, i)) g.recomputeStats();
        }
      });
      // keep room for loot: what will never be worn goes (sold or salvaged, as if carried to the settlement)
      if (h.inventory.filter((it) => !it).length < 4) disposeJunk(g, econ, shop, craft);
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
      // braziers and chests stand on blocked tiles: measure the way to the nearest free tile next to them
      const objDist = (x: number, y: number) => {
        let best = dist(x, y);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) best = Math.min(best, dist(x + dx, y + dy) + 1);
        return best;
      };
      const drop = g.drops.find((d) => dist(d.x, d.y) < 12 && h.inventory.includes(null));
      const brazier = g.objects.find((o) => o.kind === 'brazier' && !o.active && !o.arena && objDist(o.x, o.y) < 14);
      const chest = g.objects.find((o) => (o.kind === 'chest' || (quests && o.kind === 'page')) && !o.active && objDist(o.x, o.y) < 14);
      const boss = g.bossId ? g.enemyById(g.bossId) : null;
      const awake = boss?.alive && boss.boss?.awake ? boss : null;
      const nearest = (os: WorldObject[]) => os.sort((a, b) => objDist(a.x, a.y) - objDist(b.x, b.y))[0];
      const arenaOut = () => g.objects.filter((o) => o.kind === 'brazier' && o.arena && canInteract(o) && !o.active);
      // the wax saint: when the arena braziers are out and wax creeps in, a player relights the nearest one
      const relight = awake?.def.id === 'wachsheilige' && awake.boss!.phase > 1 ? nearest(arenaOut()) : undefined;
      // the Extinguished: set off a brazier he stands by; while no light falls on him, lure him to a lit one
      // (stand by its fire, he follows) or relight a dark one
      const extinct = awake?.def.id === 'erloschener' ? awake : null;
      const blast = extinct ? g.objects.find((o) => o.kind === 'brazier' && o.primed && objDist(o.x, o.y) < 8) : undefined;
      const fire = extinct?.boss!.caged ? nearest(g.objects.filter((o) => o.kind === 'brazier' && o.arena && o.active)) : undefined;
      const rekindle = extinct?.boss!.caged && !fire ? nearest(arenaOut()) : undefined;
      if (blast) g.setIntent({ kind: 'interact', objId: blast.id });
      else if (fire && extinct && Math.hypot(fire.x - h.x, fire.y - h.y) > 1.8) {
        // behind the fire, seen from him: coming for the knight he walks into its light
        const away = Math.hypot(fire.x - extinct.x, fire.y - extinct.y) || 1;
        const bx = fire.x + ((fire.x - extinct.x) / away) * 1.4;
        const by = fire.y + ((fire.y - extinct.y) / away) * 1.4;
        const behind = circleFree(g.map, bx, by, h.radius);
        g.setIntent({ kind: 'move', x: behind ? bx : fire.x + Math.sign(h.x - fire.x) * 1.2, y: behind ? by : fire.y + Math.sign(h.y - fire.y) * 1.2 });
      }
      else if (rekindle) g.setIntent({ kind: 'interact', objId: rekindle.id });
      else if (relight && (g.hazards.some((z) => z.kind === 'wax') || !target || bd > 3)) g.setIntent({ kind: 'interact', objId: relight.id });
      else if (target && bd < 14) g.setIntent({ kind: 'attack', targetId: target.id, held: true });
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
  return { g, minutes: steps / 3600, floorTimes, levels, exits, minHp, potions, dmgTaken, econ, actTimes, shaftRuns, shaftDeaths, won: actTimes.length >= acts };
}

