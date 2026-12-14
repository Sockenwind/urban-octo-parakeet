import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { rollHeroHit } from '../src/combat/damage';
import { UNIQUES, UNIQUE_PARAMS as U, BOSS_ONLY } from '../src/data/uniques';
import { BASE_BY_ID } from '../src/data/bases';
import { SKILL_PARAMS } from '../src/data/skills';
import { damageEnemy, hurtHero } from '../src/game/combat';
import { Game } from '../src/game/game';
import { usePotion } from '../src/game/heroActions';
import { generateItem } from '../src/items/itemGen';
import type { UniqueEffect } from '../src/items/types';
import { circleFree } from '../src/world/collision';

/**
 * A quiet room without its own enemies and far from braziers; the knight stands at its middle, `dx, dy` points
 * along a lane that is clear for 9 m. With `unique` the knight wears that item.
 */
function arena(unique?: UniqueEffect) {
  for (const seed of [61, 62, 63, 64])
    for (const floor of [2, 3, 4]) {
      const g = new Game(seed);
      g.startFloor(floor);
      g.enemies = [];
      const L = g.layout;
      const h = g.hero;
      h.level = 12;
      if (unique) {
        const def = UNIQUES.find((u) => u.id === unique)!;
        h.equipment[def.slot] = generateItem(new Rng(3), 20, { unique });
      }
      g.recomputeStats();
      h.hp = h.stats.maxHp;
      for (const r of L.rooms) {
        if (L.braziers.some((b) => Math.hypot(b.x - r.cx, b.y - r.cy) < 12)) continue;
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          const dx = Math.sin(a);
          const dy = Math.cos(a);
          let clear = true;
          for (let d = -1.5; d <= 9.5 && clear; d += 0.25) clear = circleFree(g.map, r.cx + 0.5 + dx * d, r.cy + 0.5 + dy * d, 0.5);
          if (!clear) continue;
          h.x = h.px = r.cx + 0.5;
          h.y = h.py = r.cy + 0.5;
          h.facing = a;
          g.step(1 / 60);
          return { g, h, dx, dy };
        }
      }
    }
  throw new Error('no clear lane');
}

const run = (g: Game, seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / 60) g.step(1 / 60);
};

function foe(g: Game, x: number, y: number, hp = 5000) {
  const e = g.spawnEnemy('aschling', x, y, 10);
  e.maxHp = e.hp = hp;
  e.wanderT = 99;
  return e;
}

describe('glutgeschmiedete (V10)', () => {
  it('twenty-one of them; the act 2 ones only drop from act 2 item levels', () => {
    expect(UNIQUES.length).toBe(21);
    const low = new Set<string>();
    const high = new Set<string>();
    const rng = new Rng(9);
    for (let i = 0; i < 600; i++) {
      const a = generateItem(rng, 4, { rarity: 'unique' });
      expect(BASE_BY_ID[a.base].minLevel).toBeLessThanOrEqual(4);
      low.add(a.unique!);
      high.add(generateItem(rng, 20, { rarity: 'unique' }).unique!);
    }
    expect(low.has('sonnenweg')).toBe(false);
    expect([...high].sort()).toEqual(UNIQUES.filter((u) => !BOSS_ONLY.includes(u.id)).map((u) => u.id).sort());
  });

  it('Glockenschlag: the blow strikes all round, slower', () => {
    const { g, h, dx, dy } = arena('glockenschlag');
    expect(h.stats.coneDeg).toBe(360);
    const bell = h.stats.atkTime;
    const w = h.equipment.weapon!;
    h.equipment.weapon = { ...w, unique: undefined };
    g.recomputeStats();
    expect(bell).toBeCloseTo(h.stats.atkTime * U.bellSlow, 3);
    h.equipment.weapon = w;
    g.recomputeStats();
    const behind = foe(g, h.x - dx * 1.2, h.y - dy * 1.2);
    let rings = 0;
    g.bus.on('ringSwing', () => rings++);
    g.queueSkill('glutschlag', h.x + dx * 2, h.y + dy * 2);
    run(g, 1);
    expect(behind.hp).toBeLessThan(behind.maxHp);
    expect(rings).toBe(1);
  });

  it('Sonnenweg: each swing sends a wave of glut down the lane', () => {
    const { g, h, dx, dy } = arena('sonnenweg');
    const far = foe(g, h.x + dx * 6, h.y + dy * 6);
    h.glut = 50;
    g.queueSkill('glutschlag', h.x + dx * 2, h.y + dy * 2);
    run(g, 1);
    expect(far.hp).toBeLessThan(far.maxHp);
    expect(h.glut).toBeLessThan(50);
  });

  it('Spiegel der Kathedrale: a blocked melee blow strikes back, a missile does not', () => {
    const { g, h, dx, dy } = arena('spiegelschild');
    const e = foe(g, h.x + dx * 1.2, h.y + dy * 1.2);
    h.stats.block = 1;
    expect(hurtHero(g, 30, 10, e.x, e.y)).toBe(0);
    expect(e.hp).toBeLessThan(e.maxHp);
    const hp = e.hp;
    expect(hurtHero(g, 30, 10, h.x + dx * 0.5, h.y + dy * 0.5)).toBe(0);
    expect(e.hp).toBe(hp);
  });

  it('Wanderfeuer: the whirl carries the knight forward and hits twice', () => {
    const { g, h, dx, dy } = arena('wanderfeuer');
    const x0 = h.x;
    const y0 = h.y;
    let whirls = 0;
    g.bus.on('whirl', () => whirls++);
    h.glut = 80;
    g.queueSkill('flammenwirbel', h.x + dx * 8, h.y + dy * 8);
    run(g, 1.2);
    expect(Math.hypot(h.x - x0, h.y - y0)).toBeGreaterThan(U.wanderDistance * 0.8);
    expect(whirls).toBe(2);
  });

  it('Durchbruch: the charge goes through the enemies in its way', () => {
    for (const unique of [undefined, 'durchbruch'] as const) {
      const { g, h, dx, dy } = arena(unique);
      const a = foe(g, h.x + dx * 2.5, h.y + dy * 2.5);
      const b = foe(g, h.x + dx * 5, h.y + dy * 5);
      h.glut = 80;
      g.queueSkill('schildsturm', h.x + dx * 8, h.y + dy * 8);
      run(g, 1);
      const went = (h.x - (a.x - dx * 2.5)) * dx + (h.y - (a.y - dy * 2.5)) * dy;
      if (unique) {
        expect(a.hp).toBeLessThan(a.maxHp);
        expect(b.hp).toBeLessThan(b.maxHp);
        expect(went).toBeGreaterThan(5);
      } else expect(b.hp).toBe(b.maxHp);
    }
  });

  it('Lockruf: the shout reaches 10 m and drags the enemies in', () => {
    const { g, h, dx, dy } = arena('lockruf');
    const e = foe(g, h.x + dx * 8.5, h.y + dy * 8.5);
    h.glut = 80;
    g.queueSkill('aschenschrei', h.x + dx, h.y + dy);
    run(g, 1);
    expect(Math.hypot(e.x - h.x, e.y - h.y)).toBeLessThan(3);
    expect(e.status.vulnT).toBeGreaterThan(0);
  });

  it('Ring der Blutglut: the nova is paid with life, at full strength', () => {
    const { g, h, dx, dy } = arena('blutglut');
    const e = foe(g, h.x + dx * 2, h.y + dy * 2);
    h.glut = 0;
    g.queueSkill('glutnova', h.x + dx, h.y + dy);
    run(g, 1);
    // (a little life regenerates meanwhile)
    expect(h.hp - (h.stats.maxHp - Math.round(h.stats.maxHp * U.bloodLife))).toBeGreaterThanOrEqual(0);
    expect(h.hp - (h.stats.maxHp - Math.round(h.stats.maxHp * U.bloodLife))).toBeLessThan(5);
    expect(h.cooldowns.glutnova).toBeGreaterThan(0);
    expect(e.hp).toBeLessThan(e.maxHp);
    // too little life left: it fails
    h.cooldowns.glutnova = 0;
    h.hp = Math.round(h.stats.maxHp * U.bloodLife);
    const fails: string[] = [];
    g.bus.on('fail', (f) => fails.push(f.reason));
    g.queueSkill('glutnova', h.x + dx, h.y + dy);
    g.step(1 / 60);
    expect(fails).toContain('life');
  });

  it("Heddas Notlicht: a potion heals half, fills the glut and looses a nova", () => {
    const { g, h, dx, dy } = arena('notlicht');
    const e = foe(g, h.x + dx * 2, h.y + dy * 2);
    h.hp = Math.round(h.stats.maxHp * 0.3);
    h.glut = 10;
    h.potions = 2;
    usePotion(g);
    expect(h.glut).toBe(h.stats.glutMax);
    expect(h.hp).toBe(Math.min(h.stats.maxHp, Math.round(h.stats.maxHp * 0.3) + h.stats.maxHp * h.stats.potionHeal * U.lightHeal));
    expect(e.hp).toBeLessThan(e.maxHp);
  });

  it('Schattenmantel: enemies in the dark do not notice the knight', () => {
    for (const unique of [undefined, 'schattenmantel'] as const) {
      const { g, h, dx, dy } = arena(unique);
      h.glut = 0;
      g.step(1 / 60);
      expect(g.lantern).toBeLessThan(4.5);
      const e = foe(g, h.x + dx * 5, h.y + dy * 5);
      run(g, 1);
      expect(e.state === 'idle').toBe(!!unique);
    }
  });

  it('Mittagssonne: at Lodern every enemy in the light burns; the glut fades faster', () => {
    const plain = arena();
    const { g, h, dx, dy } = arena('mittagssonne');
    expect(h.stats.decayMult).toBeCloseTo(plain.h.stats.decayMult * U.noonDecay);
    const e = foe(g, h.x + dx * 4, h.y + dy * 4);
    h.glut = h.stats.glutMax;
    run(g, 1);
    expect(e.status.burnT).toBeGreaterThan(0);
    expect(e.hp).toBeLessThan(e.maxHp);
  });

  it('Kopfgeldring: elites take more, and a fallen one fills the glut and heals', () => {
    const { g, h, dx, dy } = arena('kopfgeld');
    const ctx = { inLight: false, vulnerable: false, exposed: false };
    const a = rollHeroHit(new Rng(5), h.stats, 1, { ...ctx, elite: true }).amount;
    const b = rollHeroHit(new Rng(5), h.stats, 1, ctx).amount;
    expect(a / b).toBeCloseTo(U.bountyMult, 1);
    const e = g.spawnEnemy('salzgraeber', h.x + dx * 2, h.y + dy * 2, 10, ['flink']);
    h.glut = 10;
    h.hp = Math.round(h.stats.maxHp * 0.5);
    let paid = 0;
    g.bus.on('bounty', () => paid++);
    damageEnemy(g, e, e.hp + 1, false);
    expect(paid).toBe(1);
    expect(h.glut).toBe(h.stats.glutMax);
    expect(h.hp).toBeGreaterThan(h.stats.maxHp * 0.65);
  });

  it('Herz des Erloschenen: an enemy falling in the dark feeds glut and life, one in the light does not', () => {
    const { g, h, dx, dy } = arena('erloschenesHerz');
    const lit = g.spawnEnemy('salzgraeber', h.x + dx * 2, h.y + dy * 2, 10);
    const dark = g.spawnEnemy('salzgraeber', h.x + dx * 3, h.y + dy * 3, 10);
    lit.inLight = true;
    dark.inLight = false;
    h.glut = 10;
    h.hp = Math.round(h.stats.maxHp * 0.5);
    let fed = 0;
    g.bus.on('devour', () => fed++);
    damageEnemy(g, lit, lit.hp + 1, false);
    expect(fed).toBe(0);
    expect(h.glut).toBe(10);
    damageEnemy(g, dark, dark.hp + 1, false);
    expect(fed).toBe(1);
    expect(h.glut).toBe(10 + U.devourGlut);
    expect(h.hp).toBeCloseTo(Math.round(h.stats.maxHp * 0.5) + h.stats.maxHp * U.devourHeal, 5);
  });

  it('Schattensprung: the roll reaches twice as far and lands with a nova', () => {
    const { g, h, dx, dy } = arena('schattensprung');
    const x0 = h.x;
    const y0 = h.y;
    let novas = 0;
    g.bus.on('nova', () => novas++);
    g.queueSkill('rolle', h.x + dx * 9, h.y + dy * 9);
    run(g, 0.6);
    expect(Math.hypot(h.x - x0, h.y - y0)).toBeGreaterThan(SKILL_PARAMS.rollDistance * 1.6);
    expect(novas).toBe(1);
    expect(h.cooldowns.rolle).toBeGreaterThan(3);
  });
});
