import type * as THREE from 'three';
import type { Rig } from '../art/kit';
import { CORE_FOES } from '../data/coreEnemies';
import type { EnemyTypeId } from '../data/enemies';
import { lerp } from '../core/math';

type Key = [number, number];

/** Piecewise smooth interpolation through keyframes [t, value] (t ascending, 0..1). */
export function kf(p: number, keys: Key[]): number {
  if (p <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i];
    if (p <= t1) {
      const [t0, v0] = keys[i - 1];
      const t = (p - t0) / Math.max(1e-6, t1 - t0);
      const s = t * t * (3 - 2 * t);
      return v0 + (v1 - v0) * s;
    }
  }
  return keys[keys.length - 1][1];
}

function rest(g: THREE.Object3D | undefined): void {
  if (!g) return;
  const r = g.userData.rest as { p: THREE.Vector3; r: THREE.Euler } | undefined;
  if (!r) return;
  g.position.copy(r.p);
  g.rotation.copy(r.r);
}

export function resetPose(rig: Rig): void {
  for (const g of Object.values(rig.joints)) if (g !== rig.root) rest(g);
}

export interface HeroPose {
  action: string | null;
  p: number;
  /** walk pose weight: 0 standing, 1 walking (blended by the caller) */
  walk: number;
  stride: number;
  time: number;
  hurt: number;
  dead: boolean;
  deadT: number;
}

const J = (rig: Rig, n: string) => rig.joints[n];

export function poseHero(rig: Rig, s: HeroPose): void {
  resetPose(rig);
  const body = J(rig, 'body');
  const armL = J(rig, 'armL');
  const armR = J(rig, 'armR');
  const legL = J(rig, 'legL');
  const legR = J(rig, 'legR');
  const by = body.position.y;
  // idle
  const breath = Math.sin(s.time * 1.8);
  body.position.y = by + breath * 0.008;
  body.rotation.x = 0.04;
  armR.rotation.x = -0.25 + breath * 0.03;
  armR.rotation.z = 0.12;
  armL.rotation.x = -0.35;
  armL.rotation.z = -0.15;
  const w = s.action ? 0 : s.walk;
  if (w > 0.001) {
    const ph = (s.stride / 1.6) * Math.PI * 2;
    const sn = Math.sin(ph);
    legL.rotation.x = sn * 0.62 * w;
    legR.rotation.x = -sn * 0.62 * w;
    armR.rotation.x = lerp(armR.rotation.x, -0.3 - sn * 0.3, w);
    armL.rotation.x = lerp(armL.rotation.x, -0.4 + sn * 0.25, w);
    body.position.y = lerp(body.position.y, by + Math.abs(Math.cos(ph)) * 0.05 - 0.02, w);
    body.rotation.x = lerp(0.04, 0.12, w);
    body.rotation.y = sn * 0.08 * w;
  }
  const p = s.p;
  switch (s.action) {
    case 'attack':
      armR.rotation.x = kf(p, [[0, -0.25], [0.32, -3.0], [0.47, -0.55], [0.62, -0.4], [1, -0.25]]);
      armR.rotation.z = kf(p, [[0, 0.12], [0.32, 0.45], [0.47, -0.25], [1, 0.12]]);
      body.rotation.y = kf(p, [[0, 0], [0.32, 0.4], [0.47, -0.45], [0.7, -0.3], [1, 0]]);
      body.rotation.x = kf(p, [[0, 0.04], [0.32, -0.08], [0.47, 0.26], [1, 0.04]]);
      legL.rotation.x = kf(p, [[0, 0], [0.47, -0.35], [1, 0]]);
      legR.rotation.x = kf(p, [[0, 0], [0.47, 0.25], [1, 0]]);
      break;
    case 'whirl':
      body.rotation.y = kf(p, [[0, 0], [0.15, 0.5], [0.85, -Math.PI * 2 + 0.2], [1, -Math.PI * 2]]);
      armR.rotation.x = kf(p, [[0, -0.25], [0.15, -1.5], [0.85, -1.5], [1, -0.25]]);
      armR.rotation.z = kf(p, [[0, 0.1], [0.15, 1.25], [0.85, 1.25], [1, 0.1]]);
      armL.rotation.z = kf(p, [[0, -0.15], [0.2, -0.9], [0.85, -0.9], [1, -0.15]]);
      body.position.y = by - kf(p, [[0, 0], [0.2, 0.12], [0.85, 0.12], [1, 0]]);
      legL.rotation.x = -0.4;
      legR.rotation.x = 0.35;
      break;
    case 'charge': {
      const ph = s.time * 22;
      legL.rotation.x = Math.sin(ph) * 0.9;
      legR.rotation.x = -Math.sin(ph) * 0.9;
      body.rotation.x = 0.4;
      armL.rotation.x = -1.45;
      armL.rotation.z = 0.25;
      armR.rotation.x = 0.4;
      break;
    }
    case 'shout':
      armL.rotation.z = kf(p, [[0, -0.15], [0.3, -1.3], [0.8, -1.3], [1, -0.15]]);
      armR.rotation.z = kf(p, [[0, 0.1], [0.3, 1.3], [0.8, 1.3], [1, 0.1]]);
      armL.rotation.x = kf(p, [[0, -0.35], [0.3, -0.6], [1, -0.35]]);
      armR.rotation.x = kf(p, [[0, -0.25], [0.3, -0.6], [1, -0.25]]);
      body.rotation.x = kf(p, [[0, 0.04], [0.3, -0.3], [0.8, -0.25], [1, 0.04]]);
      break;
    case 'nova':
      armL.rotation.x = kf(p, [[0, -0.35], [0.4, -2.9], [0.5, -0.9], [0.8, -0.9], [1, -0.35]]);
      armR.rotation.x = kf(p, [[0, -0.25], [0.4, -2.9], [0.5, -0.9], [0.8, -0.9], [1, -0.25]]);
      armL.rotation.z = kf(p, [[0, -0.15], [0.4, -0.3], [1, -0.15]]);
      armR.rotation.z = kf(p, [[0, 0.1], [0.4, 0.3], [1, 0.1]]);
      body.position.y = by - kf(p, [[0, 0], [0.4, -0.08], [0.5, 0.25], [0.8, 0.2], [1, 0]]);
      body.rotation.x = kf(p, [[0, 0.04], [0.4, -0.25], [0.5, 0.45], [0.8, 0.35], [1, 0.04]]);
      legL.rotation.x = kf(p, [[0, 0], [0.5, -0.6], [0.8, -0.6], [1, 0]]);
      legR.rotation.x = kf(p, [[0, 0], [0.5, 0.5], [0.8, 0.5], [1, 0]]);
      break;
    case 'roll':
      body.rotation.x = p * Math.PI * 2;
      body.position.y = by - Math.sin(p * Math.PI) * 0.5;
      legL.rotation.x = -1.3 * Math.sin(p * Math.PI);
      legR.rotation.x = -1.2 * Math.sin(p * Math.PI);
      armL.rotation.x = -1.2 * Math.sin(p * Math.PI);
      armR.rotation.x = -1.2 * Math.sin(p * Math.PI);
      break;
    case 'interact':
      body.rotation.x = 0.3;
      body.position.y = by - 0.08;
      armR.rotation.x = -1.2 + Math.sin(s.time * 6) * 0.08;
      armL.rotation.x = -0.9;
      legL.rotation.x = -0.4;
      legR.rotation.x = 0.3;
      break;
  }
  if (s.hurt > 0.12 && !s.action) body.rotation.x -= 0.2;
  if (s.dead) {
    const t = Math.min(1, s.deadT / 0.6);
    rig.root.rotation.x = -1.45 * (t * t);
    armL.rotation.z = -0.8 * t;
    armR.rotation.z = 0.8 * t;
  } else rig.root.rotation.x = 0;
}

export interface EnemyPose {
  type: EnemyTypeId;
  state: string;
  phase: string;
  phaseT: number;
  windup: number;
  moving: boolean;
  stride: number;
  time: number;
  hitT: number;
  dead: boolean;
  deadT: number;
  stunned: boolean;
  spawnT: number;
  seed: number;
  bossMove?: string;
  /** the core's enemies: how long their own move (bossMove) has been under way */
  specialT?: number;
}

export function poseEnemy(rig: Rig, s: EnemyPose): void {
  resetPose(rig);
  const body = J(rig, 'body');
  const armL = J(rig, 'armL');
  const armR = J(rig, 'armR');
  const legL = J(rig, 'legL');
  const legR = J(rig, 'legR');
  const by = body.position.y;
  const t = s.time + s.seed;
  const stride = s.type === 'aschling' ? 1.0 : s.type === 'grubenvogt' ? 2.6 : s.type === 'glockentraeger' ? 1.8 : 1.4;
  const ph = (s.stride / stride) * Math.PI * 2;
  const sn = Math.sin(ph);
  const amp = s.type === 'aschling' ? 0.8 : 0.55;

  // idle sway
  body.rotation.z = Math.sin(t * 1.3) * 0.03;
  if (armL) armL.rotation.x = -0.15 + Math.sin(t * 1.7) * 0.05;
  if (armR) armR.rotation.x = -0.15 + Math.sin(t * 1.9) * 0.05;

  const bell = J(rig, 'bell');
  if (s.type === 'glasengel') {
    // hovers, the glass wings beating slowly
    body.position.y = by + Math.sin(t * 1.9) * 0.1;
    body.rotation.x = s.moving ? 0.25 : 0.05;
    J(rig, 'wingL').rotation.y = 0.35 + Math.sin(t * 2.6) * 0.3;
    J(rig, 'wingR').rotation.y = -0.35 - Math.sin(t * 2.6) * 0.3;
    armL.rotation.x = -0.3;
    armR.rotation.x = -0.3;
  } else if (s.type === 'wachsheilige') {
    // glides on her mound of wax; the broken halo turns
    body.position.y = by + Math.sin(t * 0.9) * 0.04;
    body.rotation.z = Math.sin(t * 0.7) * 0.025;
    J(rig, 'halo').rotation.z = t * 0.25;
    armL.rotation.x = -0.25 + Math.sin(t * 1.1) * 0.06;
    armR.rotation.x = -0.25 + Math.sin(t * 1.3) * 0.06;
    armL.rotation.z = -0.15;
    armR.rotation.z = 0.15;
  } else if (s.type === 'schattenbrut') {
    body.position.y = by + Math.sin(t * 2.4) * 0.08;
    body.rotation.x = s.moving ? 0.35 : 0.1;
    armL.rotation.x = -0.4 + Math.sin(t * 3) * 0.3;
    armR.rotation.x = -0.4 - Math.sin(t * 3) * 0.3;
  } else if (s.type === 'leerenwandler') {
    // floats, leaning into its way, the blade hands hanging before it
    body.position.y = by + 0.1 + Math.sin(t * 1.6) * 0.06;
    body.rotation.x = s.moving ? 0.3 : 0.12;
    armL.rotation.x = -0.35 + Math.sin(t * 2.1) * 0.08;
    armR.rotation.x = -0.35 - Math.sin(t * 2.3) * 0.08;
    armL.rotation.z = -0.12;
    armR.rotation.z = 0.12;
    if (s.bossMove === 'blink') body.position.y -= Math.min(1, (s.specialT ?? 0) / CORE_FOES.blinkWindup) * 0.5;
  } else if (s.type === 'sonnenrest') {
    // bobs and turns in its crust, rolling it along as it goes
    const shell = J(rig, 'shell');
    body.position.y = by + 0.1 + Math.sin(t * 2.2) * 0.07;
    shell.rotation.y = t * 0.8;
    shell.rotation.x = s.stride * 1.4;
    shell.scale.setScalar(1);
  } else if (s.type === 'kerzenmoench') {
    body.rotation.z = Math.sin(ph * 0.5) * (s.moving ? 0.06 : 0.02);
    body.position.y = s.moving ? Math.abs(sn) * 0.04 : 0;
    armL.rotation.x = -0.5;
    armR.rotation.x = -0.6;
  } else if (s.moving && legL && legR) {
    legL.rotation.x = sn * amp;
    legR.rotation.x = -sn * amp;
    if (armL) armL.rotation.x = -0.2 - sn * 0.4;
    if (armR) armR.rotation.x = -0.2 + sn * 0.4;
    body.position.y = by + Math.abs(Math.cos(ph)) * (s.type === 'grubenvogt' ? 0.12 : 0.05);
    body.rotation.x = s.type === 'aschling' ? 0.35 : 0.1;
  }
  if (bell) bell.rotation.z = Math.sin(t * 1.4) * 0.06 + (s.moving ? Math.sin(ph) * 0.12 : 0);
  if (s.type === 'gefallener') poseFallen(rig, s, t);

  // attacks
  if (s.phase !== 'none' && !s.dead) {
    const wind = s.phase === 'windup' ? Math.min(1, s.phaseT / Math.max(0.01, s.windup)) : 1;
    const strikeP = s.phase === 'strike' ? 1 : s.phase === 'recover' ? Math.max(0, 1 - s.phaseT * 3) : 0;
    switch (s.type) {
      case 'aschling':
      case 'schattenbrut':
        armR.rotation.x = -0.2 - wind * 1.9 + strikeP * 2.4;
        armL.rotation.x = -0.2 - wind * 1.6 + strikeP * 2.1;
        body.rotation.x = 0.3 - wind * 0.4 + strikeP * 0.6;
        break;
      case 'salzgraeber':
      case 'wachsgeweihter':
        armR.rotation.x = -0.2 - wind * 2.8 + strikeP * 2.9;
        armL.rotation.x = -0.2 - wind * 2.4 + strikeP * 2.5;
        body.rotation.x = 0.05 - wind * 0.35 + strikeP * 0.55;
        break;
      case 'glockentraeger':
        // lift the bell over the head, slam it down to the floor
        bell.position.y += wind * 0.75 - strikeP * 1.6;
        bell.position.z -= wind * 0.3 - strikeP * 0.1;
        armL.rotation.x = -wind * 1.3 + strikeP * 1.1;
        armR.rotation.x = -wind * 1.3 + strikeP * 1.1;
        body.rotation.x = -wind * 0.25 + strikeP * 0.55;
        break;
      case 'wachsheilige':
        armR.rotation.x = -0.25 - wind * 1.5 + strikeP * 0.4;
        armL.rotation.x = -0.25 - wind * 1.2 + strikeP * 0.3;
        body.rotation.x = -wind * 0.12 + strikeP * 0.2;
        break;
      case 'glasengel':
      case 'kerzenmoench':
        armR.rotation.x = -0.6 - wind * 1.6 + strikeP * 1.2;
        armL.rotation.x = -0.5 - wind * 0.8;
        body.rotation.x = -wind * 0.15 + strikeP * 0.2;
        break;
      case 'leerenwandler':
        armR.rotation.x = -0.35 - wind * 2.3 + strikeP * 2.8;
        armL.rotation.x = -0.35 - wind * 2.0 + strikeP * 2.4;
        body.rotation.x = 0.15 - wind * 0.3 + strikeP * 0.5;
        break;
      case 'sonnenrest': {
        // it swells, the crust lifting off the fire, and shakes
        const shell = J(rig, 'shell');
        shell.scale.setScalar(1 + wind * 0.4);
        body.position.x = Math.sin(t * 47) * 0.03 * wind;
        break;
      }
      case 'gefallener':
        armR.rotation.x = -0.3 - wind * 2.6 + strikeP * 3.1;
        armR.rotation.z = wind * 0.3;
        body.rotation.x = 0.08 - wind * 0.3 + strikeP * 0.45;
        body.rotation.y = -wind * 0.35 + strikeP * 0.5;
        break;
      case 'grubenvogt': {
        const mv = s.bossMove;
        if (mv === 'stomp') {
          legR.rotation.x = -wind * 1.0 + strikeP * 1.0;
          body.position.y = by + wind * 0.25 - strikeP * 0.35;
          armL.rotation.z = -wind * 0.8;
          armR.rotation.z = wind * 0.8;
        } else if (mv === 'charge') {
          body.rotation.x = 0.2 + wind * 0.3;
          armR.rotation.x = -0.6;
          if (s.phase === 'strike') {
            legL.rotation.x = Math.sin(t * 16) * 0.8;
            legR.rotation.x = -Math.sin(t * 16) * 0.8;
          }
        } else {
          armR.rotation.x = -0.2 - wind * 2.6 + strikeP * 3.0;
          armL.rotation.x = -0.2 - wind * 1.8 + strikeP * 2.0;
          body.rotation.x = 0.1 - wind * 0.35 + strikeP * 0.5;
        }
        break;
      }
      default:
        break;
    }
  }
  if (s.hitT > 0 && !s.dead) body.rotation.x -= s.hitT * 2.2;
  if (s.stunned && !s.dead) {
    body.rotation.z = Math.sin(t * 9) * 0.12;
    body.rotation.x = 0.25;
  }
  if (s.state === 'spawn') {
    const k = Math.max(0, Math.min(1, 1 - s.spawnT / 0.7));
    rig.root.position.y = -(1 - k) * 1.2;
  } else rig.root.position.y = 0;
  if (s.dead) {
    const k = Math.min(1, s.deadT / 0.4);
    rig.root.rotation.x = -1.4 * k * k;
  } else rig.root.rotation.x = 0;
}

/**
 * The fallen bearer: his kite shield held before him; when he aims his charge he ducks behind it, charging he leans
 * into it and runs, then catches himself.
 */
function poseFallen(rig: Rig, s: EnemyPose, t: number): void {
  const body = J(rig, 'body');
  const armL = J(rig, 'armL');
  const legL = J(rig, 'legL');
  const legR = J(rig, 'legR');
  armL.rotation.y = 1.1;
  armL.rotation.x = -0.45;
  armL.rotation.z = -0.1;
  const k = Math.min(1, (s.specialT ?? 0) / 0.3);
  if (s.bossMove === 'aim') {
    body.rotation.x = 0.25 * k;
    body.position.y -= 0.12 * k;
    armL.rotation.x = -0.75;
    legL.rotation.x = -0.4 * k;
    legR.rotation.x = 0.3 * k;
  } else if (s.bossMove === 'dash') {
    body.rotation.x = 0.4;
    armL.rotation.x = -0.8;
    legL.rotation.x = Math.sin(t * 18) * 0.9;
    legR.rotation.x = -Math.sin(t * 18) * 0.9;
  } else if (s.bossMove === 'halt') {
    body.rotation.x = 0.4 * (1 - k) - 0.1 * k;
  }
}

