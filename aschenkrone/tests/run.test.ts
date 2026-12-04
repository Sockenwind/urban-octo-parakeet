import { describe, expect, it } from 'vitest';
import { botRun } from './bot';

describe('full run', () => {
  it('a bot can play from floor 1 to the defeated Grubenvogt', () => {
    const r = botRun(1234);
    expect(r.g.mode).toBe('victory');
    expect(r.exits).toBe(5);
    expect(r.g.hero.level).toBeGreaterThanOrEqual(10);
    expect(r.g.drops.length + r.g.hero.inventory.filter(Boolean).length).toBeGreaterThan(5);
  }, 300000);
});
