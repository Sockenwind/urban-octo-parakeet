import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { AFFIXES, AFFIX_BY_ID, affixRange, tierForLevel, tierRange } from '../src/data/affixes';
import { BASE_BY_ID } from '../src/data/bases';
import { UNIQUES } from '../src/data/uniques';
import { weaponScale } from '../src/data/balance';
import { AFFIX_COUNT, generateItem, magicName, rollRarity, startWeapon } from '../src/items/itemGen';
import { addToInventory, equipFromInventory, moveInInventory, unequip } from '../src/items/inventory';
import { computeStats } from '../src/items/stats';
import { RARITIES, SLOTS } from '../src/items/types';
import { Hero } from '../src/game/entities';

describe('item generator', () => {
  it('respects affix counts, slots, tiers and uniqueness of affix groups', () => {
    const rng = new Rng(1);
    for (let i = 0; i < 3000; i++) {
      const ilvl = 1 + (i % 10);
      const rarity = RARITIES[i % 4];
      const it = generateItem(rng, ilvl, { rarity });
      const [lo, hi] = AFFIX_COUNT[rarity];
      expect(it.affixes.length).toBeGreaterThanOrEqual(lo);
      expect(it.affixes.length).toBeLessThanOrEqual(hi);
      expect(SLOTS).toContain(it.slot);
      expect(BASE_BY_ID[it.base].slot).toBe(it.slot);
      const ids = it.affixes.map((a) => a.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const a of it.affixes) {
        const def = AFFIX_BY_ID[a.id];
        expect(def.slots).toContain(it.slot);
        expect(a.tier).toBe(tierForLevel(ilvl));
        const [mn, mx] = affixRange(def, a.tier, rarity);
        expect(a.value).toBeGreaterThanOrEqual(mn);
        expect(a.value).toBeLessThanOrEqual(mx);
      }
      if (rarity === 'magic') {
        const kinds = it.affixes.map((a) => AFFIX_BY_ID[a.id].kind);
        expect(kinds.filter((k) => k === 'prefix').length).toBeLessThanOrEqual(1);
        expect(kinds.filter((k) => k === 'suffix').length).toBeLessThanOrEqual(1);
      }
      if (rarity === 'unique') expect(it.unique).toBeTruthy();
      expect(it.name.length).toBeGreaterThan(2);
    }
  });

  it('every slot offers enough affixes for rare items', () => {
    for (const s of SLOTS) expect(AFFIXES.filter((a) => a.slots.includes(s)).length).toBeGreaterThanOrEqual(4);
  });

  it('tier ranges are ordered and cover the full span', () => {
    for (const a of AFFIXES) {
      const t1 = tierRange(a, 1);
      const t3 = tierRange(a, 3);
      expect(t1[0]).toBe(a.min);
      expect(t3[1]).toBe(a.max);
      expect(tierRange(a, 2)[0]).toBeGreaterThanOrEqual(t1[0]);
    }
  });

  it('weapon damage scales with item level', () => {
    const rng = new Rng(2);
    const a = generateItem(rng, 1, { base: 'axt' });
    const b = generateItem(rng, 8, { base: 'axt' });
    expect(a.dmgMin).toBe(7);
    expect(b.dmgMin).toBe(Math.round(7 * weaponScale(8)));
    expect(b.dmgMax!).toBeGreaterThan(a.dmgMax!);
  });

  it('uniques use their fixed base and keep their effect', () => {
    const rng = new Rng(3);
    for (const u of UNIQUES) {
      const it = generateItem(rng, 5, { unique: u.id });
      expect(it.base).toBe(u.base);
      expect(it.rarity).toBe('unique');
      expect(computeStats(1, { weapon: null, shield: null, helm: null, chest: null, boots: null, ring: null, lantern: null, [it.slot]: it }).uniques.has(u.id)).toBe(true);
    }
  });

  it('magic names are declined correctly', () => {
    const sw = BASE_BY_ID.kurzschwert;
    const axe = BASE_BY_ID.axt;
    const mace = BASE_BY_ID.streitkolben;
    const boots = BASE_BY_ID.lederstiefel;
    const pre = [{ id: 'gluehend', value: 3, tier: 1 }];
    expect(magicName(sw, pre)).toBe('Glühendes Kurzschwert');
    expect(magicName(axe, pre)).toBe('Glühende Axt');
    expect(magicName(mace, pre)).toBe('Glühender Streitkolben');
    expect(magicName(boots, [{ id: 'gehaertet', value: 10, tier: 1 }, { id: 'baer', value: 20, tier: 1 }])).toBe('Gehärtete Lederstiefel des Bären');
  });

  it('rarity rolls follow the weights and respect a minimum rarity', () => {
    const rng = new Rng(4);
    const counts = { common: 0, magic: 0, rare: 0, unique: 0 };
    for (let i = 0; i < 20000; i++) counts[rollRarity(rng, { common: 55, magic: 30, rare: 12, unique: 3 })]++;
    expect(counts.common / 20000).toBeCloseTo(0.55, 1);
    expect(counts.unique).toBeGreaterThan(400);
    for (let i = 0; i < 500; i++) expect(rollRarity(rng, { common: 55, magic: 30, rare: 12, unique: 3 }, 'magic')).not.toBe('common');
  });
});

describe('inventory', () => {
  it('equips, swaps, unequips and moves items', () => {
    const h = new Hero();
    h.equipment.weapon = startWeapon();
    const rng = new Rng(5);
    const axe = generateItem(rng, 3, { base: 'axt', rarity: 'magic' });
    expect(addToInventory(h, axe)).toBe(true);
    expect(h.inventory[0]).toBe(axe);
    equipFromInventory(h, 0);
    expect(h.equipment.weapon).toBe(axe);
    expect(h.inventory[0]?.name).toBe('Rostiges Kurzschwert');
    moveInInventory(h, 0, 5);
    expect(h.inventory[0]).toBeNull();
    expect(h.inventory[5]).not.toBeNull();
    unequip(h, 'weapon');
    expect(h.equipment.weapon).toBeNull();
    expect(h.inventory.filter(Boolean).length).toBe(2);
    for (let i = 0; i < 40; i++) addToInventory(h, generateItem(rng, 1));
    expect(addToInventory(h, generateItem(rng, 1))).toBe(false);
  });
});
