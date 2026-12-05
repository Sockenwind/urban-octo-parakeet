import { itemIcon } from '../art/icons';
import { BASE_BY_ID } from '../data/bases';
import { canPay, reforgeCost } from '../data/crafting';
import { bulkCount, findItem, finishReforge, salvage, salvageBulk, startReforge } from '../game/crafting';
import type { Game } from '../game/game';
import { T } from '../i18n/de';
import { reforgeable, salvageYield } from '../items/forge';
import type { Item, ItemAffix } from '../items/types';

const affixText = (a: ItemAffix): string => T.affixes[a.id as keyof typeof T.affixes]?.text(a.value) ?? a.id;

/** "123 Splitter · 4 Asche · 1 Glutkern": what the hero holds, shown at Brann and Oswin. */
export function purseHtml(g: Game): string {
  const h = g.hero;
  const M = T.craft.materials;
  return `<div class="cr-purse"><span><i class="shard-icon"></i>${T.shardsAmount(h.shards)}</span><span><i class="mat asche"></i>${h.materials.asche} ${M.asche.many}</span><span><i class="mat kerne"></i>${h.materials.kerne} ${h.materials.kerne === 1 ? M.kerne.one : M.kerne.many}</span></div>`;
}

export function itemHead(it: Item, sub: string): string {
  return `<div class="cr-item"><div class="cell r-${it.rarity}"><img src="${itemIcon(it)}" alt=""></div><div><b class="r-${it.rarity}">${it.name}</b><small>${sub}</small></div></div>`;
}

/**
 * Brann's forge (left side, the inventory on the right): right-click puts an item on the anvil.
 * Reforge: choose the affix (fixed after the first try), pay, then pick one of two offers or keep the old one.
 * Salvage: one item, or every common and magic item at once. Everything is a button.
 */
export class ForgePanel {
  readonly el: HTMLDivElement;
  open = false;
  game: Game | null = null;
  notify: (text: string) => void = () => {};
  /** item on the anvil (uid) and the chosen affix */
  uid = 0;
  affix = -1;
  private last = '';

  constructor() {
    this.el = document.createElement('div');
    this.el.className = 'panel forge craft ui-block';
    this.el.style.display = 'none';
    this.el.addEventListener('click', (e) => this.click(e));
  }

  show(): void {
    this.open = true;
    this.el.style.display = 'block';
    const o = this.game?.forgeOffer;
    if (o) this.pick(o.uid);
    this.last = '';
    this.update();
  }

  hide(): void {
    this.open = false;
    this.el.style.display = 'none';
  }

  /** Put an item on the anvil (right-click in the inventory). A pending offer keeps its item. */
  pick(uid: number): void {
    const g = this.game;
    if (!g || g.forgeOffer) return;
    if (this.uid !== uid) this.affix = -1;
    this.uid = uid;
    const it = findItem(g.hero, uid)?.item;
    if (it?.forged !== undefined) this.affix = it.forged;
    this.last = '';
  }

  private click(e: MouseEvent): void {
    const g = this.game;
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
    if (!g || !t || (t as HTMLButtonElement).disabled) return;
    e.stopPropagation();
    const v = Number(t.dataset.v ?? -1);
    const F = T.craft.forge;
    const found = findItem(g.hero, this.uid);
    switch (t.dataset.act) {
      case 'affix':
        this.affix = v;
        break;
      case 'reforge':
        if (found) startReforge(g, this.uid, this.affix);
        break;
      case 'take':
        if (found) {
          const ok = finishReforge(g, v);
          this.notify(ok ? F.reforged(found.item.name) : F.kept(found.item.name));
        }
        break;
      case 'salvage': {
        const i = g.hero.inventory.findIndex((it) => it?.uid === this.uid);
        const name = found?.item.name ?? '';
        const got = i >= 0 ? salvage(g, i) : null;
        if (got) {
          this.notify(F.salvagedOne(name, T.craft.gain(got)));
          this.uid = 0;
        }
        break;
      }
      case 'bulk': {
        const r = salvageBulk(g);
        if (r.n) this.notify(F.salvaged(r.n, T.craft.gain(r)));
        if (!findItem(g.hero, this.uid)) this.uid = 0;
        break;
      }
    }
    this.last = '';
    this.update();
  }

  update(): void {
    const g = this.game;
    if (!this.open || !g) return;
    const html = this.html(g);
    if (html !== this.last) {
      this.last = html;
      this.el.innerHTML = html;
    }
  }

  private html(g: Game): string {
    const F = T.craft.forge;
    const h = g.hero;
    const found = findItem(h, this.uid);
    const parts = [`<h3>${F.title}</h3>`, purseHtml(g)];
    if (!found) {
      if (this.uid) this.uid = 0;
      parts.push(`<div class="cr-empty">${F.none}<br><small>${F.pickHint}</small></div>`);
    } else {
      const it = found.item;
      parts.push(itemHead(it, `${T.rarity[it.rarity]} · ${T.bases[BASE_BY_ID[it.base].id as keyof typeof T.bases]} · ${T.itemLevel(it.ilvl)}${found.equipped ? ` · ${T.equipped}` : ''}`));
      parts.push(this.reforgeHtml(g, it));
      parts.push(`<div class="cr-label">${F.salvage}</div>`);
      parts.push(found.equipped ? `<p class="cr-note">${F.salvageWorn}</p>` : `<button class="btn small cr-act" data-act="salvage"${g.forgeOffer ? ' disabled' : ''}>${F.salvageOne(T.craft.gain(salvageYield(it)))}</button>`);
    }
    const n = bulkCount(h);
    parts.push(`<button class="btn small cr-act cr-bulk" data-act="bulk"${n && !g.forgeOffer ? '' : ' disabled'}>${F.bulk(n)}</button>`);
    parts.push(`<p class="cr-note">${F.salvageInfo}</p><div class="hint">${F.pickHint}</div>`);
    return parts.join('');
  }

  private reforgeHtml(g: Game, it: Item): string {
    const F = T.craft.forge;
    const o = g.forgeOffer;
    const out = [`<div class="cr-label">${F.reforge}</div>`];
    if (o && o.uid === it.uid) {
      out.push(`<p class="cr-note">${F.offers}</p>`);
      o.offers.forEach((a, k) => out.push(`<button class="cr-affix offer" data-act="take" data-v="${k}">${affixText(a)}</button>`));
      out.push(`<button class="cr-affix keep" data-act="take" data-v="-1">${F.keep}: ${affixText(it.affixes[o.index])}</button>`);
      return out.join('');
    }
    if (!it.affixes.length) {
      out.push(`<p class="cr-note">${F.noAffixes}</p>`);
      return out.join('');
    }
    it.affixes.forEach((a, i) => {
      const can = reforgeable(it, i);
      const cls = ['cr-affix', i === this.affix ? 'sel' : '', it.forged === i ? 'fixed' : ''].join(' ');
      out.push(`<button class="${cls}" data-act="affix" data-v="${i}"${can ? '' : ' disabled'}>${affixText(a)}${it.forged === i ? `<small>${F.fixedTag}</small>` : ''}</button>`);
    });
    const notes = [it.forged === undefined ? F.chooseAffix : F.fixed, F.ceiling(it.ilvl)];
    if (it.unique) notes.push(F.uniqueStays);
    if (it.reforges) notes.push(F.tries(it.reforges));
    out.push(`<p class="cr-note">${notes.join(' ')}</p>`);
    const cost = reforgeCost(it);
    const pay = canPay({ ...g.hero.materials, shards: g.hero.shards }, cost);
    out.push(`<div class="cr-cost${pay === 'ok' ? '' : ' short'}">${F.cost(T.craft.cost(cost))}</div>`);
    out.push(`<button class="btn small cr-act" data-act="reforge"${this.affix >= 0 && reforgeable(it, this.affix) && pay === 'ok' ? '' : ' disabled'}>${F.go}</button>`);
    return out.join('');
  }
}
