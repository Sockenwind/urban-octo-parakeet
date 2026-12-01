import { itemIcon } from '../art/icons';
import { Rng } from '../core/rng';
import { BASES } from '../data/bases';
import { UNIQUES } from '../data/uniques';
import { generateItem } from '../items/itemGen';
import { RARITIES } from '../items/types';

/** Grid of all item icons: every base in every rarity, plus all glutgeschmiedete items. */
export function buildIconSheet(): HTMLElement {
  const d = document.createElement('div');
  d.className = 'icon-sheet';
  const rng = new Rng(77);
  const items = [];
  for (const b of BASES) for (const r of RARITIES.slice(0, 3)) items.push(generateItem(rng, 6, { base: b.id, rarity: r }));
  for (const u of UNIQUES) items.push(generateItem(rng, 7, { unique: u.id }));
  for (const it of items) {
    const img = document.createElement('img');
    img.src = itemIcon(it, 64);
    img.className = 'r-' + it.rarity;
    img.title = it.name;
    d.appendChild(img);
  }
  return d;
}
