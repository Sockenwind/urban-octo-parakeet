import type { Game } from '../game/game';
import { centreHero, farRoom, ring, type Scenario } from './scenarios';

// Screenshot scenes of the Lichtweberin: the sun beam with the prism wreath, the noon sun, a leap.

function weaverSetup(g: Game): void {
  g.god = true;
  centreHero(g);
  g.hero.glut = g.hero.stats.glutMax;
}

/** Point the held beam at the nearest living enemy. */
function aimBeam(g: Game): void {
  const h = g.hero;
  let best = Infinity;
  for (const e of g.enemies) {
    if (!e.alive) continue;
    const d = Math.hypot(e.x - h.x, e.y - h.y);
    if (d < best) {
      best = d;
      h.beamX = e.x;
      h.beamY = e.y;
    }
  }
  h.beam = best < Infinity;
}

function weaverBook(g: Game): void {
  g.hero.talents = { sammellinse: 3, scharfblick: 2, durchschlag: 1, glashaut: 2, morgenglut: 1 };
  g.hero.runesFound = ['faecher', 'nachgluehen', 'blendwerk', 'splitterkranz', 'zenit'];
  g.hero.runes = { sonnenstrahl: 'faecher', prismenkranz: 'splitterkranz', mittagsglut: 'zenit' };
  g.recomputeStats();
  g.hero.hp = g.hero.stats.maxHp;
  weaverSetup(g);
}

export const WEAVER_SCENARIOS: Record<string, Scenario> = {
  'weaver-book': {
    cls: 'weberin',
    seed: 2,
    floor: 1,
    level: 10,
    steps: 20,
    setup: ({ g }) => weaverBook(g),
    before: ({ ui }) => {
      ui.heroBook.selected = 'durchschlag';
      ui.toggleHeroBook(true, 'talents');
    },
  },
  'weaver-runes': {
    cls: 'weberin',
    seed: 2,
    floor: 1,
    level: 10,
    steps: 20,
    setup: ({ g }) => weaverBook(g),
    before: ({ ui }) => ui.toggleHeroBook(true, 'runes'),
  },
  'weaver-beam': {
    cls: 'weberin',
    seed: 2,
    floor: 2,
    steps: 70,
    setup: ({ g }) => {
      weaverSetup(g);
      farRoom(g);
      ring(g, ['aschling', 'salzgraeber', 'aschling', 'aschling', 'kerzenmoench', 'aschling'], 5).forEach((e) => {
        e.cooldown = 99;
        e.hp = e.maxHp = 9999;
      });
      g.fog.reveal(g.hero.x, g.hero.y, 12);
    },
    tick: ({ g }, i) => {
      if (i === 2) g.queueSkill('prismenkranz', g.hero.x + 1, g.hero.y, 0);
      g.hero.glut = g.hero.stats.glutMax;
      if (i > 40) aimBeam(g);
    },
  },
  'weaver-noon': {
    cls: 'weberin',
    seed: 2,
    floor: 9,
    level: 10,
    steps: 30,
    setup: ({ g }) => {
      weaverSetup(g);
      farRoom(g);
      ring(g, ['wachsgeweihter', 'glasengel', 'wachsgeweihter', 'glockentraeger', 'glasengel'], 4, 10).forEach((e) => (e.cooldown = 99));
      g.fog.reveal(g.hero.x, g.hero.y, 12);
    },
    tick: ({ g }, i) => {
      if (i === 20) g.queueSkill('mittagsglut', g.hero.x + 1, g.hero.y, 0);
    },
    until: ({ g }) => g.hero.noonT > 0 && g.hero.action === null,
  },
  'weaver-leap': {
    cls: 'weberin',
    seed: 2,
    floor: 1,
    steps: 30,
    setup: ({ g }) => {
      weaverSetup(g);
      ring(g, ['aschling', 'aschling', 'salzgraeber', 'aschling'], 4).forEach((e) => (e.cooldown = 99));
    },
    tick: ({ g }, i) => {
      if (i === 20) g.queueSkill('lichtsprung', g.hero.x + 6, g.hero.y + 2, 0);
    },
    until: ({ g }) => {
      const a = g.hero.action;
      return !!a && a.kind === 'leap' && a.t / a.dur > 0.5;
    },
  },
};
