import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { ECONOMY, HERO, potionPrice } from '../src/data/balance';
import { Hero } from '../src/game/entities';
import { Game } from '../src/game/game';
import { generateItem } from '../src/items/itemGen';
import { buyItem, buyPotion, buyPrice, rollStock, sellItem, sellPrice } from '../src/items/shop';

describe('traders', () => {
  it('prices grow with rarity and item level; buying costs a multiple of selling', () => {
    const rng = new Rng(1);
    const c1 = generateItem(rng, 1, { rarity: 'common' });
    const c9 = generateItem(rng, 9, { rarity: 'common' });
    const r1 = generateItem(rng, 1, { rarity: 'rare' });
    expect(sellPrice(c1)).toBe(ECONOMY.sell.common);
    expect(sellPrice(c9)).toBeGreaterThan(sellPrice(c1));
    expect(sellPrice(r1)).toBeGreaterThan(sellPrice(c1));
    expect(buyPrice(r1)).toBe(sellPrice(r1) * ECONOMY.buyMult);
  });

  it('buy, sell and potions move shards and items', () => {
    const h = new Hero();
    const stock = rollStock(new Rng(2), 'hedda', 3);
    expect(stock.length).toBe(ECONOMY.stock.hedda);
    expect(stock.some((it) => it.slot === 'lantern')).toBe(false);
    const price = buyPrice(stock[0]);
    h.shards = price - 1;
    expect(buyItem(h, stock, 0)).toBe('shards');
    h.shards = price;
    expect(buyItem(h, stock, 0)).toBe('ok');
    expect(h.shards).toBe(0);
    expect(stock[0]).toBeNull();
    expect(buyItem(h, stock, 0)).toBe('none');
    const i = h.inventory.findIndex(Boolean);
    const back = sellPrice(h.inventory[i]!);
    expect(sellItem(h, i)).toBe(back);
    expect(h.shards).toBe(back);
    expect(sellItem(h, i)).toBe(0);
    h.inventory.fill(generateItem(new Rng(3), 1));
    h.shards = 1e6;
    expect(buyItem(h, stock, 1)).toBe('inventory');
    h.potions = HERO.potionsMax - 1;
    expect(buyPotion(h)).toBe('ok');
    expect(buyPotion(h)).toBe('potionsFull');
    h.potions = 0;
    h.shards = potionPrice(h.level) - 1;
    expect(buyPotion(h)).toBe('shards');
    h.shards += 1;
    expect(buyPotion(h)).toBe('ok');
    expect(h.shards).toBe(0);
    expect(potionPrice(10)).toBeGreaterThan(potionPrice(1));
  });

  it('the settlement rolls the same wares for the same visit', () => {
    const a = new Game(9);
    const b = new Game(9);
    a.startHub();
    b.startHub();
    expect(a.shop.hedda.map((i) => i?.name)).toEqual(b.shop.hedda.map((i) => i?.name));
    a.startHub('lift');
    expect(a.shop.hedda.map((i) => i?.name)).not.toEqual(b.shop.hedda.map((i) => i?.name));
    let ok = 0;
    a.bus.on('trade', () => ok++);
    a.hero.shards = 1e6;
    expect(a.buy('oswin', 0)).toBe('ok');
    expect(a.sell(a.hero.inventory.findIndex(Boolean))).toBeGreaterThan(0);
    expect(ok).toBe(2);
  });
});
