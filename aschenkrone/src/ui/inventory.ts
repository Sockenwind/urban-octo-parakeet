import { itemIcon } from '../art/icons';
import type { Game } from '../game/game';
import { T } from '../i18n/de';
import { equipFromInventory, equipProblem, moveInInventory, unequip } from '../items/inventory';
import type { Item, Slot } from '../items/types';
import { SLOTS } from '../items/types';
import { sellPrice } from '../items/shop';
import { itemHtml, type Tooltip } from './tooltip';

type DragSrc = { kind: 'inv'; i: number } | { kind: 'eq'; slot: Slot };

/** Inventory window: equipment slots + 8×5 grid, drag & drop, right-click to (un)equip. */
export class InventoryPanel {
  readonly el: HTMLDivElement;
  open = false;
  private cells: HTMLDivElement[] = [];
  private eq = new Map<Slot, HTMLDivElement>();
  private sig = '';
  private drag: { src: DragSrc; ghost: HTMLImageElement } | null = null;
  game: Game | null = null;
  /** While a trader is open, right-click sells instead of equipping. */
  sellMode = false;
  /** While Brann's forge is open, right-click puts the item on the anvil. */
  pick: ((it: Item) => void) | null = null;
  /** Shows a short confirmation (set by Ui). */
  notify: (text: string) => void = () => {};
  private hintEl!: HTMLDivElement;

  constructor(private readonly tip: Tooltip) {
    this.el = document.createElement('div');
    this.el.className = 'panel inventory ui-block';
    this.el.style.display = 'none';
    this.el.innerHTML = `<h3>${T.inventory}</h3><div class="doll"></div><div class="grid"></div><div class="hint">${T.equipHint}</div>`;
    this.hintEl = this.el.querySelector('.hint')!;
    const doll = this.el.querySelector('.doll')!;
    for (const s of SLOTS) {
      const d = document.createElement('div');
      d.className = `cell eq eq-${s}`;
      d.dataset.slot = s;
      d.innerHTML = `<span class="slot-name">${T.slots[s]}</span>`;
      doll.appendChild(d);
      this.eq.set(s, d);
      this.bindCell(d, { kind: 'eq', slot: s });
    }
    const grid = this.el.querySelector('.grid')!;
    for (let i = 0; i < 40; i++) {
      const d = document.createElement('div');
      d.className = 'cell inv';
      d.dataset.index = String(i);
      grid.appendChild(d);
      this.cells.push(d);
      this.bindCell(d, { kind: 'inv', i });
    }
    window.addEventListener('pointermove', (e) => {
      if (!this.drag) return;
      this.drag.ghost.style.left = `${e.clientX - 26}px`;
      this.drag.ghost.style.top = `${e.clientY - 26}px`;
    });
    window.addEventListener('pointerup', (e) => this.endDrag(e));
  }

  private itemAt(src: DragSrc): Item | null {
    const h = this.game?.hero;
    if (!h) return null;
    return src.kind === 'inv' ? h.inventory[src.i] : h.equipment[src.slot];
  }

  private bindCell(d: HTMLDivElement, src: DragSrc): void {
    d.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const it = this.itemAt(src);
      if (!it) return;
      e.preventDefault();
      const ghost = document.createElement('img');
      ghost.src = itemIcon(it);
      ghost.className = 'drag-ghost';
      ghost.style.left = `${e.clientX - 26}px`;
      ghost.style.top = `${e.clientY - 26}px`;
      document.body.appendChild(ghost);
      this.drag = { src, ghost };
      this.tip.hide();
    });
    d.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      const g = this.game;
      if (!g) return;
      if (this.pick) {
        const it = this.itemAt(src);
        this.tip.hide();
        if (it) this.pick(it);
        return;
      }
      if (this.sellMode && src.kind === 'inv') {
        const it = g.hero.inventory[src.i];
        this.tip.hide();
        const n = it ? g.sell(src.i) : 0;
        if (it && n > 0) this.notify(T.shop.sold(it.name, n));
        return;
      }
      if (src.kind === 'inv') this.equip(src.i);
      else unequip(g.hero, src.slot);
      this.changed();
    });
    d.addEventListener('pointerenter', (e) => {
      if (this.drag) return;
      const it = this.itemAt(src);
      if (it) this.tip.show(this.tipHtml(it, src), e.clientX, e.clientY);
    });
    d.addEventListener('pointermove', (e) => {
      if (this.drag) return;
      const it = this.itemAt(src);
      if (it) this.tip.show(this.tipHtml(it, src), e.clientX, e.clientY);
    });
    d.addEventListener('pointerleave', () => this.tip.hide());
  }

  private tipHtml(it: Item, src: DragSrc): string {
    const price = this.pick ? T.craft.forge.pickTip : this.sellMode && src.kind === 'inv' ? T.shop.sellsFor(sellPrice(it)) : '';
    return itemHtml(it, this.game!.hero, src.kind === 'eq', price);
  }

  private endDrag(e: PointerEvent): void {
    if (!this.drag) return;
    const { src, ghost } = this.drag;
    ghost.remove();
    this.drag = null;
    const g = this.game;
    if (!g) return;
    const h = g.hero;
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('.cell') as HTMLElement | null;
    if (!el) return;
    if (el.dataset.index !== undefined) {
      const to = Number(el.dataset.index);
      if (src.kind === 'inv') moveInInventory(h, src.i, to);
      else {
        const target = h.inventory[to];
        if (!target) unequip(h, src.slot, to);
        else if (target.slot === src.slot) this.equip(to);
      }
    } else if (el.dataset.slot) {
      const slot = el.dataset.slot as Slot;
      if (src.kind === 'inv') {
        const it = h.inventory[src.i];
        if (it && it.slot === slot) this.equip(src.i);
      }
    }
    this.changed();
  }

  /** Equip from the bag, or say why not (a shield beside a two-handed weapon, no room for the shield). */
  private equip(i: number): void {
    const h = this.game!.hero;
    const it = h.inventory[i];
    const problem = it ? equipProblem(h, it) : null;
    if (problem) this.notify(T.equipProblem[problem]);
    else equipFromInventory(h, i);
  }

  private changed(): void {
    const g = this.game!;
    g.recomputeStats();
    g.bus.emit('equip', {});
    this.sig = '';
  }

  toggle(force?: boolean): void {
    this.open = force ?? !this.open;
    this.hint();
    this.el.style.display = this.open ? 'block' : 'none';
    if (!this.open) this.tip.hide();
    this.sig = '';
  }

  update(): void {
    const g = this.game;
    if (!this.open || !g) return;
    const h = g.hero;
    const sig = h.cls + h.inventory.map((i) => i?.uid ?? 0).join(',') + '|' + SLOTS.map((s) => h.equipment[s]?.uid ?? 0).join(',') + '|' + h.shards + (this.sellMode ? 's' : '') + (this.pick ? 'p' : '');
    if (sig === this.sig) return;
    this.sig = sig;
    this.hint();
    h.inventory.forEach((it, i) => this.fill(this.cells[i], it));
    for (const s of SLOTS) this.fill(this.eq.get(s)!, h.equipment[s], s === 'shield' && h.cls === 'weberin' ? T.weaver.offhand : T.slots[s]);
  }

  private hint(): void {
    const shards = this.game?.hero.shards ?? 0;
    this.hintEl.innerHTML = this.pick ? T.craft.forge.pickTip : this.sellMode ? `${T.shop.sellHere} · <span class="shard-icon"></span>${T.shardsAmount(shards)}` : T.equipHint;
  }

  private fill(d: HTMLDivElement, it: Item | null, emptyLabel = ''): void {
    d.className = d.className.replace(/ r-\w+/g, '');
    if (!it) {
      d.innerHTML = emptyLabel ? `<span class="slot-name">${emptyLabel}</span>` : '';
      return;
    }
    d.classList.add('r-' + it.rarity);
    d.innerHTML = `<img src="${itemIcon(it)}" alt="">`;
  }
}
