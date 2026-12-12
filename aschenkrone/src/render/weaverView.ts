import * as THREE from 'three';
import { PAL } from '../art/palette';
import { buildWreathPrismGeometry } from '../art/models/shields';
import { RUNE_PARAMS } from '../data/runes';
import { SKILL_PARAMS } from '../data/skills';
import type { Game } from '../game/game';
import { prismPos } from '../game/weaverActions';
import type { LightPool } from './lightPool';
import type { Particles } from './particles';

const MAX_RAYS = 3;
const MAX_PRISMS = 3;
/** the beam leaves the focus about half a metre in front of the weaver, at hand height */
const FOCUS = { ahead: 0.45, y: 1.2 };
const tc = new THREE.Color();
const pp = { x: 0, y: 0 };
const ph = { x: 0, y: 0, prismAngle: 0 };

function beamGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
  geo.rotateX(Math.PI / 2);
  geo.translate(0, 0, 0.5);
  return geo;
}

function glowMaterial(color: number, opacity: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
}

/**
 * The Lichtweberin's lasting effects: the sun beam (up to three rays with Fächer), the circling prisms,
 * the noon sun above her and the sparks over dazzled enemies. One-off bursts live in `weaverFx.ts`.
 */
export class WeaverView {
  readonly group = new THREE.Group();
  private readonly rays: THREE.Mesh[] = [];
  private readonly cores: THREE.Mesh[] = [];
  private readonly prisms: THREE.Mesh[] = [];

  constructor(prismMaterial: THREE.Material) {
    const beam = beamGeometry();
    const outer = glowMaterial(PAL.sunGold, 0.32);
    const inner = glowMaterial(PAL.sunlight, 0.85);
    for (let i = 0; i < MAX_RAYS; i++) {
      const r = new THREE.Mesh(beam, outer);
      const c = new THREE.Mesh(beam, inner);
      r.visible = c.visible = false;
      r.frustumCulled = c.frustumCulled = false;
      this.rays.push(r);
      this.cores.push(c);
      this.group.add(r, c);
    }
    const prism = buildWreathPrismGeometry();
    for (let i = 0; i < MAX_PRISMS; i++) {
      const m = new THREE.Mesh(prism, prismMaterial);
      m.visible = false;
      this.prisms.push(m);
      this.group.add(m);
    }
  }

  /** Meshes, lights and particles (before the light pool closes). */
  update(g: Game, hx: number, hy: number, t: number, pool: LightPool, P: Particles, emitTick: boolean): void {
    const h = g.hero;
    // ---- Sonnenstrahl
    const fan = h.beamLens[1] > 0;
    for (let i = 0; i < MAX_RAYS; i++) {
      const len = h.beamOn ? h.beamLens[i] - FOCUS.ahead : 0;
      const r = this.rays[i];
      const c = this.cores[i];
      r.visible = c.visible = len > 0.05;
      if (!r.visible) continue;
      const a = h.facing + (fan ? (i - 1) * (RUNE_PARAMS.faecherSpread / 2) : 0);
      const sx = hx + Math.sin(a) * FOCUS.ahead;
      const sz = hy + Math.cos(a) * FOCUS.ahead;
      const w = SKILL_PARAMS.beamWidth * (fan ? 0.16 : 0.22) * (1 + Math.sin(t * 41 + i * 2) * 0.12);
      r.position.set(sx, FOCUS.y, sz);
      c.position.copy(r.position);
      r.rotation.y = c.rotation.y = a;
      r.scale.set(w, w, len);
      c.scale.set(w * 0.35, w * 0.35, len);
      const ex = sx + Math.sin(a) * len;
      const ez = sz + Math.cos(a) * len;
      if (i === 0) {
        pool.add({ x: ex, y: 1.4, z: ez, color: PAL.sunlight, intensity: 9, distance: 4.5, priority: 5 });
        pool.add({ x: sx, y: 1.6, z: sz, color: PAL.sunGold, intensity: 5, distance: 3.5, priority: 4 });
      }
      if (emitTick) P.emit({ x: ex, y: FOCUS.y, z: ez, up: 1.5, spread: 2, grav: 3, life: 0.3, size: 0.08, color: i % 2 ? PAL.sunGold : PAL.sunlight, intensity: 3.5, count: 2 });
    }
    // ---- Prismenkranz
    const n = h.prismT > 0 ? h.prisms : 0;
    ph.x = hx;
    ph.y = hy;
    ph.prismAngle = h.prismAngle;
    for (let i = 0; i < MAX_PRISMS; i++) {
      const m = this.prisms[i];
      m.visible = i < n;
      if (!m.visible) continue;
      prismPos(ph, i, pp);
      m.position.set(pp.x, 1.15 + Math.sin(t * 3 + i * 2.1) * 0.08, pp.y);
      m.rotation.set(0.25, t * 2.4 + i, 0);
      // fading out: the last second blinks
      if (h.prismT < 1) m.visible = Math.sin(t * 30) > -0.3;
      if (emitTick && Math.random() < 0.35) P.emit({ x: pp.x, y: 1.15, z: pp.y, spread: 0.3, grav: -0.5, life: 0.4, size: 0.06, color: PAL.sunlight, intensity: 3, count: 1 });
    }
    if (n > 0) pool.add({ x: hx, y: 1.8, z: hy, color: PAL.prismGlass, intensity: 6, distance: 5, priority: 4 });
    // ---- Mittagsglut: a small sun hangs above her, motes drift down
    if (h.noonT > 0) {
      pool.add({ x: hx, y: 5, z: hy, color: PAL.sunlight, intensity: 12, distance: g.lantern * 1.3 + 2, priority: 9 });
      if (emitTick) {
        P.emit({ x: hx, y: 3.4, z: hy, spread: 0.6, grav: 1.2, life: 1.2, size: 0.07, color: PAL.sunlight, intensity: 3, count: 2, jitter: 2.5 });
      }
    }
    // ---- Lichtsprung trail
    if (h.action?.kind === 'leap' && emitTick) {
      P.emit({ x: hx, y: 1.0, z: hy, spread: 0.6, life: 0.45, size: 0.3, sizeEnd: 0.05, color: PAL.sunlight, intensity: 1.6, count: 3, jitter: 0.3 });
    }
    // ---- dazzled enemies: pale sparks circle their heads
    if (emitTick) {
      for (const e of g.enemies) {
        if (!e.alive || e.status.dazzleT <= 0) continue;
        const a = t * 8 + e.id;
        const r = e.def.radius + 0.1;
        P.emit({ x: e.x + Math.sin(a) * r, y: e.def.radius * 2 + 1.1, z: e.y + Math.cos(a) * r, life: 0.3, size: 0.09, sizeEnd: 0.02, color: PAL.sunlight, intensity: 3, count: 1 });
      }
    }
  }

  /** Glow sprites (between `Particles.render` and `Particles.end`). */
  glows(g: Game, glow: Particles['add'], hx: number, hy: number, t: number): void {
    const h = g.hero;
    for (let i = 0; i < MAX_PRISMS; i++) {
      const m = this.prisms[i];
      if (m.visible) glow.push(m.position.x, m.position.y, m.position.z, 0.5, 0.45, 0.42, 0.32, 1);
    }
    if (h.noonT > 0) {
      const k = Math.min(1, h.noonT) * (0.9 + Math.sin(t * 5) * 0.1);
      tc.setHex(PAL.sunlight);
      glow.push(hx, 3.6, hy, 1.3 * k, tc.r * 1.1, tc.g * 0.95, tc.b * 0.6, 1);
      glow.push(hx, 3.6, hy, 0.45 * k, 1.8, 1.7, 1.4, 1);
    }
    if (h.beamOn) {
      const a = h.facing;
      glow.push(hx + Math.sin(a) * FOCUS.ahead, FOCUS.y, hy + Math.cos(a) * FOCUS.ahead, 0.6, 2, 1.7, 1.1, 1);
    }
  }
}
