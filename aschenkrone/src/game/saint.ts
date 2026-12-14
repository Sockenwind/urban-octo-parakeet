import { angleTo, approachAngle, dist, inCone } from '../core/math';
import { COMBAT } from '../data/balance';
import { SAINT } from '../data/enemies';
import { T } from '../i18n/de';
import type { Enemy } from './entities';
import type { Game } from './game';
import { hurtHero } from './combat';
import { chase } from './enemySystem';
import { addTelegraph, arenaBraziersOut, clearTelegraph, insideArena, summon, wakeBoss } from './boss';

// The wax saint, boss of act 2 (KONZEPT 13: "Wachspfützen verkleinern die Arena"). She pours wax in a cone and
// lets candles rain on the hero; from the second phase on her wax creeps in from the arena's edges – it slows
// and burns, and only lit braziers melt it back. In the third phase her heart lies bare.

function begin(g: Game, e: Enemy, move: 'pour' | 'rain'): void {
  const b = e.boss!;
  const h = g.hero;
  b.move = move;
  e.phase = 'windup';
  e.phaseT = 0;
  e.facing = angleTo(e.x, e.y, h.x, h.y);
  if (move === 'pour') {
    const t = e.def.attack.telegraph!;
    addTelegraph(g, e, 'cone', t.size, (t.width * Math.PI) / 180, e.def.attack.windup);
  } else {
    // candles fall where the hero stands and around them
    const n = SAINT.rainCount + (b.phase === 3 ? 2 : 0);
    for (let i = 0; i < n * 4 && n > 0; i++) {
      const first = i === 0;
      const a = g.rng.ai.range(0, Math.PI * 2);
      const r = first ? 0 : g.rng.ai.range(1.6, 4.8);
      const x = h.x + Math.sin(a) * r;
      const y = h.y + Math.cos(a) * r;
      if (!first && (!insideArena(g, x, y) || g.telegraphs.some((t) => t.ownerId === e.id && dist(t.x, t.y, x, y) < SAINT.rainRadius * 1.6))) continue;
      g.telegraphs.push({ id: g.newId(), shape: 'circle', x, y, angle: 0, size: SAINT.rainRadius, width: 0, t: 0, dur: SAINT.rainWindup, ownerId: e.id });
      if (g.telegraphs.filter((t) => t.ownerId === e.id).length >= n) break;
    }
  }
  g.bus.emit('enemyAttack', { enemyId: e.id, type: e.def.id, x: e.x, y: e.y });
}

function strike(g: Game, e: Enemy): void {
  const b = e.boss!;
  const h = g.hero;
  if (b.move === 'pour') {
    clearTelegraph(g, e);
    const t = e.def.attack.telegraph!;
    if (inCone(e.x, e.y, e.facing, ((t.width / 2) * Math.PI) / 180, t.size, h.x, h.y, h.radius)) hurtHero(g, e.dmg * SAINT.pourMult, e.level, e.x, e.y, true);
    g.bus.emit('waxPour', { x: e.x, y: e.y, angle: e.facing, size: t.size });
    // from the second phase on the poured wax stays on the floor
    if (b.phase >= 2) addWax(g, e, e.x + Math.sin(e.facing) * t.size * 0.7, e.y + Math.cos(e.facing) * t.size * 0.7, 15);
    g.bus.emit('shake', { amount: 0.3 });
    return;
  }
  let hit = false;
  for (const t of g.telegraphs) {
    if (t.ownerId !== e.id || t.shape !== 'circle') continue;
    g.bus.emit('candleFall', { x: t.x, y: t.y, radius: t.size });
    if (!hit && dist(t.x, t.y, h.x, h.y) <= t.size + h.radius) hit = hurtHero(g, e.dmg * SAINT.rainMult, e.level, t.x, t.y, true) > 0;
  }
  g.telegraphs = g.telegraphs.filter((t) => t.ownerId !== e.id);
  e.telegraphId = 0;
  g.bus.emit('shake', { amount: 0.25 });
}

function addWax(g: Game, e: Enemy, x: number, y: number, ttl: number = SAINT.waxTtl): void {
  if (!g.map.walkableAt(x, y) || meltedAt(g, x, y)) return;
  g.hazards.push({ id: g.newId(), x, y, r: SAINT.waxRadius, dps: e.dmg * SAINT.waxDps, ttl, maxTtl: ttl, faction: 'enemy', tick: 0, level: e.level, kind: 'wax' });
}

function meltedAt(g: Game, x: number, y: number): boolean {
  return g.objects.some((o) => o.arena && o.active && dist(o.x, o.y, x, y) < SAINT.meltRadius);
}

/** Wax creeps in from the arena's edges; lit braziers melt what lies near them. */
function spreadWax(g: Game, e: Enemy, dt: number): void {
  const b = e.boss!;
  const a = g.layout.arena!;
  b.waxSpread = Math.min(SAINT.waxCreepMax, b.waxSpread + SAINT.waxCreep * dt);
  b.waxT -= dt;
  if (b.waxT <= 0) {
    b.waxT = SAINT.waxEvery * (b.phase === 3 ? 0.65 : 1);
    for (let i = 0; i < 12; i++) {
      const x = g.rng.ai.range(a.x + 0.8, a.x + a.w - 0.8);
      const y = g.rng.ai.range(a.y + 1.5, a.y + a.h - 0.8);
      const edge = Math.min(x - a.x, a.x + a.w - x, y - a.y - 1, a.y + a.h - y);
      if (edge > 1.5 + b.waxSpread) continue;
      if (g.hazards.some((z) => z.kind === 'wax' && dist(z.x, z.y, x, y) < SAINT.waxRadius * 1.1)) continue;
      if (meltedAt(g, x, y)) continue;
      addWax(g, e, x, y);
      break;
    }
  }
  for (const z of g.hazards)
    if (z.kind === 'wax' && z.ttl > 0.6 && meltedAt(g, z.x, z.y)) {
      z.ttl = 0.6;
      g.bus.emit('waxMelt', { x: z.x, y: z.y });
    }
}

export function updateSaint(g: Game, e: Enemy, dt: number): void {
  const b = e.boss!;
  const h = g.hero;
  if (!b.awake) {
    wakeBoss(g, e, T.saint.wake);
    if (b.awake) e.cooldown = 1.6;
    return;
  }
  if (h.dead || g.mode !== 'play') {
    clearTelegraph(g, e);
    g.telegraphs = g.telegraphs.filter((t) => t.ownerId !== e.id);
    e.phase = 'none';
    return;
  }

  const ratio = e.hp / e.maxHp;
  if ((b.phase === 1 && ratio < SAINT.phase2) || (b.phase === 2 && ratio < SAINT.phase3)) {
    b.phase = b.phase === 1 ? 2 : 3;
    clearTelegraph(g, e);
    g.telegraphs = g.telegraphs.filter((t) => t.ownerId !== e.id);
    e.phase = 'none';
    g.hitstop = COMBAT.hitstopPhase;
    arenaBraziersOut(g);
    summon(g, e, 'wachsgeweihter', b.phase === 2 ? SAINT.summonCount : SAINT.summonCount - 1);
    b.summonT = SAINT.summonEvery;
    b.waxT = 1;
    if (b.phase === 3) {
      b.caged = false;
      e.speed = e.def.speed * 1.3 * g.shaftFx.speed;
    }
    g.bus.emit('bossPhase', { phase: b.phase });
    g.bus.emit('message', { text: b.phase === 2 ? T.saint.phase2 : T.saint.phase3, kind: 'big' });
    g.bus.emit('shake', { amount: 0.5 });
  }
  if (b.phase >= 2) {
    spreadWax(g, e, dt);
    b.summonT -= dt;
    if (b.summonT <= 0) {
      b.summonT = SAINT.summonEvery;
      const alive = g.enemies.filter((o) => o.alive && o.packId === -1 && o.def.id === 'wachsgeweihter').length;
      if (alive < SAINT.summonMax) summon(g, e, 'wachsgeweihter', 2);
    }
  }

  const d = dist(e.x, e.y, h.x, h.y);
  if (e.phase === 'none') {
    e.cooldown -= dt;
    if (e.cooldown <= 0 && d < 11) {
      const r = g.rng.ai.next();
      return begin(g, e, d < SAINT.pourReach && r < 0.6 ? 'pour' : 'rain');
    }
    if (d > 4.2) chase(g, e, e.speed, dt);
    else e.facing = approachAngle(e.facing, angleTo(e.x, e.y, h.x, h.y), 3 * dt);
    return;
  }
  e.phaseT += dt;
  const windup = b.move === 'pour' ? e.def.attack.windup : SAINT.rainWindup;
  if (e.phase === 'windup') {
    if (e.phaseT >= windup) {
      e.phase = 'strike';
      e.phaseT = 0;
      strike(g, e);
    }
  } else if (e.phase === 'strike') {
    if (e.phaseT >= 0.12) {
      e.phase = 'recover';
      e.phaseT = 0;
    }
  } else if (e.phaseT >= e.def.attack.recover) {
    e.phase = 'none';
    e.phaseT = 0;
    e.cooldown = (b.phase === 3 ? SAINT.enrageCooldown : e.def.attack.cooldown) * g.rng.ai.range(0.8, 1.3);
  }
}
