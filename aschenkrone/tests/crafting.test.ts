import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { AFFIX_BY_ID, affixRange, tierForLevel } from '../src/data/affixes';
import { reforgeCost, SALVAGE } from '../src/data/crafting';
import { FITTINGS, FIT_GOOD, type FitStat } from '../src/data/fittings';
import { bulkCount, finishReforge, salvage, salvageBulk, setFitting, startReforge } from '../src/game/crafting';
import { Game } from '../src/game/game';
import { applySave, makeSave, parseSave, SAVE_VERSION } from '../src/game/save';
import { offerPool, rollOffers } from '../src/items/forge';
import { generateItem } from '../src/items/itemGen';
import type { Item } from '../src/items/types';

function rich(g: Game): void {
  g.hero.shards = 100000;
  g.hero.materials = { asche: 1000, kerne: 1000 };
}

function rareRing(ilvl = 8): Item {
  return generateItem(new Rng(11), ilvl, { rarity: 'rare', slot: 'ring' });
}

describe("Brann's forge", () => {
  it('salvaging gives materials by rarity, never shards, and never takes worn items', () => {
    const g = new Game(3);
    const rng = new Rng(5);
    g.hero.inventory[0] = generateItem(rng, 4, { rarity: 'common' });
    g.hero.inventory[1] = generateItem(rng, 4, { rarity: 'magic' });
    g.hero.inventory[2] = generateItem(rng, 4, { rarity: 'rare' });
    g.hero.inventory[3] = generateItem(rng, 4, { unique: 'kohlenzahn' });
    let events = 0;
    g.bus.on('salvage', () => events++);
    expect(salvage(g, 2)).toEqual(SALVAGE.rare);
    expect(g.hero.inventory[2]).toBeNull();
    expect(g.hero.materials).toEqual(SALVAGE.rare);
    expect(g.hero.shards).toBe(0);
    expect(salvage(g, 2)).toBeNull();
    expect(bulkCount(g.hero)).toBe(2);
    const r = salvageBulk(g);
    expect(r.n).toBe(2);
    expect(g.hero.inventory[3]?.unique).toBe('kohlenzahn');
    expect(g.hero.materials.asche).toBe(SALVAGE.rare.asche + SALVAGE.common.asche + SALVAGE.magic.asche);
    expect(g.hero.equipment.weapon).not.toBeNull();
    expect(events).toBe(2);
    expect(SALVAGE.unique.kerne).toBeGreaterThan(SALVAGE.rare.kerne);
  });

  it('offers stay in the tier of the item level, never duplicate an affix and keep the prefix/suffix limits', () => {
    for (let seed = 1; seed < 60; seed++) {
      const rng = new Rng(seed);
      const it = generateItem(rng, 1 + (seed % 12), { rarity: seed % 3 ? 'rare' : 'magic' });
      if (!it.affixes.length) continue;
      const i = seed % it.affixes.length;
      const tier = tierForLevel(it.ilvl);
      for (const a of rollOffers(rng, it, i, 2)) {
        const def = AFFIX_BY_ID[a.id];
        const [lo, hi] = affixRange(def, tier, it.rarity);
        expect(a.value).toBeGreaterThanOrEqual(lo);
        expect(a.value).toBeLessThanOrEqual(hi);
        expect(def.slots).toContain(it.slot);
        expect(it.affixes.some((b, j) => j !== i && b.id === a.id)).toBe(false);
        const kinds = it.affixes.map((b, j) => (j === i ? def.kind : AFFIX_BY_ID[b.id].kind));
        const limit = it.rarity === 'magic' ? 1 : 3;
        expect(kinds.filter((k) => k === 'prefix').length).toBeLessThanOrEqual(limit);
        expect(kinds.filter((k) => k === 'suffix').length).toBeLessThanOrEqual(limit);
      }
      expect(offerPool(it, i).length).toBeGreaterThan(0);
    }
  });

  it('the first reforge fixes the affix; every try costs more; keeping leaves the item as it was', () => {
    const g = new Game(4);
    rich(g);
    const it = rareRing();
    g.hero.inventory[0] = it;
    const c0 = reforgeCost(it);
    expect(c0.kerne).toBeGreaterThan(0);
    expect(startReforge(g, it.uid, 1)).toBe('ok');
    expect(it.forged).toBe(1);
    expect(g.forgeOffer?.offers.length).toBe(2);
    expect(g.hero.shards).toBe(100000 - c0.shards);
    expect(g.hero.materials.kerne).toBe(1000 - c0.kerne);
    const before = { ...it.affixes[1] };
    expect(finishReforge(g, -1)).toBe(false);
    expect(it.affixes[1]).toEqual(before);
    expect(g.forgeOffer).toBeNull();
    expect(startReforge(g, it.uid, 0)).toBe('locked');
    const c1 = reforgeCost(it);
    expect(c1.shards).toBeGreaterThan(c0.shards);
    expect(c1.asche).toBeGreaterThan(c0.asche);
    expect(startReforge(g, it.uid, 1)).toBe('ok');
    const offer = g.forgeOffer!.offers[0];
    expect(finishReforge(g, 0)).toBe(true);
    expect(it.affixes[1]).toEqual(offer);
    expect(it.reforges).toBe(2);
    expect(reforgeCost(it).kerne).toBe(c0.kerne + 1);
  });

  it('a reforge fails without materials or shards and costs nothing then', () => {
    const g = new Game(4);
    const it = rareRing();
    g.hero.inventory[0] = it;
    const fails: string[] = [];
    g.bus.on('fail', (e) => fails.push(e.reason));
    expect(startReforge(g, it.uid, 0)).toBe('materials');
    g.hero.materials = { asche: 99, kerne: 99 };
    expect(startReforge(g, it.uid, 0)).toBe('shards');
    expect(fails).toEqual(['materials', 'shards']);
    expect(it.forged).toBeUndefined();
    expect(g.hero.materials).toEqual({ asche: 99, kerne: 99 });
  });

  it('magic items need no Glutkerne and take the name of their new affixes; worn items update the hero', () => {
    const g = new Game(8);
    rich(g);
    const w = generateItem(new Rng(2), 6, { rarity: 'magic', slot: 'weapon' });
    w.affixes = [{ id: 'geschaerft', value: 12, tier: 2 }];
    g.hero.equipment.weapon = w;
    g.recomputeStats();
    expect(reforgeCost(w).kerne).toBe(0);
    expect(startReforge(g, w.uid, 0)).toBe('ok');
    g.forgeOffer!.offers[0] = { id: 'geschaerft', value: 20, tier: 2 };
    finishReforge(g, 0);
    expect(g.hero.stats.dmgPct).toBeCloseTo(0.2);
    expect(w.name).toContain('Geschärft');
  });
});

describe("Oswin's fittings", () => {
  it('every fitting is a trade-off: something helps, something hurts', () => {
    for (const f of FITTINGS) {
      const signs = (Object.entries(f.fx) as [FitStat, number][]).map(([k, v]) => Math.sign(v * FIT_GOOD[k]));
      expect(signs).toContain(1);
      expect(signs).toContain(-1);
    }
  });

  it('a fitting changes the worn lantern; deeper ones wait for the depth; the old one is lost', () => {
    const g = new Game(6);
    rich(g);
    const light = g.hero.stats.lightBonus;
    expect(setFitting(g, 'rauchglas')).toBe('locked');
    expect(setFitting(g, 'weiteLinse')).toBe('ok');
    expect(g.hero.equipment.lantern?.fitting).toBe('weiteLinse');
    expect(g.hero.stats.lightBonus).toBe(light + 2);
    expect(g.hero.stats.decayMult).toBeCloseTo(1.5);
    expect(setFitting(g, 'weiteLinse')).toBe('same');
    g.progress.maxFloor = 3;
    const shards = g.hero.shards;
    expect(setFitting(g, 'rauchglas')).toBe('ok');
    expect(g.hero.shards).toBe(shards - 70);
    expect(g.hero.stats.lightBonus).toBe(light - 1);
    expect(g.hero.stats.decayMult).toBe(1);
    expect(g.hero.stats.shadowMult).toBeCloseTo(1.6);
  });

  it('the lantern burns as the fitting says', () => {
    const decayed = (fit: boolean) => {
      const g = new Game(21);
      g.startFloor(1);
      rich(g);
      if (fit) setFitting(g, 'schwererDocht');
      const h = g.hero;
      const room = g.layout.rooms.find((r) => !g.layout.braziers.some((b) => Math.hypot(b.x - r.cx, b.y - r.cy) < 9))!;
      h.x = h.px = room.cx + 0.5;
      h.y = h.py = room.cy + 0.5;
      g.enemies = [];
      h.glut = 50;
      for (let i = 0; i < 600; i++) g.step(1 / 60);
      return 50 - h.glut;
    };
    expect(decayed(true)).toBeCloseTo(decayed(false) / 2, 1);
  });
});

describe('save version 5', () => {
  it('keeps materials, reforged affixes and fittings', () => {
    const g = new Game(12);
    rich(g);
    const it = rareRing();
    g.hero.inventory[4] = it;
    startReforge(g, it.uid, 2);
    finishReforge(g, 1);
    setFitting(g, 'schwererDocht');
    const s = parseSave(JSON.parse(JSON.stringify(makeSave(g))))!;
    expect(s.version).toBe(SAVE_VERSION);
    const g2 = new Game(s.seed);
    applySave(g2, s);
    expect(g2.hero.materials).toEqual(g.hero.materials);
    expect(g2.hero.inventory[4]?.forged).toBe(2);
    expect(g2.hero.inventory[4]?.reforges).toBe(1);
    expect(g2.hero.inventory[4]?.affixes).toEqual(it.affixes);
    expect(g2.hero.equipment.lantern?.fitting).toBe('schwererDocht');
    expect(g2.hero.stats.decayMult).toBeCloseTo(0.5);
  });

  it('migrates version 4 saves (no materials) and drops broken forge data', () => {
    const g = new Game(12);
    g.progress.bossKilled = true;
    const raw = JSON.parse(JSON.stringify(makeSave(g)));
    raw.version = 4;
    delete raw.hero.materials;
    raw.hero.equipment.weapon.forged = 7;
    raw.hero.equipment.lantern.fitting = 'laserlinse';
    raw.hero.equipment.weapon.fitting = 'weiteLinse';
    const s = parseSave(raw)!;
    expect(s.hero.materials).toEqual({ asche: 0, kerne: 0 });
    expect(s.progress.bossKilled).toBe(true);
    expect(s.hero.equipment.weapon?.forged).toBeUndefined();
    expect(s.hero.equipment.weapon?.fitting).toBeUndefined();
    expect(s.hero.equipment.lantern?.fitting).toBeUndefined();
    expect(parseSave({ ...raw, version: SAVE_VERSION + 1 })).toBeNull();
  });
});
