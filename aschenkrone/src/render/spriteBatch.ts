import * as THREE from 'three';

/**
 * Camera-facing instanced quads written fresh every frame.
 * One draw call per batch; used for glows, embers, sparks, smoke and blood.
 */
export class SpriteBatch {
  readonly mesh: THREE.Mesh;
  private geo: THREE.InstancedBufferGeometry;
  private center: THREE.InstancedBufferAttribute;
  private size: THREE.InstancedBufferAttribute;
  private color: THREE.InstancedBufferAttribute;
  count = 0;

  constructor(
    readonly max: number,
    texture: THREE.Texture,
    mode: 'add' | 'alpha',
  ) {
    const base = new THREE.PlaneGeometry(1, 1);
    this.geo = new THREE.InstancedBufferGeometry();
    this.geo.index = base.index;
    this.geo.setAttribute('position', base.getAttribute('position'));
    this.geo.setAttribute('uv', base.getAttribute('uv'));
    this.center = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    this.size = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2);
    this.color = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    for (const a of [this.center, this.size, this.color]) a.setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('aCenter', this.center);
    this.geo.setAttribute('aSize', this.size);
    this.geo.setAttribute('aColor', this.color);
    this.geo.instanceCount = 0;
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: texture } },
      vertexShader: /* glsl */ `
        attribute vec3 aCenter;
        attribute vec2 aSize;
        attribute vec4 aColor;
        varying vec2 vUv;
        varying vec4 vColor;
        void main() {
          vUv = uv;
          vColor = aColor;
          vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
          vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          float c = cos(aSize.y), s = sin(aSize.y);
          vec2 p = vec2(position.x * c - position.y * s, position.x * s + position.y * c) * aSize.x;
          vec3 wp = aCenter + right * p.x + up * p.y;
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
      blending: mode === 'add' ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = mode === 'add' ? 20 : 10;
  }

  begin(): void {
    this.count = 0;
  }

  /** Colour components may exceed 1 for HDR glow (bloom). */
  push(x: number, y: number, z: number, size: number, r: number, g: number, b: number, a: number, rot = 0): void {
    if (this.count >= this.max) return;
    const i = this.count++;
    this.center.array[i * 3] = x;
    this.center.array[i * 3 + 1] = y;
    this.center.array[i * 3 + 2] = z;
    this.size.array[i * 2] = size;
    this.size.array[i * 2 + 1] = rot;
    this.color.array[i * 4] = r;
    this.color.array[i * 4 + 1] = g;
    this.color.array[i * 4 + 2] = b;
    this.color.array[i * 4 + 3] = a;
  }

  end(): void {
    this.geo.instanceCount = this.count;
    for (const a of [this.center, this.size, this.color]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.count * a.itemSize);
      a.needsUpdate = true;
    }
  }
}
