import * as THREE from 'three';
import { PAL } from '../art/palette';
import type { FxKind, GameEvents } from '../game/events';
import type { Game } from '../game/game';
import type { Hazard } from '../game/entities';
import type { CameraRig } from './cameraRig';
import type { FlatBatch } from './flatBatch';
import type { LightPool } from './lightPool';
import type { Particles } from './particles';
import { attachWeaverFx } from './weaverFx';

interface Decal {
  x: number;
  z: number;
  s: number;
  rot: number;
  r: number;
  g: number;
  b: number;
  a: number;
  v: number;
  t: number;
  life: number;
}

interface TempLight {
  x: number;
  y: number;
  z: number;
  color: number;
  intensity: number;
  dist: number;
  t: number;
  life: number;
}

const FX_COLORS: Record<FxKind, number> = {
  ash: 0x6a5a50,
  blood: PAL.blood,
  wax: PAL.wax,
  shadow: 0x2a1640,
  sparks: PAL.emberLight,
  fire: PAL.ember,
  light: PAL.sunlight,
};

const tc = new THREE.Color();

/** Turns game events into particles, decals, lights and camera shake. */
export class Fx {
  private decals: Decal[] = [];
  private temps: TempLight[] = [];
  private offs: (() => void)[] = [];

  constructor(
    private readonly particles: Particles,
    private readonly decalBatch: FlatBatch,
    private readonly cam: CameraRig,
  ) {}

  attach(g: Game): void {
    this.detach();
    this.decals = [];
    this.temps = [];
    const on = <K extends keyof GameEvents>(k: K, f: (e: GameEvents[K]) => void) => this.offs.push(g.bus.on(k, f));
    const P = this.particles;
    on('hit', (e) => {
      const n = e.crit ? 14 : 7;
      const col = FX_COLORS[e.fx];
      const dx = e.dirX;
      const dy = e.dirY;
      const l = Math.hypot(dx, dy) || 1;
      if (e.fx === 'blood' || e.fx === 'ash' || e.fx === 'wax' || e.fx === 'shadow') {
        P.emit({ x: e.x, y: e.z, z: e.y, vx: (dx / l) * 2.5, vz: (dy / l) * 2.5, up: 2.5, spread: 2.2, grav: 9, life: 0.6, size: 0.12, sizeEnd: 0.08, color: col, add: false, alpha: 0.95, count: n, drag: 1 });
      }
      P.emit({ x: e.x, y: e.z, z: e.y, vx: (dx / l) * 3, vz: (dy / l) * 3, up: 3, spread: 4, grav: 8, life: 0.35, size: 0.09, color: e.fx === 'light' ? PAL.sunlight : e.fire ? PAL.ember : PAL.emberLight, intensity: 3, count: e.crit ? 10 : 5 });
      if (e.crit) P.emit({ x: e.x, y: e.z, z: e.y, life: 0.12, size: 1.3, sizeEnd: 0.4, color: PAL.flame, intensity: 2.5, count: 1 });
      if ((e.fx === 'blood' || e.fx === 'ash') && Math.random() < 0.35) this.addDecal(e.x + (dx / l) * 0.5, e.y + (dy / l) * 0.5, 0.6 + Math.random() * 0.5, col, 0.75);
    });
    on('death', (e) => {
      const col = FX_COLORS[e.fx];
      if (e.type === 'aschling') {
        P.emit({ x: e.x, y: 0.5, z: e.y, up: 3, spread: 3, grav: 4, life: 0.9, size: 0.1, color: PAL.ember, intensity: 3.5, count: 22, jitter: 0.4 });
        P.emit({ x: e.x, y: 0.4, z: e.y, up: 1.2, spread: 1.2, grav: -0.5, life: 1.4, size: 0.4, sizeEnd: 0.9, color: 0x2a2420, add: false, alpha: 0.6, count: 8, jitter: 0.5 });
      } else if (e.type === 'schattenbrut') {
        P.emit({ x: e.x, y: 0.6, z: e.y, up: 1.5, spread: 1.5, grav: -1, life: 1.0, size: 0.5, sizeEnd: 1.1, color: 0x1a0f26, add: false, alpha: 0.75, count: 14, jitter: 0.6 });
        P.emit({ x: e.x, y: 0.6, z: e.y, up: 2, spread: 2, life: 0.6, size: 0.1, color: 0xb07cff, intensity: 3, count: 10 });
      } else if (e.type === 'grubenvogt') {
        P.emit({ x: e.x, y: 1.5, z: e.y, up: 6, spread: 6, grav: 5, life: 2.2, size: 0.18, color: PAL.ember, intensity: 4, count: 160, jitter: 1.5 });
        this.addLight(e.x, 2, e.y, PAL.emberLight, 30, 14, 2.5);
      } else {
        P.emit({ x: e.x, y: 0.8, z: e.y, up: 2.5, spread: 2.5, grav: 8, life: 0.8, size: 0.13, color: col, add: false, alpha: 0.9, count: 14, jitter: 0.4 });
      }
      this.addDecal(e.x, e.y, e.type === 'grubenvogt' ? 4 : 1.1 + Math.random() * 0.5, e.type === 'aschling' ? 0x1a1512 : col, 0.85);
    });
    on('whirl', (e) => {
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        P.emit({ x: e.x + Math.sin(a) * e.radius * 0.8, y: 0.9, z: e.y + Math.cos(a) * e.radius * 0.8, vx: Math.cos(a) * 5, vz: -Math.sin(a) * 5, up: 1.5, life: 0.45, size: 0.35, sizeEnd: 0.1, color: PAL.ember, intensity: 3, count: 2, drag: 3 });
      }
      this.addLight(e.x, 1.2, e.y, PAL.ember, 10, 7, 0.4);
      this.addDecal(e.x, e.y, e.radius * 1.6, 0x1a120c, 0.5);
    });
    on('nova', (e) => {
      const n = Math.round(40 + e.power * 80);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const sp = e.radius * 2.4 * (0.8 + Math.random() * 0.4);
        P.emit({ x: e.x, y: 0.5, z: e.y, vx: Math.sin(a) * sp, vz: Math.cos(a) * sp, up: 1.5, life: 0.55, size: 0.4, sizeEnd: 0.12, color: i % 3 ? PAL.ember : PAL.emberLight, intensity: 2.2, count: 1, drag: 2.5 });
      }
      P.emit({ x: e.x, y: 0.6, z: e.y, life: 0.22, size: e.radius * 1.4, sizeEnd: e.radius * 2.6, color: PAL.ember, intensity: 0.35 + e.power * 0.45, count: 1 });
      this.addLight(e.x, 2.2, e.y, PAL.ember, 10 + e.power * 14, e.radius * 2.2, 0.7);
      this.addDecal(e.x, e.y, e.radius * 1.8, 0x140d08, 0.8);
      this.cam.punch = 1;
    });
    on('shout', (e) => {
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        P.emit({ x: e.x, y: 0.2, z: e.y, vx: Math.sin(a) * 12, vz: Math.cos(a) * 12, up: 0.5, life: 0.55, size: 0.5, sizeEnd: 1.0, color: 0x4a4038, add: false, alpha: 0.5, count: 1, drag: 3 });
      }
      P.emit({ x: e.x, y: 1.6, z: e.y, life: 0.3, size: 2.5, sizeEnd: 5, color: PAL.emberDeep, intensity: 1.2, count: 1 });
    });
    on('chargeEnd', (e) => {
      P.emit({ x: e.x, y: 0.2, z: e.y, up: 1, spread: 4, life: 0.6, size: 0.5, sizeEnd: 1.0, color: 0x4a4038, add: false, alpha: 0.6, count: 14 });
    });
    on('bossStomp', (e) => {
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * Math.PI * 2;
        P.emit({ x: e.x, y: 0.2, z: e.y, vx: Math.sin(a) * e.radius * 2.5, vz: Math.cos(a) * e.radius * 2.5, up: 1, life: 0.7, size: 0.6, sizeEnd: 1.3, color: 0x4d463e, add: false, alpha: 0.55, count: 1, drag: 3 });
      }
      this.addDecal(e.x, e.y, e.radius * 1.4, 0x0e0c0a, 0.7);
    });
    on('levelUp', (e) => {
      for (let i = 0; i < 60; i++) P.emit({ x: e.x, y: Math.random() * 2.5, z: e.y, up: 4, spread: 1.2, grav: -2, life: 1.3, size: 0.12, color: PAL.flame, intensity: 4, count: 1, jitter: 1.2 });
      this.addLight(e.x, 2.5, e.y, PAL.flame, 25, 10, 1.4);
      this.cam.punch = 0.7;
    });
    on('runeDrop', (e) => {
      P.emit({ x: e.x, y: 0.6, z: e.y, up: 5, spread: 1.5, grav: 2, life: 1.1, size: 0.14, color: PAL.emberLight, intensity: 5, count: 36 });
      this.addLight(e.x, 1.4, e.y, PAL.ember, 20, 7, 1);
    });
    on('runeFound', () => {
      const h = g.hero;
      for (let i = 0; i < 40; i++) P.emit({ x: h.x, y: 0.3 + Math.random() * 1.8, z: h.y, up: 3, spread: 0.9, grav: -1.5, life: 1.0, size: 0.1, color: PAL.ember, intensity: 4, count: 1, jitter: 0.8 });
      this.addLight(h.x, 2, h.y, PAL.ember, 18, 7, 0.9);
    });
    on('bastion', (e) => {
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        P.emit({ x: e.x, y: 1, z: e.y, vx: Math.sin(a) * 6, vz: Math.cos(a) * 6, up: 0.5, life: 0.6, size: 0.3, sizeEnd: 0.05, color: PAL.steelLight, intensity: 3, count: 1, drag: 3 });
      }
      this.addLight(e.x, 2, e.y, 0xcfd6ff, 24, 8, 0.8);
      this.cam.punch = 0.8;
    });
    on('brazierLit', (e) => {
      P.emit({ x: e.x, y: 1.1, z: e.y, up: 5, spread: 2.5, grav: 3, life: 1.0, size: 0.12, color: PAL.ember, intensity: 4, count: 40 });
      this.addLight(e.x, 1.5, e.y, PAL.emberLight, 18, 9, 0.8);
    });
    on('projectileHit', (e) => {
      if (e.kind === 'light') {
        P.emit({ x: e.x, y: 1.1, z: e.y, up: 1.5, spread: 2.5, grav: 5, life: 0.25, size: 0.07, color: PAL.sunlight, intensity: 3.5, count: 5 });
        return;
      }
      if (e.kind === 'glass') {
        for (const c of [PAL.glassBlue, PAL.glassRose, PAL.glassAmber]) P.emit({ x: e.x, y: 1.1, z: e.y, up: 2.5, spread: 3, grav: 9, life: 0.45, size: 0.08, color: c, intensity: 3, count: 4 });
        this.addLight(e.x, 1.2, e.y, 0xa8c0ff, 6, 4, 0.2);
        return;
      }
      P.emit({ x: e.x, y: 1.1, z: e.y, up: 2, spread: 2.5, grav: 8, life: 0.4, size: 0.12, color: PAL.wax, add: false, alpha: 0.9, count: 8 });
      P.emit({ x: e.x, y: 1.1, z: e.y, up: 2, spread: 3, grav: 6, life: 0.35, size: 0.1, color: PAL.ember, intensity: 3, count: 8 });
    });
    on('projectileBounce', (e) => {
      P.emit({ x: e.x, y: 1.1, z: e.y, up: 1.5, spread: 2.5, grav: 6, life: 0.3, size: 0.07, color: 0xcfe0ff, intensity: 4, count: 6 });
    });
    // the bell bearer's peal: a ring of dust and a pale flash
    on('bellPeal', (e) => {
      for (let i = 0; i < 32; i++) {
        const a = (i / 32) * Math.PI * 2;
        P.emit({ x: e.x, y: 0.25, z: e.y, vx: Math.sin(a) * e.radius * 2.6, vz: Math.cos(a) * e.radius * 2.6, up: 0.6, life: 0.6, size: 0.5, sizeEnd: 1.1, color: 0x6d655a, add: false, alpha: 0.5, count: 1, drag: 3 });
        if (i % 2) P.emit({ x: e.x, y: 0.4, z: e.y, vx: Math.sin(a) * e.radius * 3, vz: Math.cos(a) * e.radius * 3, life: 0.4, size: 0.12, color: PAL.gilt, intensity: 3, count: 1, drag: 2 });
      }
      this.addLight(e.x, 1.5, e.y, 0xffe0a0, 14, e.radius * 2, 0.35);
    });
    // the wax saint
    on('waxPour', (e) => {
      for (let i = 0; i < 30; i++) {
        const a = e.angle + (Math.random() - 0.5) * 1.1;
        const v = 4 + Math.random() * e.size * 1.4;
        P.emit({ x: e.x, y: 1.8, z: e.y, vx: Math.sin(a) * v, vz: Math.cos(a) * v, up: 1.5, grav: 9, life: 0.7, size: 0.16, sizeEnd: 0.1, color: i % 3 ? PAL.wax : PAL.waxOld, add: false, alpha: 0.95, count: 1, drag: 1 });
      }
      for (let k = 1; k <= 3; k++) this.addDecal(e.x + Math.sin(e.angle) * k * 1.4, e.y + Math.cos(e.angle) * k * 1.4, 0.9 + k * 0.3, PAL.waxOld, 0.8);
    });
    on('candleFall', (e) => {
      P.emit({ x: e.x, y: 0.3, z: e.y, up: 3, spread: 2.5, grav: 8, life: 0.6, size: 0.12, color: PAL.wax, add: false, alpha: 0.9, count: 10 });
      P.emit({ x: e.x, y: 0.4, z: e.y, up: 2.5, spread: 1.5, grav: 3, life: 0.5, size: 0.3, sizeEnd: 0.05, color: PAL.emberLight, colorEnd: PAL.emberDeep, intensity: 1.5, count: 8 });
      this.addLight(e.x, 1, e.y, PAL.emberLight, 10, 4, 0.35);
      this.addDecal(e.x, e.y, e.radius * 1.2, PAL.waxOld, 0.7);
    });
    on('waxMelt', (e) => {
      P.emit({ x: e.x, y: 0.2, z: e.y, up: 1.2, spread: 0.8, grav: -0.6, life: 1.2, size: 0.5, sizeEnd: 1.2, color: 0x8a8070, add: false, alpha: 0.4, count: 6, jitter: 0.8 });
      P.emit({ x: e.x, y: 0.15, z: e.y, up: 1.5, spread: 1, life: 0.5, size: 0.1, color: PAL.ember, intensity: 3, count: 8, jitter: 0.8 });
    });
    on('heroStunned', (e) => {
      P.emit({ x: e.x, y: 2.0, z: e.y, up: 1, spread: 1.5, life: 0.5, size: 0.12, color: 0xcfe0ff, intensity: 4, count: 10 });
    });
    on('shadowSpawn', (e) => {
      P.emit({ x: e.x, y: 0.2, z: e.y, up: 2, spread: 0.8, grav: -1, life: 1.0, size: 0.5, sizeEnd: 1.0, color: 0x150b20, add: false, alpha: 0.8, count: 12, jitter: 0.6 });
    });
    on('spark', (e) => {
      P.emit({ x: e.x, y: 0.9, z: e.y, up: 1, spread: 1, life: 0.25, size: 0.25, sizeEnd: 0.05, color: PAL.emberLight, intensity: 4, count: 2 });
    });
    // a blow caught on the shield: sparks fly off on the side it came from
    on('heroBlock', (e) => {
      const d = Math.hypot(e.srcX - e.x, e.srcY - e.y) || 1;
      const x = e.x + ((e.srcX - e.x) / d) * 0.45;
      const z = e.y + ((e.srcY - e.y) / d) * 0.45;
      P.emit({ x, y: 1.0, z, vx: ((e.srcX - e.x) / d) * 2, vz: ((e.srcY - e.y) / d) * 2, up: 1.6, spread: 2.2, grav: 8, life: 0.35, size: 0.07, color: PAL.emberLight, intensity: 4, count: 10 });
    });
    on('heroHurt', (e) => {
      const h = g.hero;
      P.emit({ x: h.x, y: 1.2, z: h.y, vx: (h.x - e.x) * 1.2, vz: (h.y - e.y) * 1.2, up: 2, spread: 2, grav: 9, life: 0.5, size: 0.1, color: PAL.blood, add: false, count: 6 });
    });
    // Brann's anvil: a spray of sparks between the smith and the hero
    const anvil = (n: number, light: number) => {
      const b = g.objects.find((o) => o.npc === 'brann');
      if (!b) return;
      const h = g.hero;
      const x = b.x + (h.x - b.x) * 0.35;
      const z = b.y + (h.y - b.y) * 0.35;
      P.emit({ x, y: 1.0, z, up: 3.5, spread: 2.2, grav: 7, life: 0.55, size: 0.07, color: PAL.emberLight, intensity: 4, count: n, jitter: 0.15 });
      this.addLight(x, 1.4, z, PAL.ember, light, 5, 0.35);
    };
    on('reforgeRoll', () => anvil(26, 12));
    on('salvage', () => anvil(12, 6));
    on('chestOpen', (e) => {
      P.emit({ x: e.x, y: 0.6, z: e.y, up: 3, spread: 1.5, grav: 2, life: 0.9, size: 0.1, color: PAL.flame, intensity: 3, count: 24 });
    });
    on('shake', (e) => this.cam.shake(e.amount));
    attachWeaverFx(g, on, P, (x, y, z, c, i, d, l) => this.addLight(x, y, z, c, i, d, l), (k) => (this.cam.punch = Math.max(this.cam.punch, k)));
    on('floorStart', () => {
      this.decals = [];
      this.temps = [];
    });
  }

  detach(): void {
    for (const f of this.offs) f();
    this.offs = [];
  }

  addLight(x: number, y: number, z: number, color: number, intensity: number, dist: number, life: number): void {
    this.temps.push({ x, y, z, color, intensity, dist, t: 0, life });
  }

  addDecal(x: number, z: number, s: number, color: number, a: number): void {
    tc.setHex(color);
    this.decals.push({ x, z, s, rot: Math.random() * Math.PI * 2, r: tc.r, g: tc.g, b: tc.b, a, v: Math.floor(Math.random() * 4), t: 0, life: 22 });
    if (this.decals.length > 140) this.decals.shift();
  }

  update(dt: number, pool: LightPool, hazards: readonly Hazard[] = []): void {
    for (const l of this.temps) l.t += dt;
    this.temps = this.temps.filter((l) => l.t < l.life);
    for (const l of this.temps) {
      const k = 1 - l.t / l.life;
      pool.add({ x: l.x, y: l.y, z: l.z, color: l.color, intensity: l.intensity * k * k, distance: l.dist, priority: 4 });
    }
    const b = this.decalBatch;
    b.begin();
    for (const d of this.decals) {
      d.t += dt;
      const fade = d.t > d.life - 4 ? Math.max(0, (d.life - d.t) / 4) : 1;
      const grow = Math.min(1, d.t * 8);
      const u0 = (d.v % 2) * 0.5;
      const v0 = Math.floor(d.v / 2) * 0.5;
      b.push(d.x, 0.015, d.z, d.s * grow, d.s * grow, d.rot, d.r, d.g, d.b, d.a * fade, u0, v0, u0 + 0.5, v0 + 0.5);
    }
    this.decals = this.decals.filter((d) => d.t < d.life);
    // the wax saint's pools: pale splats that spread in and shrink away when melted
    for (const z of hazards) {
      if (z.kind !== 'wax') continue;
      const s = z.r * 2.5 * Math.min(1, (z.maxTtl - z.ttl) * 2 + 0.3) * Math.min(1, z.ttl / 0.6);
      const v = z.id % 4;
      const u0 = (v % 2) * 0.5;
      const v0 = Math.floor(v / 2) * 0.5;
      tc.setHex(z.id % 3 ? PAL.waxOld : PAL.wax);
      b.push(z.x, 0.02, z.y, s, s, z.id * 1.7, tc.r * 0.8, tc.g * 0.8, tc.b * 0.8, 0.92, u0, v0, u0 + 0.5, v0 + 0.5);
    }
    b.end();
  }
}
