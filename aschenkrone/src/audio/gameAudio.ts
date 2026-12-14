import { actOf } from '../data/floors';
import { villagePlan } from '../data/hub';
import type { GameEvents } from '../game/events';
import type { Game } from '../game/game';
import { musicPlace, tension } from '../game/tension';
import { hubToWorld } from '../world/hubMap';
import type { AudioEngine } from './engine';

/** the great fire of Letzte Flamme in world coordinates, and how far its crackle carries */
const FIRE = (() => {
  const f = villagePlan().fire;
  return hubToWorld(f.x, f.z);
})();
const FIRE_RANGE = 16;

/** Maps game events to sounds (with distance attenuation and stereo panning) and the game's state to music and ambience. */
export class GameAudio {
  private offs: (() => void)[] = [];
  private lastStride = 0;
  private sparkT = 0;
  private meltT = -1;
  private hitT = 0;

  constructor(private readonly a: AudioEngine) {}

  /** A sound at a world position: quieter with distance, panned (screen-right is world (1,-1)). */
  private playAt(g: Game, name: string, x: number, y: number, extra: { gain?: number; pitch?: number } = {}, range = 26): void {
    const h = g.hero;
    const dx = x - h.x;
    const dy = y - h.y;
    const gain = Math.max(0, 1 - Math.hypot(dx, dy) / range);
    if (gain <= 0.02) return;
    this.a.play(name, { gain: gain * (extra.gain ?? 1), pan: ((dx - dy) / Math.SQRT2 / 14) * 0.8, pitch: extra.pitch });
  }

  /** Brann's hammer hits the anvil (in time with his animation). */
  anvil(g: Game, x: number, y: number): void {
    if (g.inHub) this.playAt(g, 'anvil', x, y, { gain: 0.3, pitch: 1.05 }, 22);
  }

  attach(g: Game): void {
    for (const f of this.offs) f();
    this.offs = [];
    const on = <K extends keyof GameEvents>(k: K, f: (e: GameEvents[K]) => void) => this.offs.push(g.bus.on(k, f));
    const play = (name: string, x: number, y: number, extra: { gain?: number; pitch?: number } = {}) => this.playAt(g, name, x, y, extra);
    on('swing', (e) => {
      if (e.kind === 'attack') play('swing', e.x, e.y);
      else if (e.kind === 'charge') play('charge', e.x, e.y);
      else if (e.kind === 'roll') play('roll', e.x, e.y);
    });
    on('hit', (e) => {
      if (g.time - this.hitT < 0.03) return;
      this.hitT = g.time;
      const name = e.fx === 'blood' ? 'hitBone' : e.fx === 'ash' ? 'hitAsh' : e.fx === 'wax' ? 'hitFlesh' : e.fx === 'fire' ? 'hitAsh' : 'hitFlesh';
      play(name, e.x, e.y, { gain: e.crit ? 1.2 : 0.8, pitch: e.crit ? 0.85 : 1 });
      if (e.fx === 'sparks') play('hitBone', e.x, e.y, { pitch: 0.6 });
    });
    on('death', (e) => play('enemyDeath', e.x, e.y, { pitch: e.type === 'aschling' ? 1.2 : e.type === 'grubenvogt' ? 0.5 : 1 }));
    on('whirl', (e) => play('whirl', e.x, e.y));
    on('nova', (e) => play('nova', e.x, e.y, { gain: 0.6 + e.power * 0.5 }));
    on('shout', (e) => play('shout', e.x, e.y));
    on('chargeEnd', (e) => play('impact', e.x, e.y));
    on('levelUp', (e) => play('levelUp', e.x, e.y));
    on('lootDrop', (e) => {
      const n = { common: 'lootCommon', magic: 'lootMagic', rare: 'lootRare', unique: 'lootUnique' }[e.rarity];
      play(n, e.x, e.y);
    });
    on('pickup', () => this.a.play('pickup'));
    on('spark', () => {
      if (g.time - this.sparkT < 0.06) return;
      this.sparkT = g.time;
      this.a.play('spark', { pitch: 0.9 + Math.random() * 0.4 });
    });
    on('potion', () => this.a.play('potion'));
    on('potionPickup', () => this.a.play('pickup', { pitch: 0.7 }));
    on('brazierLit', (e) => play('brazier', e.x, e.y));
    on('brazierOut', () => this.a.play('shadow', { gain: 0.8, pitch: 0.7 }));
    on('chestOpen', (e) => play('chest', e.x, e.y));
    on('pageFound', () => this.a.play('page'));
    on('runeDrop', (e) => play('lootUnique', e.x, e.y, { pitch: 0.8 }));
    on('runeFound', () => this.a.play('levelUp', { pitch: 1.25, gain: 0.8 }));
    on('achievement', () => this.a.play('achievement'));
    on('runeSet', () => this.a.play('pickup', { pitch: 0.8 }));
    on('talentLearned', () => this.a.play('lootMagic', { pitch: 1.1, gain: 0.7 }));
    on('talentReset', () => this.a.play('page', { pitch: 0.8 }));
    on('salvage', () => this.a.play('anvil', { pitch: 0.62, gain: 0.8 }));
    on('reforgeRoll', () => this.a.play('anvil'));
    on('reforged', (e) => (e.kept ? this.a.play('page', { pitch: 0.9 }) : this.a.play('lootMagic', { pitch: 1.2, gain: 0.8 })));
    on('fittingSet', () => this.a.play('lootMagic', { pitch: 0.85, gain: 0.8 }));
    on('bastion', () => this.a.play('shout', { pitch: 1.3 }));
    on('pagesDelivered', () => this.a.play('lootRare', { pitch: 0.8 }));
    on('questReady', () => this.a.play('lootMagic', { pitch: 0.75 }));
    on('questDone', () => this.a.play('lootRare', { pitch: 0.9 }));
    on('depart', () => this.a.play('lift'));
    on('shards', () => this.a.play('spark', { pitch: 0.55 + Math.random() * 0.15, gain: 0.8 }));
    on('trade', (e) => this.a.play('pickup', { pitch: e.kind === 'sell' ? 1.35 : 1.15 }));
    // the saint of act 2 sings where the pit warden roars; the extinct king's roar lies an octave lower
    on('bossWake', () => (actOf(g.floor) === 2 ? this.a.play('choir') : this.a.play('roar', { pitch: actOf(g.floor) === 3 ? 0.6 : 1 })));
    on('bossPhase', () => (actOf(g.floor) === 2 ? this.a.play('choir', { pitch: 0.89 }) : this.a.play('roar', { pitch: actOf(g.floor) === 3 ? 0.55 : 0.85 })));
    on('waxPour', (e) => play('wax', e.x, e.y));
    on('candleFall', (e) => {
      play('stomp', e.x, e.y, { pitch: 1.5, gain: 0.5 });
      play('brazier', e.x, e.y, { pitch: 0.8, gain: 0.7 });
    });
    on('waxMelt', (e) => {
      if (g.time - this.meltT < 0.25) return;
      this.meltT = g.time;
      play('wax', e.x, e.y, { pitch: 1.6, gain: 0.35 });
    });
    on('bossStomp', (e) => play('stomp', e.x, e.y));
    on('projectileFire', (e) => play('projectile', e.x, e.y, e.kind === 'glass' ? { pitch: 1.6, gain: 0.7 } : {}));
    on('projectileHit', (e) => play(e.kind === 'glass' ? 'glass' : 'splat', e.x, e.y));
    on('projectileBounce', (e) => play('glass', e.x, e.y, { pitch: 1.3, gain: 0.6 }));
    on('bellPeal', (e) => play('peal', e.x, e.y));
    on('heroHurt', () => this.a.play('hurt', { gain: 0.8 }));
    on('heroBlock', (e) => play('block', e.x, e.y, { pitch: 0.9 + Math.random() * 0.2 }));
    on('heroDeath', () => this.a.play('roar', { pitch: 1.4, gain: 0.5 }));
    on('shadowSpawn', (e) => play('shadow', e.x, e.y, { gain: 0.8 }));
    // elite affixes: a low bell announces one, armor rings, the burst booms, chains clank
    on('eliteAlert', () => this.a.play('peal', { pitch: 0.7, gain: 0.45 }));
    on('armorHit', (e) => play('block', e.x, e.y, { pitch: 0.7 + Math.random() * 0.1, gain: 0.8 }));
    on('eliteBurst', (e) => play('stomp', e.x, e.y, { pitch: 1.2 }));
    on('eliteSplit', (e) => play('shadow', e.x, e.y, { pitch: 1.4, gain: 0.8 }));
    on('heroBound', (e) => play('anvil', e.x, e.y, { pitch: 1.6, gain: 0.6 }));
    // the core: a void walker's breath as it sinks and rises, sunfire, a charge's ring and its impact
    on('voidFade', (e) => play('shadow', e.x, e.y, { pitch: 0.75, gain: 0.7 }));
    on('voidRise', (e) => play('shadow', e.x, e.y, { pitch: 1.15, gain: 0.8 }));
    on('sunBurst', (e) => play('stomp', e.x, e.y, { pitch: 1.4, gain: 0.9 }));
    on('knightDash', (e) => play('charge', e.x, e.y, { pitch: 0.8, gain: 0.7 }));
    on('knightRam', (e) => play('impact', e.x, e.y, { pitch: 0.8 }));
    // Der Erloschene: a heavy sweep, a long indrawn breath of shadow, his reach; a brazier choked or set off, the eclipse
    on('extinctSweep', (e) => play('whirl', e.x, e.y, { pitch: 0.55, gain: 0.8 }));
    on('extinctGulp', (e) => play('shadow', e.x, e.y, { pitch: 0.5, gain: 1 }));
    on('extinctSnuff', (e) => play('shadow', e.x, e.y, { pitch: 0.65, gain: 0.8 }));
    on('brazierSnuff', (e) => play('brazier', e.x, e.y, { pitch: 0.55, gain: 0.8 }));
    on('brazierBlast', (e) => {
      play('stomp', e.x, e.y, { pitch: 0.75, gain: 1 });
      play('nova', e.x, e.y, { pitch: 0.8, gain: 0.7 });
    });
    on('eclipse', () => this.a.play('roar', { pitch: 0.6 }));
    // glutgeschmiedete: a bell-struck swing, a rushing wave, a ringing mirror, a dragging call, a bounty's peal
    on('ringSwing', (e) => play('whirl', e.x, e.y, { pitch: 1.35, gain: 0.45 }));
    on('glutWave', (e) => play('nova', e.x, e.y, { pitch: 1.7, gain: 0.35 }));
    on('mirror', (e) => play('anvil', e.x, e.y, { pitch: 1.25, gain: 0.55 }));
    on('lure', (e) => play('shadow', e.x, e.y, { pitch: 0.6, gain: 0.7 }));
    on('bounty', () => this.a.play('peal', { pitch: 1.25, gain: 0.5 }));
    on('devour', (e) => play('shadow', e.x, e.y, { pitch: 1.5, gain: 0.35 }));
    on('enemyAttack', (e) => {
      if (e.type === 'salzgraeber') play('charge', e.x, e.y, { gain: 0.4, pitch: 0.7 });
    });
    on('fail', () => this.a.play('fail'));
    this.lastStride = g.hero.stride;
  }

  /** Footsteps, music and ambience, once per frame (also while paused: the music plays on). */
  tick(g: Game, dt: number, s: { active: boolean; paused: boolean }): void {
    const h = g.hero;
    if (h.stride - this.lastStride > 1.45) {
      this.lastStride = h.stride;
      // the settlement's beaten earth is softer than the mine's stone
      if (!s.paused && (!h.action || h.action.kind === 'charge')) this.a.play('step', g.inHub ? { pitch: 0.78, gain: 0.7 } : {});
    }
    const fireNear = g.inHub ? Math.max(0, 1 - Math.hypot(h.x - FIRE.x, h.y - FIRE.y) / FIRE_RANGE) : 0;
    this.a.setScene({ place: musicPlace(g), tension: tension(g), dark: g.glutState === 'finsternis', active: s.active, fireNear, ambience: g.inHub ? 'hub' : (['mine', 'cathedral', 'core'] as const)[actOf(g.floor) - 1] });
    this.a.tick(dt, !s.paused && g.mode === 'play' && (g.glutState === 'daemmer' || g.glutState === 'finsternis'));
  }
}
