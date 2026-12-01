import * as THREE from 'three';

export interface LightRequest {
  x: number;
  y: number;
  z: number;
  color: number;
  intensity: number;
  distance: number;
  priority: number;
  decay?: number;
}

/**
 * Exactly N point lights that are created once and never added or removed –
 * changing the light count would force three.js to recompile every shader.
 */
export class LightPool {
  readonly lights: THREE.PointLight[] = [];
  private reqs: LightRequest[] = [];

  constructor(scene: THREE.Scene, readonly size = 8) {
    for (let i = 0; i < size; i++) {
      const l = new THREE.PointLight(0xffffff, 0, 1, 1.35);
      l.castShadow = false;
      scene.add(l);
      this.lights.push(l);
    }
  }

  begin(): void {
    this.reqs.length = 0;
  }

  add(r: LightRequest): void {
    this.reqs.push(r);
  }

  end(cx: number, cz: number): void {
    const score = (r: LightRequest) => r.priority * 1000 - Math.hypot(r.x - cx, r.z - cz);
    this.reqs.sort((a, b) => score(b) - score(a));
    for (let i = 0; i < this.size; i++) {
      const l = this.lights[i];
      const r = this.reqs[i];
      if (!r) {
        l.intensity = 0;
        continue;
      }
      l.position.set(r.x, r.y, r.z);
      l.color.setHex(r.color);
      l.intensity = r.intensity;
      l.distance = r.distance;
      l.decay = r.decay ?? 1.35;
    }
  }
}
