import { itemIcon } from '../art/icons';
import { HERO, potionPrice } from '../data/balance';
import type { Game } from '../game/game';
import { T } from '../i18n/de';
import { buyPrice, type VendorId } from '../items/shop';
import { itemHtml, type Tooltip } from './tooltip';

/** Trader window (left side) – works together with the inventory (right side), where right-click sells. */
export class ShopPanel {
  readonly el: HTMLDivElement;
  open = false;
  vendor: VendorId = 'hedda';
  game: Game | null = null;
  /** Shows a short confirmation (set by Ui). */
  notify: (text: string) => void = () => {};
  private sig = '';
  private grid: HTMLDivElement;
  private shardsEl: HTMLDivElement;
  private potionBtn: HTMLButtonElement;

  constructor(private readonly tip: Tooltip) {
    this.el = document.createElement('div');
    this.el.className = 'panel shop ui-block';
    this.el.style.display = 'none';
    this.el.innerHTML = `<h3></h3><div class="shop-shards"></div><div class="shop-grid"></div>
      <button class="btn small shop-potion"></button>
      <div class="hint">${T.shop.buyHint} · ${T.shop.sellHint}</div>`;
    this.grid = this.el.querySelector('.shop-grid')!;
    this.shardsEl = this.el.querySelector('.shop-shards')!;
    this.potionBtn = this.el.querySelector('.shop-potion')!;
    this.potionBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.game?.buyPotion();
    });
  }

  show(vendor: VendorId): void {
    this.vendor = vendor;
    this.open = true;
    this.el.style.display = 'block';
    this.el.querySelector('h3')!.textContent = T.shop[vendor];
    this.potionBtn.style.display = vendor === 'hedda' ? 'block' : 'none';
    this.sig = '';
    this.update();
  }

  hide(): void {
    if (!this.open) return;
    this.open = false;
    this.el.style.display = 'none';
    this.tip.hide();
  }

  update(): void {
    const g = this.game;
    if (!this.open || !g) return;
    const h = g.hero;
    const stock = g.shop[this.vendor];
    const sig = `${this.vendor}|${h.shards}|${h.potions}|${h.level}|${stock.map((i) => i?.uid ?? 0).join(',')}`;
    if (sig === this.sig) return;
    this.sig = sig;
    this.shardsEl.innerHTML = `<span class="shard-icon"></span>${T.shardsAmount(h.shards)}`;
    const potion = potionPrice(h.level);
    this.potionBtn.innerHTML = `${T.shop.potion} <span class="price">${T.shop.price(potion)}</span>`;
    this.potionBtn.disabled = h.shards < potion || h.potions >= HERO.potionsMax;
    this.grid.innerHTML = '';
    stock.forEach((it, i) => {
      const d = document.createElement('div');
      d.className = 'shop-item' + (it ? ` r-${it.rarity}` : ' empty');
      if (!it) {
        d.innerHTML = `<div class="cell"></div><div class="price">${T.shop.soldOut}</div>`;
      } else {
        const p = buyPrice(it);
        d.innerHTML = `<div class="cell r-${it.rarity}"><img src="${itemIcon(it)}" alt=""></div><div class="price${p > h.shards ? ' short' : ''}">${p}</div>`;
        const tip = (e: PointerEvent) => this.tip.show(itemHtml(it, h, false, T.shop.costs(p)), e.clientX, e.clientY);
        d.addEventListener('pointerenter', tip);
        d.addEventListener('pointermove', tip);
        d.addEventListener('pointerleave', () => this.tip.hide());
        d.addEventListener('click', (e) => {
          e.stopPropagation();
          this.tip.hide();
          if (g.buy(this.vendor, i) === 'ok') this.notify(T.shop.bought(it.name));
        });
      }
      this.grid.appendChild(d);
    });
  }
}
