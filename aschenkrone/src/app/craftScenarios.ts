import { Rng } from '../core/rng';
import { startReforge } from '../game/crafting';
import type { Game } from '../game/game';
import { generateItem } from '../items/itemGen';
import type { Item, Rarity } from '../items/types';
import { hubSpot, type Scenario } from './scenarios';

// Screenshot scenes of V5: Brann's forge (item on the anvil, offers) and Oswin's fittings.

function craftHero(g: Game): Item {
  const h = g.hero;
  h.shards = 640;
  h.materials = { asche: 14, kerne: 3 };
  const rng = new Rng(23);
  const kinds: Rarity[] = ['common', 'magic', 'rare', 'magic', 'common', 'magic'];
  kinds.forEach((r, i) => (h.inventory[i] = generateItem(rng, 9, { rarity: r })));
  const ring = generateItem(new Rng(11), 9, { rarity: 'rare', slot: 'ring' });
  ring.forged = 1;
  ring.reforges = 1;
  h.inventory[8] = ring;
  return ring;
}

function atBrann(g: Game): void {
  hubSpot(g, 7.6, 2.8, Math.PI * 0.66);
}

export const CRAFT_SCENARIOS: Record<string, Scenario> = {
  forge: {
    seed: 3,
    floor: 0,
    level: 9,
    steps: 30,
    setup: ({ g }) => {
      atBrann(g);
      craftHero(g);
    },
    before: ({ g, ui }) => {
      const ring = g.hero.inventory[8]!;
      ui.openForge(g.objects.find((o) => o.npc === 'brann')!);
      ui.forge.pick(ring.uid);
    },
  },
  'forge-offer': {
    seed: 3,
    floor: 0,
    level: 9,
    steps: 30,
    setup: ({ g }) => {
      atBrann(g);
      craftHero(g);
    },
    before: ({ g, ui }) => {
      const ring = g.hero.inventory[8]!;
      ui.openForge(g.objects.find((o) => o.npc === 'brann')!);
      ui.forge.pick(ring.uid);
      startReforge(g, ring.uid, 1);
      ui.forge.update();
    },
  },
  lamp: {
    seed: 3,
    floor: 0,
    level: 9,
    steps: 30,
    setup: ({ g }) => {
      hubSpot(g, 3.0, -7.0, Math.PI * 0.9);
      craftHero(g);
      g.progress.maxFloor = 4;
      g.hero.equipment.lantern = generateItem(new Rng(4), 7, { rarity: 'magic', slot: 'lantern' });
      g.hero.equipment.lantern.fitting = 'schwererDocht';
      g.recomputeStats();
    },
    before: ({ g, ui }) => ui.openLamp(g.objects.find((o) => o.npc === 'oswin')!),
  },
};
