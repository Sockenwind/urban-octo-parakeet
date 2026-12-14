import { dist } from '../core/math';
import { ECONOMY, GLUT, HERO, LOOT, enemyLevelForFloor, shardPile } from '../data/balance';
import { BOSS_UNIQUE } from '../data/uniques';
import { generateItem, rollRarity } from '../items/itemGen';
import { addToInventory } from '../items/inventory';
import type { Item, Rarity } from '../items/types';
import { circleFree } from '../world/collision';
import type { Enemy, PickupKind, WorldObject } from './entities';
import type { Game } from './game';
import { moreLoot } from './shafts';

export function dropItem(g: Game, item: Item, x: number, y: number): void {
  let px = x;
  let py = y;
  const rng = g.rng.loot;
  for (let i = 0; i < 16; i++) {
    const a = rng.range(0, Math.PI * 2);
    const r = rng.range(0.4, 1.4);
    const cx = x + Math.sin(a) * r;
    const cy = y + Math.cos(a) * r;
    if (circleFree(g.map, cx, cy, 0.3) && !g.drops.some((d) => dist(d.x, d.y, cx, cy) < 0.6)) {
      px = cx;
      py = cy;
      break;
    }
  }
  const d = { id: g.newId(), item, x: px, y: py, t: 0 };
  g.drops.push(d);
  g.bus.emit('lootDrop', { dropId: d.id, rarity: item.rarity, x: px, y: py });
}

function spawnPickup(g: Game, kind: PickupKind, x: number, y: number, value = 0): void {
  const rng = g.rng.loot;
  const a = rng.range(0, Math.PI * 2);
  const v = kind === 'spark' ? rng.range(1.5, 4) : kind === 'shards' ? rng.range(1, 2.5) : rng.range(0.5, 1.5);
  g.pickups.push({ id: g.newId(), kind, x, y, px: x, py: y, vx: Math.sin(a) * v, vy: Math.cos(a) * v, t: 0, homing: false, alive: true, value });
}

/** Piles of shards ("Splitter"), scaled with the level of whatever dropped them. */
function dropShards(g: Game, piles: number, level: number, x: number, y: number, mult = 1): void {
  const rng = g.rng.loot;
  for (let i = 0; i < piles; i++) spawnPickup(g, 'shards', x, y, shardPile(level, rng.range(ECONOMY.pile[0], ECONOMY.pile[1]) * mult));
}

export function onEnemyKilled(g: Game, e: Enemy): void {
  const rng = g.rng.loot;
  const n = e.def.sparks * (e.elite ? 2 : 1);
  for (let i = 0; i < n; i++) spawnPickup(g, 'spark', e.x, e.y);
  if (e.def.behavior !== 'shadow' && rng.chance(LOOT.potionChance)) spawnPickup(g, 'potion', e.x, e.y);
  const w = g.lootWeights();
  const ilvl = e.level;
  // in the shafts more falls the deeper it is and the more modifiers weigh on the floor (moreLoot)
  const more = g.shaftFx.loot;
  if (e.boss) dropShards(g, ECONOMY.bossPiles, ilvl, e.x, e.y, 2 * more);
  else if (e.elite) dropShards(g, ECONOMY.elitePiles, ilvl, e.x, e.y, more);
  else if (e.def.behavior !== 'shadow' && rng.chance(ECONOMY.dropChance)) dropShards(g, 1, ilvl, e.x, e.y, more);
  if (e.boss) {
    // the act bosses drop their own glutgeschmiedete; one without its own drops any
    const own = e.def.id in BOSS_UNIQUE ? BOSS_UNIQUE[e.def.id as keyof typeof BOSS_UNIQUE] : undefined;
    dropItem(g, generateItem(rng, ilvl + 1, { rarity: 'unique', unique: own }), e.x, e.y);
    dropItem(g, generateItem(rng, ilvl + 1, { rarity: rollRarity(rng, w, 'rare') }), e.x, e.y);
    for (let i = 0, n = moreLoot(g, LOOT.bossItems) - 2; i < n; i++) dropItem(g, generateItem(rng, ilvl + 1, { rarity: rollRarity(rng, w, 'magic') }), e.x, e.y);
    return;
  }
  if (e.elite) {
    for (let i = 0, n = moreLoot(g, LOOT.eliteItems); i < n; i++) dropItem(g, generateItem(rng, ilvl, { rarity: rollRarity(rng, w, 'magic') }), e.x, e.y);
    return;
  }
  if (e.def.behavior === 'shadow') return;
  if (rng.chance(LOOT.normalChance * more)) dropItem(g, generateItem(rng, ilvl, { rarity: rollRarity(rng, w) }), e.x, e.y);
}

export function openChest(g: Game, o: WorldObject): void {
  o.active = true;
  o.t = 0;
  const rng = g.rng.loot;
  const n = moreLoot(g, rng.int(LOOT.chestItems[0], LOOT.chestItems[1]));
  // a chest is one level ahead of the floor's enemies (KONZEPT: iLvl = level of the enemy or chest)
  const ilvl = enemyLevelForFloor(g.floor) + 1;
  for (let i = 0; i < n; i++) {
    const r: Rarity = rollRarity(rng, g.lootWeights(), i === 0 ? 'magic' : 'common');
    dropItem(g, generateItem(rng, ilvl, { rarity: r }), o.x, o.y);
  }
  if (rng.chance(LOOT.chestPotionChance)) spawnPickup(g, 'potion', o.x, o.y);
  dropShards(g, ECONOMY.chestPiles, ilvl, o.x, o.y, 1.5 * g.shaftFx.loot);
  g.bus.emit('chestOpen', { id: o.id, x: o.x, y: o.y });
}

export function pickupDrop(g: Game, dropId: number): void {
  const i = g.drops.findIndex((d) => d.id === dropId);
  if (i < 0) return;
  const d = g.drops[i];
  if (!addToInventory(g.hero, d.item)) {
    g.bus.emit('fail', { reason: 'inventory' });
    return;
  }
  g.drops.splice(i, 1);
  g.noteItem(d.item);
  g.bus.emit('pickup', { item: d.item });
}

let lastFullNote = -99;

export function updatePickups(g: Game, dt: number): void {
  const h = g.hero;
  for (const p of g.pickups) {
    if (!p.alive) continue;
    p.t += dt;
    const d = dist(p.x, p.y, h.x, h.y);
    if (p.kind === 'spark' || p.kind === 'shards') {
      const shards = p.kind === 'shards';
      if (!p.homing && p.t > (shards ? 0.5 : 0.35) && d < GLUT.sparkRadius && !h.dead) p.homing = true;
      if (p.homing) {
        const sp = 6 + p.t * 10;
        p.vx = ((h.x - p.x) / (d || 1)) * sp;
        p.vy = ((h.y - p.y) / (d || 1)) * sp;
        if (d < 0.35) {
          p.alive = false;
          if (shards) {
            h.shards += p.value;
            g.bus.emit('shards', { amount: p.value, x: p.x, y: p.y });
          } else {
            h.glut = Math.min(h.stats.glutMax, h.glut + GLUT.sparkValue * h.stats.sparkMult);
            g.bus.emit('spark', { x: p.x, y: p.y });
          }
          continue;
        }
      } else {
        const k = Math.exp(-4 * dt);
        p.vx *= k;
        p.vy *= k;
      }
      if (p.t > (shards ? 90 : 25)) p.alive = false;
    } else {
      const want = h.potions < HERO.potionsMax && !h.dead;
      if (!p.homing && want && p.t > 0.4 && d < GLUT.sparkRadius) p.homing = true;
      if (p.homing && !want) p.homing = false;
      if (p.homing) {
        const sp = 5 + p.t * 6;
        p.vx = ((h.x - p.x) / (d || 1)) * sp;
        p.vy = ((h.y - p.y) / (d || 1)) * sp;
        if (d < 0.45) {
          p.alive = false;
          h.potions++;
          g.bus.emit('potionPickup', {});
          continue;
        }
      } else {
        const k = Math.exp(-5 * dt);
        p.vx *= k;
        p.vy *= k;
        if (d < 0.8 && !want && !h.dead && p.t > 0.4 && g.time - lastFullNote > 3) {
          lastFullNote = g.time;
          g.bus.emit('fail', { reason: 'potionsFull' });
        }
      }
    }
    const nx = p.x + p.vx * dt;
    const ny = p.y + p.vy * dt;
    if (p.homing || g.map.walkableAt(nx, ny)) {
      p.x = nx;
      p.y = ny;
    } else {
      p.vx = -p.vx * 0.3;
      p.vy = -p.vy * 0.3;
    }
  }
  if (g.pickups.length > 60) g.pickups = g.pickups.filter((p) => p.alive);
}
