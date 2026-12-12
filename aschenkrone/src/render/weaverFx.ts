import { PAL } from '../art/palette';
import type { Game } from '../game/game';
import type { GameEvents } from '../game/events';
import type { Particles } from './particles';

type On = <K extends keyof GameEvents>(k: K, f: (e: GameEvents[K]) => void) => void;
type AddLight = (x: number, y: number, z: number, color: number, intensity: number, dist: number, life: number) => void;

/** One-off bursts of the Lichtweberin: flashes, refraction, reflected shots, shattered prisms. */
export function attachWeaverFx(g: Game, on: On, P: Particles, addLight: AddLight, punch: (k: number) => void): void {
  // Lichtsprung lands / Mittagsglut flares: a ring of light and a white core
  on('flash', (e) => {
    const n = Math.round(24 + e.power * 40);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const sp = e.radius * 2.2 * (0.8 + Math.random() * 0.4);
      P.emit({ x: e.x, y: 0.8, z: e.y, vx: Math.sin(a) * sp, vz: Math.cos(a) * sp, up: 1, life: 0.45, size: 0.3, sizeEnd: 0.06, color: i % 3 ? PAL.sunlight : PAL.sunGold, intensity: 2, count: 1, drag: 2.5 });
    }
    P.emit({ x: e.x, y: 1, z: e.y, life: 0.18, size: e.radius * 0.6, sizeEnd: e.radius * 1.4, color: PAL.sunlight, intensity: 0.2 + e.power * 0.2, count: 1 });
    addLight(e.x, 3, e.y, PAL.sunlight, 12 + e.power * 12, e.radius * 2 + 2, 0.4 + e.power * 0.3);
    punch(0.4 + e.power * 0.5);
  });
  // Brechung: a thin thread of light from one enemy to the next
  on('refract', (e) => {
    const steps = 7;
    for (let i = 0; i <= steps; i++) {
      const k = i / steps;
      P.emit({ x: e.x1 + (e.x2 - e.x1) * k, y: 1.1, z: e.y1 + (e.y2 - e.y1) * k, spread: 0.2, life: 0.22, size: 0.12, sizeEnd: 0.03, color: k < 0.5 ? PAL.sunlight : PAL.prismGlass, intensity: 3, count: 1 });
    }
  });
  on('projectileReflect', (e) => {
    P.emit({ x: e.x, y: 1.15, z: e.y, up: 1.5, spread: 3, grav: 4, life: 0.3, size: 0.08, color: PAL.prismGlass, intensity: 4, count: 8 });
    addLight(e.x, 1.4, e.y, PAL.prismGlass, 6, 3.5, 0.2);
  });
  on('prisms', (e) => {
    const h = g.hero;
    P.emit({ x: e.x, y: 1.1, z: e.y, up: e.on ? 2 : 0.5, spread: 2, grav: e.on ? -1 : 3, life: 0.6, size: 0.08, color: PAL.prismGlass, intensity: 3, count: e.on ? 24 : 12, jitter: 1.2 });
    if (e.on) addLight(h.x, 1.8, h.y, PAL.prismGlass, 10, 5, 0.5);
  });
  on('prismBreak', (e) => {
    P.emit({ x: e.x, y: 1.2, z: e.y, up: 2.5, spread: 3.5, grav: 9, life: 0.5, size: 0.08, color: PAL.prismGlass, intensity: 3.5, count: 14 });
    addLight(e.x, 1.5, e.y, PAL.prismGlass, 10, 4, 0.3);
  });
  on('noonEnd', (e) => {
    P.emit({ x: e.x, y: 3.2, z: e.y, spread: 1.2, grav: 2, life: 0.8, size: 0.1, color: PAL.sunGold, intensity: 2.5, count: 16, jitter: 0.6 });
  });
}
