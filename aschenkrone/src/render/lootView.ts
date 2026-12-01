import * as THREE from 'three';
import { RARITY_COLOR } from '../art/palette';
import type { Drop } from '../game/entities';

const MAX = 64;

/** Light pillars and spinning shards for items on the ground (2 draw calls). */
export class LootView {
  readonly group = new THREE.Group();
  private beams: THREE.InstancedMesh;
  private shards: THREE.InstancedMesh;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private c = new THREE.Color();

  constructor() {
    const beamGeo = new THREE.CylinderGeometry(0.16, 0.22, 4.2, 10, 1, true);
    beamGeo.translate(0, 2.1, 0);
    const beamMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: /* glsl */ `
        varying float vH;
        varying vec3 vCol;
        void main() {
          vH = position.y / 4.2;
          vCol = instanceColor;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying float vH;
        varying vec3 vCol;
        void main() {
          float a = (1.0 - vH) * (1.0 - vH) * (0.55 + 0.25 * sin(uTime * 3.0 + vH * 9.0));
          gl_FragColor = vec4(vCol * a, a);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.beams = new THREE.InstancedMesh(beamGeo, beamMat, MAX);
    this.beams.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
    this.beams.frustumCulled = false;
    this.beams.renderOrder = 15;
    const shardGeo = new THREE.OctahedronGeometry(0.16, 0);
    shardGeo.scale(1, 1.5, 1);
    this.shards = new THREE.InstancedMesh(shardGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), MAX);
    this.shards.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
    this.shards.frustumCulled = false;
    this.group.add(this.beams, this.shards);
  }

  update(drops: Drop[], time: number, hoverId: number): void {
    (this.beams.material as THREE.ShaderMaterial).uniforms.uTime.value = time;
    let nb = 0;
    let ns = 0;
    for (const d of drops) {
      if (ns >= MAX) break;
      const col = RARITY_COLOR[d.item.rarity];
      const rise = Math.min(1, d.t * 3);
      const bob = Math.sin(time * 2.5 + d.id) * 0.06;
      const y = 0.3 + bob + (1 - rise) * 0.8;
      this.q.setFromEuler(new THREE.Euler(0, time * 1.8 + d.id, 0));
      const hov = d.id === hoverId ? 1.4 : 1;
      this.m.compose(new THREE.Vector3(d.x, y, d.y), this.q, new THREE.Vector3(hov, hov, hov));
      this.shards.setMatrixAt(ns, this.m);
      const k = d.item.rarity === 'common' ? 0.8 : 2.2;
      this.c.setHex(col).multiplyScalar(k);
      this.shards.setColorAt(ns, this.c);
      ns++;
      if (d.item.rarity !== 'common') {
        const s = d.item.rarity === 'unique' ? 1.5 + Math.sin(time * 5) * 0.2 : 1;
        this.m.compose(new THREE.Vector3(d.x, 0, d.y), this.q.identity(), new THREE.Vector3(s, rise * (d.item.rarity === 'unique' ? 1.4 : 1), s));
        this.beams.setMatrixAt(nb, this.m);
        this.c.setHex(col).multiplyScalar(d.item.rarity === 'unique' ? 1.6 : 1.0);
        this.beams.setColorAt(nb, this.c);
        nb++;
      }
    }
    this.shards.count = ns;
    this.beams.count = nb;
    this.shards.instanceMatrix.needsUpdate = true;
    this.beams.instanceMatrix.needsUpdate = true;
    if (this.shards.instanceColor) this.shards.instanceColor.needsUpdate = true;
    if (this.beams.instanceColor) this.beams.instanceColor.needsUpdate = true;
  }
}
