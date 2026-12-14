import { PAL } from '../art/palette';
import type { GameEvents } from '../game/events';
import type { Fx } from './fx';
import type { Particles } from './particles';

type On = <K extends keyof GameEvents>(k: K, f: (e: GameEvents[K]) => void) => void;

/** Particles, decals and lights for the glutgeschmiedete items of V10 (game/uniqueEffects.ts). */
export function bindUniqueFx(on: On, P: Particles, fx: Fx): void {
  // Glockenschlag: the blow sweeps all round, a ring of embers at the weapon's reach
  on('ringSwing', (e) => {
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      P.emit({ x: e.x + Math.sin(a) * e.radius * 0.85, y: 0.8, z: e.y + Math.cos(a) * e.radius * 0.85, vx: Math.cos(a) * 3, vz: -Math.sin(a) * 3, up: 0.6, life: 0.3, size: 0.22, sizeEnd: 0.06, color: PAL.emberLight, intensity: 2.2, count: 1, drag: 4 });
    }
  });
  // Sonnenweg: a wave of glut runs along the floor
  on('glutWave', (e) => {
    const sx = Math.sin(e.facing);
    const fz = Math.cos(e.facing);
    const n = Math.round(e.length * 5);
    for (let i = 1; i <= n; i++) {
      const d = (i / n) * e.length;
      const x = e.x + sx * d;
      const z = e.y + fz * d;
      // a low tongue of fire and a few sparks thrown up, the far end still burning as the near end fades
      P.emit({ x, y: 0.3, z, vx: sx * 3, vz: fz * 3, up: 1.2, spread: 0.5, life: 0.3 + (i / n) * 0.4, size: 0.55, sizeEnd: 0.15, color: i % 3 ? PAL.ember : PAL.emberLight, intensity: 2.6, count: 1, drag: 3 });
      if (i % 2) P.emit({ x, y: 0.4, z, up: 3, spread: 1.2, grav: 6, life: 0.5, size: 0.08, color: PAL.flame, intensity: 3, count: 1 });
    }
    fx.addLight(e.x + sx * e.length * 0.5, 1.0, e.y + fz * e.length * 0.5, PAL.ember, 8, e.length, 0.35);
    fx.addDecal(e.x + sx * e.length * 0.5, e.y + fz * e.length * 0.5, 1.2, 0x1a120c, 0.4);
  });
  // Spiegel der Kathedrale: the caught blow flies back as a line of sparks
  on('mirror', (e) => {
    const dx = e.tx - e.x;
    const dz = e.ty - e.y;
    for (let i = 0; i < 10; i++) {
      const k = i / 9;
      P.emit({ x: e.x + dx * k, y: 1.0, z: e.y + dz * k, vx: dx * 2, vz: dz * 2, up: 0.8, spread: 0.8, life: 0.3, size: 0.12, color: i % 2 ? PAL.gilt : PAL.flame, intensity: 3, count: 1 });
    }
  });
  // Lockruf: dust rushes inwards from the edge of the shout
  on('lure', (e) => {
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      const r = e.radius * 0.9;
      P.emit({ x: e.x + Math.sin(a) * r, y: 0.3, z: e.y + Math.cos(a) * r, vx: -Math.sin(a) * r * 2.2, vz: -Math.cos(a) * r * 2.2, up: 0.4, life: 0.5, size: 0.45, sizeEnd: 0.9, color: PAL.charcoal, add: false, alpha: 0.5, count: 1, drag: 2 });
    }
  });
  // Herz des Erloschenen: violet motes stream from the fallen to the knight
  on('devour', (e) => {
    const dx = e.tx - e.x;
    const dy = e.ty - e.y;
    P.emit({ x: e.x, y: 0.9, z: e.y, vx: dx * 1.6, vz: dy * 1.6, up: 0.6, spread: 0.4, life: 0.6, size: 0.16, sizeEnd: 0.05, color: PAL.shadowMagic, intensity: 2.2, count: 14, jitter: 0.5, drag: 1 });
    P.emit({ x: e.tx, y: 1.0, z: e.ty, up: 1.2, spread: 0.5, life: 0.4, size: 0.12, color: PAL.emberLight, intensity: 1.8, count: 8, jitter: 0.3 });
  });
  // Kopfgeldring: gold rises round the knight
  on('bounty', (e) => {
    P.emit({ x: e.x, y: 0.3, z: e.y, up: 3.5, spread: 1.0, grav: -1, life: 0.9, size: 0.14, color: PAL.gilt, intensity: 2.6, count: 22, jitter: 0.6 });
    fx.addLight(e.x, 1.6, e.y, PAL.gilt, 10, 5, 0.6);
  });
}
