import { angleTo, approachAngle, dist, distToSegment, inCone } from '../core/math';
import { COMBAT } from '../data/balance';
import { EXTINCT as X } from '../data/coreEnemies';
import { T } from '../i18n/de';
import type { Enemy, WorldObject } from './entities';
import type { Game } from './game';
import { damageEnemy, hurtHero } from './combat';
import { chase } from './enemySystem';
import { addTelegraph, clearTelegraph, summon, wakeBoss } from './boss';

// Der Erloschene, boss of act 3 (KONZEPT 13: "verschluckt alles Licht; der Spieler nutzt Glutschalen als Waffe").
// He drinks the lantern, and outside the light of a lit brazier blows hardly touch him; in it he lies open. A lit
// arena brazier he stands by can be set off against him. From the second phase he reaches for the braziers and puts
// them out and calls fallen bearers; in the third, the eclipse, all fires go out at once and he grows faster.

/** In the near light of a lit brazier (the arena's middle stays dark: he has to be lured to a fire). */
const inNearLight = (g: Game, e: Enemy) => g.inBrazierLight(e.x, e.y, X.lightReach + e.def.radius);

/** The share of a blow he takes: little in the dark; inside a brazier's light he is exposed (see `hitContext`). */
export function extinctTaken(e: Enemy): number {
  return e.boss && !e.boss.caged ? 1 : X.darkTaken;
}

const arena = (g: Game) => g.objects.filter((o) => o.kind === 'brazier' && o.arena);

function begin(g: Game, e: Enemy, move: 'sweep' | 'gulp' | 'snuff', target?: WorldObject): void {
  const b = e.boss!;
  const h = g.hero;
  b.move = move;
  e.phase = 'windup';
  e.phaseT = 0;
  if (move === 'sweep') {
    e.facing = angleTo(e.x, e.y, h.x, h.y);
    const t = e.def.attack.telegraph!;
    addTelegraph(g, e, 'cone', t.size, (t.width * Math.PI) / 180, e.def.attack.windup);
  } else if (move === 'gulp') {
    addTelegraph(g, e, 'circle', X.gulpRadius, 0, X.gulpWindup);
  } else if (target) {
    // the line runs from him to the brazier he reaches for
    e.facing = angleTo(e.x, e.y, target.x, target.y);
    b.chargeDirX = target.x;
    b.chargeDirY = target.y;
    addTelegraph(g, e, 'line', dist(e.x, e.y, target.x, target.y), X.snuffWidth, X.snuffWindup);
  }
  g.bus.emit('enemyAttack', { enemyId: e.id, type: e.def.id, x: e.x, y: e.y });
}

/** How long his current move winds up (the animation reads it too). */
export function windupOf(e: Enemy): number {
  const m = e.boss!.move;
  return m === 'gulp' ? X.gulpWindup : m === 'snuff' ? X.snuffWindup : e.def.attack.windup;
}

function strike(g: Game, e: Enemy): void {
  const b = e.boss!;
  const h = g.hero;
  clearTelegraph(g, e);
  if (b.move === 'sweep') {
    const t = e.def.attack.telegraph!;
    if (inCone(e.x, e.y, e.facing, ((t.width / 2) * Math.PI) / 180, t.size, h.x, h.y, h.radius)) hurtHero(g, e.dmg * X.sweepMult, e.level, e.x, e.y);
    g.bus.emit('extinctSweep', { x: e.x, y: e.y, angle: e.facing, size: t.size });
    g.bus.emit('shake', { amount: 0.4 });
  } else if (b.move === 'gulp') {
    if (dist(e.x, e.y, h.x, h.y) <= X.gulpRadius + h.radius) {
      if (!h.stats.uniques.has('vogtslaterne')) h.glut = Math.max(0, h.glut - X.gulpGlut);
      hurtHero(g, e.dmg * X.gulpMult, e.level, e.x, e.y, true);
    }
    g.bus.emit('extinctGulp', { x: e.x, y: e.y, radius: X.gulpRadius, hx: h.x, hy: h.y });
    g.bus.emit('shake', { amount: 0.35 });
  } else {
    const tx = b.chargeDirX;
    const ty = b.chargeDirY;
    if (distToSegment(h.x, h.y, e.x, e.y, tx, ty) < X.snuffWidth / 2 + h.radius) hurtHero(g, e.dmg * X.snuffMult, e.level, e.x, e.y, true);
    const o = arena(g).find((a) => a.x === tx && a.y === ty);
    if (o && o.active) putOut(g, o, X.coldTime);
    g.bus.emit('extinctSnuff', { x: e.x, y: e.y, tx, ty });
  }
}

function putOut(g: Game, o: WorldObject, cold: number): void {
  o.active = false;
  o.primed = false;
  o.coldT = cold;
  o.snuffed = true;
  g.bus.emit('brazierSnuff', { id: o.id, x: o.x, y: o.y });
}

/** The knight sets off a lit arena brazier the boss stands by: fire bursts out of it into him, and it goes cold. */
export function setOff(g: Game, o: WorldObject): void {
  const boss = g.enemies.find((e) => e.alive && e.id === g.bossId);
  g.bus.emit('brazierBlast', { x: o.x, y: o.y, radius: X.blastRadius });
  g.bus.emit('shake', { amount: 0.7 });
  // while the brazier still burns he stands in its light: the blow is not dimmed
  for (const e of g.enemies) {
    if (!e.alive || dist(e.x, e.y, o.x, o.y) > X.blastRadius + e.def.radius) continue;
    const share = e === boss ? X.blastShare : X.blastFoeShare;
    damageEnemy(g, e, e.maxHp * share, false, { direct: false, fire: true, fx: 'fire', dirX: e.x - o.x, dirY: e.y - o.y, knock: 0.6 });
  }
  if (boss && boss.alive) {
    boss.status.stunT = Math.max(boss.status.stunT, X.blastStun);
    // the fire tore him open: exposed while he reels, whatever light falls on him
    boss.boss!.caged = false;
    clearTelegraph(g, boss);
    boss.phase = 'none';
    boss.phaseT = 0;
    g.hitstop = Math.max(g.hitstop, COMBAT.hitstopPhase);
  }
  putOut(g, o, X.coldTime);
}

/** Every frame while he lives: braziers he stands by can be set off, cold ones warm up again, the lantern drains. */
function tend(g: Game, e: Enemy, dt: number): void {
  const b = e.boss!;
  // every frame: walk the objects instead of filtering (no allocation)
  for (const o of g.objects) {
    if (o.kind !== 'brazier' || !o.arena) continue;
    if (o.coldT && o.coldT > 0) o.coldT = Math.max(0, o.coldT - dt);
    o.primed = o.active && dist(o.x, o.y, e.x, e.y) <= X.primeReach + e.def.radius;
  }
  // exposed (for the hero's hits and the crown's glow) while a brazier's light falls on him
  b.caged = !inNearLight(g, e);
  const h = g.hero;
  if (!h.stats.uniques.has('vogtslaterne') && dist(e.x, e.y, h.x, h.y) < X.drainRadius) h.glut = Math.max(0, h.glut - (b.phase === 3 ? X.enrageDrain : X.drain) * dt);
}

/** His summoned bearers still standing (the pack knights have a pack). */
function bearers(g: Game): number {
  let n = 0;
  for (const o of g.enemies) if (o.alive && o.packId === -1 && o.def.id === 'gefallener') n++;
  return n;
}

/** He fell: no brazier is primed any more, the cold ones can be lit at once. */
export function extinctDeath(g: Game): void {
  for (const o of arena(g)) {
    o.primed = false;
    o.coldT = 0;
  }
}

export function updateExtinct(g: Game, e: Enemy, dt: number): void {
  const b = e.boss!;
  const h = g.hero;
  if (!b.awake) {
    wakeBoss(g, e, T.extinct.wake);
    if (b.awake) {
      e.cooldown = 1.6;
      b.summonT = X.snuffEvery;
    }
    return;
  }
  tend(g, e, dt);
  if (h.dead || g.mode !== 'play') {
    clearTelegraph(g, e);
    e.phase = 'none';
    return;
  }

  const ratio = e.hp / e.maxHp;
  if ((b.phase === 1 && ratio < X.phase2) || (b.phase === 2 && ratio < X.phase3)) {
    b.phase = b.phase === 1 ? 2 : 3;
    clearTelegraph(g, e);
    e.phase = 'none';
    g.hitstop = COMBAT.hitstopPhase;
    // never more than summonMax bearers at once, the phase change included
    summon(g, e, 'gefallener', Math.min(X.summonCount, X.summonMax - bearers(g)), X.summonHp, X.summonDmg);
    b.summonT = X.summonEvery;
    b.waxT = b.phase === 3 ? X.snuffEnrage : X.snuffEvery * 0.5;
    if (b.phase === 3) {
      for (const o of arena(g)) if (o.active) putOut(g, o, X.eclipseCold);
      e.speed = e.def.speed * X.enrageSpeed * g.shaftFx.speed;
      g.bus.emit('eclipse', { x: e.x, y: e.y });
    }
    g.bus.emit('bossPhase', { phase: b.phase });
    g.bus.emit('message', { text: b.phase === 2 ? T.extinct.phase2 : T.extinct.phase3, kind: 'big' });
    g.bus.emit('shake', { amount: 0.6 });
  }
  if (b.phase >= 2) {
    b.summonT -= dt;
    if (b.summonT <= 0) {
      b.summonT = X.summonEvery;
      if (bearers(g) < X.summonMax) summon(g, e, 'gefallener', 1, X.summonHp, X.summonDmg);
    }
    // waxT counts down to his next reach for a brazier
    b.waxT -= dt;
  }

  const d = dist(e.x, e.y, h.x, h.y);
  if (e.phase === 'none') {
    e.cooldown -= dt;
    if (e.cooldown <= 0) {
      if (b.phase >= 2 && b.waxT <= 0) {
        const lit = arena(g)
          .filter((o) => o.active)
          .sort((p, q) => dist(p.x, p.y, e.x, e.y) - dist(q.x, q.y, e.x, e.y))[0];
        b.waxT = b.phase === 3 ? X.snuffEnrage : X.snuffEvery;
        if (lit) return begin(g, e, 'snuff', lit);
      }
      const r = g.rng.ai.next();
      if (d < e.def.attack.telegraph!.size - 0.4) return begin(g, e, r < 0.7 ? 'sweep' : 'gulp');
      if (d < X.gulpRadius - 0.5 && r < 0.35) return begin(g, e, 'gulp');
    }
    if (d > 3.4) chase(g, e, e.speed, dt);
    else e.facing = approachAngle(e.facing, angleTo(e.x, e.y, h.x, h.y), 3 * dt);
    return;
  }
  e.phaseT += dt;
  if (e.phase === 'windup') {
    if (e.phaseT >= windupOf(e)) {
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
    e.cooldown = (b.phase === 3 ? X.enrageCooldown : e.def.attack.cooldown) * g.rng.ai.range(0.8, 1.3);
  }
}
