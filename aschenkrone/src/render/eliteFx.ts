import { PAL } from '../art/palette';
import { ELITE_COLORS } from '../data/enemies';
import type { GameEvents } from '../game/events';
import type { Fx } from './fx';
import type { Particles } from './particles';

type On = <K extends keyof GameEvents>(k: K, f: (e: GameEvents[K]) => void) => void;

/** Particles, decals and lights for the elite affixes (game/eliteSystem.ts). */
export function bindEliteFx(on: On, P: Particles, fx: Fx): void {
  // a blow glancing off an armored front: cold sparks fly back towards the hero
  on('armorHit', (e) => {
    const d = Math.hypot(e.srcX - e.x, e.srcY - e.y) || 1;
    const ux = (e.srcX - e.x) / d;
    const uz = (e.srcY - e.y) / d;
    P.emit({ x: e.x + ux * 0.6, y: 1.0, z: e.y + uz * 0.6, vx: ux * 2.6, vz: uz * 2.6, up: 1.4, spread: 2.4, grav: 8, life: 0.3, size: 0.07, color: PAL.steelLight, intensity: 3, count: 8 });
  });
  // the bursting circle: a ring of fire and soot, a short flash
  on('eliteBurst', (e) => {
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      P.emit({ x: e.x, y: 0.4, z: e.y, vx: Math.sin(a) * e.radius * 3, vz: Math.cos(a) * e.radius * 3, up: 1.2, life: 0.45, size: 0.35, sizeEnd: 0.1, color: PAL.emberLight, colorEnd: PAL.emberDeep, intensity: 2.5, count: 1, drag: 4 });
    }
    P.emit({ x: e.x, y: 0.3, z: e.y, up: 1.5, spread: 1.8, grav: -0.5, life: 1.0, size: 0.6, sizeEnd: 1.4, color: PAL.charcoal, add: false, alpha: 0.6, count: 10, jitter: 1 });
    fx.addLight(e.x, 1.2, e.y, PAL.ember, 18, e.radius * 3, 0.45);
    fx.addDecal(e.x, e.y, e.radius * 1.6, 0x0e0c0a, 0.75);
  });
  // a splitting elite falls apart: pale green shards and a puff
  on('eliteSplit', (e) => {
    P.emit({ x: e.x, y: 0.9, z: e.y, up: 3, spread: 3, grav: 8, life: 0.6, size: 0.1, color: ELITE_COLORS.spaltend, intensity: 2.5, count: 16 });
    P.emit({ x: e.x, y: 0.3, z: e.y, up: 1.5, spread: 1, grav: -1, life: 0.9, size: 0.5, sizeEnd: 1.1, color: 0x14201a, add: false, alpha: 0.7, count: 8, jitter: 0.6 });
  });
  // salt chains close: shards of salt rise round the hero's feet
  on('heroBound', (e) => {
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      P.emit({ x: e.x + Math.sin(a) * 0.7, y: 0.1, z: e.y + Math.cos(a) * 0.7, up: 2.2, spread: 0.3, grav: 4, life: 0.7, size: 0.1, color: PAL.salt, intensity: 1.6, count: 1 });
    }
    fx.addDecal(e.x, e.y, 1.6, PAL.salt, 0.35);
  });
}
