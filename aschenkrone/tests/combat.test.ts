import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { COMBAT, HERO, armorReduction, xpToNext } from '../src/data/balance';
import { BOSS } from '../src/data/enemies';
import { mitigate, rollHeroHit } from '../src/combat/damage';
import { Game } from '../src/game/game';
import { computeStats } from '../src/items/stats';
import { startLantern, startWeapon } from '../src/items/itemGen';

describe('damage formulas', () => {
  it('armor reduction grows monotonically with armor and is capped at 75 %', () => {
    let prev = -1;
    for (let a = 0; a <= 5000; a += 25) {
      const r = armorReduction(a, 5);
      expect(r).toBeGreaterThanOrEqual(prev);
      expect(r).toBeLessThanOrEqual(COMBAT.armorCap);
      prev = r;
    }
    expect(armorReduction(1e9, 1)).toBe(COMBAT.armorCap);
    expect(armorReduction(0, 3)).toBe(0);
    // higher attacker level means less reduction
    expect(armorReduction(50, 1)).toBeGreaterThan(armorReduction(50, 7));
  });

  it('mitigation never drops below 1 damage', () => {
    expect(mitigate(1, 10000, 1)).toBe(1);
    expect(mitigate(100, 0, 1)).toBe(100);
  });

  it('hero hits respect weapon range, crits and the light bonus', () => {
    const s = computeStats(1, { weapon: startWeapon(), shield: null, lantern: startLantern(), helm: null, chest: null, boots: null, ring: null });
    const rng = new Rng(3);
    let crits = 0;
    let sumLight = 0;
    let sumDark = 0;
    for (let i = 0; i < 4000; i++) {
      const a = rollHeroHit(rng, s, 1, { inLight: false, vulnerable: false, exposed: false }, { basic: true });
      if (a.crit) crits++;
      else {
        expect(a.amount).toBeGreaterThanOrEqual(5);
        expect(a.amount).toBeLessThanOrEqual(9);
        sumDark += a.amount;
      }
      const b = rollHeroHit(rng, s, 1, { inLight: true, vulnerable: false, exposed: false }, { basic: true });
      if (!b.crit) sumLight += b.amount;
    }
    expect(crits / 4000).toBeGreaterThan(0.03);
    expect(crits / 4000).toBeLessThan(0.07);
    expect(sumLight).toBeGreaterThan(sumDark * 1.08);
  });

  it('xp curve follows round(50 * L^1.5)', () => {
    expect(xpToNext(1)).toBe(50);
    expect(xpToNext(4)).toBe(400);
    for (let l = 1; l < 10; l++) expect(xpToNext(l + 1)).toBeGreaterThan(xpToNext(l));
  });
});

describe('combat simulation', () => {
  it('the hero kills an enemy, gains xp and sparks; enemies hurt the hero', () => {
    const g = new Game(11);
    g.startFloor(1);
    g.enemies = [];
    const h = g.hero;
    const e = g.spawnEnemy('aschling', h.x + 1, h.y, 1);
    e.state = 'chase';
    g.setIntent({ kind: 'attack', targetId: e.id, held: true });
    for (let i = 0; i < 600 && e.alive; i++) g.step(1 / 60);
    expect(e.alive).toBe(false);
    expect(h.xp).toBeGreaterThan(0);
    expect(g.stats.kills).toBe(1);
    expect(g.pickups.some((p) => p.kind === 'spark')).toBe(true);

    const hp0 = h.hp;
    g.setIntent({ kind: 'none' });
    const s = g.spawnEnemy('salzgraeber', h.x + 1.2, h.y, 4);
    s.state = 'chase';
    for (let i = 0; i < 400; i++) g.step(1 / 60);
    expect(h.hp).toBeLessThan(hp0);
  });

  it('potions heal, death switches mode and respawn restores the hero', () => {
    const g = new Game(12);
    g.startFloor(1);
    const h = g.hero;
    h.hp = 20;
    const before = h.potions;
    g.drinkPotion();
    expect(h.hp).toBeGreaterThan(20);
    expect(h.potions).toBe(before - 1);
    g.enemies = [];
    const e = g.spawnEnemy('salzgraeber', h.x + 1, h.y, 7);
    e.state = 'chase';
    h.hp = 5;
    for (let i = 0; i < 600 && !h.dead; i++) g.step(1 / 60);
    expect(h.dead).toBe(true);
    expect(g.mode).toBe('dead');
    h.potions = 0;
    g.respawn();
    expect(h.dead).toBe(false);
    expect(h.hp).toBe(h.stats.maxHp);
    expect(g.mode).toBe('play');
    // the brazier tops the flasks up (no death spiral at the boss, who heals fully)
    expect(h.potions).toBe(HERO.potionsBrazier);
    h.potions = HERO.potionsMax;
    g.respawn();
    expect(h.potions).toBe(HERO.potionsMax);
  });

  it("the pit warden's telegraphed stomp and charge hit harder than his hammer", () => {
    expect(BOSS.stompMult).toBeGreaterThan(1);
    expect(BOSS.chargeMult).toBeGreaterThan(BOSS.stompMult);
  });

  it('a whole floor can be cleared by a simulated hero without errors', () => {
    const g = new Game(5);
    g.startFloor(1);
    g.god = true;
    let steps = 0;
    while (g.enemies.some((e) => e.alive && e.def.behavior !== 'shadow') && steps < 60 * 600) {
      const h = g.hero;
      let best = null as null | (typeof g.enemies)[number];
      let bd = Infinity;
      for (const e of g.enemies) {
        if (!e.alive) continue;
        const fd = g.flow.distAt(e.x, e.y);
        const d = Number.isFinite(fd) ? fd : 100 + Math.hypot(e.x - g.hero.x, e.y - g.hero.y);
        if (d < bd) {
          bd = d;
          best = e;
        }
      }
      if (best && (g.intent.kind !== 'attack' || g.intent.targetId !== best.id)) g.setIntent({ kind: 'attack', targetId: best.id, held: true });
      if (!best) break;
      if (steps % 120 === 0 && h.glut > 40) g.queueSkill('flammenwirbel', h.x, h.y, 0);
      g.step(1 / 60);
      steps++;
    }
    expect(g.enemies.filter((e) => e.alive && e.def.behavior !== 'shadow').length).toBe(0);
    expect(g.hero.level).toBeGreaterThanOrEqual(3);
  });
});

describe('potions', () => {
  it('reports why a potion was not used', () => {
    const g = new Game(31);
    g.startFloor(1);
    const reasons: string[] = [];
    g.bus.on('fail', (e) => reasons.push(e.reason));
    const h = g.hero;
    h.hp = h.stats.maxHp;
    g.drinkPotion();
    expect(reasons).toContain('hpFull');
    h.hp = 10;
    g.drinkPotion();
    g.drinkPotion();
    expect(reasons).toContain('cooldown');
    h.potions = 0;
    h.potionCd = 0;
    g.drinkPotion();
    expect(reasons).toContain('potions');
  });

  it('potions on the ground fly to the hero when there is room', () => {
    const g = new Game(32);
    g.startFloor(1);
    g.enemies = [];
    const h = g.hero;
    h.potions = 2;
    g.pickups.push({ id: g.newId(), kind: 'potion', x: h.x + 1.8, y: h.y, px: h.x + 1.8, py: h.y, vx: 0, vy: 0, t: 0, homing: false, alive: true, value: 0 });
    for (let i = 0; i < 90; i++) g.step(1 / 60);
    expect(h.potions).toBe(3);
  });
});
