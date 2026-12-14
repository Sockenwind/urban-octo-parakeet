import { describe, expect, it } from 'vitest';
import { BELL_NOTES, BOSS_CLANKS, CHORDS, DRUMS, FIGURES, MUSIC, PULSE, TENSION, hz, inScale, type ChordId } from '../src/data/music';
import { Game } from '../src/game/game';
import { musicPlace, tension } from '../src/game/tension';

describe('music data', () => {
  it('everything stays in D Phrygian', () => {
    for (const [id, notes] of Object.entries(CHORDS)) for (const n of notes) expect(inScale(n), `${id}: ${n}`).toBe(true);
    for (const n of BELL_NOTES) expect(inScale(n)).toBe(true);
    for (const n of PULSE) expect(inScale(n)).toBe(true);
    // bell figures are snapped down by a half step when they leave the mode: that always lands in it
    for (const n of BELL_NOTES) for (const fig of FIGURES) for (const s of fig) expect(inScale(n + s) || inScale(n + s - 1)).toBe(true);
    expect(hz(12)).toBeCloseTo(146.84, 1);
  });

  it('progressions use known chords and hold longer than the crossfade', () => {
    for (const [place, m] of Object.entries(MUSIC)) {
      expect(m.progression.length, place).toBeGreaterThan(1);
      for (const [id, dur] of m.progression) {
        expect(CHORDS[id as ChordId], `${place}: ${id}`).toBeDefined();
        expect(dur).toBeGreaterThanOrEqual(6);
      }
      for (const [a, b] of m.swaps) {
        expect(m.progression.some(([id]) => id === a)).toBe(true);
        expect(CHORDS[b]).toBeDefined();
      }
      expect(m.bells[0]).toBeLessThan(m.bells[1]);
    }
  });

  it('drum pattern lies within two bars of eighths', () => {
    for (const [e] of DRUMS) expect(e >= 0 && e < 16).toBe(true);
    for (const e of BOSS_CLANKS) expect(e >= 0 && e < 16).toBe(true);
    expect(PULSE).toHaveLength(16);
  });
});

describe('tension', () => {
  const mine = () => {
    const g = new Game(7);
    g.startFloor(2);
    // only the enemies placed by the test count
    for (const e of g.enemies) e.alive = false;
    return g;
  };

  it('is silent in the settlement and in a quiet mine', () => {
    const g = new Game(7);
    g.startHub();
    expect(musicPlace(g)).toBe('hub');
    expect(tension(g)).toBe(0);
    const m = mine();
    expect(musicPlace(m)).toBe('mine');
    expect(tension(m)).toBe(0);
  });

  it('grows with enemies hunting the hero nearby; idle and distant ones do not count, elites double', () => {
    const g = mine();
    const h = g.hero;
    const near = (elite = false) => {
      const e = g.spawnEnemy('aschling', h.x + 2, h.y + 1, 3, elite ? ['flink'] : undefined);
      e.state = 'chase';
      return e;
    };
    near();
    expect(tension(g)).toBeCloseTo(1 / TENSION.full);
    const idle = near();
    idle.state = 'idle';
    expect(tension(g)).toBeCloseTo(1 / TENSION.full);
    const far = near();
    far.x = h.x + TENSION.radius + 5;
    expect(tension(g)).toBeCloseTo(1 / TENSION.full);
    near(true);
    expect(tension(g)).toBeCloseTo((1 + TENSION.eliteWeight) / TENSION.full);
    for (let i = 0; i < 6; i++) near();
    expect(tension(g)).toBe(1);
    h.dead = true;
    expect(tension(g)).toBe(0);
  });

  it('the awake boss turns the music to the boss and fills the drums', () => {
    const g = mine();
    const b = g.spawnEnemy('grubenvogt', g.hero.x + 30, g.hero.y, 12);
    b.boss = { phase: 1, move: 'hammer', awake: false, summonT: 0, summonsLeft: 0, chargeDirX: 0, chargeDirY: 0, chargeLeft: 0, caged: true, waxT: 0, waxSpread: 0 };
    b.state = 'chase';
    expect(musicPlace(g)).toBe('mine');
    expect(tension(g)).toBe(0);
    b.boss.awake = true;
    expect(musicPlace(g)).toBe('boss');
    expect(tension(g)).toBe(1);
  });
  it('the core has its own music, and the Extinguished his own when he wakes', () => {
    const g = new Game(7);
    g.startFloor(14);
    for (const e of g.enemies) e.alive = false;
    expect(musicPlace(g)).toBe('core');
    const b = g.spawnEnemy('erloschener', g.hero.x + 30, g.hero.y, 21);
    b.boss = { phase: 1, move: 'sweep', awake: true, summonT: 0, summonsLeft: 0, chargeDirX: 0, chargeDirY: 0, chargeLeft: 0, caged: true, waxT: 0, waxSpread: 0 };
    expect(musicPlace(g)).toBe('king');
    expect(MUSIC.king.boss).toBe(true);
    expect(MUSIC.core.boss).toBeFalsy();
  });
});
