import type { CameraRig } from '../render/cameraRig';

interface Num {
  el: HTMLDivElement;
  x: number;
  y: number;
  z: number;
  t: number;
  life: number;
  vx: number;
  active: boolean;
}

const pt = { x: 0, y: 0, vis: false };

/** Floating damage numbers (pooled DOM elements, projected from world space). */
export class DamageNumbers {
  readonly el: HTMLDivElement;
  private pool: Num[] = [];

  constructor(size = 48) {
    this.el = document.createElement('div');
    this.el.className = 'dmg-layer';
    for (let i = 0; i < size; i++) {
      const el = document.createElement('div');
      el.className = 'dmg';
      el.style.display = 'none';
      this.el.appendChild(el);
      this.pool.push({ el, x: 0, y: 0, z: 0, t: 0, life: 1, vx: 0, active: false });
    }
  }

  spawn(x: number, y: number, z: number, text: string, cls: string): void {
    let n = this.pool.find((p) => !p.active);
    if (!n) n = this.pool.reduce((a, b) => (a.t > b.t ? a : b));
    n.active = true;
    n.x = x;
    n.y = y;
    n.z = z;
    n.t = 0;
    n.life = cls.includes('crit') ? 1.1 : 0.85;
    n.vx = (Math.random() - 0.5) * 60;
    n.el.className = 'dmg ' + cls;
    n.el.textContent = text;
    n.el.style.display = 'block';
  }

  update(dt: number, cam: CameraRig, w: number, h: number): void {
    for (const n of this.pool) {
      if (!n.active) continue;
      n.t += dt;
      if (n.t >= n.life) {
        n.active = false;
        n.el.style.display = 'none';
        continue;
      }
      cam.project(n.x, n.z, n.y, w, h, pt);
      const k = n.t / n.life;
      const rise = 46 * Math.sin(Math.min(1, k * 1.4) * Math.PI * 0.5) + k * 10;
      const dx = n.vx * k;
      const s = k < 0.12 ? 0.6 + (k / 0.12) * 0.7 : 1.3 - Math.min(0.3, (k - 0.12) * 1.2);
      n.el.style.transform = `translate(${pt.x + dx}px, ${pt.y - rise}px) translate(-50%, -50%) scale(${s.toFixed(3)})`;
      n.el.style.opacity = String(k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1);
    }
  }

  clear(): void {
    for (const n of this.pool) {
      n.active = false;
      n.el.style.display = 'none';
    }
  }
}
