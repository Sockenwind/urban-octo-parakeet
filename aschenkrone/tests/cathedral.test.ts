import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { AFFIX_BY_ID, tierForLevel } from '../src/data/affixes';
import { enemyLevelForFloor, shadowLevelForFloor } from '../src/data/balance';
import { SAINT } from '../src/data/enemies';
import { ZONES, actOf, actStart, floorDef, waypointsUpTo } from '../src/data/floors';
import { pageAct, pageFloor, pagesOfFloor } from '../src/data/pages';
import { damageEnemy, killEnemy, stunHero } from '../src/game/combat';
import type { Enemy } from '../src/game/entities';
import { Game } from '../src/game/game';
import { generateItem } from '../src/items/itemGen';
import { generateFloor } from '../src/world/dungeonGen';

// Act 2, the sunken sun cathedral: floors 7–12, its enemies and the wax saint.

const step = (g: Game, seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) g.step(1 / 60);
};

/** Floor 12 with the hero in the middle of the saint's arena (she wakes at once). */
function saintFight(seed = 5): { g: Game; saint: Enemy } {
  const g = new Game(seed);
  g.startFloor(12);
  g.god = true;
  const a = g.layout.arena!;
  for (const e of g.enemies) if (!e.boss) e.alive = false;
  g.hero.x = g.hero.px = a.cx + 0.5;
  g.hero.y = g.hero.py = a.cy + 0.5;
  return { g, saint: g.enemyById(g.bossId)! };
}

describe('the sunken cathedral (act 2)', () => {
  it('floors 7–12 are the cathedral: built halls without caves, waypoints 7/9/11, the saint’s arena on 12', () => {
    expect(actStart(2)).toBe(7);
    expect(waypointsUpTo(12).filter((w) => w >= 7)).toEqual([7, 9, 11]);
    let columns = 0;
    for (let f = 7; f <= 12; f++) {
      expect(actOf(f)).toBe(2);
      const def = floorDef(f);
      expect(ZONES[def.zone].style).toBe('cathedral');
      for (const seed of [1, 2, 3]) {
        const L = generateFloor(seed, def);
        expect(L.rooms.some((r) => r.cave)).toBe(false);
        expect(!!L.arena).toBe(f === 12);
        columns += L.pillars.length;
      }
    }
    expect(columns).toBeGreaterThan(0);
  });

  it('enemies climb one level a floor in act 2; shadow brood stays five above them', () => {
    expect([6, 7, 12].map(enemyLevelForFloor)).toEqual([11, 12, 17]);
    expect([6, 7, 12].map(shadowLevelForFloor)).toEqual([16, 17, 22]);
  });

  it('pages 12–23 belong to the cathedral, two per floor', () => {
    expect(pagesOfFloor(7)).toEqual([12, 13]);
    expect(pageFloor(23)).toBe(12);
    expect([11, 12].map(pageAct)).toEqual([1, 2]);
  });

  it('cathedral loot rolls affixes of the fourth tier, beyond act 1’s best', () => {
    expect([3, 6, 11, 12].map(tierForLevel)).toEqual([1, 2, 3, 4]);
    const rng = new Rng(4);
    for (let i = 0; i < 20; i++) {
      const it = generateItem(rng, 14, { rarity: 'rare' });
      for (const a of it.affixes) {
        expect(a.tier).toBe(4);
        expect(a.value).toBeGreaterThanOrEqual(AFFIX_BY_ID[a.id].max);
      }
    }
  });

  it('fire softens the wax-consecrated: they slow down; candle monks don’t', () => {
    const g = new Game(3);
    g.startFloor(8);
    const h = g.hero;
    const wax = g.spawnEnemy('wachsgeweihter', h.x + 3, h.y, 12);
    const monk = g.spawnEnemy('kerzenmoench', h.x - 3, h.y, 12);
    damageEnemy(g, wax, 1, false, { fire: true });
    damageEnemy(g, monk, 1, false, { fire: true });
    expect(wax.status.slowT).toBeGreaterThan(0);
    expect(monk.status.slowT).toBe(0);
  });

  it('a bell stuns the hero; the saint’s halo makes him immune', () => {
    const g = new Game(3);
    g.startFloor(9);
    let stunned = 0;
    g.bus.on('heroStunned', () => stunned++);
    stunHero(g, 0.9);
    expect(g.hero.stunT).toBeCloseTo(0.9);
    expect(stunned).toBe(1);
    g.hero.stunT = 0;
    g.hero.equipment.helm = generateItem(new Rng(1), 14, { unique: 'heiligenschein' });
    g.recomputeStats();
    expect(g.hero.stats.burnDmgMult).toBeCloseTo(1.4);
    stunHero(g, 0.9);
    expect(g.hero.stunT).toBe(0);
    expect(stunned).toBe(1);
  });

  it('shards of glass glance off a wall once, then break', () => {
    const g = new Game(3);
    g.startFloor(8);
    // a floor tile with a wall to its east, the hero far away
    let spot: { x: number; y: number } | null = null;
    for (let y = 1; y < g.map.h - 1 && !spot; y++)
      for (let x = 2; x < g.map.w - 1 && !spot; x++)
        if (g.map.walkableAt(x + 0.5, y + 0.5) && g.map.walkableAt(x - 0.5, y + 0.5) && !g.map.walkableAt(x + 1.5, y + 0.5) && Math.hypot(x - g.hero.x, y - g.hero.y) > 12) spot = { x, y };
    expect(spot).not.toBeNull();
    const x = spot!.x + 0.5;
    const y = spot!.y + 0.5;
    let bounced = 0;
    let broke = 0;
    g.bus.on('projectileBounce', () => bounced++);
    g.bus.on('projectileHit', (e) => e.wall && e.kind === 'glass' && broke++);
    g.projectiles.push({ id: g.newId(), x, y, px: x, py: y, vx: 8, vy: 0, dmg: 5, level: 12, ttl: 2.2, radius: 0.2, alive: true, kind: 'glass', bounces: 1 });
    step(g, 0.3);
    expect(bounced).toBe(1);
    expect(g.projectiles[0].vx).toBeLessThan(0);
    step(g, 3);
    expect(bounced).toBe(1);
    expect(broke).toBe(1);
  });

  it('the wax saint: from her second phase wax creeps in; lit arena braziers melt it', () => {
    const { g, saint } = saintFight();
    expect(saint.def.id).toBe('wachsheilige');
    step(g, 1);
    expect(saint.boss!.awake).toBe(true);
    saint.hp = saint.maxHp * (SAINT.phase2 - 0.05);
    step(g, 25);
    expect(saint.boss!.phase).toBe(2);
    const wax = () => g.hazards.filter((z) => z.kind === 'wax' && z.ttl > 0);
    expect(wax().length).toBeGreaterThan(0);
    const braziers = g.objects.filter((o) => o.arena);
    expect(braziers.every((o) => !o.active)).toBe(true);
    for (const o of braziers) o.active = true;
    step(g, 1);
    const near = (z: { x: number; y: number }) => braziers.some((o) => Math.hypot(o.x - z.x, o.y - z.y) < SAINT.meltRadius);
    expect(wax().filter(near).length).toBe(0);
  });

  it('her fall ends act 2 and leaves the Schein der Heiligen', () => {
    const { g, saint } = saintFight();
    let act = 0;
    g.bus.on('victory', (e) => (act = e.act));
    step(g, 1);
    killEnemy(g, saint);
    expect(g.drops.some((d) => d.item.unique === 'heiligenschein')).toBe(true);
    expect(g.drops.some((d) => d.item.unique === 'vogtslaterne')).toBe(false);
    for (let i = 0; i < 1200 && g.mode === 'play'; i++) g.step(1 / 60);
    expect(g.mode).toBe('victory');
    expect(act).toBe(2);
    expect(g.progress.saintKilled).toBe(true);
  });
});
