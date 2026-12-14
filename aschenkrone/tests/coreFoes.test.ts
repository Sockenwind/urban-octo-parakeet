import { describe, expect, it } from 'vitest';
import { angleTo, dist } from '../src/core/math';
import { CORE_FOES as C } from '../src/data/coreEnemies';
import { damageEnemy } from '../src/game/combat';
import { coreSkill } from '../src/game/coreFoes';
import type { EnemyTypeId } from '../src/data/enemies';
import { Game } from '../src/game/game';
import { circleFree } from '../src/world/collision';
import { clearLine } from '../src/world/pathfinding';

/** A core floor without its own enemies; the hero untouchable unless a test wants him hurt. */
function core(seed = 7) {
  const g = new Game(seed);
  g.startFloor(13);
  g.enemies = [];
  g.objects = g.objects.filter((o) => o.kind !== 'brazier');
  return g;
}

/** The point `len` m from the hero along the first open line of floor (radius `r`). */
function open(g: Game, len: number, r = 0.5): { x: number; y: number } {
  const h = g.hero;
  for (let k = 0; k < 64; k++) {
    const a = (k / 64) * Math.PI * 2;
    const x = h.x + Math.sin(a) * len;
    const y = h.y + Math.cos(a) * len;
    if (circleFree(g.map, x, y, r) && clearLine(g.map, h.x, h.y, x, y, r)) return { x, y };
  }
  throw new Error('no open line from the start');
}

/** A floor spot between `min` and `max` m from the hero that no light reaches. */
function dark(g: Game, min: number, max: number): { x: number; y: number } {
  const h = g.hero;
  for (let y = 1; y < g.map.h - 1; y++)
    for (let x = 1; x < g.map.w - 1; x++) {
      const d = dist(x + 0.5, y + 0.5, h.x, h.y);
      if (d >= min && d <= max && circleFree(g.map, x + 0.5, y + 0.5, 0.45) && !g.inLight(x + 0.5, y + 0.5)) return { x: x + 0.5, y: y + 0.5 };
    }
  throw new Error('no dark floor near the start');
}

function foe(g: Game, id: EnemyTypeId, at: { x: number; y: number }) {
  const e = g.spawnEnemy(id, at.x, at.y, 18);
  e.state = 'chase';
  return e;
}

const run = (g: Game, seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / 60) g.step(1 / 60);
};

describe('the core enemies', () => {
  it('Gefallener: his shield catches direct blows from the front, not from behind, not fire, not while he swings', () => {
    const g = core();
    const h = g.hero;
    const e = foe(g, 'gefallener', open(g, 2));
    let glanced = 0;
    g.bus.on('armorHit', () => glanced++);
    e.maxHp = e.hp = 10000;
    e.facing = angleTo(e.x, e.y, h.x, h.y);
    const took = (o?: Parameters<typeof damageEnemy>[4]) => {
      const hp = e.hp;
      damageEnemy(g, e, 100, false, o);
      return hp - e.hp;
    };
    expect(took()).toBeCloseTo(100 * C.shieldTaken);
    expect(took({ direct: false, fire: true })).toBeCloseTo(100);
    e.phase = 'windup';
    expect(took()).toBeCloseTo(100);
    e.phase = 'none';
    e.facing += Math.PI;
    expect(took()).toBeCloseTo(100);
    expect(glanced).toBe(1);
  });

  it('Gefallener: from range he aims a shield charge along a line and runs into the hero', () => {
    const g = core();
    const h = g.hero;
    const e = foe(g, 'gefallener', open(g, 6, 0.7));
    e.skillT = 0;
    const hp = h.hp;
    let rams = 0;
    g.bus.on('knightRam', () => rams++);
    g.step(1 / 60);
    expect(e.special).toBe('aim');
    expect(g.telegraphs.some((t) => t.ownerId === e.id && t.shape === 'line')).toBe(true);
    run(g, C.dashWindup + 1);
    expect(rams).toBe(1);
    expect(h.hp).toBeLessThan(hp);
    expect(dist(e.x, e.y, h.x, h.y)).toBeLessThan(2);
  });

  it('Leerenwandler: from the dark it rises in the dark close to the hero, never inside the light', () => {
    const g = core(2);
    const h = g.hero;
    // a lantern burning low: the light no longer reaches the open floor around the hero
    h.glut = h.stats.glutMax * 0.3;
    g.step(1 / 60);
    const e = foe(g, 'leerenwandler', dark(g, g.lantern + 3, g.lantern + 6));
    e.skillT = 0;
    let rose = 0;
    g.bus.on('voidRise', () => rose++);
    const d0 = dist(e.x, e.y, h.x, h.y);
    g.step(1 / 60);
    expect(e.special).toBe('blink');
    run(g, C.blinkWindup + 0.05);
    expect(rose).toBe(1);
    expect(dist(e.x, e.y, h.x, h.y)).toBeLessThan(d0 - 1);
    expect(dist(e.x, e.y, h.x, h.y)).toBeGreaterThan(g.lantern);
    expect(e.special).toBe(null);
    expect(e.skillT).toBeGreaterThan(C.blinkCooldown * 0.8);
  });

  it('Leerenwandler: no blink out of the light or into a lit room', () => {
    const g = core();
    const h = g.hero;
    g.step(1 / 60);
    const e = foe(g, 'leerenwandler', dark(g, g.lantern + 3, g.lantern + 6));
    e.skillT = 0;
    e.inLight = true;
    expect(coreSkill(g, e, dist(e.x, e.y, h.x, h.y), 1 / 60)).toBe(false);
    e.inLight = false;
    g.lights.push({ x: h.x, y: h.y, r: 40 });
    e.skillT = 0;
    expect(coreSkill(g, e, dist(e.x, e.y, h.x, h.y), 1 / 60)).toBe(false);
    expect(e.special).toBe(null);
  });

  it('Sonnenrest: its blow is its own burst; it hurts the hero and sets off the remnants beside it', () => {
    const g = core();
    const h = g.hero;
    const e = foe(g, 'sonnenrest', open(g, 1.6, 0.45));
    const other = g.spawnEnemy('sonnenrest', e.x + (e.x - h.x) * 0.5, e.y + (e.y - h.y) * 0.5, 18);
    let bursts = 0;
    let hurt = 0;
    g.bus.on('sunBurst', () => bursts++);
    g.bus.on('heroHurt', (a) => (hurt += a.amount));
    run(g, e.def.attack.windup + 0.5);
    expect(e.alive).toBe(false);
    expect(e.spent).toBe(true);
    expect(hurt).toBeGreaterThan(0);
    expect(other.alive).toBe(false);
    // the one caught in it goes off a moment later; the one that burst does not go off twice
    expect(g.telegraphs.filter((t) => t.blast?.kind === 'sun')).toHaveLength(1);
    run(g, C.sunDelay + 0.1);
    expect(bursts).toBe(2);
  });

  it('Sonnenrest: slain, it bursts a moment later and burns the other enemies, bosses barely', () => {
    const g = core();
    const h = g.hero;
    g.god = true;
    const e = foe(g, 'sonnenrest', open(g, 6, 0.5));
    const near = g.spawnEnemy('gefallener', e.x + 0.9, e.y, 18);
    const far = g.spawnEnemy('gefallener', e.x + C.sunDeathRadius + 3, e.y, 18);
    near.state = far.state = 'idle';
    damageEnemy(g, e, e.maxHp * 2, false);
    expect(e.alive).toBe(false);
    const blast = g.telegraphs.find((t) => t.blast?.kind === 'sun');
    expect(blast?.size).toBe(C.sunDeathRadius);
    run(g, C.sunDelay + 0.1);
    expect(near.maxHp - near.hp).toBeCloseTo(near.maxHp * C.sunFoeShare, 0);
    expect(far.hp).toBe(far.maxHp);
    expect(h.dead).toBe(false);
  });
});
