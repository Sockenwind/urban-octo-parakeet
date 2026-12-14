import { isShaft, shaftDepth, type ShaftModId } from '../data/shafts';
import type { Texts } from './de';

// Texts of the Glutschächte (the Ember Shafts) in English.

/** "Floor 7" above the shafts, "Ember Shaft 3" in them. */
export const placeNameEn = (n: number): string => (isShaft(n) ? `Ember Shaft ${shaftDepth(n)}` : `Floor ${n}`);

export const SHAFT_TEXTS_EN: Texts['shafts'] = {
  name: 'The Ember Shafts',
  start: 'Down into the Ember Shafts (new descent)',
  hubText: 'Beneath the throne the Ember Shafts yawn open. How deep will the rope carry you?',
  board: 'Leaderboard of the Ember Shafts',
  acts: 'To a floor of the three acts',
  back: 'Back',
  modLine: (name: string, text: string) => `${name}: ${text}`,
  below: (mods: string) => `The lift strains at its rope. Below lies: ${mods}.`,
  bossDown: 'The way down is open.',
  clock: (t: string) => `Descent ${t}`,
  mods: {
    glutDecay: { name: 'Greedy Ember', text: 'Ember fades twice as fast' },
    swift: { name: 'Hounded', text: 'Enemies +30% speed' },
    elitesOnly: { name: 'Elites Only', text: 'Every pack is two elites' },
    tough: { name: 'Tough', text: 'Enemies +40% life' },
    fierce: { name: 'Grim', text: 'Enemies +25% damage' },
    dim: { name: 'Dim Light', text: 'Light radius −2 m' },
    cold: { name: 'Cold Braziers', text: 'Braziers do not refill potions' },
    brood: { name: 'Brood Nest', text: 'Shadow spawn comes twice as often' },
  } as Record<ShaftModId, { name: string; text: string }>,
  leaderboard: {
    title: 'Leaderboard',
    button: 'Leaderboard',
    intro: 'The deepest descents into the Ember Shafts; at the same depth, the fastest.',
    rank: 'Rank',
    depth: 'Depth',
    time: 'Time',
    level: 'Level',
    date: 'Date',
    empty: 'No descent into the Ember Shafts yet.',
    close: 'Back',
    current: 'this descent',
  },
};
