import type { UniqueDef, UniqueEffect } from '../items/types';

export const UNIQUES: UniqueDef[] = [
  { id: 'vogtslaterne', base: 'ordenslaterne', slot: 'lantern' },
  { id: 'aschegang', base: 'eisenstiefel', slot: 'boots' },
  { id: 'kohlenzahn', base: 'axt', slot: 'weapon' },
  { id: 'stillerMond', base: 'silberring', slot: 'ring' },
  { id: 'grubenglocke', base: 'topfhelm', slot: 'helm', cls: 'ritter' },
  { id: 'sonnensplitter', base: 'kurzschwert', slot: 'weapon' },
  { id: 'letzteWacht', base: 'kettenhemd', slot: 'chest' },
  { id: 'heiligenschein', base: 'domhelm', slot: 'helm' },
];

/** Uniques that only drop from specific sources. */
export const BOSS_ONLY: readonly UniqueEffect[] = ['vogtslaterne', 'heiligenschein'];

/** The unique each act boss always drops. */
export const BOSS_UNIQUE: Record<'grubenvogt' | 'wachsheilige', UniqueEffect> = { grubenvogt: 'vogtslaterne', wachsheilige: 'heiligenschein' };
