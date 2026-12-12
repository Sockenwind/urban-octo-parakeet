import * as THREE from 'three';

/** Instanced quads lying on the ground (blob shadows, decals, ground glows). */
export class FlatBatch {
  readonly mesh: THREE.Mesh;
  private geo: THREE.InstancedBufferGeometry;
  private center: THREE.InstancedBufferAttribute;
  private sr: THREE.InstancedBufferAttribute;
  private color: THREE.InstancedBufferAttribute;
  private uvr: THREE.InstancedBufferAttribute;
  count = 0;

  constructor(
    readonly max: number,
    texture: THREE.Texture,
    mode: 'add' | 'alpha',
    renderOrder = 5,
  ) {
    const base = new THREE.PlaneGeometry(1, 1);
    this.geo = new THREE.InstancedBufferGeometry();
    this.geo.index = base.index;
    this.geo.setAttribute('position', base.getAttribute('position'));
    this.geo.setAttribute('uv', base.getAttribute('uv'));
    this.center = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.sr = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.color = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.uvr = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    for (const a of [this.center, this.sr, this.color, this.uvr]) a.setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('aCenter', this.center);
    this.geo.setAttribute('aSR', this.sr);
    this.geo.setAttribute('aColor', this.color);
    this.geo.setAttribute('aUvr', this.uvr);
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: texture } },
      vertexShader: /* glsl */ `
        attribute vec3 aCenter;
        attribute vec3 aSR;
        attribute vec4 aColor;
        attribute vec4 aUvr;
        varying vec2 vUv;
        varying vec4 vColor;
        void main() {
          vUv = mix(aUvr.xy, aUvr.zw, uv);
          vColor = aColor;
          float c = cos(aSR.z), s = sin(aSR.z);
          vec2 p = vec2(position.x * aSR.x, position.y * aSR.y);
          vec2 r = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
          // the plane's +y goes to world -z, so the quad faces up (front side, not culled)
          vec3 wp = aCenter + vec3(r.x, 0.0, -r.y);
          gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D map;
        varying vec2 vUv;
        varying vec4 vColor;
        void main() {
          vec4 t = texture2D(map, vUv);
          gl_FragColor = vec4(vColor.rgb * t.rgb, vColor.a * t.a);
          if (gl_FragColor.a < 0.003) discard;
        }
      `,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      blending: mode === 'add' ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = renderOrder;
  }

  begin(): void {
    this.count = 0;
  }

  push(x: number, y: number, z: number, sx: number, sz: number, rot: number, r: number, g: number, b: number, a: number, u0 = 0, v0 = 0, u1 = 1, v1 = 1): void {
    if (this.count >= this.max) return;
    const i = this.count++;
    this.center.array[i * 3] = x;
    this.center.array[i * 3 + 1] = y;
    this.center.array[i * 3 + 2] = z;
    this.sr.array[i * 3] = sx;
    this.sr.array[i * 3 + 1] = sz;
    this.sr.array[i * 3 + 2] = rot;
    this.color.array[i * 4] = r;
    this.color.array[i * 4 + 1] = g;
    this.color.array[i * 4 + 2] = b;
    this.color.array[i * 4 + 3] = a;
    this.uvr.array[i * 4] = u0;
    this.uvr.array[i * 4 + 1] = v0;
    this.uvr.array[i * 4 + 2] = u1;
    this.uvr.array[i * 4 + 3] = v1;
  }

  end(): void {
    this.geo.instanceCount = this.count;
    for (const a of [this.center, this.sr, this.color, this.uvr]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.count * a.itemSize);
      a.needsUpdate = true;
    }
  }
}
