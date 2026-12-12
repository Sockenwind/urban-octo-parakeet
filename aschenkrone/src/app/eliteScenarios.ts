import { Rng } from '../core/rng';
import { damageEnemy } from '../game/combat';
import { generateItem } from '../items/itemGen';
import { farRoom, type Scenario } from './scenarios';
import type { Game } from '../game/game';
import type { EliteAffixId, EnemyTypeId } from '../data/enemies';

// Screenshot scenes of V10: the elite affixes (the announcement in the enemy bar, the signs in the world) and a
// glutgeschmiedete item at work.

/** The scene shows only its own enemies: natural elites nearby would also take over the announcement. */
function clearElites(g: Game) {
  g.enemies = g.enemies.filter((e) => {
    const d = Math.hypot(e.x - g.hero.x, e.y - g.hero.y);
    return e.alive && d >= 14 && !(e.elite && d < 40);
  });
}

function elite(g: Game, type: EnemyTypeId, dx: number, dy: number, affixes: EliteAffixId[], level: number) {
  const h = g.hero;
  const p = g.findSpawnPos(h.x + dx, h.y + dy, 0, 1.2, 0.5);
  if (!p) return null;
  const e = g.spawnEnemy(type, p.x, p.y, level, affixes);
  e.state = 'chase';
  e.facing = Math.atan2(h.x - p.x, h.y - p.y);
  return e;
}

export const ELITE_SCENARIOS: Record<string, Scenario> = {
  // an armored elite that shields its pack: the bar announces it, blows glance off its front
  'elite-armor': {
    seed: 3,
    floor: 5,
    level: 9,
    steps: 70,
    setup: ({ g }) => {
      g.god = true;
      farRoom(g);
      clearElites(g);
      const e = elite(g, 'salzgraeber', 2.2, 0.6, ['gepanzert', 'schirmend'], 9);
      if (!e) return;
      for (const [dx, dy] of [
        [1.4, 1.6],
        [1.6, -1.2],
        [3.4, 1.0],
      ]) {
        const a = g.spawnEnemy('aschling', e.x + dx - 1.4, e.y + dy, 9);
        a.state = 'chase';
      }
      g.fog.reveal(g.hero.x, g.hero.y, 12);
      // stop a few frames after a blow glanced off the front plate, while the sparks fly
      const s = g as unknown as { _glance: number };
      s._glance = -1;
      g.bus.on('armorHit', () => {
        if (s._glance < 0) s._glance = g.time;
      });
    },
    tick: ({ g }) => {
      const e = g.enemies.find((o) => o.alive && o.elite);
      if (e && g.intent.kind !== 'attack') g.setIntent({ kind: 'attack', targetId: e.id, held: true });
    },
    until: ({ g }) => {
      const t = (g as unknown as { _glance: number })._glance;
      return t >= 0 && g.time - t > 0.08;
    },
  },
  // a bursting elite has just fallen (its circle fills), salt chains close on the hero, a light eater drinks
  'elite-burst': {
    seed: 4,
    floor: 8,
    level: 13,
    steps: 50,
    setup: ({ g }) => {
      g.god = true;
      farRoom(g);
      clearElites(g);
      g.hero.glut = 80;
      const b = elite(g, 'wachsgeweihter', 2.4, -1.0, ['berstend', 'flink'], 13);
      elite(g, 'glockentraeger', -3.2, 2.6, ['fesselnd', 'lichtfresser'], 13);
      if (b) (g as unknown as { _burst: number })._burst = b.id;
      g.fog.reveal(g.hero.x, g.hero.y, 12);
    },
    tick: ({ g }, i) => {
      const id = (g as unknown as { _burst: number })._burst;
      const b = g.enemies.find((e) => e.id === id);
      if (i === 30 && b && b.alive) damageEnemy(g, b, b.hp + 1, false);
      const f = g.enemies.find((e) => e.alive && e.elite?.includes('fesselnd'));
      if (i === 24 && f) f.bindT = 0;
    },
    until: ({ g }) => g.telegraphs.some((t) => t.blast?.kind === 'burst' && t.t / t.dur > 0.5),
  },
  // Der Sonnenweg: the swing sends a wave of glut down a row of enemies
  'unique-wave': {
    seed: 3,
    floor: 9,
    level: 14,
    steps: 30,
    setup: ({ g }) => {
      g.god = true;
      farRoom(g);
      clearElites(g);
      const h = g.hero;
      h.equipment.weapon = generateItem(new Rng(5), 16, { unique: 'sonnenweg' });
      g.recomputeStats();
      h.glut = 80;
      h.facing = Math.PI * 0.75;
      const fx = Math.sin(h.facing);
      const fy = Math.cos(h.facing);
      for (const d of [2, 3.6, 5.2, 6.6]) {
        const p = g.findSpawnPos(h.x + fx * d, h.y + fy * d, 0, 0.8, 0.4);
        if (!p) continue;
        const e = g.spawnEnemy('wachsgeweihter', p.x, p.y, 14);
        e.maxHp = e.hp = 5000;
        e.state = 'chase';
      }
      g.fog.reveal(h.x, h.y, 12);
      const s = g as unknown as { _wave: number };
      s._wave = -1;
      g.bus.on('glutWave', () => {
        if (s._wave < 0) s._wave = g.time;
      });
    },
    tick: ({ g }, i) => {
      const h = g.hero;
      if (i === 24) g.queueSkill('glutschlag', h.x + Math.sin(h.facing) * 2, h.y + Math.cos(h.facing) * 2);
    },
    until: ({ g }) => {
      const t = (g as unknown as { _wave: number })._wave;
      return t >= 0 && g.time - t > 0.1;
    },
  },
};
