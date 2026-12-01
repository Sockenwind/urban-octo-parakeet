import * as THREE from 'three';

const YAW = Math.PI / 4;
const PITCH = (55 * Math.PI) / 180;

/** Fixed-angle follow camera with trauma shake and zoom. */
export class CameraRig {
  readonly target = new THREE.Vector3();
  distance = 20;
  desired = 20;
  trauma = 0;
  punch = 0;
  private lead = new THREE.Vector2();
  private t = 0;
  private ray = new THREE.Raycaster();
  private plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private tmp = new THREE.Vector3();

  constructor(readonly camera: THREE.PerspectiveCamera) {}

  zoom(steps: number): void {
    this.desired = Math.max(15, Math.min(26, this.desired + steps * 1.5));
  }

  shake(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  snap(x: number, y: number): void {
    this.target.set(x, 0, y);
    this.lead.set(0, 0);
    this.apply(0);
  }

  update(dt: number, x: number, y: number, vx: number, vy: number): void {
    this.t += dt;
    const k = 1 - Math.exp(-8 * dt);
    this.lead.x += (vx * 0.18 - this.lead.x) * (1 - Math.exp(-3 * dt));
    this.lead.y += (vy * 0.18 - this.lead.y) * (1 - Math.exp(-3 * dt));
    this.target.x += (x + this.lead.x - this.target.x) * k;
    this.target.z += (y + this.lead.y - this.target.z) * k;
    this.distance += (this.desired - this.distance) * (1 - Math.exp(-6 * dt));
    this.trauma = Math.max(0, this.trauma - dt * 1.5);
    this.punch = Math.max(0, this.punch - dt * 2.5);
    this.apply(dt);
  }

  private apply(_dt: number): void {
    const d = this.distance * (1 - this.punch * 0.08);
    const c = this.camera;
    const ox = d * Math.cos(PITCH) * Math.sin(YAW);
    const oz = d * Math.cos(PITCH) * Math.cos(YAW);
    const oy = d * Math.sin(PITCH);
    const s = this.trauma * this.trauma;
    const n = (f: number, o: number) => Math.sin(this.t * f + o) * 0.6 + Math.sin(this.t * f * 2.3 + o * 1.7) * 0.4;
    const sx = n(37, 1) * s * 0.45;
    const sy = n(41, 2) * s * 0.35;
    const sz = n(43, 3) * s * 0.45;
    c.position.set(this.target.x + ox + sx, oy + sy, this.target.z + oz + sz);
    this.tmp.set(this.target.x + sx * 0.5, 0.6, this.target.z + sz * 0.5);
    c.lookAt(this.tmp);
    c.rotateZ(n(29, 4) * s * 0.02);
    c.updateMatrixWorld();
  }

  /** Screen (pixels) → point on the ground plane (world x, y=z). */
  screenToGround(px: number, py: number, w: number, h: number): { x: number; y: number } | null {
    const ndc = new THREE.Vector2((px / w) * 2 - 1, -(py / h) * 2 + 1);
    this.ray.setFromCamera(ndc, this.camera);
    const hit = this.ray.ray.intersectPlane(this.plane, this.tmp);
    return hit ? { x: hit.x, y: hit.z } : null;
  }

  /** World → screen pixels. */
  project(x: number, y: number, z: number, w: number, h: number, out: { x: number; y: number; vis: boolean }): void {
    this.tmp.set(x, y, z).project(this.camera);
    out.x = (this.tmp.x * 0.5 + 0.5) * w;
    out.y = (-this.tmp.y * 0.5 + 0.5) * h;
    out.vis = this.tmp.z < 1 && this.tmp.z > -1;
  }
}
