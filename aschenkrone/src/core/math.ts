export interface Vec2 {
  x: number;
  y: number;
}

export const TAU = Math.PI * 2;

export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const invLerp = (a: number, b: number, v: number) => clamp((v - a) / (b - a), 0, 1);
export const smoothstep = (a: number, b: number, v: number) => {
  const t = invLerp(a, b, v);
  return t * t * (3 - 2 * t);
};
export const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(bx - ax, by - ay);
export const dist2 = (ax: number, ay: number, bx: number, by: number) => {
  const dx = bx - ax;
  const dy = by - ay;
  return dx * dx + dy * dy;
};

/** Facing angle used everywhere: angle = atan2(dx, dy) so that 0 looks along +y (world +z). */
export const angleTo = (ax: number, ay: number, bx: number, by: number) => Math.atan2(bx - ax, by - ay);
export const dirFromAngle = (a: number): Vec2 => ({ x: Math.sin(a), y: Math.cos(a) });

export function normAngle(a: number): number {
  a = (a + Math.PI) % TAU;
  if (a < 0) a += TAU;
  return a - Math.PI;
}
export const angleDiff = (a: number, b: number) => normAngle(b - a);

/** Interpolate along the shorter way round. */
export const lerpAngle = (a: number, b: number, t: number) => a + angleDiff(a, b) * t;

export function approachAngle(cur: number, target: number, maxStep: number): number {
  const d = angleDiff(cur, target);
  if (Math.abs(d) <= maxStep) return target;
  return cur + Math.sign(d) * maxStep;
}

export function approach(cur: number, target: number, maxStep: number): number {
  if (cur < target) return Math.min(target, cur + maxStep);
  return Math.max(target, cur - maxStep);
}

export const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
export const easeInQuad = (t: number) => t * t;
export const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;
export const easeOutBack = (t: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

/** Is point p inside the cone starting at o, facing angle `facing`, with half-angle `half` and range r? */
export function inCone(ox: number, oy: number, facing: number, half: number, r: number, px: number, py: number, pr = 0): boolean {
  const d = dist(ox, oy, px, py);
  if (d > r + pr) return false;
  if (d < 0.001 + pr) return true;
  const a = angleTo(ox, oy, px, py);
  const slack = Math.atan2(pr, Math.max(d, 0.01));
  return Math.abs(angleDiff(facing, a)) <= half + slack;
}

/** Distance from point p to segment ab. */
export function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const abx = bx - ax;
  const aby = by - ay;
  const len2 = abx * abx + aby * aby;
  let t = len2 > 0 ? ((px - ax) * abx + (py - ay) * aby) / len2 : 0;
  t = clamp(t, 0, 1);
  return dist(px, py, ax + abx * t, ay + aby * t);
}
