import { afterEach, describe, expect, it } from 'vitest';
import { LeaderboardStore } from '../src/app/leaderboardStore';
import { ACHIEVEMENT_BY_ID, SWIFT_SHAFT } from '../src/data/achievements';
import { shaftFloor } from '../src/data/shafts';
import { Achievements } from '../src/game/achievements';
import { Game } from '../src/game/game';
import { BOARD_SIZE, parseBoard, rankOf, recordRun, runId, type BoardEntry } from '../src/game/leaderboard';
import { startShaftRun } from '../src/game/shafts';
import { KEYS, MemoryStore, readJson, setStorage, storage } from '../src/platform/storage';

// V12: the local leaderboard of the Glutschächte (deepest floor, at equal depth the fastest) and their achievements.

const entry = (id: string, depth: number, time: number, date = 0): BoardEntry => ({ id, depth, time, level: 30, date });

function broken(seed = 3): Game {
  const g = new Game(seed);
  g.progress.maxFloor = 16;
  g.progress.kingKilled = true;
  g.progress.ending = 'broken';
  g.startHub('lift');
  return g;
}

describe('the leaderboard of the Glutschächte', () => {
  const before = storage();
  afterEach(() => setStorage(before));

  it('ranks deeper runs first, at equal depth the faster one', () => {
    let b: BoardEntry[] = [];
    b = recordRun(b, entry('a', 4, 300));
    b = recordRun(b, entry('b', 6, 900));
    b = recordRun(b, entry('c', 4, 200));
    expect(b.map((e) => e.id)).toEqual(['b', 'c', 'a']);
    expect(rankOf(b, 'a')).toBe(2);
    expect(rankOf(b, 'x')).toBe(-1);
  });

  it('keeps one entry per run, updated as it goes deeper, and only the best ten', () => {
    let b: BoardEntry[] = [];
    for (let i = 0; i < 14; i++) b = recordRun(b, entry(`r${i}`, 1 + i, 60));
    expect(b.length).toBe(BOARD_SIZE);
    expect(b[0].id).toBe('r13');
    expect(rankOf(b, 'r0')).toBe(-1);
    // the shallowest run that dropped off comes back once it goes deeper than the rest
    b = recordRun(b, entry('r0', 20, 900));
    expect(b[0].id).toBe('r0');
    expect(b.filter((e) => e.id === 'r0').length).toBe(1);
  });

  it('reads back what it wrote and drops broken entries', () => {
    const good = [entry('a', 3, 100, 5), entry('b', 7, 400, 6)];
    expect(parseBoard(JSON.parse(JSON.stringify(good)))).toEqual([good[1], good[0]]);
    expect(parseBoard(null)).toEqual([]);
    expect(parseBoard({ a: 1 })).toEqual([]);
    expect(parseBoard([{ id: 'x', depth: -1, time: 1, level: 1, date: 0 }, { id: 3 }, 'nope', { ...good[0], time: NaN }, good[0], good[0]])).toEqual([good[0]]);
  });

  it('every new depth of a run updates its entry in the profile at once', () => {
    const mem = new MemoryStore();
    setStorage(mem);
    const store = new LeaderboardStore(true);
    const g = broken();
    store.attach(g);
    startShaftRun(g);
    g.startFloor(shaftFloor(2));
    g.startFloor(shaftFloor(3));
    expect(store.entries.length).toBe(1);
    expect(store.entries[0]).toMatchObject({ id: runId(g.seed, 1), depth: 3, level: g.hero.level });
    expect(store.current(g)).toBe(runId(g.seed, 1));
    expect(readJson<BoardEntry[]>(KEYS.shaftBoard)?.[0].depth).toBe(3);
    // a second run is its own entry; a fresh store reads both back
    g.startHub('lift');
    startShaftRun(g);
    expect(store.entries.map((e) => e.depth)).toEqual([3, 1]);
    expect(new LeaderboardStore(true).entries.length).toBe(2);
  });

  it('debug and test starts keep it in memory only', () => {
    const mem = new MemoryStore();
    setStorage(mem);
    const store = new LeaderboardStore(false);
    const g = broken();
    store.attach(g);
    startShaftRun(g);
    expect(store.entries.length).toBe(1);
    expect(mem.map.has(KEYS.shaftBoard)).toBe(false);
  });

  it('achievements: the depth of a run, bosses below, a fast run', () => {
    const ach = new Achievements();
    const g = broken();
    ach.attach(g);
    startShaftRun(g);
    g.progress.shaft.clock = SWIFT_SHAFT.minutes * 60 - 1;
    g.startFloor(shaftFloor(SWIFT_SHAFT.depth));
    expect(ach.stats.shaftDepth).toBe(SWIFT_SHAFT.depth);
    expect(ach.unlocked.has('schachtgaenger')).toBe(ACHIEVEMENT_BY_ID.schachtgaenger.goal <= SWIFT_SHAFT.depth);
    expect(ach.unlocked.has('rasenderAbstieg')).toBe(true);
    g.bus.emit('shaftBoss', { depth: 5, boss: 'grubenvogt', x: 0, y: 0 });
    expect(ach.stats.shaftBosses).toBe(1);
    // too slow does not count; a loaded game catches up on its best depth
    const slow = new Achievements();
    const h = broken(4);
    slow.attach(h);
    startShaftRun(h);
    h.progress.shaft.clock = SWIFT_SHAFT.minutes * 60 + 1;
    h.startFloor(shaftFloor(SWIFT_SHAFT.depth));
    expect(slow.unlocked.has('rasenderAbstieg')).toBe(false);
    h.progress.shaft.best = 12;
    const later = new Achievements();
    later.attach(h);
    expect(later.stats.shaftDepth).toBe(12);
    expect(later.unlocked.has('tiefeSchaechte')).toBe(true);
  });
});
