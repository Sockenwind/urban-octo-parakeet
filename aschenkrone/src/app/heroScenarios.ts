import { xpToNext } from '../data/balance';
import type { Game } from '../game/game';
import { addXp } from '../game/progression';
import { dropRune } from '../game/runes';
import { centreHero, ring, type Scenario } from './scenarios';

// Screenshot scenes of the hero's growth: hero book (talents, Glutrunen), a rune on the ground,
// the card of a newly learned skill.

function bookHero(g: Game): void {
  g.hero.talents = { wucht: 3, zaeheHaut: 2, raserei: 1, glutherz: 1 };
  g.hero.runesFound = ['sog', 'feuerspur', 'erdstoss', 'laehmend', 'glutruf'];
  g.hero.runes = { flammenwirbel: 'feuerspur', schildsturm: 'erdstoss', aschenschrei: 'laehmend' };
  g.recomputeStats();
  g.hero.hp = g.hero.stats.maxHp;
  g.god = true;
  centreHero(g);
}

export const HERO_SCENARIOS: Record<string, Scenario> = {
  // hero and Kerzenmönche close together at game distance (with --figures=probe: the sculpted figures)
  figures: {
    seed: 2,
    floor: 2,
    steps: 40,
    setup: ({ g }) => {
      g.god = true;
      centreHero(g);
      g.enemies.forEach((e) => (e.alive = false));
      ring(g, ['kerzenmoench', 'kerzenmoench', 'aschling'], 2.4).forEach((e) => (e.cooldown = 99));
    },
  },
  herobook: {
    seed: 2,
    floor: 1,
    level: 10,
    steps: 20,
    setup: ({ g }) => bookHero(g),
    before: ({ ui }) => {
      ui.heroBook.selected = 'raserei';
      ui.toggleHeroBook(true, 'talents');
    },
  },
  'herobook-runes': {
    seed: 2,
    floor: 1,
    level: 10,
    steps: 20,
    setup: ({ g }) => bookHero(g),
    before: ({ ui }) => ui.toggleHeroBook(true, 'runes'),
  },
  rune: {
    seed: 2,
    floor: 1,
    level: 3,
    steps: 50,
    setup: ({ g, view }) => {
      g.god = true;
      centreHero(g);
      g.hero.glut = 70;
      dropRune(g, g.hero.x + 1.8, g.hero.y - 1.2);
      view.cam.desired = view.cam.distance = 10;
    },
  },
  unlock: {
    seed: 2,
    floor: 1,
    level: 3,
    steps: 45,
    setup: ({ g }) => {
      g.god = true;
      centreHero(g);
      g.hero.glut = 70;
      addXp(g, xpToNext(3) + 5);
    },
    // a still has no time for the fade-in
    before: ({ ui }) => {
      for (const el of [ui.unlock.el, ui.root.querySelector<HTMLElement>('.msg-big')]) if (el) el.style.transition = 'none';
    },
  },
};
