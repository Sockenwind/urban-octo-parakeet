import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { Game } from '../src/game/game';
import { applySave, makeSave, parseSave, validateItem, SAVE_VERSION } from '../src/game/save';
import { generateItem, nextUid } from '../src/items/itemGen';
import { addXp } from '../src/game/progression';
import { MemoryStore, setStorage, KEYS, storage } from '../src/platform/storage';
import { SaveSlot } from '../src/app/saveSlot';

function playedGame(): Game {
  const g = new Game(77);
  g.startFloor(1);
  addXp(g, 900);
  const rng = new Rng(4);
  g.hero.inventory[0] = generateItem(rng, 5, { rarity: 'rare' });
  g.hero.inventory[7] = generateItem(rng, 5, { unique: 'kohlenzahn' });
  g.hero.equipment.ring = generateItem(rng, 4, { rarity: 'magic', base: 'eisenring' });
  g.recomputeStats();
  g.hero.potions = 4;
  g.stats.kills = 31;
  g.hero.shards = 123;
  g.progress.maxFloor = 2;
  g.progress.bossKilled = true;
  g.progress.saintKilled = true;
  g.progress.descent = 4;
  g.progress.pages = [0, 3, 2];
  g.progress.delivered = [0];
  g.floor = 2;
  return g;
}

describe('save games', () => {
  it('round-trips the hero through JSON', () => {
    const g = playedGame();
    const json = JSON.parse(JSON.stringify(makeSave(g)));
    const s = parseSave(json)!;
    expect(s).not.toBeNull();
    const g2 = new Game(s.seed);
    applySave(g2, s);
    g2.startFloor(s.floor);
    expect(g2.floor).toBe(2);
    expect(g2.seed).toBe(77);
    expect(g2.hero.level).toBe(g.hero.level);
    expect(g2.hero.xp).toBe(Math.floor(g.hero.xp));
    expect(g2.hero.potions).toBe(4);
    expect(g2.hero.inventory[0]?.name).toBe(g.hero.inventory[0]?.name);
    expect(g2.hero.inventory[7]?.unique).toBe('kohlenzahn');
    expect(g2.hero.equipment.ring?.affixes).toEqual(g.hero.equipment.ring?.affixes);
    expect(g2.hero.stats.maxHp).toBe(g.hero.stats.maxHp);
    expect(g2.hero.hp).toBe(g2.hero.stats.maxHp);
    expect(g2.stats.kills).toBe(31);
    expect(g2.hero.shards).toBe(123);
    // the slain pit warden opens the first waypoint of act 2
    // the fallen wax saint opens the way down to the core (floor 13)
    expect(g2.progress).toMatchObject({ maxFloor: 13, bossKilled: true, saintKilled: true, kingKilled: false, descent: 4, pages: [0, 3, 2], delivered: [0] });
  });

  it('keeps the crown choice after act 3 and drops anything else in its place', () => {
    const g = playedGame();
    g.progress.kingKilled = true;
    g.progress.ending = 'broken';
    const s = parseSave(JSON.parse(JSON.stringify(makeSave(g))))!;
    expect(s.progress).toMatchObject({ kingKilled: true, ending: 'broken' });
    const bad = JSON.parse(JSON.stringify(makeSave(g)));
    bad.progress.ending = 'crowned';
    expect(parseSave(bad)!.progress.ending).toBeNull();
  });

  it('migrates version 2 saves: the boss moved to floor 6 and counts as alive again', () => {
    const v2 = JSON.parse(JSON.stringify(makeSave(playedGame())));
    v2.version = 2;
    delete v2.progress.pages;
    delete v2.progress.delivered;
    const s = parseSave(v2)!;
    expect(s.version).toBe(SAVE_VERSION);
    expect(s.progress).toMatchObject({ maxFloor: 2, bossKilled: false, descent: 4, pages: [], delivered: [] });
  });

  it('cleans journal pages: only known ids, no duplicates, delivered only if found', () => {
    const raw = JSON.parse(JSON.stringify(makeSave(playedGame())));
    raw.progress.pages = [1, 1, 99, -1, 'x', 2.5, 11];
    raw.progress.delivered = [11, 5];
    const s = parseSave(raw)!;
    expect(s.progress.pages).toEqual([1, 11]);
    expect(s.progress.delivered).toEqual([11]);
  });

  it('migrates version 1 saves: no shards, the floor reached becomes the deepest waypoint', () => {
    const v1 = JSON.parse(JSON.stringify(makeSave(playedGame())));
    v1.version = 1;
    delete v1.progress;
    delete v1.portal;
    delete v1.hero.shards;
    v1.floor = 3;
    const s = parseSave(v1)!;
    expect(s.version).toBe(SAVE_VERSION);
    expect(s.hero.shards).toBe(0);
    expect(s.progress).toEqual({ maxFloor: 3, bossKilled: false, descent: 0, hubVisits: 0, pages: [], delivered: [], quest: { index: 0, accepted: false, count: 0, ready: false }, runeZones: [], saintKilled: false, kingKilled: false, ending: null, shaft: { run: 0, depth: 0, time: 0, clock: 0, best: 0, bosses: 0 } });
    expect(s.portal).toBeNull();
    const g = new Game(s.seed);
    applySave(g, s);
    g.startHub();
    expect(g.inHub).toBe(true);
    expect(g.hero.inventory[7]?.unique).toBe('kohlenzahn');
  });

  it('keeps the way back to a brazier', () => {
    const g = new Game(5);
    g.startFloor(2);
    const b = g.objects.find((o) => o.kind === 'brazier' && o.active)!;
    g.returnToHub(b.id);
    const s = parseSave(JSON.parse(JSON.stringify(makeSave(g))))!;
    expect(s.floor).toBe(0);
    expect(s.portal).toEqual({ floor: 2, brazier: 0, descent: 0 });
    expect(parseSave({ ...JSON.parse(JSON.stringify(makeSave(g))), portal: { floor: 'x' } })!.portal).toBeNull();
  });

  it('never reuses item uids after loading', () => {
    const g = playedGame();
    const s = parseSave(JSON.parse(JSON.stringify(makeSave(g))))!;
    s.hero.inventory[3] = { ...s.hero.inventory[0]!, uid: 9_000_000 };
    applySave(new Game(1), s);
    expect(nextUid()).toBeGreaterThan(9_000_000);
  });

  it('rejects broken or foreign data and drops unknown items', () => {
    expect(parseSave(null)).toBeNull();
    expect(parseSave('kaputt')).toBeNull();
    expect(parseSave({ version: SAVE_VERSION + 1 })).toBeNull();
    expect(parseSave({ version: SAVE_VERSION, seed: 1, floor: 1, hero: { level: 999 } })).toBeNull();
    const g = playedGame();
    const raw = JSON.parse(JSON.stringify(makeSave(g)));
    raw.hero.inventory[0].base = 'laserschwert';
    raw.hero.inventory[7].affixes.push({ id: 'unbekannt', value: 5, tier: 1 });
    raw.hero.equipment.weapon = { ...raw.hero.inventory[7], dmgMin: 'viel' };
    const s = parseSave(raw)!;
    expect(s.hero.inventory[0]).toBeNull();
    expect(s.hero.inventory[7]?.affixes.some((a) => a.id === 'unbekannt')).toBe(false);
    expect(s.hero.equipment.weapon).toBeNull();
    expect(validateItem({ base: 'axt' })).toBeNull();
  });

  it('the save slot writes, reads and clears through the storage abstraction', () => {
    const mem = new MemoryStore();
    setStorage(mem);
    const slot = new SaveSlot(true);
    expect(slot.load().data).toBeNull();
    const g = playedGame();
    expect(slot.write(g)).toBe(true);
    expect(mem.map.has(KEYS.save)).toBe(true);
    expect(slot.load().data?.hero.level).toBe(g.hero.level);
    storage().set(KEYS.save, '{kaputt');
    const r = slot.load();
    expect(r.data).toBeNull();
    expect(r.broken).toBe(true);
    slot.clear();
    expect(mem.map.has(KEYS.save)).toBe(false);
    const off = new SaveSlot(false);
    expect(off.write(g)).toBe(false);
  });
});
