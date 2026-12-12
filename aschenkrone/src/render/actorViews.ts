import * as THREE from 'three';
import { buildFigure, buildHero } from '../art/figures';
import type { Rig } from '../art/kit';
import { buildPrismGeometry, buildShieldGeometry } from '../art/models/shields';
import { buildWeaponGeometry } from '../art/models/weapons';
import { lerp, lerpAngle } from '../core/math';
import { BASE_BY_ID } from '../data/bases';
import type { EnemyTypeId } from '../data/enemies';
import type { ClassId } from '../data/classes';
import type { Enemy } from '../game/entities';
import type { Game } from '../game/game';
import { poseEnemy, poseHero } from './anim';

const SCALE: Partial<Record<EnemyTypeId, number>> = { aschling: 1.18 };

export function buildEnemyRig(type: EnemyTypeId): Rig {
  const r = buildFigure(type);
  r.root.rotation.order = 'YXZ';
  r.root.userData.baseScale = SCALE[type] ?? 1;
  return r;
}

export interface EnemyView {
  id: number;
  type: EnemyTypeId;
  rig: Rig;
  dark: number;
  seed: number;
  x: number;
  y: number;
}

const tmpV = new THREE.Vector3();

export class ActorViews {
  readonly group = new THREE.Group();
  /** the hero as shown: the rig of the hero's class (both are built up front, one is in the scene) */
  hero: Rig;
  private readonly heroRigs: Record<ClassId, Rig>;
  private heroCls: ClassId = 'ritter';
  private weapon: THREE.Mesh | null = null;
  private weaponKey = '';
  private shield: THREE.Mesh | null = null;
  private shieldKey = '';
  readonly enemies = new Map<number, EnemyView>();
  private pool = new Map<EnemyTypeId, Rig[]>();
  heroX = 0;
  heroY = 0;
  /** walk pose weight 0..1 and stride distance, both from what is shown */
  private walk = 0;
  private stride = 0;
  private readonly seen = new Set<number>();

  constructor() {
    this.heroRigs = { ritter: buildHero(null), weberin: buildHero(null, 'weberin') };
    for (const r of Object.values(this.heroRigs)) r.root.rotation.order = 'YXZ';
    this.hero = this.heroRigs.ritter;
    this.group.add(this.hero.root);
  }

  /** The Lichtweberin's rig: its material also lights her circling prisms. */
  get weaverRig(): Rig {
    return this.heroRigs.weberin;
  }

  /** Shows the figure of the hero's class; weapon and off hand move over at the next sync. */
  private useClass(cls: ClassId): void {
    if (cls === this.heroCls) return;
    this.heroCls = cls;
    this.group.remove(this.hero.root);
    this.hero = this.heroRigs[cls];
    this.group.add(this.hero.root);
    this.weaponKey = '-';
    this.shieldKey = '-';
  }

  clear(): void {
    for (const v of this.enemies.values()) this.release(v);
    this.enemies.clear();
  }

  private acquire(type: EnemyTypeId): Rig {
    const list = this.pool.get(type);
    const rig = list?.pop() ?? buildEnemyRig(type);
    const u = rig.material.userData.u;
    u.uDissolve.value = 0;
    u.uDark.value = 0;
    u.uFlash.value = 0;
    u.uAdd.value.setRGB(0, 0, 0);
    u.uGlow.value = 1;
    rig.root.visible = true;
    this.group.add(rig.root);
    return rig;
  }

  private release(v: EnemyView): void {
    this.group.remove(v.rig.root);
    let list = this.pool.get(v.type);
    if (!list) {
      list = [];
      this.pool.set(v.type, list);
    }
    list.push(v.rig);
  }

  /** World position of a socket (e.g. the hero's lantern). */
  socketPos(rig: Rig, name: string, out = new THREE.Vector3()): THREE.Vector3 {
    const s = rig.sockets[name];
    if (!s) return out.copy(rig.root.position);
    s.updateWorldMatrix(true, false);
    return out.setFromMatrixPosition(s.matrixWorld);
  }

  syncHero(g: Game, alpha: number, time: number, dt: number): void {
    const h = g.hero;
    this.useClass(h.cls);
    const rig = this.hero;
    const x = lerp(h.px, h.x, alpha);
    const y = lerp(h.py, h.y, alpha);
    // the stride phase follows the distance actually shown (smooth at any refresh rate; jumps such as travel don't count)
    const moved = Math.hypot(x - this.heroX, y - this.heroY);
    if (moved < 0.5) this.stride += moved;
    this.heroX = x;
    this.heroY = y;
    rig.root.position.set(x, 0, y);
    rig.root.rotation.y = lerpAngle(h.pfacing, h.facing, alpha);
    // walking blends in and out, so a single step without movement (repath, a corner) doesn't make the legs twitch
    this.walk += ((h.moving ? 1 : 0) - this.walk) * (1 - Math.exp(-14 * dt));
    // weapon model follows the equipped item
    const w = h.equipment.weapon;
    const key = w ? `${w.base}:${w.rarity}` : 'none';
    if (key !== this.weaponKey) {
      this.weaponKey = key;
      if (this.weapon) {
        this.weapon.removeFromParent();
        this.weapon.geometry.dispose();
        this.weapon = null;
      }
      if (w) {
        const base = BASE_BY_ID[w.base];
        const geo = buildWeaponGeometry({ kind: base.weapon!.kind, tint: base.tint, rarity: w.rarity });
        this.weapon = new THREE.Mesh(geo, rig.material);
        this.weapon.rotation.x = Math.PI / 2 - 0.75;
        rig.sockets.hand.add(this.weapon);
      }
    }
    // shield model follows the equipped shield (none beside a two-handed weapon)
    const sh = h.equipment.shield;
    const skey = sh ? `${sh.base}:${sh.rarity}` : 'none';
    if (skey !== this.shieldKey) {
      this.shieldKey = skey;
      if (this.shield) {
        this.shield.removeFromParent();
        this.shield.geometry.dispose();
        this.shield = null;
      }
      const sb = sh ? BASE_BY_ID[sh.base] : undefined;
      const geo = !sh || !sb ? null : sb.shield ? buildShieldGeometry({ kind: sb.shield.kind, tint: sb.tint, rarity: sh.rarity }) : sb.prism ? buildPrismGeometry({ tint: sb.tint, rarity: sh.rarity }) : null;
      if (geo) {
        this.shield = new THREE.Mesh(geo, rig.material);
        rig.sockets.shield.add(this.shield);
      }
    }
    const a = h.action;
    poseHero(rig, {
      action: a ? a.kind : null,
      p: a ? Math.min(1, a.t / a.dur) : 0,
      walk: this.walk,
      stride: this.stride,
      time,
      hurt: h.hurtFlash,
      dead: h.dead,
      deadT: h.deadT,
      ranged: h.cls === 'weberin',
      beam: h.beamOn,
    });
    const u = rig.material.userData.u;
    const hurt = h.hurtFlash > 0 ? h.hurtFlash * 3 : 0;
    u.uAdd.value.setRGB(hurt * 0.9, hurt * 0.05, hurt * 0.02);
    rig.root.visible = !(h.invulnT > 0.3 && Math.floor(time * 16) % 2 === 0 && !h.action);
  }

  syncEnemies(g: Game, alpha: number, time: number, dt: number, hoverId: number): void {
    const seen = this.seen;
    seen.clear();
    for (const e of g.enemies) {
      if (!e.alive && e.deadT > 1.5) continue;
      seen.add(e.id);
      let v = this.enemies.get(e.id);
      if (!v) {
        v = { id: e.id, type: e.def.id, rig: this.acquire(e.def.id), dark: e.inLight ? 0 : 1, seed: (e.id * 1.37) % 10, x: e.x, y: e.y };
        this.enemies.set(e.id, v);
      }
      this.syncEnemy(v, e, alpha, time, dt, hoverId === e.id);
    }
    for (const [id, v] of this.enemies) {
      if (seen.has(id)) continue;
      this.release(v);
      this.enemies.delete(id);
    }
  }

  private syncEnemy(v: EnemyView, e: Enemy, alpha: number, time: number, dt: number, hover: boolean): void {
    const rig = v.rig;
    v.x = lerp(e.px, e.x, alpha);
    v.y = lerp(e.py, e.y, alpha);
    // far away (outside the camera's view): skip posing entirely
    const far = Math.abs(v.x - this.heroX) + Math.abs(v.y - this.heroY) > 40;
    rig.root.visible = !far;
    if (far) return;
    rig.root.position.x = v.x;
    rig.root.position.z = v.y;
    rig.root.rotation.y = lerpAngle(e.pfacing, e.facing, alpha);
    const scale = (rig.root.userData.baseScale ?? 1) * (e.elite ? 1.15 : 1);
    rig.root.scale.setScalar(scale);
    poseEnemy(rig, {
      type: e.def.id,
      state: e.state,
      phase: e.phase,
      phaseT: e.phaseT,
      windup: e.boss ? (e.boss.move === 'stomp' ? 1.2 : 1.0) : e.def.attack.windup,
      moving: e.moving,
      stride: e.stride,
      time,
      hitT: e.hitT,
      dead: !e.alive,
      deadT: e.deadT,
      stunned: e.status.stunT > 0,
      spawnT: e.spawnT,
      seed: v.seed,
      bossMove: e.boss?.move,
    });
    const u = rig.material.userData.u;
    const target = e.inLight || !e.alive ? 0 : 1;
    v.dark += (target - v.dark) * (1 - Math.exp(-6 * dt));
    u.uDark.value = e.def.behavior === 'shadow' ? 0.4 + v.dark * 0.5 : v.dark;
    const flash = e.hitFlash > 0 ? 0.6 + e.hitFlash * 5 : 0;
    const hv = hover && e.alive ? 0.13 : 0;
    const burn = e.status.burnT > 0 ? 0.18 + Math.sin(time * 20) * 0.06 : 0;
    u.uAdd.value.setRGB(hv + burn, hv * 0.15 + burn * 0.35, hv * 0.08);
    u.uFlash.value = flash;
    u.uDissolve.value = !e.alive ? Math.max(0, Math.min(1, (e.deadT - 0.45) / 0.9)) : 0;
    if (e.boss) {
      const door = rig.joints.cageDoor;
      // the door is a bone of the skinned body: shrinking it to nothing hides its bars
      if (door) door.scale.setScalar(e.boss.caged ? 1 : 1e-3);
      u.uGlow.value = 1 + (e.boss.caged ? 0 : 0.5 + Math.sin(time * 8) * 0.3);
    }
  }

  enemyView(id: number): EnemyView | undefined {
    return this.enemies.get(id);
  }

  flameSockets(v: EnemyView): THREE.Vector3[] {
    const out: THREE.Vector3[] = [];
    for (const k of ['flame0', 'flame1', 'flame2']) if (v.rig.sockets[k]) out.push(this.socketPos(v.rig, k, new THREE.Vector3()));
    return out;
  }

  heroLanternPos(out = tmpV): THREE.Vector3 {
    return this.socketPos(this.hero, 'light', out);
  }
}
