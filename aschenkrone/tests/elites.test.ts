import { describe, expect, it } from 'vitest';
import { angleTo } from '../src/core/math';
import { ELITE, ELITE_AFFIXES, type EliteAffixId } from '../src/data/enemies';
import { damageEnemy } from '../src/game/combat';
import { eliteTick, updateElites } from '../src/game/eliteSystem';
import { Game } from '../src/game/game';

/** A fresh floor without its own enemies, and an elite beside the hero. */
function arena(affixes: EliteAffixId[], dx = 2) {
  const g = new Game(41);
  g.startFloor(1);
  g.enemies = [];
  const h = g.hero;
  const e = g.spawnEnemy('salzgraeber', h.x + dx, h.y, 3, affixes);
  return { g, h, e };
}

const run = (g: Game, seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / 60) g.step(1 / 60);
};

describe('elite affixes', () => {
  it('come in floor by floor; every one of them shows up by act 2', () => {
    const seen = new Set<EliteAffixId>();
    for (const seed of [1, 2, 3])
      for (let n = 1; n <= 12; n++) {
        const g = new Game(seed);
        g.startFloor(n);
        for (const e of g.enemies)
          for (const a of e.elite ?? []) {
            expect(ELITE.from[a]).toBeLessThanOrEqual(n);
            seen.add(a);
          }
      }
    expect([...seen].sort()).toEqual([...ELITE_AFFIXES].sort());
  });

  it('are announced once, when the elite notices the hero', () => {
    const { g, e } = arena(['flink']);
    let n = 0;
    g.bus.on('eliteAlert', (a) => a.enemyId === e.id && n++);
    updateElites(g, 0);
    expect(n).toBe(0);
    e.state = 'chase';
    updateElites(g, 0);
    updateElites(g, 0);
    expect(n).toBe(1);
  });

  it('gepanzert: direct hits from the front glance off, the back and fire take full damage', () => {
    const { g, h, e } = arena(['gepanzert']);
    let glanced = 0;
    g.bus.on('armorHit', () => glanced++);
    e.maxHp = e.hp = 10000;
    e.facing = angleTo(e.x, e.y, h.x, h.y);
    let hp = e.hp;
    damageEnemy(g, e, 100, false);
    expect(hp - e.hp).toBeCloseTo(100 * ELITE.armorTaken);
    expect(glanced).toBe(1);
    hp = e.hp;
    damageEnemy(g, e, 100, false, { direct: false, fire: true });
    expect(hp - e.hp).toBeCloseTo(100);
    e.facing += Math.PI;
    hp = e.hp;
    damageEnemy(g, e, 100, false);
    expect(hp - e.hp).toBeCloseTo(100);
    expect(glanced).toBe(1);
    expect(e.turn).toBe(ELITE.armorTurn);
  });

  it('schirmend: allies close to it take less, the warden itself and far ones do not', () => {
    const { g, e } = arena(['schirmend'], 3);
    const near = g.spawnEnemy('aschling', e.x + 1, e.y, 3);
    const far = g.spawnEnemy('aschling', e.x + ELITE.wardRadius + 3, e.y, 3);
    updateElites(g, 0);
    expect(near.warded).toBe(true);
    expect(far.warded).toBe(false);
    expect(e.warded).toBe(false);
    const hit = (x: typeof e) => {
      x.maxHp = x.hp = 1000;
      damageEnemy(g, x, 100, false);
      return 1000 - x.hp;
    };
    expect(hit(near)).toBeCloseTo(100 * ELITE.wardTaken);
    expect(hit(far)).toBeCloseTo(100);
    expect(hit(e)).toBeCloseTo(100);
  });

  it('spaltend: a slain elite falls apart into two smaller, weaker copies', () => {
    const { g, e } = arena(['spaltend']);
    damageEnemy(g, e, e.hp + 1, false);
    const copies = g.enemies.filter((o) => o.alive && o.def.id === 'salzgraeber');
    expect(copies).toHaveLength(ELITE.splitCount);
    for (const c of copies) {
      expect(c.elite).toBeNull();
      expect(c.scale).toBe(ELITE.splitScale);
      expect(c.maxHp).toBe(Math.round(e.maxHp * ELITE.splitHp));
      expect(c.dmg).toBeCloseTo(e.dmg * ELITE.splitDmg);
    }
  });

  it('berstend: after death a circle swells and bursts – it hurts a hero who stays, not one who left', () => {
    const stay = arena(['berstend'], 1);
    stay.g.setIntent({ kind: 'none' });
    damageEnemy(stay.g, stay.e, stay.e.hp + 1, false);
    expect(stay.g.telegraphs.some((t) => t.blast?.kind === 'burst')).toBe(true);
    const hp0 = stay.h.hp;
    run(stay.g, ELITE.burstWindup + 0.1);
    expect(stay.h.hp).toBeLessThan(hp0);

    const leave = arena(['berstend'], 1);
    damageEnemy(leave.g, leave.e, leave.e.hp + 1, false);
    leave.h.x -= 6;
    const hp1 = leave.h.hp;
    run(leave.g, ELITE.burstWindup + 0.1);
    expect(leave.h.hp).toBe(hp1);
  });

  it('fesselnd: chains close where the hero stood and slow a hero who stays', () => {
    const { g, h, e } = arena(['fesselnd'], 4);
    e.state = 'chase';
    e.status.stunT = 60;
    e.bindT = 0;
    eliteTick(g, e, 1 / 60);
    const chain = g.telegraphs.find((t) => t.blast?.kind === 'bind');
    expect(chain).toBeDefined();
    expect(chain!.x).toBeCloseTo(h.x);
    run(g, ELITE.bindWindup + 0.05);
    expect(h.boundT).toBeGreaterThan(0);

    // a roll slips them
    const r = arena(['fesselnd'], 4);
    r.e.state = 'chase';
    r.e.status.stunT = 60;
    r.e.bindT = 0;
    eliteTick(r.g, r.e, 1 / 60);
    r.h.invulnT = 5;
    run(r.g, ELITE.bindWindup + 0.05);
    expect(r.h.boundT).toBe(0);
  });
});
