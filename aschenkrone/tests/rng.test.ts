import { describe, expect, it } from 'vitest';
import { Rng, hashString, mixSeed } from '../src/core/rng';

describe('Rng', () => {
  it('is deterministic for equal seeds', () => {
    const a = new Rng(1234);
    const b = new Rng(1234);
    for (let i = 0; i < 1000; i++) expect(a.next()).toBe(b.next());
  });

  it('differs for different seeds', () => {
    const a = new Rng(1);
    const b = new Rng(2);
    let same = 0;
    for (let i = 0; i < 100; i++) if (a.next() === b.next()) same++;
    expect(same).toBeLessThan(3);
  });

  it('stays in range and is roughly uniform', () => {
    const r = new Rng(99);
    const buckets = new Array(10).fill(0);
    for (let i = 0; i < 20000; i++) {
      const v = r.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      buckets[Math.floor(v * 10)]++;
    }
    for (const b of buckets) expect(b).toBeGreaterThan(1700);
    for (let i = 0; i < 1000; i++) {
      const n = r.int(3, 7);
      expect(n).toBeGreaterThanOrEqual(3);
      expect(n).toBeLessThanOrEqual(7);
    }
  });

  it('forks reproducibly and hashes stably', () => {
    expect(new Rng(5).fork('loot').next()).toBe(new Rng(5).fork('loot').next());
    expect(new Rng(5).fork('loot').next()).not.toBe(new Rng(5).fork('ai').next());
    expect(hashString('abc')).toBe(hashString('abc'));
    expect(mixSeed(1, 'a')).toBe(mixSeed(1, 'a'));
    expect(mixSeed(1, 'a')).not.toBe(mixSeed(2, 'a'));
  });
});
