import * as THREE from 'three';
import type { Telegraph } from '../game/entities';
import { PAL } from '../art/palette';

const vert = /* glsl */ `
  uniform float uExt;
  varying vec2 vP;
  void main() { vP = vec2(position.x, position.z) * uExt; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const frag = /* glsl */ `
  uniform int uShape;
  uniform float uSize, uWidth, uFill, uTime;
  uniform vec3 uColor;
  varying vec2 vP;
  void main() {
    float inside = 0.0;
    float prog = 0.0;
    float edge = 0.0;
    if (uShape == 0) {
      float r = length(vP) / uSize;
      inside = step(r, 1.0);
      prog = r;
      edge = smoothstep(0.92, 1.0, r) * inside;
    } else if (uShape == 1) {
      float r = length(vP) / uSize;
      float a = abs(atan(vP.x, vP.y));
      float halfW = uWidth * 0.5;
      inside = step(r, 1.0) * step(a, halfW);
      prog = r;
      edge = max(smoothstep(0.93, 1.0, r), smoothstep(halfW - 0.06, halfW, a)) * inside;
    } else {
      float hw = uWidth * 0.5;
      inside = step(abs(vP.x), hw) * step(0.0, vP.y) * step(vP.y, uSize);
      prog = vP.y / uSize;
      edge = max(smoothstep(hw - 0.12, hw, abs(vP.x)), smoothstep(uSize - 0.2, uSize, vP.y)) * inside;
    }
    if (inside < 0.5) discard;
    float filled = step(prog, uFill);
    float pulse = 0.85 + 0.15 * sin(uTime * 18.0);
    float a = 0.16 + filled * 0.34 + edge * 0.55;
    gl_FragColor = vec4(uColor * (1.0 + filled * 0.6) * pulse, a);
  }
`;

/** Red ground markings that fill up until an attack lands. */
export class TelegraphView {
  readonly group = new THREE.Group();
  private pool: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[] = [];

  constructor(size = 16) {
    for (let i = 0; i < size; i++) {
      const geo = new THREE.PlaneGeometry(1, 1);
      geo.rotateX(-Math.PI / 2);
      const m = new THREE.ShaderMaterial({
        uniforms: {
          uShape: { value: 0 },
          uSize: { value: 1 },
          uWidth: { value: 1 },
          uFill: { value: 0 },
          uExt: { value: 1 },
          uTime: { value: 0 },
          uColor: { value: new THREE.Color(PAL.danger) },
        },
        vertexShader: vert,
        fragmentShader: frag,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
      });
      const mesh = new THREE.Mesh(geo, m);
      mesh.visible = false;
      mesh.renderOrder = 8;
      mesh.frustumCulled = false;
      this.pool.push(mesh);
      this.group.add(mesh);
    }
  }

  update(list: Telegraph[], time: number): void {
    for (let i = 0; i < this.pool.length; i++) {
      const m = this.pool[i];
      const t = list[i];
      if (!t) {
        m.visible = false;
        continue;
      }
      m.visible = true;
      const u = m.material.uniforms;
      u.uShape.value = t.shape === 'circle' ? 0 : t.shape === 'cone' ? 1 : 2;
      u.uSize.value = t.size;
      u.uWidth.value = t.width;
      u.uFill.value = Math.min(1, t.t / t.dur);
      u.uTime.value = time;
      const ext = t.shape === 'line' ? Math.max(t.size, t.width) * 2 : t.size * 2;
      m.scale.set(ext, 1, ext);
      u.uExt.value = ext;
      m.position.set(t.x, 0.03, t.y);
      m.rotation.y = t.angle;
    }
  }
}
