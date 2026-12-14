import { PAL } from '../art/palette';
import type { GameEvents } from '../game/events';
import type { Fx } from './fx';
import type { Particles } from './particles';

type On = <K extends keyof GameEvents>(k: K, f: (e: GameEvents[K]) => void) => void;

const VOID = 0x120a1c;

/** Particles, decals and lights for the core's enemies (game/coreFoes.ts). */
export function bindCoreFx(on: On, P: Particles, fx: Fx): void {
  // a void walker sinks into the dark: black smoke where it stands, violet motes gathering where it will rise
  on('voidFade', (e) => {
    P.emit({ x: e.x, y: 0.4, z: e.y, up: 1.2, spread: 0.7, grav: -1.2, life: 1.0, size: 0.5, sizeEnd: 1.1, color: VOID, add: false, alpha: 0.8, count: 12, jitter: 0.5 });
    P.emit({ x: e.toX, y: 0.1, z: e.toY, up: 1.8, spread: 0.6, grav: -0.8, life: 0.6, size: 0.08, color: PAL.shadowMagic, intensity: 2.5, count: 10, jitter: 0.6 });
  });
  on('voidRise', (e) => {
    P.emit({ x: e.x, y: 0.3, z: e.y, up: 1.6, spread: 1.2, grav: -1, life: 0.8, size: 0.55, sizeEnd: 1.2, color: VOID, add: false, alpha: 0.75, count: 14, jitter: 0.6 });
    P.emit({ x: e.x, y: 1.2, z: e.y, up: 1, spread: 2.2, grav: 1, life: 0.4, size: 0.09, color: PAL.shadowMagic, intensity: 3, count: 12 });
  });
  // sunfire: a ring of flame, cinders thrown high, a scorch mark and a hard flash
  on('sunBurst', (e) => {
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      P.emit({ x: e.x, y: 0.5, z: e.y, vx: Math.sin(a) * e.radius * 3.2, vz: Math.cos(a) * e.radius * 3.2, up: 1.5, life: 0.45, size: 0.4, sizeEnd: 0.1, color: PAL.emberLight, colorEnd: PAL.magma, intensity: 2.5, count: 1, drag: 4 });
    }
    P.emit({ x: e.x, y: 0.8, z: e.y, up: 5, spread: 3, grav: 9, life: 0.9, size: 0.09, color: PAL.ember, intensity: 3.5, count: 18 });
    P.emit({ x: e.x, y: 0.4, z: e.y, up: 1.6, spread: 1.6, grav: -0.6, life: 1.2, size: 0.6, sizeEnd: 1.5, color: PAL.slag, add: false, alpha: 0.6, count: 10, jitter: 1 });
    fx.addLight(e.x, 1.6, e.y, PAL.ember, 12, e.radius * 3, 0.45);
    fx.addDecal(e.x, e.y, e.radius * 1.5, 0x120c08, 0.8);
  });
  // the fallen bearer's charge: ash kicked up as he sets off, sparks and dust when he runs into the hero
  on('knightDash', (e) => {
    P.emit({ x: e.x, y: 0.15, z: e.y, vx: -Math.sin(e.angle) * 2.5, vz: -Math.cos(e.angle) * 2.5, up: 0.8, spread: 1, life: 0.7, size: 0.4, sizeEnd: 0.9, color: PAL.ash, add: false, alpha: 0.55, count: 8, drag: 2 });
  });
  on('knightRam', (e) => {
    P.emit({ x: e.x, y: 1.0, z: e.y, up: 1.8, spread: 2.8, grav: 8, life: 0.4, size: 0.08, color: PAL.shadowMagic, intensity: 3, count: 12 });
    P.emit({ x: e.x, y: 0.3, z: e.y, up: 1, spread: 1.6, grav: -0.5, life: 0.8, size: 0.45, sizeEnd: 1, color: PAL.ash, add: false, alpha: 0.5, count: 8, jitter: 0.6 });
  });
}
