import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { CLASSES, lightPowerMult } from '../src/data/classes';
import { BASE_BY_ID } from '../src/data/bases';
import { SKILL_PARAMS } from '../src/data/skills';
import { CLASS_BRANCHES, KEYSTONE_PARAMS, TALENTS, talentClass } from '../src/data/talents';
import { Game } from '../src/game/game';
import { addRune } from '../src/game/runes';
import { applySave, makeSave, parseSave } from '../src/game/save';
import { equipProblem } from '../src/items/inventory';
import { generateItem } from '../src/items/itemGen';
import { heroDamageBuff } from '../src/game/runeEffects';
import { clearLine, clearShot } from '../src/world/pathfinding';
import { FLOOR, TileMap, WALL } from '../src/world/tilemap';

function weaver(level: number, seed = 5): Game {
  const g = new Game(seed, 'weberin');
  g.startFloor(1);
  g.hero.level = level;
  g.recomputeStats();
  g.hero.hp = g.hero.stats.maxHp;
  g.hero.glut = 100;
  return g;
}

/** A spot in a room without braziers; every enemy of the floor removed. */
function emptyRoom(g: Game): { x: number; y: number } {
  const room = g.layout.rooms.find((r) => r.w >= 12 && !g.layout.braziers.some((b) => Math.hypot(b.x - r.cx, b.y - r.cy) < 9)) ?? g.layout.rooms[1];
  g.enemies = [];
  g.hero.x = g.hero.px = room.cx + 0.5;
  g.hero.y = g.hero.py = room.cy + 0.5;
  return { x: g.hero.x, y: g.hero.y };
}

function run(g: Game, seconds: number): void {
  for (let i = 0; i < seconds * 60; i++) g.step(1 / 60);
}

describe('Lichtweberin: class basics', () => {
  it('starts with less life and armor, a willow rod and a salt prism', () => {
    const k = new Game(1);
    const w = new Game(1, 'weberin');
    expect(w.hero.cls).toBe('weberin');
    expect(w.hero.stats.maxHp).toBe(CLASSES.weberin.hp);
    expect(w.hero.stats.maxHp).toBeLessThan(k.hero.stats.maxHp);
    expect(w.hero.equipment.weapon?.base).toBe('weidenrute');
    expect(w.hero.equipment.shield?.base).toBe('salzprisma');
    expect(w.hero.stats.shield).toBe(false);
    expect(w.hero.stats.block).toBe(0);
    expect(w.hero.stats.refract).toBeGreaterThan(0);
  });

  it('Lichtmacht: +0 % in the dark up to +50 % at full light, full during Mittagsglut', () => {
    expect(lightPowerMult(CLASSES.weberin.lightPower, 3)).toBe(1);
    expect(lightPowerMult(CLASSES.weberin.lightPower, 12)).toBeCloseTo(1.5);
    expect(lightPowerMult(CLASSES.weberin.lightPower, 7.5)).toBeCloseTo(1.25);
    expect(lightPowerMult(CLASSES.weberin.lightPower, 2, true)).toBeCloseTo(1.5);
    expect(lightPowerMult(CLASSES.ritter.lightPower, 12)).toBe(1);
    const g = weaver(8);
    g.lantern = 3;
    expect(heroDamageBuff(g)).toBe(1);
    g.hero.noonT = 2;
    expect(heroDamageBuff(g)).toBeCloseTo(1.5);
  });

  it('finds only her own weapons and off hands; cannot wear the knight’s', () => {
    const rng = new Rng(3);
    for (let i = 0; i < 200; i++) {
      const it = generateItem(rng, 1 + (i % 15), { rarity: 'rare', cls: 'weberin' });
      const b = BASE_BY_ID[it.base];
      expect(!b.cls || b.cls === 'weberin').toBe(true);
      if (b.prism) {
        expect(it.refract).toBeGreaterThanOrEqual(b.prism.refract[0]);
        expect(it.affixes.some((a) => a.id === 'bollwerk')).toBe(false);
      }
    }
    const g = weaver(5);
    const sword = generateItem(rng, 3, { base: 'kurzschwert' });
    expect(equipProblem(g.hero, sword)).toBe('class');
    const staff = generateItem(rng, 3, { base: 'salzstab' });
    expect(equipProblem(g.hero, staff)).toBeNull();
  });

  it('save v8 keeps the class; older saves become Ash Knights', () => {
    const g = weaver(6);
    addRune(g, 'faecher');
    const s = parseSave(JSON.parse(JSON.stringify(makeSave(g))))!;
    expect(s.hero.cls).toBe('weberin');
    expect(s.hero.runesFound).toEqual(['faecher']);
    const g2 = new Game(s.seed, s.hero.cls);
    applySave(g2, s);
    expect(g2.hero.cls).toBe('weberin');
    expect(g2.hero.stats.maxHp).toBe(g.hero.stats.maxHp);
    const old = JSON.parse(JSON.stringify(makeSave(new Game(4))));
    old.version = 7;
    delete old.hero.cls;
    expect(parseSave(old)!.hero.cls).toBe('ritter');
    // a knight's rune in a weaver's save is dropped
    const odd = JSON.parse(JSON.stringify(makeSave(g)));
    odd.hero.runesFound = ['sog', 'faecher'];
    expect(parseSave(odd)!.hero.runesFound).toEqual(['faecher']);
  });
});

describe('Lichtweberin: skills', () => {
  it('Lichtnadel flies to the first enemy, hurts it and gives glut', () => {
    const g = weaver(1);
    const p = emptyRoom(g);
    const e = g.spawnEnemy('salzgraeber', p.x, p.y + 4, 1);
    e.state = 'idle';
    g.hero.glut = 20;
    const hp = e.hp;
    g.queueSkill('lichtnadel', e.x, e.y, e.id);
    run(g, 0.6);
    expect(e.hp).toBeLessThan(hp);
    expect(g.hero.glut).toBeGreaterThan(20 - 1);
  });

  it('Durchschlag: a needle passes through the first enemy, but glut comes from one hit only', () => {
    const hits = (talent: boolean) => {
      const g = weaver(1);
      if (talent) {
        g.hero.talents.durchschlag = 1;
        g.recomputeStats();
      }
      const p = emptyRoom(g);
      const a = g.spawnEnemy('salzgraeber', p.x, p.y + 2.5, 1);
      const b = g.spawnEnemy('salzgraeber', p.x, p.y + 4.5, 1);
      for (const e of [a, b]) e.state = 'idle';
      const hb = b.hp;
      g.hero.glut = 20;
      g.queueSkill('lichtnadel', b.x, b.y, b.id);
      run(g, 0.5);
      return { second: b.hp < hb, glut: g.hero.glut };
    };
    const plain = hits(false);
    const pierced = hits(true);
    expect(plain.second).toBe(false);
    expect(pierced.second).toBe(true);
    expect(pierced.glut).toBeCloseTo(plain.glut, 0);
  });

  it('a shot line is exact: grazing a pillar corner counts as blocked, where the sampled line slips past', () => {
    // the case a bot got stuck in: a pillar at (42, 27), the line from (44, 27.85) to (40.8, 28.3) cuts its corner
    const m = new TileMap(50, 40);
    for (let y = 20; y < 35; y++) for (let x = 35; x < 48; x++) m.set(x, y, FLOOR);
    m.set(42, 27, WALL);
    expect(clearLine(m, 44, 27.85, 40.8, 28.3, 0)).toBe(true);
    expect(clearShot(m, 44, 27.85, 40.8, 28.3)).toBe(false);
    expect(clearShot(m, 44, 28.5, 40.8, 28.9)).toBe(true);
    expect(clearShot(m, 40.5, 25.5, 40.5, 30.5)).toBe(true);
    expect(clearShot(m, 42.5, 25.5, 42.5, 30.5)).toBe(false);
  });

  it('Sonnenstrahl burns glut while held and hits every enemy on its line', () => {
    const g = weaver(2);
    const p = emptyRoom(g);
    const a = g.spawnEnemy('salzgraeber', p.x, p.y + 2.5, 1);
    const b = g.spawnEnemy('salzgraeber', p.x, p.y + 4.5, 1);
    for (const e of [a, b]) e.state = 'idle';
    const ha = a.hp;
    const hb = b.hp;
    g.hero.beam = true;
    g.hero.beamX = p.x;
    g.hero.beamY = p.y + 8;
    run(g, 1);
    expect(g.hero.beamOn).toBe(true);
    expect(a.hp).toBeLessThan(ha);
    expect(b.hp).toBeLessThan(hb);
    expect(g.hero.glut).toBeLessThan(100 - 6);
    g.hero.beam = false;
    run(g, 0.1);
    expect(g.hero.beamOn).toBe(false);
  });

  it('Lichtsprung carries her through the enemies and dazzles them at the landing', () => {
    const g = weaver(4);
    const p = emptyRoom(g);
    const e = g.spawnEnemy('aschling', p.x, p.y + 5.5, 1);
    e.state = 'idle';
    g.queueSkill('lichtsprung', p.x, p.y + 5);
    run(g, 0.6);
    expect(Math.hypot(g.hero.x - p.x, g.hero.y - p.y)).toBeGreaterThan(3.5);
    expect(e.status.dazzleT).toBeGreaterThan(0);
    expect(g.hero.cooldowns.lichtsprung).toBeGreaterThan(4);
  });

  it('Prismenkranz throws an enemy shot back toward whoever fired it', () => {
    const g = weaver(6);
    const p = emptyRoom(g);
    const monk = g.spawnEnemy('kerzenmoench', p.x + 6, p.y, 1);
    monk.state = 'idle';
    g.queueSkill('prismenkranz', p.x, p.y);
    run(g, 0.5);
    expect(g.hero.prismT).toBeGreaterThan(0);
    g.projectiles.push({ id: g.newId(), x: p.x + 2.4, y: p.y, px: p.x + 2.4, py: p.y, vx: -8, vy: 0, dmg: 10, level: 1, ttl: 1.5, radius: 0.25, alive: true, kind: 'wax', bounces: 0, ownerId: monk.id });
    const shot = g.projectiles[g.projectiles.length - 1];
    let turned = false;
    for (let i = 0; i < 30 && shot.alive; i++) {
      g.step(1 / 60);
      if (shot.hero) turned = true;
    }
    expect(turned).toBe(true);
  });

  it('Mittagsglut lights everything up and stuns the enemies in the light', () => {
    const g = weaver(8);
    const p = emptyRoom(g);
    const e = g.spawnEnemy('salzgraeber', p.x + 3, p.y, 1);
    g.hero.glut = 30;
    g.queueSkill('mittagsglut', p.x, p.y);
    run(g, 0.5);
    expect(g.hero.noonT).toBeGreaterThan(SKILL_PARAMS.noonTime - 1);
    expect(e.status.stunT).toBeGreaterThan(1);
    g.hero.glut = 0;
    run(g, 0.2);
    expect(g.glutState).toBe('lodern');
    expect(g.lantern).toBeGreaterThan(11.5);
  });
});

describe('Lichtweberin: talent tree', () => {
  it('has three branches of eight talents, each a weaver talent, with two keystones per branch', () => {
    const own = TALENTS.filter((d) => talentClass(d.id) === 'weberin');
    expect(own).toHaveLength(24);
    for (const b of CLASS_BRANCHES.weberin) {
      expect(own.filter((d) => d.branch === b)).toHaveLength(8);
      expect(own.filter((d) => d.branch === b && d.keystone)).toHaveLength(2);
    }
  });

  it('Weißes Licht raises Lichtmacht to +80 % and burns the lantern twice as fast; Strahlkraft adds to it', () => {
    const g = weaver(10);
    const base = g.hero.stats;
    expect(base.lightPower).toBeCloseTo(0.5);
    g.hero.talents = { weissesLicht: 1 };
    g.recomputeStats();
    expect(g.hero.stats.lightPower).toBeCloseTo(KEYSTONE_PARAMS.weissPower);
    expect(g.hero.stats.decayMult).toBeCloseTo(base.decayMult * KEYSTONE_PARAMS.weissDecay);
    g.hero.talents = { strahlkraft: 3 };
    g.recomputeStats();
    expect(g.hero.stats.lightPower).toBeCloseTo(0.5 * 1.3);
  });

  it('Sonnenaufgang fills the glut when Mittagsglut begins', () => {
    const g = weaver(8);
    emptyRoom(g);
    g.hero.talents = { sonnenaufgang: 1 };
    g.recomputeStats();
    g.hero.glut = 30;
    g.queueSkill('mittagsglut', g.hero.x + 1, g.hero.y);
    run(g, 0.6);
    expect(g.hero.glut).toBeGreaterThan(g.hero.stats.glutMax - 3);
  });

  it('Gebündeltes Licht makes a long-held beam hit harder', () => {
    const hits = (key: boolean): number[] => {
      const g = weaver(2, 9);
      const p = emptyRoom(g);
      g.hero.talents = key ? { lichtbuendel: 1 } : {};
      g.recomputeStats();
      g.god = true;
      const e = g.spawnEnemy('salzgraeber', p.x, p.y + 3, 1);
      e.state = 'idle';
      e.hp = e.maxHp = 1e6;
      const out: number[] = [];
      g.bus.on('hit', (h) => out.push(h.amount));
      g.hero.beam = true;
      g.hero.beamX = p.x;
      g.hero.beamY = p.y + 8;
      for (let i = 0; i < 6 * 60; i++) {
        g.hero.glut = 100;
        g.step(1 / 60);
      }
      return out;
    };
    const avg = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
    const plain = hits(false);
    const held = hits(true);
    expect(avg(held.slice(-6)) / avg(plain.slice(-6))).toBeGreaterThan(1.4);
  });

  it('a save keeps only the talents of the hero’s own class', () => {
    const g = weaver(10);
    g.hero.talents = { sammellinse: 2, glashaut: 1 };
    const save = JSON.parse(JSON.stringify(makeSave(g)));
    save.hero.talents.wucht = 3;
    const p = parseSave(save);
    expect(p).not.toBeNull();
    expect(p!.hero.talents).toEqual({ sammellinse: 2, glashaut: 1 });
  });
});
