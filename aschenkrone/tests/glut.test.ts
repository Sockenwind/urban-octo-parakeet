import { describe, expect, it } from 'vitest';
import { GLUT, glutState, lightRadius } from '../src/data/balance';
import { Game } from '../src/game/game';
import { generateItem } from '../src/items/itemGen';
import { Rng } from '../src/core/rng';

describe('lantern', () => {
  it('light radius goes from 3 m (empty) to 12 m (full) plus bonus', () => {
    expect(lightRadius(0, 100)).toBe(3);
    expect(lightRadius(100, 100)).toBe(12);
    expect(lightRadius(50, 100)).toBeCloseTo(7.5);
    expect(lightRadius(100, 100, 2)).toBe(14);
    expect(lightRadius(0, 100, -5)).toBe(2);
    for (let g = 0; g < 100; g += 5) expect(lightRadius(g + 5, 100)).toBeGreaterThan(lightRadius(g, 100));
  });

  it('glut states switch at 0, 25 % and 90 %', () => {
    expect(glutState(0, 100)).toBe('finsternis');
    expect(glutState(1, 100)).toBe('daemmer');
    expect(glutState(24.9, 100)).toBe('daemmer');
    expect(glutState(25, 100)).toBe('glimmen');
    expect(glutState(89.9, 100)).toBe('glimmen');
    expect(glutState(90, 100)).toBe('lodern');
    expect(glutState(135, 150)).toBe('lodern');
  });

  function awayFromBraziers(g: Game): void {
    const h = g.hero;
    const room = g.layout.rooms.find((r) => !g.layout.braziers.some((b) => Math.hypot(b.x - r.cx, b.y - r.cy) < 9))!;
    h.x = h.px = room.cx + 0.5;
    h.y = h.py = room.cy + 0.5;
    g.enemies = [];
  }

  it('glut decays away from braziers and regenerates next to a lit one', () => {
    const g = new Game(21);
    g.startFloor(1);
    awayFromBraziers(g);
    g.hero.glut = 50;
    for (let i = 0; i < 600; i++) g.step(1 / 60);
    expect(g.hero.glut).toBeCloseTo(50 - GLUT.decay * 10, 0);
    const b = g.objects.find((o) => o.kind === 'brazier' && o.active)!;
    g.hero.x = g.hero.px = b.x + 1.2;
    g.hero.y = g.hero.py = b.y;
    for (let i = 0; i < 120; i++) g.step(1 / 60);
    expect(g.hero.glut).toBeGreaterThan(50 - GLUT.decay * 10 + 8);
  });

  it('Dämmer lets shadow brood appear and emits state changes', () => {
    const g = new Game(22);
    g.startFloor(1);
    awayFromBraziers(g);
    g.god = true;
    const states: string[] = [];
    g.bus.on('glutState', (e) => states.push(e.state));
    g.hero.glut = 10;
    for (let i = 0; i < 60 * 12; i++) g.step(1 / 60);
    expect(states).toContain('daemmer');
    expect(g.enemies.some((e) => e.def.behavior === 'shadow')).toBe(true);
  });

  it('the Vogtslaterne stops the decay', () => {
    const g = new Game(23);
    g.startFloor(1);
    awayFromBraziers(g);
    g.hero.equipment.lantern = generateItem(new Rng(1), 7, { unique: 'vogtslaterne' });
    g.recomputeStats();
    g.hero.glut = 40;
    for (let i = 0; i < 600; i++) g.step(1 / 60);
    expect(g.hero.glut).toBe(40);
    expect(g.hero.stats.lightBonus).toBeGreaterThanOrEqual(2);
  });

  it('skills cost glut, Glutnova consumes everything', () => {
    const g = new Game(24);
    g.startFloor(1);
    awayFromBraziers(g);
    const h = g.hero;
    h.level = 8;
    g.recomputeStats();
    h.glut = 60;
    g.queueSkill('flammenwirbel', h.x + 1, h.y);
    g.step(1 / 60);
    expect(h.glut).toBeLessThanOrEqual(40.1);
    for (let i = 0; i < 60; i++) g.step(1 / 60);
    h.glut = 70;
    g.queueSkill('glutnova', h.x + 1, h.y);
    g.step(1 / 60);
    expect(h.glut).toBe(0);
    expect(h.cooldowns.glutnova).toBeGreaterThan(19);
    // not enough glut: nothing happens
    for (let i = 0; i < 60; i++) g.step(1 / 60);
    h.glut = 5;
    g.queueSkill('aschenschrei', h.x + 1, h.y);
    g.step(1 / 60);
    expect(h.action).toBeNull();
  });
});
