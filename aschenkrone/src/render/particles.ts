import * as THREE from 'three';
import { glowTexture, blobTexture } from '../art/textures';
import { SpriteBatch } from './spriteBatch';

interface P {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  max: number;
  s0: number;
  s1: number;
  r: number;
  g: number;
  b: number;
  /** colour at the end of life (equal to r, g, b when the particle keeps its colour) */
  r1: number;
  g1: number;
  b1: number;
  a0: number;
  grav: number;
  drag: number;
  add: boolean;
  rot: number;
  floor: boolean;
}

export interface Emit {
  x: number;
  y: number;
  z: number;
  vx?: number;
  vy?: number;
  vz?: number;
  spread?: number;
  up?: number;
  life?: number;
  size?: number;
  sizeEnd?: number;
  color: number;
  /** fire cools down: the colour the particle fades towards over its life (same intensity) */
  colorEnd?: number;
  intensity?: number;
  alpha?: number;
  grav?: number;
  drag?: number;
  add?: boolean;
  count?: number;
  jitter?: number;
}

const tmp = new THREE.Color();
const tmpEnd = new THREE.Color();

/** CPU particle system rendered through two sprite batches (additive + alpha). */
export class Particles {
  readonly add: SpriteBatch;
  readonly alpha: SpriteBatch;
  private ps: P[] = [];
  private pool: P[] = [];

  constructor(scene: THREE.Scene, readonly max = 3000) {
    this.add = new SpriteBatch(max, glowTexture(), 'add');
    this.alpha = new SpriteBatch(1200, blobTexture(), 'alpha');
    scene.add(this.add.mesh, this.alpha.mesh);
  }

  get alive(): number {
    return this.ps.length;
  }

  emit(e: Emit): void {
    const n = e.count ?? 1;
    tmp.setHex(e.color);
    tmpEnd.setHex(e.colorEnd ?? e.color);
    const k = e.intensity ?? 1;
    for (let i = 0; i < n; i++) {
      if (this.ps.length >= this.max) return;
      const p = this.pool.pop() ?? ({} as P);
      const sp = e.spread ?? 0;
      const j = e.jitter ?? 0;
      p.x = e.x + (Math.random() - 0.5) * j;
      p.y = e.y + (Math.random() - 0.5) * j * 0.5;
      p.z = e.z + (Math.random() - 0.5) * j;
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * sp;
      p.vx = (e.vx ?? 0) + Math.cos(a) * r;
      p.vz = (e.vz ?? 0) + Math.sin(a) * r;
      p.vy = (e.vy ?? 0) + (e.up ?? 0) * (0.5 + Math.random() * 0.8);
      p.max = p.life = (e.life ?? 0.6) * (0.7 + Math.random() * 0.6);
      p.s0 = (e.size ?? 0.15) * (0.7 + Math.random() * 0.6);
      p.s1 = e.sizeEnd !== undefined ? e.sizeEnd * (0.7 + Math.random() * 0.6) : p.s0 * 0.2;
      p.r = tmp.r * k;
      p.g = tmp.g * k;
      p.b = tmp.b * k;
      p.r1 = tmpEnd.r * k;
      p.g1 = tmpEnd.g * k;
      p.b1 = tmpEnd.b * k;
      p.a0 = e.alpha ?? 1;
      p.grav = e.grav ?? 0;
      p.drag = e.drag ?? 1.5;
      p.add = e.add ?? true;
      p.rot = Math.random() * Math.PI * 2;
      p.floor = true;
      this.ps.push(p);
    }
  }

  update(dt: number): void {
    const ps = this.ps;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      p.life -= dt;
      if (p.life <= 0) {
        ps[i] = ps[ps.length - 1];
        ps.pop();
        this.pool.push(p);
        continue;
      }
      const k = Math.exp(-p.drag * dt);
      p.vx *= k;
      p.vz *= k;
      p.vy = p.vy * k - p.grav * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.02 && p.floor) {
        p.y = 0.02;
        p.vy = -p.vy * 0.25;
        p.vx *= 0.6;
        p.vz *= 0.6;
      }
    }
  }

  render(): void {
    this.add.begin();
    this.alpha.begin();
    for (const p of this.ps) {
      const t = 1 - p.life / p.max;
      const s = p.s0 + (p.s1 - p.s0) * t;
      const fade = t < 0.1 ? t / 0.1 : 1 - (t - 0.1) / 0.9;
      const r = p.r + (p.r1 - p.r) * t;
      const g = p.g + (p.g1 - p.g) * t;
      const b = p.b + (p.b1 - p.b) * t;
      if (p.add) this.add.push(p.x, p.y, p.z, s, r * fade, g * fade, b * fade, 1);
      else this.alpha.push(p.x, p.y, p.z, s, r, g, b, p.a0 * fade, p.rot);
    }
  }

  /** Glow sprites are pushed by other systems after render() and before end(). */
  end(): void {
    this.add.end();
    this.alpha.end();
  }
}
