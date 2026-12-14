import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, STATS, STAT_IDS, SWIFT_BOSS_MINUTES, type AchievementId } from '../src/data/achievements';
import { Achievements, parseAchievements } from '../src/game/achievements';
import { Game } from '../src/game/game';
import { T } from '../src/i18n/de';
import { TALENTS } from '../src/data/talents';

const kill = (g: Game, elite = false) => g.bus.emit('death', { enemyId: 1, type: 'aschling', x: 0, y: 0, elite, fx: 'ash' });

function tracked(seed = 3) {
  const g = new Game(seed);
  g.startHub();
  const a = new Achievements();
  const got: AchievementId[] = [];
  g.bus.on('achievement', (e) => got.push(e.id));
  a.attach(g);
  return { g, a, got };
}

describe('achievement data', () => {
  it('ids are unique, goals positive, every statistic is known and texts exist', () => {
    expect(new Set(ACHIEVEMENTS.map((d) => d.id)).size).toBe(ACHIEVEMENTS.length);
    for (const d of ACHIEVEMENTS) {
      expect(d.goal).toBeGreaterThan(0);
      expect(STATS[d.stat], d.id).toBeDefined();
      const tx = T.achievements.list[d.id];
      expect(tx.name.length, d.id).toBeGreaterThan(0);
      expect(tx.desc(d.goal)).not.toMatch(/undefined|NaN/);
    }
    // a "max" statistic never needs more than one game can hold – the counts are what take several games
    expect(STAT_IDS.length).toBe(Object.keys(STATS).length);
  });
});

describe('achievement tracker', () => {
  it('counts kills and elites from the bus and announces an unlock once', () => {
    const { g, a, got } = tracked();
    kill(g);
    expect(got).toEqual(['ersteAsche']);
    kill(g, true);
    kill(g);
    expect(a.stats.kills).toBe(3);
    expect(a.stats.elites).toBe(1);
    expect(got).toEqual(['ersteAsche']);
    expect(a.dirty).toBe(true);
  });

  it('deepest floor, level and quests are "highest seen", not sums', () => {
    const { g, a, got } = tracked();
    g.bus.emit('floorStart', { floor: 3 });
    g.bus.emit('floorStart', { floor: 2 });
    expect(a.stats.depth).toBe(3);
    expect(got).toContain('dritteSohle');
    g.bus.emit('levelUp', { level: 15, x: 0, y: 0 });
    expect(got).toContain('glutgehaertet');
  });

  it('the pit warden: kill, flawless and swift depend on the game', () => {
    const { g, a, got } = tracked();
    g.stats.deaths = 1;
    g.stats.time = SWIFT_BOSS_MINUTES * 60 + 1;
    g.bus.emit('victory', { act: 1 });
    expect(got).toEqual(['vogtGefallen']);
    g.stats.deaths = 0;
    g.stats.time = 600;
    g.bus.emit('victory', { act: 1 });
    expect(got).toEqual(['vogtGefallen', 'nochEineSchicht', 'unversehrt', 'eiligeSchicht']);
    expect(a.stats.bossKills).toBe(2);
  });

  it('act 3: the Extinguished, the blast under him, the crown and the tasks of the core', () => {
    const { g, a, got } = tracked();
    g.bus.emit('brazierBlast', { x: 0, y: 0, radius: 3 });
    g.stats.deaths = 0;
    g.bus.emit('victory', { act: 3 });
    expect(got).toEqual(['glutschlag', 'erloschen', 'ungebrochen']);
    expect(a.stats.bossKills + a.stats.saintKills).toBe(0);
    g.bus.emit('crownChoice', { ending: 'broken' });
    expect(got).toContain('kronenbrecher');
    expect(got).not.toContain('neueSonne');
    // the act-2 tasks stop at their own count; the rest are the core's
    g.progress.quest.index = 15;
    g.bus.emit('questDone', { id: 'dasHerz', shards: 0, xp: 0, item: null });
    expect(a.stats.quests2).toBe(5);
    expect(a.stats.quests3).toBe(4);
    for (let i = 0; i < 40; i++) g.bus.emit('death', { enemyId: 1, type: 'leerenwandler', x: 0, y: 0, elite: false, fx: 'ash' });
    expect(got).toContain('schattenfang');
  });

  it('selling is no purchase, arena braziers and kept reforges do not count', () => {
    const { g, a } = tracked();
    g.bus.emit('trade', { kind: 'sell', amount: 5 });
    g.bus.emit('trade', { kind: 'buy', amount: 1 });
    g.bus.emit('trade', { kind: 'potion', amount: 1 });
    g.bus.emit('brazierLit', { id: 1, x: 0, y: 0, arena: true });
    g.bus.emit('reforged', { uid: 1, kept: true });
    expect(a.stats.purchases).toBe(2);
    expect(a.stats.braziers).toBe(0);
    expect(a.stats.reforges).toBe(0);
  });

  it('a new game keeps the statistics; the old one no longer counts', () => {
    const { g, a } = tracked();
    kill(g);
    const g2 = new Game(4);
    g2.startHub();
    a.attach(g2);
    kill(g);
    kill(g2);
    expect(a.stats.kills).toBe(2);
  });

  it('a loaded game counts at once, quietly (no toast on the title screen)', () => {
    const g = new Game(5);
    g.startHub();
    g.progress.maxFloor = 6;
    g.progress.bossKilled = true;
    g.hero.level = 15;
    const ks = TALENTS.find((d) => d.keystone)!;
    g.hero.talents[ks.id] = 1;
    const a = new Achievements();
    const got: string[] = [];
    g.bus.on('achievement', (e) => got.push(e.id));
    a.attach(g);
    expect(got).toEqual([]);
    for (const id of ['amGrund', 'glutgehaertet', 'vogtGefallen', 'schlussstein'] as const) expect(a.unlocked.has(id), id).toBe(true);
  });
});

describe('achievement storage', () => {
  it('round-trips and drops what it does not know', () => {
    const { g, a } = tracked();
    kill(g);
    const back = new Achievements(parseAchievements(JSON.parse(JSON.stringify(a.toData()))));
    expect(back.stats.kills).toBe(1);
    expect(back.unlocked.has('ersteAsche')).toBe(true);
    const odd = parseAchievements({ stats: { kills: 'x', deaths: -1, depth: 4.7, nope: 3 }, unlocked: { gibtsNicht: 1, ersteAsche: 'gestern' } });
    expect(odd.stats).toEqual({ depth: 4 });
    expect(odd.unlocked).toEqual({});
    expect(parseAchievements(null)).toEqual({ version: 1, stats: {}, unlocked: {} });
  });

  it('unlocks what stored statistics already reach (goals may change between versions)', () => {
    const a = new Achievements(parseAchievements({ stats: { kills: 600 }, unlocked: {} }));
    expect(a.unlocked.has('aschenfeger')).toBe(true);
    expect(a.unlocked.has('aschensturm')).toBe(false);
  });
});
