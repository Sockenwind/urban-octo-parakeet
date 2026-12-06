import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { AFFIX_BY_ID, affixRange, tierRange } from '../src/data/affixes';
import { BASE_BY_ID } from '../src/data/bases';
import { ECONOMY, HERO, LOOT } from '../src/data/balance';
import { SKILL_PARAMS } from '../src/data/skills';
import { rollHeroHit } from '../src/combat/damage';
import { hurtHero } from '../src/game/combat';
import { Game } from '../src/game/game';
import { makeSave, parseSave } from '../src/game/save';
import { equipFromInventory, equipProblem, isTwoHanded } from '../src/items/inventory';
import { MAGIC_SECOND_AFFIX, generateItem } from '../src/items/itemGen';
import { rollStock } from '../src/items/shop';
import { computeStats } from '../src/items/stats';
import type { Item } from '../src/items/types';

// Shields beside one-handed weapons, two-handers without them, skills by damage per second, fewer and weaker blue items.

const item = (base: string, ilvl = 5): Item => generateItem(new Rng(ilvl * 7 + base.length), ilvl, { base });
const bare = { weapon: null, shield: null, helm: null, chest: null, boots: null, ring: null, lantern: null };

describe('shields and two-handed weapons', () => {
  it('the knight starts with a wooden shield: it blocks, and Schildsturm stuns only with it', () => {
    const g = new Game(1);
    const s = g.hero.stats;
    expect(g.hero.equipment.shield?.base).toBe('holzschild');
    expect(s.shield).toBe(true);
    expect(s.block).toBeCloseTo(0.12);
    expect(s.chargeStun).toBe(SKILL_PARAMS.chargeStun);
    const without = computeStats(1, { ...g.hero.equipment, shield: null });
    expect(without.block).toBe(0);
    expect(without.chargeStun).toBe(0);
  });

  it('shields drop with block and armor; block stacks with Bollwerk but stays under the cap', () => {
    const sh = item('eisenschild', 8);
    expect(sh.slot).toBe('shield');
    expect(sh.block).toBe(BASE_BY_ID.eisenschild.shield!.block);
    expect(sh.armor).toBeGreaterThan(0);
    const heavy = { ...sh, affixes: [{ id: 'bollwerk', value: 60, tier: 4 }] };
    expect(computeStats(1, { ...bare, shield: heavy }).block).toBe(HERO.blockCap);
    expect(rollStock(new Rng(3), 'hedda', 5).some((it) => it.slot === 'shield')).toBe(true);
  });

  it('a two-handed hammer puts the shield in the bag; a shield beside it is refused', () => {
    const g = new Game(2);
    const h = g.hero;
    const hammer = item('zweihandhammer');
    expect(isTwoHanded(hammer)).toBe(true);
    h.inventory[0] = hammer;
    expect(equipFromInventory(h, 0)).toBe(true);
    expect(h.equipment.weapon).toBe(hammer);
    expect(h.equipment.shield).toBeNull();
    expect(h.inventory.filter((it) => it?.slot === 'shield').length).toBe(1);
    expect(h.inventory.filter((it) => it?.slot === 'weapon').length).toBe(1);
    const i = h.inventory.findIndex((it) => it?.slot === 'shield');
    expect(equipProblem(h, h.inventory[i]!)).toBe('hands');
    expect(equipFromInventory(h, i)).toBe(false);
    // back to the sword: then the shield fits again
    equipFromInventory(h, h.inventory.findIndex((it) => it?.slot === 'weapon'));
    expect(equipFromInventory(h, h.inventory.findIndex((it) => it?.slot === 'shield'))).toBe(true);
    expect(h.equipment.shield).not.toBeNull();
  });

  it('with a full bag the hammer waits: no room to put the shield away', () => {
    const g = new Game(2);
    const h = g.hero;
    for (let i = 0; i < h.inventory.length; i++) h.inventory[i] = item('eisenring', 2);
    h.inventory[5] = item('zweihandhammer');
    expect(equipProblem(h, h.inventory[5]!)).toBe('full');
    expect(equipFromInventory(h, 5)).toBe(false);
    expect(h.equipment.shield).not.toBeNull();
  });

  it('a block takes the whole blow; ground effects and stomps get past the shield', () => {
    const g = new Game(3);
    g.startFloor(2);
    const h = g.hero;
    h.stats.block = 1;
    let blocks = 0;
    g.bus.on('heroBlock', () => blocks++);
    const hp = h.hp;
    expect(hurtHero(g, 40, 3, h.x + 1, h.y)).toBe(0);
    expect(h.hp).toBe(hp);
    expect(blocks).toBe(1);
    expect(hurtHero(g, 40, 3, h.x + 1, h.y, true)).toBeGreaterThan(0);
    expect(blocks).toBe(1);
  });

  it('skills hit by damage per second: a slow hammer swings harder, its skills don’t', () => {
    const avgSkill = (base: string) => {
      const s = computeStats(10, { ...bare, weapon: item(base, 10) });
      const rng = new Rng(5);
      let sum = 0;
      for (let i = 0; i < 3000; i++) sum += rollHeroHit(rng, s, 1, { inLight: false, vulnerable: false, exposed: false }).amount;
      return { skill: sum / 3000, perSecond: ((s.dmgMin + s.dmgMax) / 2 / s.atkTime) * SKILL_PARAMS.skillSwing, swing: (s.dmgMin + s.dmgMax) / 2 };
    };
    const hammer = avgSkill('zweihandhammer');
    const sword = avgSkill('kurzschwert');
    // per skill hit: damage per second × skillSwing (±crits)
    expect(hammer.skill / hammer.perSecond).toBeCloseTo(sword.skill / sword.perSecond, 1);
    // the hammer's own swings stay far harder
    expect(hammer.swing / sword.swing).toBeGreaterThan(1.8);
    expect(hammer.skill / sword.skill).toBeLessThan(1.5);
  });
});

describe('fewer and weaker blue items', () => {
  it('most blue items carry one affix, a quarter weaker than on a rare one', () => {
    const rng = new Rng(11);
    let two = 0;
    const n = 1500;
    for (let i = 0; i < n; i++) {
      const it = generateItem(rng, 9, { rarity: 'magic' });
      if (it.affixes.length === 2) two++;
      for (const a of it.affixes) {
        const [, hi] = affixRange(AFFIX_BY_ID[a.id], a.tier, 'magic');
        expect(a.value).toBeLessThanOrEqual(hi);
        expect(hi).toBeLessThanOrEqual(tierRange(AFFIX_BY_ID[a.id], a.tier)[1]);
      }
    }
    expect(two / n).toBeGreaterThan(MAGIC_SECOND_AFFIX - 0.05);
    expect(two / n).toBeLessThan(MAGIC_SECOND_AFFIX + 0.05);
    expect(affixRange(AFFIX_BY_ID.baer, 3, 'magic')[1]).toBeLessThan(affixRange(AFFIX_BY_ID.baer, 3, 'rare')[1]);
  });

  it('loot was cut about in half', () => {
    expect(LOOT.normalChance).toBeLessThanOrEqual(0.06);
    expect(LOOT.eliteItems).toBe(1);
    expect(ECONOMY.dropChance).toBeLessThan(0.25);
  });
});

describe('saves from before the shield slot', () => {
  it('a one-handed fighter gets the old wooden shield with a fresh uid; a hammer wielder doesn’t', () => {
    const g = new Game(4);
    g.hero.equipment.shield = null;
    const raw = JSON.parse(JSON.stringify(makeSave(g)));
    raw.version = 6;
    delete raw.hero.equipment.shield;
    const s = parseSave(raw)!;
    const sh = s.hero.equipment.shield!;
    expect(sh.base).toBe('holzschild');
    const uids = [...s.hero.inventory, ...Object.values(s.hero.equipment)].filter(Boolean).map((it) => it!.uid);
    expect(new Set(uids).size).toBe(uids.length);

    raw.hero.equipment.weapon = JSON.parse(JSON.stringify(item('zweihandhammer')));
    expect(parseSave(raw)!.hero.equipment.shield).toBeNull();
  });
});
