import type { Rig } from '../art/kit';
import type { EnemyPose } from './anim';

const J = (rig: Rig, n: string) => rig.joints[n];

// Poses of the core's (act 3) own figures: the fallen bearer and Der Erloschene.

/**
 * The fallen bearer: his kite shield held before him; when he aims his charge he ducks behind it, charging he leans
 * into it and runs, then catches himself.
 */
export function poseFallen(rig: Rig, s: EnemyPose, t: number): void {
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


/**
 * Der Erloschene glides without steps, the crown hovering and turning over his head. Sweep: the right arm drawn back
 * and swung across. Gulp: arms thrown wide, leaning back to drink the light, then clapped to the hollow in his chest.
 * Snuff: both arms lifted high toward a brazier and thrust down on it.
 */
export function poseExtinct(rig: Rig, s: EnemyPose, t: number): void {
  const body = J(rig, 'body');
  const armL = J(rig, 'armL');
  const armR = J(rig, 'armR');
  const crown = J(rig, 'crown');
  body.position.y += Math.sin(t * 0.8) * 0.04;
  body.rotation.x = s.moving ? 0.08 : 0.02;
  body.rotation.z = Math.sin(t * 0.6) * 0.02;
  crown.position.y += 0.05 + Math.sin(t * 1.2) * 0.05;
  crown.rotation.y = t * 0.3;
  armL.rotation.x = -0.1 + Math.sin(t * 0.9) * 0.05;
  armR.rotation.x = -0.1 + Math.sin(t * 1.1) * 0.05;
  armL.rotation.z = -0.08;
  armR.rotation.z = 0.08;
  if (s.phase === 'none' || s.dead) return;
  const wind = s.phase === 'windup' ? Math.min(1, s.phaseT / Math.max(0.01, s.windup)) : 1;
  const hit = s.phase === 'strike' ? 1 : s.phase === 'recover' ? Math.max(0, 1 - s.phaseT * 2) : 0;
  if (s.bossMove === 'gulp') {
    armL.rotation.z = -1.1 * wind + 1.3 * hit;
    armR.rotation.z = 1.1 * wind - 1.3 * hit;
    armL.rotation.x = armR.rotation.x = -0.5 * wind - 0.4 * hit;
    body.rotation.x = -0.2 * wind + 0.45 * hit;
    crown.position.y += 0.18 * wind - 0.1 * hit;
  } else if (s.bossMove === 'snuff') {
    armL.rotation.x = armR.rotation.x = -2.4 * wind + 1.3 * hit;
    armL.rotation.z = -0.25 * wind;
    armR.rotation.z = 0.25 * wind;
    body.rotation.x = -0.12 * wind + 0.4 * hit;
  } else {
    armR.rotation.x = -1.0 * wind - 0.3 * hit;
    armR.rotation.z = 0.9 * wind - 0.5 * hit;
    body.rotation.y = 0.5 * wind - 1.1 * hit;
    armL.rotation.x = -0.4 * wind;
  }
}
