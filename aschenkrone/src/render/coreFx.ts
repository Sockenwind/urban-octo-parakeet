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
  // Der Erloschene: his sweep throws a fan of ash, his gulp draws the light in (from the lantern too), his reach for
  // a brazier runs as a streak of black smoke
  on('extinctSweep', (e) => {
    for (let i = 0; i < 14; i++) {
      const a = e.angle + (i / 13 - 0.5) * 2.1;
      const r = e.size * (0.45 + 0.4 * Math.random());
      P.emit({ x: e.x + Math.sin(a) * r, y: 0.6, z: e.y + Math.cos(a) * r, vx: Math.sin(a) * 3, vz: Math.cos(a) * 3, up: 0.6, life: 0.6, size: 0.5, sizeEnd: 1.0, color: VOID, add: false, alpha: 0.6, count: 1, drag: 3 });
    }
    P.emit({ x: e.x + Math.sin(e.angle) * e.size * 0.6, y: 1, z: e.y + Math.cos(e.angle) * e.size * 0.6, up: 1.5, spread: 3, grav: 6, life: 0.4, size: 0.08, color: PAL.shadowMagic, intensity: 2.5, count: 10 });
  });
  on('extinctGulp', (e) => {
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const r = e.radius * (0.8 + 0.2 * Math.random());
      P.emit({ x: e.x + Math.sin(a) * r, y: 0.5 + Math.random(), z: e.y + Math.cos(a) * r, vx: -Math.sin(a) * r * 1.8, vz: -Math.cos(a) * r * 1.8, up: 0.6, life: 0.5, size: 0.1, sizeEnd: 0.03, color: PAL.emberLight, colorEnd: PAL.shadowMagic, intensity: 2.2, count: 1 });
    }
    const dx = e.x - e.hx;
    const dy = e.y - e.hy;
    P.emit({ x: e.hx, y: 1.6, z: e.hy, vx: dx * 1.6, vz: dy * 1.6, up: 0.8, spread: 0.4, life: 0.6, size: 0.09, sizeEnd: 0.03, color: PAL.flame, colorEnd: PAL.ember, intensity: 2.5, count: 14, jitter: 0.3 });
    P.emit({ x: e.x, y: 2.3, z: e.y, up: 0.3, spread: 0.4, grav: 0, life: 0.7, size: 1.2, sizeEnd: 0.2, color: VOID, add: false, alpha: 0.7, count: 6, jitter: 0.4 });
  });
  on('extinctSnuff', (e) => {
    for (let i = 1; i <= 10; i++) {
      const k = i / 10;
      P.emit({ x: e.x + (e.tx - e.x) * k, y: 1.2, z: e.y + (e.ty - e.y) * k, up: 0.4, spread: 0.6, grav: -0.3, life: 0.9, size: 0.5, sizeEnd: 1.1, color: VOID, add: false, alpha: 0.6, count: 1, jitter: 0.3 });
    }
  });
  // a brazier put out: a column of black smoke and a last spill of cinders
  on('brazierSnuff', (e) => {
    P.emit({ x: e.x, y: 1.1, z: e.y, up: 2.2, spread: 0.6, grav: -1.2, life: 1.6, size: 0.6, sizeEnd: 1.6, color: VOID, add: false, alpha: 0.75, count: 16, jitter: 0.5 });
    P.emit({ x: e.x, y: 1.1, z: e.y, up: 2, spread: 2, grav: 7, life: 0.5, size: 0.07, color: PAL.ember, intensity: 3, count: 14 });
  });
  // a brazier set off against him: its fire bursts out in a ring and a pillar, a hard flash and a scorch
  on('brazierBlast', (e) => {
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      P.emit({ x: e.x, y: 0.8, z: e.y, vx: Math.sin(a) * e.radius * 3, vz: Math.cos(a) * e.radius * 3, up: 1.6, life: 0.5, size: 0.45, sizeEnd: 0.12, color: PAL.emberLight, colorEnd: PAL.magma, intensity: 2.4, count: 1, drag: 4 });
    }
    P.emit({ x: e.x, y: 1.2, z: e.y, up: 8, spread: 0.8, grav: 2, life: 0.7, size: 0.5, sizeEnd: 0.15, color: PAL.emberLight, colorEnd: PAL.emberDeep, intensity: 2, count: 16, jitter: 0.3 });
    P.emit({ x: e.x, y: 1.5, z: e.y, up: 6, spread: 4, grav: 9, life: 1, size: 0.09, color: PAL.ember, intensity: 3.5, count: 24 });
    fx.addLight(e.x, 2, e.y, PAL.ember, 14, e.radius * 3, 0.6);
    fx.addDecal(e.x, e.y, e.radius * 1.4, 0x120c08, 0.8);
  });
  // the eclipse: a ring of darkness runs out from him over the whole arena
  on('eclipse', (e) => {
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      P.emit({ x: e.x, y: 0.6, z: e.y, vx: Math.sin(a) * 14, vz: Math.cos(a) * 14, up: 0.5, life: 0.9, size: 0.8, sizeEnd: 1.8, color: VOID, add: false, alpha: 0.7, count: 1, drag: 1.5 });
    }
    P.emit({ x: e.x, y: 2.5, z: e.y, up: 2, spread: 4, grav: 2, life: 0.8, size: 0.1, color: PAL.shadowMagic, intensity: 3, count: 24 });
  });
}
