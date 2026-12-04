import * as THREE from 'three';
import { valueNoise } from '../art/noise';

/** Sky dome: vertical gradient, sun disc + halo, a lingering glow where the heart fell, faint cloud bands. */
export function makeSky(): THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial> {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color(0x1a1838) },
      uHorizon: { value: new THREE.Color(0xe0782a) },
      uBottom: { value: new THREE.Color(0x0a0608) },
      uSunDir: { value: new THREE.Vector3(0, 0.3, -1).normalize() },
      uSunColor: { value: new THREE.Color(0xffd28a) },
      uSunSize: { value: 0.035 },
      uSunGlow: { value: 1 },
      uGlowDir: { value: new THREE.Vector3(-0.2, 0.05, -1).normalize() },
      uGlowColor: { value: new THREE.Color(0xff5a1a) },
      uGlow: { value: 0 },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop, uHorizon, uBottom, uSunColor, uGlowColor;
      uniform vec3 uSunDir, uGlowDir;
      uniform float uSunSize, uSunGlow, uGlow, uTime;
      varying vec3 vDir;
      float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        vec3 d = normalize(vDir);
        float y = d.y;
        vec3 col = y > 0.0 ? mix(uHorizon, uTop, pow(clamp(y * 1.6, 0.0, 1.0), 0.55)) : mix(uHorizon, uBottom, clamp(-y * 6.0, 0.0, 1.0));
        // warm haze towards the sun
        float s = max(dot(d, normalize(uSunDir)), 0.0);
        col += uSunColor * (pow(s, 6.0) * 0.35 + pow(s, 60.0) * 0.8) * uSunGlow;
        float disc = smoothstep(1.0 - uSunSize, 1.0 - uSunSize * 0.82, s);
        col = mix(col, uSunColor * 6.0, disc * uSunGlow);
        // glow of the fallen heart behind the mountains
        float g = max(dot(d, normalize(uGlowDir)), 0.0);
        col += uGlowColor * (pow(g, 10.0) * 0.9 + pow(g, 3.0) * 0.15) * uGlow * (0.85 + 0.15 * sin(uTime * 2.3));
        // thin cloud bands
        vec2 cp = vec2(atan(d.x, -d.z) * 3.0, y * 14.0);
        float c = vn(cp * vec2(1.2, 1.0) + vec2(uTime * 0.01, 0.0)) * vn(cp * 2.7 + 3.1);
        col = mix(col, col * 0.55, smoothstep(0.25, 0.6, c) * smoothstep(0.02, 0.15, y) * (1.0 - smoothstep(0.35, 0.6, y)));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16), mat);
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  return sky;
}

function ridged(x: number, z: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let f = 1;
  let norm = 0;
  for (let o = 0; o < 5; o++) {
    const n = valueNoise(x * f, z * f, 100000, seed + o * 13);
    const r = 1 - Math.abs(n * 2 - 1);
    sum += r * r * amp;
    norm += amp;
    amp *= 0.5;
    f *= 2.03;
  }
  return sum / norm;
}

export interface TerrainOpts {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  seg: number;
  seed: number;
  /** Height at (x, z) before noise scaling. */
  height: (x: number, z: number, n: number) => number;
  scale: number;
}

/** Flat-shaded mountain heightfield with rock colours and salt-crusted peaks. */
export function makeTerrain(o: TerrainOpts): THREE.Mesh {
  const w = o.x1 - o.x0;
  const d = o.z1 - o.z0;
  const segX = o.seg;
  const segZ = Math.max(8, Math.round((o.seg * d) / w));
  const geo = new THREE.PlaneGeometry(w, d, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  geo.translate(o.x0 + w / 2, 0, o.z0 + d / 2);
  const pos = geo.getAttribute('position');
  let maxH = 1;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const n = ridged(x / o.scale, z / o.scale, o.seed);
    const h = o.height(x, z, n);
    pos.setY(i, h);
    maxH = Math.max(maxH, h);
  }
  const g = geo.toNonIndexed();
  g.computeVertexNormals();
  const p = g.getAttribute('position');
  const nrm = g.getAttribute('normal');
  const col = new Float32Array(p.count * 3);
  const rock = new THREE.Color(0x2e2925);
  const rockLight = new THREE.Color(0x4d463e);
  const salt = new THREE.Color(0xb9c2c8);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i += 3) {
    // one colour per triangle (flat look)
    let y = 0;
    let ny = 0;
    for (let k = 0; k < 3; k++) {
      y += p.getY(i + k) / 3;
      ny += nrm.getY(i + k) / 3;
    }
    const rel = y / maxH;
    const v = valueNoise(p.getX(i) / 7, p.getZ(i) / 7, 100000, o.seed + 99);
    c.copy(rock).lerp(rockLight, Math.min(1, v * 0.8 + ny * 0.2));
    if (rel > 0.62 && ny > 0.55) c.lerp(salt, Math.min(1, (rel - 0.62) * 3.5 + v * 0.3));
    for (let k = 0; k < 3; k++) c.toArray(col, (i + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95, metalness: 0 }));
  return mesh;
}

/** The mountain range seen in the opening shots (z −260 … −40). */
export function makeRange(): THREE.Group {
  const grp = new THREE.Group();
  grp.add(
    makeTerrain({
      x0: -320,
      x1: 320,
      z0: -300,
      z1: 160,
      seg: 170,
      seed: 7,
      scale: 46,
      height: (x, z, n) => {
        // low rolling foothills in front of the camera, the range rises behind them
        if (z > -40) return n * 5 * Math.min(1, (z + 60) / 40) - 1;
        const far = Math.min(1, Math.max(0, (-z - 40) / 200));
        const peak = 14 + far * 70;
        const valley = 1 - Math.exp(-((x - 8) ** 2) / 1800) * 0.45 * (1 - far);
        return Math.max(n * 4 - 1, n * peak * valley + far * 6 - 3);
      },
    }),
  );
  return grp;
}

/** Height of the range at (x, z) – used to place the impact on the slope. */
export function rangeHeightAt(mesh: THREE.Object3D, x: number, z: number): number {
  const ray = new THREE.Raycaster(new THREE.Vector3(x, 500, z), new THREE.Vector3(0, -1, 0));
  const hit = ray.intersectObject(mesh, true)[0];
  return hit ? hit.point.y : 0;
}
