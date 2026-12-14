import * as THREE from 'three';
import type { Quality } from '../core/config';
import { lerp } from '../core/math';
import { ELITE_COLORS } from '../data/enemies';
import { GLUT } from '../data/balance';
import { EXTINCT } from '../data/coreEnemies';
import { PAL } from '../art/palette';
import { blobTexture, glowTexture, ringTexture, splatTexture } from '../art/textures';
import type { Game } from '../game/game';
import { ActorViews } from './actorViews';
import { CameraRig } from './cameraRig';
import { FlatBatch } from './flatBatch';
import { Fx } from './fx';
import { LevelView, type LevelLike } from './levelView';
import { HubView } from './hubView';
import { LightPool } from './lightPool';
import { ZONE_LOOK } from './zoneLook';
import { floorDef } from '../data/floors';
import { LootView } from './lootView';
import { Particles } from './particles';
import { RenderCore } from './renderer';
import { TelegraphView } from './telegraphView';
import { mark } from '../core/perf';

export interface Hover {
  enemy: number;
  obj: number;
  drop: number;
}

const tc = new THREE.Color();
const tv = new THREE.Vector3();
const tv2 = new THREE.Vector3();
const tv3 = new THREE.Vector3();
const LANTERN_FULL = new THREE.Color(0xffc27a);

export class GameView {
  readonly core: RenderCore;
  readonly cam: CameraRig;
  readonly pool: LightPool;
  readonly actors = new ActorViews();
  readonly particles: Particles;
  readonly shadows: FlatBatch;
  readonly decals: FlatBatch;
  readonly ground: FlatBatch;
  /** crisp rings on the floor: elite affixes, their reach, the ward, the hero's chains */
  readonly rings: FlatBatch;
  readonly telegraphs = new TelegraphView();
  readonly loot = new LootView();
  readonly fx: Fx;
  readonly hemi: THREE.HemisphereLight;
  level: LevelLike | null = null;
  game: Game | null = null;
  hover: Hover = { enemy: 0, obj: 0, drop: 0 };
  showFlow = false;
  /** Brann strikes the anvil in the settlement (for the audio) */
  onAnvil: ((x: number, y: number) => void) | null = null;
  private darkSmooth = 0;
  private time = 0;
  private emitAcc = 0;

  constructor(canvas: HTMLCanvasElement, quality: Quality, opts: { preserve?: boolean } = {}) {
    this.core = new RenderCore(canvas, quality, opts);
    const scene = this.core.scene;
    this.cam = new CameraRig(this.core.camera);
    this.pool = new LightPool(scene, 8);
    this.hemi = new THREE.HemisphereLight(0x50467a, 0x0c0a0a, 5.5);
    scene.add(this.hemi);
    this.particles = new Particles(scene, 3000);
    this.shadows = new FlatBatch(256, blobTexture(), 'alpha', 3);
    this.decals = new FlatBatch(160, splatTexture(), 'alpha', 2);
    this.ground = new FlatBatch(900, glowTexture(), 'add', 4);
    this.rings = new FlatBatch(160, ringTexture(), 'add', 4);
    scene.add(this.shadows.mesh, this.decals.mesh, this.ground.mesh, this.rings.mesh, this.telegraphs.group, this.loot.group, this.actors.group);
    this.fx = new Fx(this.particles, this.decals, this.cam);
  }

  attach(game: Game): void {
    this.game = game;
    this.fx.attach(game);
    game.bus.on('floorStart', () => this.buildLevel());
    if (game.layout) this.buildLevel();
  }

  buildLevel(): void {
    const g = this.game!;
    if (this.level) {
      this.core.scene.remove(this.level.group);
      this.level.dispose();
    }
    if (g.layout.hub) {
      const hub = new HubView(g.layout, g.objects);
      hub.onStrike = (x, z) => this.onAnvil?.(x, z);
      this.level = hub;
    } else this.level = new LevelView(g.layout, g.objects);
    // the settlement lies under the open twilight sky: cooler and brighter than the mine
    const look = ZONE_LOOK[floorDef(Math.max(1, g.floor)).zone];
    this.hemi.intensity = g.layout.hub ? 9 : look.hemiIntensity;
    this.hemi.color.setHex(g.layout.hub ? 0x6670a8 : look.hemi);
    this.hemi.groundColor.setHex(g.layout.hub ? 0x16120f : look.ground);
    mark('level');
    this.core.scene.add(this.level.group);
    this.actors.clear();
    this.cam.snap(g.hero.x, g.hero.y);
  }

  /** Render one frame. `alpha` interpolates between the last two simulation steps. */
  frame(alpha: number, dt: number, draw = true): void {
    const g = this.game;
    if (!g || !this.level) return;
    this.time += dt;
    const t = this.time;
    const h = g.hero;
    const A = this.actors;
    A.syncHero(g, alpha, t, dt);
    A.syncEnemies(g, alpha, t, dt, this.hover.enemy);
    const hx = A.heroX;
    const hy = A.heroY;
    this.level.update(dt, t, hx, hy, this.hover.obj);

    // ---- lights
    const P = this.particles;
    const pool = this.pool;
    pool.begin();
    const lp = A.heroLanternPos(tv);
    const ratio = Math.max(0, Math.min(1, h.glut / h.stats.glutMax));
    const flick = 1 + Math.sin(t * 13.1) * 0.04 + Math.sin(t * 7.3) * 0.05 + (ratio < 0.25 ? Math.sin(t * 31) * 0.08 : 0);
    tc.setHex(PAL.emberDeep).lerp(LANTERN_FULL, Math.min(1, ratio * 1.3));
    if (!h.dead) {
      // the lantern hangs at the belt, but the light sits a bit above and towards the camera
      // so the knight himself stays readable from the top-down view
      const lk = g.inHub ? 0.45 : 1;
      pool.add({ x: lp.x + 0.6, y: 3.1, z: lp.z + 0.6, color: tc.getHex(), intensity: (14 + 24 * ratio) * flick * lk, distance: g.lantern * 1.35 + 2, priority: 10, decay: 1 });
    }
    this.emitAcc += dt;
    const emitTick = this.emitAcc > 1 / 30;
    if (emitTick) this.emitAcc = 0;
    for (const o of g.objects) {
      if (o.kind === 'brazier' && !o.active && o.coldT && emitTick && Math.random() < 0.2) {
        // put out by the Erloschene: it smokes until it can be lit again
        P.emit({ x: o.x, y: 1.1, z: o.y, up: 1.2, spread: 0.2, grav: -0.6, life: 1.8, size: 0.35, sizeEnd: 1, color: 0x1a1614, add: false, alpha: 0.4, count: 1 });
      }
      if (o.kind === 'brazier' && o.active) {
        const f = 0.9 + Math.sin(t * 11 + o.id) * 0.08 + Math.sin(t * 27 + o.id * 2) * 0.06;
        // the light sits well above the bowl: close above the coals it burnt the rim and the flames to white
        pool.add({ x: o.x, y: 3.1, z: o.y, color: 0xff8a2a, intensity: 46 * f * Math.min(1, o.t * 1.5), distance: 9.5, priority: o.arena ? 6 : 5 });
        if (emitTick) {
          // flame tongues cool from a yellow core to deep red tips; additive, so each one stays dim enough
          // that a dozen stacked ones still read as fire instead of a white disc
          P.emit({ x: o.x, y: 1.08, z: o.y, up: 2.1, spread: 0.25, grav: -1.4, life: 0.6, size: 0.3, sizeEnd: 0.05, color: PAL.emberLight, colorEnd: PAL.emberDeep, intensity: 0.7, count: 1, jitter: 0.32, drag: 1 });
          P.emit({ x: o.x, y: 1.05, z: o.y, up: 1.5, spread: 0.4, grav: -1, life: 0.8, size: 0.44, sizeEnd: 0.12, color: PAL.ember, colorEnd: PAL.blood, intensity: 0.75, count: 1, jitter: 0.6, drag: 1 });
          if (Math.random() < 0.3) P.emit({ x: o.x, y: 1.4, z: o.y, up: 3, spread: 0.8, grav: -0.5, life: 1.4, size: 0.05, color: PAL.emberLight, intensity: 4, count: 1, jitter: 0.4 });
          if (Math.random() < 0.15) P.emit({ x: o.x, y: 1.8, z: o.y, up: 1, spread: 0.2, grav: -0.6, life: 2.2, size: 0.4, sizeEnd: 1.1, color: 0x1a1614, add: false, alpha: 0.35, count: 1 });
        }
      }
    }
    for (const o of g.objects) if (o.kind === 'rune' && !o.active) pool.add({ x: o.x, y: 1.6, z: o.y, color: 0xff8a30, intensity: 3, distance: 3.5, priority: 4 });
    for (const p of g.projectiles) {
      if (!p.alive) continue;
      const x = lerp(p.px, p.x, alpha);
      const y = lerp(p.py, p.y, alpha);
      const glass = p.kind === 'glass';
      pool.add({ x, y: 1.2, z: y, color: glass ? 0xa8c0ff : 0xffa040, intensity: glass ? 6 : 8, distance: 4, priority: 3 });
      if (emitTick) P.emit({ x, y: 1.1, z: y, spread: 0.4, life: 0.35, size: glass ? 0.14 : 0.22, sizeEnd: 0.04, color: glass ? (p.id % 2 ? PAL.glassBlue : PAL.glassRose) : PAL.ember, intensity: 2.5, count: 2 });
    }
    for (const v of A.enemies.values()) {
      if (v.type === 'kerzenmoench') {
        const e = g.enemyById(v.id);
        if (!e?.alive) continue;
        const fl = A.flameSockets(v);
        if (fl[0]) pool.add({ x: fl[0].x, y: fl[0].y, z: fl[0].z, color: 0xffb060, intensity: 3.2, distance: 3.2, priority: 1 });
      } else if (v.type === 'wachsgeweihter' && emitTick) {
        // fire softens the wax: it runs off them while they are slowed
        const e = g.enemyById(v.id);
        if (e?.alive && e.status.slowT > 0) P.emit({ x: e.x, y: 1.2, z: e.y, spread: 0.3, grav: 7, life: 0.5, size: 0.08, color: PAL.wax, add: false, alpha: 0.9, count: 1, jitter: 0.3 });
      } else if (v.type === 'wachsheilige') {
        const e = g.enemyById(v.id);
        if (!e?.alive || !e.boss?.awake) continue;
        const cp = A.socketPos(v.rig, 'core', tv3);
        // pale wax right next to the light: kept far dimmer than the pit warden's dark iron needs
        pool.add({ x: cp.x, y: cp.y, z: cp.z, color: 0xffb050, intensity: 6, distance: 7, priority: 6 });
      } else if (v.type === 'grubenvogt') {
        const e = g.enemyById(v.id);
        if (!e?.alive || !e.boss?.awake) continue;
        const cp = A.socketPos(v.rig, 'core', tv3);
        pool.add({ x: cp.x, y: cp.y, z: cp.z, color: 0xff7a2a, intensity: e.boss.caged ? 10 : 22, distance: 7, priority: 6 });
      }
    }
    this.level.addLights?.(pool, t);
    this.fx.update(dt, pool, g.hazards);
    pool.end(hx, hy);

    // ---- particles + glow sprites
    for (const z of g.hazards) {
      if (z.kind === 'wax') continue;
      if (emitTick && Math.random() < 0.6) P.emit({ x: z.x, y: 0.1, z: z.y, up: 1.6, spread: 0.3, grav: -0.5, life: 0.6, size: 0.3, sizeEnd: 0.05, color: PAL.ember, intensity: 2.2, count: 1, jitter: z.r });
    }
    this.level.particles?.(P, emitTick);
    P.update(dt);
    P.render();
    const glow = P.add;
    for (const o of g.objects) {
      if (o.kind === 'brazier' && o.active) glow.push(o.x, 1.3, o.y, 1.9, 0.5, 0.19, 0.05, 1);
      if (o.kind === 'exit' && !g.inHub) glow.push(o.x + 0.42, 1.75, o.y + 0.42, 0.9, 1.2, 0.5, 0.15, 1);
      if (o.kind === 'page' && !o.active) glow.push(o.x, 0.25, o.y, 0.55 + Math.sin(t * 2.2 + o.id) * 0.12, 0.9, 0.75, 0.45, 1);
      if (o.kind === 'rune' && !o.active) glow.push(o.x, 0.66, o.y, 0.42 + Math.sin(t * 3.1 + o.id) * 0.08, 1.0, 0.45, 0.12, 1);
    }
    this.level.glows?.(glow, t);
    for (const f of this.level.flames) {
      if (Math.abs(f.x - hx) > 22 || Math.abs(f.z - hy) > 22) continue;
      const k = 0.85 + Math.sin(t * 15 + f.x * 3) * 0.15;
      glow.push(f.x, f.y, f.z, f.s * k, 1.6, 0.8, 0.3, 1);
    }
    // dazed by a bell: pale sparks circle the hero's head
    if (h.stunT > 0 && emitTick) {
      const a = t * 9;
      P.emit({ x: hx + Math.sin(a) * 0.35, y: 2.15, z: hy + Math.cos(a) * 0.35, life: 0.3, size: 0.1, sizeEnd: 0.02, color: 0xcfe0ff, intensity: 3, count: 1 });
    }
    for (const v of A.enemies.values()) {
      if (v.type !== 'kerzenmoench' && v.type !== 'wachsgeweihter' && v.type !== 'wachsheilige') continue;
      const e = g.enemyById(v.id);
      if (!e?.alive) continue;
      for (const p of A.flameSockets(v)) glow.push(p.x, p.y, p.z, 0.3 + Math.sin(t * 17 + p.x) * 0.04, 1.1, 0.5, 0.18, 1);
    }
    for (const p of g.projectiles) {
      if (!p.alive) continue;
      if (p.kind === 'glass') glow.push(lerp(p.px, p.x, alpha), 1.2, lerp(p.py, p.y, alpha), 0.7, 0.9, 1.3, 2.2, 1);
      else glow.push(lerp(p.px, p.x, alpha), 1.2, lerp(p.py, p.y, alpha), 0.9, 2.5, 1.1, 0.35, 1);
    }
    for (const p of g.pickups) {
      if (!p.alive) continue;
      const x = lerp(p.px, p.x, alpha);
      const y = lerp(p.py, p.y, alpha);
      if (p.kind === 'spark') glow.push(x, 0.45 + Math.sin(t * 6 + p.id) * 0.1 + (p.homing ? 0.5 : 0), y, 0.32, 2.6, 1.0, 0.25, 1);
      else if (p.kind === 'shards') {
        const yy = 0.4 + Math.sin(t * 4 + p.id) * 0.08 + (p.homing ? 0.5 : 0);
        glow.push(x, yy, y, 0.75, 0.9, 0.75, 0.35, 1);
        glow.push(x, yy, y, 0.22, 2.4, 2.2, 1.6, 1);
      } else {
        glow.push(x, 0.35, y, 0.7, 1.6, 0.1, 0.12, 1);
        glow.push(x, 0.35, y, 0.25, 2.5, 1.6, 1.6, 1);
      }
    }
    P.end();

    // ---- ground: shadows, auras
    const S = this.shadows;
    S.begin();
    if (!h.dead) S.push(hx, 0.02, hy, 1.3, 1.3, 0, 1, 1, 1, 0.8);
    this.level.shadows?.(S);
    const G = this.ground;
    G.begin();
    const R = this.rings;
    R.begin();
    // salt chains hold the hero: a pale ring at the feet while bound
    if (h.boundT > 0 && !h.dead) {
      tc.setHex(PAL.salt);
      const k = Math.min(1, h.boundT * 2) * (0.6 + Math.sin(t * 9) * 0.12);
      R.push(hx, 0.035, hy, 1.7, 1.7, 0, tc.r * k, tc.g * k, tc.b * k, 1);
    }
    for (const v of A.enemies.values()) {
      const e = g.enemyById(v.id);
      if (!e) continue;
      const s = e.def.radius * 3 * e.scale;
      S.push(v.x, 0.02, v.y, s, s, 0, 1, 1, 1, e.alive ? 0.75 : Math.max(0, 0.75 - e.deadT));
      if (e.alive && e.elite) {
        // one ring per affix in its colour, the first outside: the affixes can be read off the floor
        // out in the dark the marks fade with the figure, so they give nothing away
        const vis = 1 - v.dark * 0.8;
        const k = (0.42 + Math.sin(t * 4 + e.id) * 0.08) * vis;
        for (let i = 0; i < e.elite.length; i++) {
          tc.setHex(ELITE_COLORS[e.elite[i]]);
          const d = (2.0 - i * 0.4) * e.scale;
          R.push(v.x, 0.035, v.y, d, d, 0, tc.r * k, tc.g * k, tc.b * k, 1);
        }
        tc.setHex(ELITE_COLORS[e.elite[0]]);
        G.push(v.x, 0.03, v.y, 2.2, 2.2, 0, tc.r * 0.18 * vis, tc.g * 0.18 * vis, tc.b * 0.18 * vis, 1);
        // the light eater's reach: a violet ring as wide as its drain (the ring texture's edge lies at 90 %)
        if (e.state !== 'idle' && e.elite.includes('lichtfresser')) {
          tc.setHex(ELITE_COLORS.lichtfresser);
          const d = (GLUT.lichtfresserRadius * 2) / 0.9;
          R.push(v.x, 0.03, v.y, d, d, 0, tc.r * 0.2, tc.g * 0.2, tc.b * 0.2, 1);
        }
      }
      // under a shielding elite's ward: a small blue ring at the feet
      if (e.alive && e.warded) {
        tc.setHex(ELITE_COLORS.schirmend);
        const k = (0.4 + Math.sin(t * 3 + e.id) * 0.08) * (1 - v.dark * 0.8);
        const d = e.def.radius * 3 * e.scale;
        R.push(v.x, 0.035, v.y, d, d, 0, tc.r * k, tc.g * k, tc.b * k, 1);
      }
    }
    // a brazier the Erloschene stands by can be set off: the reach of its blast pulses on the floor
    for (const o of g.objects) {
      if (o.kind !== 'brazier' || !o.primed) continue;
      const k = 0.5 + Math.sin(t * 8) * 0.15;
      const d = (EXTINCT.blastRadius * 2) / 0.9;
      R.push(o.x, 0.035, o.y, d, d, 0, k, 0.42 * k, 0.1 * k, 1);
    }
    for (const z of g.hazards) {
      if (z.kind === 'wax') continue;
      const k = Math.min(1, z.ttl / 0.8) * 0.6;
      G.push(z.x, 0.03, z.y, z.r * 2.6, z.r * 2.6, 0, 1.2 * k, 0.4 * k, 0.1 * k, 1);
    }
    for (const d of g.drops) {
      if (d.item.rarity === 'common') continue;
      tc.setHex(d.item.rarity === 'magic' ? 0x6a8cff : d.item.rarity === 'rare' ? 0xffd84a : 0xff7a1a);
      G.push(d.x, 0.03, d.y, 1.6, 1.6, 0, tc.r * 0.6, tc.g * 0.6, tc.b * 0.6, 1);
    }
    if (this.showFlow) {
      const ff = g.flow;
      for (let y = Math.floor(hy) - 12; y <= hy + 12; y++)
        for (let x = Math.floor(hx) - 12; x <= hx + 12; x++) {
          const d = ff.distAt(x + 0.5, y + 0.5);
          if (!Number.isFinite(d)) continue;
          const k = Math.min(1, d / 16);
          G.push(x + 0.5, 0.04, y + 0.5, 0.55, 0.55, 0, 0.6 * (1 - k), 0.5 * k + 0.1, 0.8 * k, 1);
        }
    }
    S.end();
    G.end();
    R.end();

    this.telegraphs.update(g.telegraphs, t);
    this.loot.update(g.drops, t, this.hover.drop);

    // ---- camera & grade
    this.cam.update(dt, hx, hy);
    if (this.level.setHole) this.updateHole(hx, hy);
    const darkTarget = g.glutState === 'finsternis' ? 1 : g.glutState === 'daemmer' ? 0.55 : 0;
    this.darkSmooth += (darkTarget - this.darkSmooth) * (1 - Math.exp(-2 * dt));
    const u = this.core.grade.uniforms;
    const low = h.hp / h.stats.maxHp;
    u.uHurt.value = h.hurtFlash * 3 + (low < 0.3 && !h.dead ? (0.3 - low) * 2 * (0.6 + Math.sin(t * 6) * 0.4) : 0);
    u.uDark.value = this.darkSmooth;
    if (draw) this.core.render(t);
  }

  /** Cut a see-through hole into buildings that stand between the camera and the hero. */
  private updateHole(hx: number, hy: number): void {
    const cam = this.core.camera;
    const pr = this.core.renderer.getPixelRatio();
    const W = this.core.width * pr;
    const H = this.core.height * pr;
    tv.set(hx, 1.0, hy).project(cam);
    const x = (tv.x * 0.5 + 0.5) * W;
    const y = (tv.y * 0.5 + 0.5) * H;
    tv.set(hx, 2.4, hy).project(cam);
    const r = Math.abs((tv.y * 0.5 + 0.5) * H - y) * 1.15;
    tv2.set(hx, 1.0, hy);
    tv.copy(cam.position).sub(tv2).normalize().multiplyScalar(1.4).add(tv2).project(cam);
    this.level!.setHole!(x, y, r, tv.z * 0.5 + 0.5);
  }

  get info(): { calls: number; triangles: number } {
    const r = this.core.renderer.info.render;
    return { calls: r.calls, triangles: r.triangles };
  }
}
