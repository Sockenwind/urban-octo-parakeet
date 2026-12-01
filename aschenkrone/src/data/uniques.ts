import type { UniqueDef, UniqueEffect } from '../items/types';

export const UNIQUES: UniqueDef[] = [
  { id: 'vogtslaterne', base: 'ordenslaterne', slot: 'lantern' },
  { id: 'aschegang', base: 'eisenstiefel', slot: 'boots' },
  { id: 'kohlenzahn', base: 'axt', slot: 'weapon' },
  { id: 'stillerMond', base: 'silberring', slot: 'ring' },
  { id: 'grubenglocke', base: 'topfhelm', slot: 'helm' },
  { id: 'sonnensplitter', base: 'kurzschwert', slot: 'weapon' },
  { id: 'letzteWacht', base: 'kettenhemd', slot: 'chest' },
];

/** Uniques that only drop from specific sources. */
export const BOSS_ONLY: readonly UniqueEffect[] = ['vogtslaterne'];
