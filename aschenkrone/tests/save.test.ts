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
