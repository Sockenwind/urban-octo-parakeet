import { describe, expect, it } from 'vitest';
import { EXTINCT as X } from '../src/data/coreEnemies';
import { damageEnemy, killEnemy } from '../src/game/combat';
import { canInteract, type Enemy, type WorldObject } from '../src/game/entities';
import { Game } from '../src/game/game';

// Act 3's boss, Der Erloschene: he takes little in the dark, a primed arena brazier can be set off against him, he puts
// braziers out (a relit one gives no potions), and at a third of his life all fires go out.

const step = (g: Game, seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) g.step(1 / 60);
};

/** Floor 16 with the hero in the middle of his arena (he wakes at once); the hero cannot be hurt. */
function fight(seed = 5): { g: Game; boss: Enemy; braziers: WorldObject[] } {
  const g = new Game(seed);
  g.startFloor(16);
  g.god = true;
  const a = g.layout.arena!;
  for (const e of g.enemies) if (!e.boss) e.alive = false;
  g.hero.x = g.hero.px = a.cx + 0.5;
  g.hero.y = g.hero.py = a.cy + 0.5;
  return { g, boss: g.enemyById(g.bossId)!, braziers: g.objects.filter((o) => o.kind === 'brazier' && o.arena) };
}

/** The boss beside brazier `o` (within its reach), the hero close to it on the other side. */
function byBrazier(g: Game, boss: Enemy, o: WorldObject): void {
  const a = g.layout.arena!;
  const dx = a.cx + 0.5 - o.x;
  const dy = a.cy + 0.5 - o.y;
  const l = Math.hypot(dx, dy);
  boss.x = boss.px = o.x + (dx / l) * 2.2;
  boss.y = boss.py = o.y + (dy / l) * 2.2;
  g.hero.x = g.hero.px = o.x - (dy / l) * 1.2;
  g.hero.y = g.hero.py = o.y + (dx / l) * 1.2;
}

describe('Der Erloschene (act 3 boss)', () => {
  it('guards floor 16, wakes when the knight steps in and lights the arena braziers', () => {
    const { g, boss, braziers } = fight();
    expect(boss.def.id).toBe('erloschener');
    expect(braziers.length).toBe(4);
    step(g, 0.5);
    expect(boss.boss!.awake).toBe(true);
    expect(braziers.every((o) => o.active)).toBe(true);
  });

  it('in the dark blows hardly touch him; in a brazier’s near light they hit in full; the middle stays dark', () => {
    const { g, boss, braziers } = fight();
    step(g, 0.5);
    boss.cooldown = 99;
    // all fires burn, but the arena's middle is beyond their near light: he has to be lured
    const a = g.layout.arena!;
    boss.x = boss.px = a.cx + 0.5;
    boss.y = boss.py = a.cy + 0.5;
    g.step(1 / 60);
    expect(braziers.every((o) => o.active)).toBe(true);
    expect(boss.boss!.caged).toBe(true);
    let hp = boss.hp;
    damageEnemy(g, boss, 100, false);
    expect(hp - boss.hp).toBeCloseTo(100 * X.darkTaken, 5);
    byBrazier(g, boss, braziers[0]);
    // (the hit's hitstop holds the next frames)
    step(g, 0.2);
    expect(boss.boss!.caged).toBe(false);
    hp = boss.hp;
    damageEnemy(g, boss, 100, false);
    expect(hp - boss.hp).toBeCloseTo(100, 5);
  });

  it('a lit brazier he stands by is primed: set off, it burns and stuns him, then stays cold a while', () => {
    const { g, boss, braziers } = fight();
    step(g, 0.5);
    const o = braziers[0];
    byBrazier(g, boss, o);
    boss.cooldown = 99;
    g.step(1 / 60);
    expect(o.primed).toBe(true);
    expect(canInteract(o)).toBe(true);
    let blasts = 0;
    g.bus.on('brazierBlast', () => blasts++);
    const hp = boss.hp;
    g.setIntent({ kind: 'interact', objId: o.id });
    step(g, 1);
    expect(blasts).toBe(1);
    expect(hp - boss.hp).toBeGreaterThanOrEqual(boss.maxHp * X.blastShare * 0.99);
    expect(boss.status.stunT).toBeGreaterThan(0);
    expect(o.active).toBe(false);
    expect(o.coldT).toBeGreaterThan(0);
    expect(canInteract(o)).toBe(false);
    step(g, X.blastStun + X.coldTime);
    expect(canInteract(o)).toBe(true);
  });

  it('from his second phase he puts braziers out; one lit again gives back glow, not potions', () => {
    const { g, boss, braziers } = fight();
    step(g, 0.5);
    boss.hp = boss.maxHp * (X.phase2 - 0.05);
    let snuffed: WorldObject | undefined;
    g.bus.on('brazierSnuff', (e) => (snuffed = braziers.find((o) => o.id === e.id)));
    for (let i = 0; i < 20 * 60 && !snuffed; i++) g.step(1 / 60);
    expect(boss.boss!.phase).toBe(2);
    expect(g.enemies.some((e) => e.alive && e.def.id === 'gefallener')).toBe(true);
    expect(snuffed).toBeDefined();
    const o = snuffed!;
    expect(o.active).toBe(false);
    expect(o.snuffed).toBe(true);
    for (let i = 0; i < 12 * 60 && (o.coldT ?? 0) > 0; i++) g.step(1 / 60);
    expect(canInteract(o)).toBe(true);
    g.hero.x = g.hero.px = o.x + 1;
    g.hero.y = g.hero.py = o.y;
    g.hero.potions = 0;
    const glut = (g.hero.glut = 10);
    g.setIntent({ kind: 'interact', objId: o.id });
    for (let i = 0; i < 3 * 60 && !o.active; i++) g.step(1 / 60);
    expect(o.active).toBe(true);
    expect(g.hero.potions).toBe(0);
    expect(g.hero.glut).toBeGreaterThan(glut);
  });

  it('the eclipse: at a third of his life every fire goes out and he grows faster', () => {
    const { g, boss, braziers } = fight();
    step(g, 0.5);
    let eclipse = 0;
    g.bus.on('eclipse', () => eclipse++);
    boss.hp = boss.maxHp * (X.phase3 - 0.02);
    step(g, 0.2);
    expect(boss.boss!.phase).toBe(3);
    expect(eclipse).toBe(1);
    expect(braziers.every((o) => !o.active)).toBe(true);
    expect(boss.speed).toBeCloseTo(boss.def.speed * X.enrageSpeed, 5);
  });

  it('his half-burnt bearers: never more than summonMax, weaker than the floor’s, gone when the knight falls', () => {
    const { g, boss } = fight();
    step(g, 0.5);
    const bearers = () => g.enemies.filter((o) => o.alive && o.packId === -1 && o.def.id === 'gefallener');
    boss.hp = boss.maxHp * (X.phase2 - 0.02);
    step(g, 0.2);
    expect(bearers().length).toBe(X.summonCount);
    const full = g.spawnEnemy('gefallener', 0, 0, boss.level);
    full.alive = false;
    expect(bearers()[0].maxHp).toBe(Math.round(full.maxHp * X.summonHp));
    expect(bearers()[0].dmg).toBeCloseTo(full.dmg * X.summonDmg, 5);
    boss.hp = boss.maxHp * (X.phase3 - 0.02);
    step(g, 0.2);
    expect(bearers().length).toBe(X.summonMax);
    g.hero.dead = true;
    g.respawn();
    expect(bearers().length).toBe(0);
    expect(boss.hp).toBe(boss.maxHp);
  });

  it('his fall ends act 3, leaves a glutgeschmiedete and frees the cold braziers', () => {
    const { g, boss, braziers } = fight();
    step(g, 0.5);
    braziers[1].active = false;
    braziers[1].coldT = 5;
    let act = 0;
    g.bus.on('victory', (e) => (act = e.act));
    killEnemy(g, boss);
    expect(g.drops.some((d) => d.item.unique === 'erloschenesHerz')).toBe(true);
    expect(canInteract(braziers[1])).toBe(true);
    for (let i = 0; i < 1200 && g.mode === 'play'; i++) g.step(1 / 60);
    expect(g.mode).toBe('victory');
    expect(act).toBe(3);
    expect(g.progress.kingKilled).toBe(true);
  });
});
